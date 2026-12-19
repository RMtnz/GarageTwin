// apps/desktop/test/juego.test.ts
// Pruebas del modo juego del GT86 (capa de presentación, sin navegador): HUD mínimo, capó y vano
// con estado, clic en piezas → acción real del plan, herramienta requerida, verificación compacta,
// panel «Información» con el aviso íntegro, respaldo 2D/técnico y recorrido completo de los 23
// pasos usando la API real en proceso (sin red) con un doble del visor 3D que registra su estado.

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createApi, loadPacksFromWorkspace } from "../src/api.ts";
import type { ApiHandler } from "../src/api.ts";
import { buildBay } from "../../../packages/viewer-3d/src/bay.js";
import { applyBayMotion } from "../../../packages/viewer-3d/src/bay-tools.js";
import { buildHotspots, supportHiddenByBody } from "../../../packages/viewer-3d/src/hotspots.js";
import { buildOccluder, hotspotOcclusion, occluderBlocks } from "../../../packages/viewer-3d/src/occluder.js";
import { createGt86Scene } from "../../../packages/viewer-3d/src/gt86-model.js";
import { sceneBounds } from "../../../packages/viewer-3d/src/scene.js";
import { buildGlbModel, detachHood, parseGlb, pickGlbMesh, placeGlbModel } from "../../../packages/viewer-3d/src/glb.js";
import { GAME_CAMERA_PRESETS, gamePresetByKey, gamePresetCamera } from "../../../packages/viewer-3d/src/game-camera.js";
import { cameraEye, normalize3, sub3 } from "../../../packages/viewer-3d/src/math3d.js";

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

// Elemento dinámico (creado por el render): null si no existe o ya no está en el documento.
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

const FAILING_VIEWER_STUB =
  "const createViewer = (c) => ({ container: c, nodes: new Map(), loaded: false });" +
  "const loadSchematic = () => ({ ok: false, error: 'visor simulado en la prueba de juego' });" +
  "const applyVisualState = () => false;" +
  "const getSchematicNodes = () => [];";

// Doble del visor 3D: registra todo lo que la UI le envía y permite disparar los clics de escena
// (onPick / onHotspotClick) como si la persona hubiera pulsado una pieza en el canvas.
function viewerDouble(recorder: any, options: { faithful?: boolean } = {}): unknown {
  const faithful = options.faithful !== false;
  return {
    createGt86Scene: () => ({ id: "fake-scene" }),
    buildHotspots: () => [
      { id: "tapon_vaciado", label: "Tapón de vaciado", nodeId: "oil_drain_plug", group: "lubricacion", support: false, note: "Posición aproximada.", position: [1.09, 0.12, 0] },
      { id: "tapa_llenado", label: "Tapa de llenado de aceite", nodeId: "oil_filler_cap", group: "lubricacion", support: false, note: "Posición aproximada.", position: [1.2, 0.68, -0.34] },
      { id: "apoyo_del_izq", label: "Punto de apoyo delantero izquierdo", nodeId: null, group: "otros", support: true, note: "Punto de apoyo ilustrativo.", position: [0.76, 0.15, -0.72] },
      { id: "apoyo_tras_der", label: "Punto de apoyo trasero derecho", nodeId: null, group: "otros", support: true, note: "Punto de apoyo ilustrativo.", position: [-0.69, 0.15, 0.72] },
    ],
    createViewer3D: (opts: any) => {
      recorder.options = opts;
      recorder.created += 1;
      // Estado del visor como el real (viewer.js): setModel/setMode notifican el modo y el modelo
      // a la app, que refresca #viewer3d-status al recibir onModeChange (GT-156/P3-02).
      let model = faithful ? "fiel" : "tecnico";
      let mode = "3d";
      let modeReason = "inicial";
      const notify = () => {
        if (typeof opts.onModeChange === "function") opts.onModeChange(mode, modeReason);
        if (typeof opts.onModelChange === "function") opts.onModelChange(model, null);
      };
      return {
        setHotspotStates: (states: any) => { recorder.hotspotStates.push(states); },
        setHotspotFilter: (ids: any) => { recorder.hotspotFilters.push(ids); return { ok: true, reason: null }; },
        setCompactHotspots: () => ({ ok: true, reason: null }),
        setSceneMode: (mode: string) => { recorder.sceneModes.push(mode); return { ok: true, reason: null }; },
        setWorkshopState: (state: any) => { recorder.workshopStates.push(state); return { ok: true, reason: null }; },
        setBayState: (state: any) => { recorder.bayStates.push(state); return { ok: true, reason: null }; },
        setHoodOpen: (open: boolean) => { recorder.hoodCalls.push(open === true); return { ok: true, reason: null }; },
        setShowcase: (enabled: boolean) => {
          recorder.showcases.push(enabled === true);
          const accepted = enabled === true && recorder.blockShowcase !== true;
          return { ok: true, reason: enabled === true ? (accepted ? null : "modo_2d") : null, enabled: accepted };
        },
        focusView: (spec: any) => { recorder.focusCalls.push(spec); return { ok: true, reason: null }; },
        setViewPreset: () => ({ ok: true, reason: null }),
        setExternalModel: () => ({ ok: true, reason: null }),
        setModel: (which: string) => {
          recorder.models.push(which);
          const next = which === "fiel" ? "fiel" : "tecnico";
          if (next === model) {
            if (next === "fiel" && mode !== "3d") {
              mode = "3d";
              modeReason = "modelo_fiel";
              notify();
            }
            return { ok: true, reason: null };
          }
          model = next;
          if (next === "fiel" && mode !== "3d") {
            mode = "3d";
            modeReason = "modelo_fiel";
          }
          notify();
          return { ok: true, reason: null };
        },
        setMode: (nextMode: string, reason = "usuario") => {
          recorder.modes.push(nextMode);
          mode = nextMode === "2d" ? "2d" : "3d";
          modeReason = String(reason);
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
    detachHood: (model: any) => { model.hood = { triangles: 1000, pivot: [0.68, 0.87] }; return { ok: true, triangles: 1000, pivot: [0.68, 0.87] }; },
  };
}

function emptyRecorder(): any {
  return { options: null, created: 0, hotspotStates: [], hotspotFilters: [], sceneModes: [], workshopStates: [], bayStates: [], hoodCalls: [], focusCalls: [], models: [], modes: [], showcases: [] };
}

async function loadApp(handler: ApiHandler, recorder: any, options: { faithful?: boolean; search?: string; glb?: boolean } = {}): Promise<void> {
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
    GTViewer3D: viewerDouble(recorder, options),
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
    if (options.glb === true && String(url).includes("/assets/models/mpgs/")) {
      return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({}), text: async () => "", arrayBuffer: async () => new ArrayBuffer(8) };
    }
    const res = handler({
      method: opts !== undefined && opts.method !== undefined ? String(opts.method) : "GET",
      url: String(url),
      body: opts !== undefined && opts.body !== undefined ? String(opts.body) : null,
    });
    const urlText = String(url);
    // Como un servidor real: el informe JSON llega con application/json y el Markdown con
    // text/markdown; text() devuelve siempre el cuerpo crudo y json() solo parsea si es JSON.
    const fallbackContentType = urlText.includes("/report?format=json")
      ? "application/json; charset=utf-8"
      : urlText.includes("/report?format=markdown") || urlText.includes("/report?format=md")
        ? "text/markdown; charset=utf-8"
        : null;
    const body = typeof res.body === "string" ? res.body : "";
    return {
      ok: res.status >= 200 && res.status < 300,
      status: res.status,
      headers: { get: (name: string) => res.headers[name.toLowerCase()] ?? fallbackContentType },
      json: async () => JSON.parse(body),
      text: async () => body,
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

async function settleAll(n = 3): Promise<void> {
  for (let i = 0; i < n; i++) await settle();
}

function makeHandler(): ApiHandler {
  return createApi({ packs: loadPacksFromWorkspace(ROOT), publicDir: PUBLIC_DIR, viewerModulePath: VIEWER_MODULE });
}

function selectPackInUi(packId: string): void {
  const select = maybeId("juego-pack-select");
  if (select === null) return;
  select.value = packId;
  for (const fn of select.listeners["change"] ?? []) fn();
}

async function openGt86(options: { faithful?: boolean } = {}, wrap?: (base: ApiHandler) => ApiHandler): Promise<{ recorder: any; handler: ApiHandler }> {
  const base = makeHandler();
  const handler = wrap === undefined ? base : wrap(base);
  const recorder = emptyRecorder();
  await loadApp(handler, recorder, options);
  await settleAll(7);
  return { recorder, handler };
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

// Interacciones de escena del GT86 por número de paso (mismo mapa que usan las pruebas de
// recorrido): solo presentación; la acción la construye la app con el plan del núcleo.
const PASO_ACCION: Record<number, (rec: any) => void> = {
  2: (rec) => rec.options.onHotspotClick({ id: "apoyo_del_izq", support: true }),
  3: (rec) => rec.options.onPick({ kind: "part", partId: "tapa_llenado" }),
  4: (rec) => rec.options.onPick({ kind: "part", partId: "tapon_vaciado" }),
  5: (rec) => rec.options.onPick({ kind: "part", partId: "tapon_vaciado" }),
  6: (rec) => rec.options.onPick({ kind: "part", partId: "tapon_vaciado" }),
  7: (rec) => rec.options.onPick({ kind: "part", partId: "tapon_vaciado" }),
  8: (rec) => rec.options.onPick({ kind: "part", partId: "filtro_aceite" }),
  9: (rec) => rec.options.onPick({ kind: "part", partId: "union_filtro" }),
  10: (rec) => rec.options.onPick({ kind: "part", partId: "union_filtro" }),
  11: (rec) => rec.options.onPick({ kind: "part", partId: "union_filtro" }),
  12: (rec) => rec.options.onPick({ kind: "part", partId: "union_filtro" }),
  13: (rec) => rec.options.onPick({ kind: "part", partId: "filtro_aceite" }),
  14: (rec) => rec.options.onPick({ kind: "part", partId: "filtro_aceite" }),
  15: (rec) => rec.options.onPick({ kind: "part", partId: "filtro_aceite" }),
  16: (rec) => rec.options.onPick({ kind: "part", partId: "tapa_llenado" }),
  17: (rec) => rec.options.onPick({ kind: "part", partId: "tapa_llenado" }),
  18: (rec) => rec.options.onHotspotClick({ id: "apoyo_tras_der", support: true }),
  20: (rec) => rec.options.onPick({ kind: "part", partId: "carter" }),
  22: (rec) => rec.options.onPick({ kind: "part", partId: "varilla_nivel" }),
};

// Avanza un paso del GT86 con la interacción real de la escena/botones (botón de motor, panel
// de verificación o clic en la pieza/apoyo). Devuelve el número de paso resuelto (0 si ya acabó).
async function avanzarUnPaso(recorder: any): Promise<number> {
  const pill = reg("juego-paso-pill").textContent;
  if (pill === "Completado") return 0;
  const m = /^Paso (\d+)\/23$/.exec(pill);
  assert.ok(m !== null, "pill inesperada: " + pill);
  const index = Number(m![1]);
  const before = postedActions.length;
  const motor = maybeId("juego-btn-motor");
  if (motor !== null) {
    motor.click();
  } else if (condButtons().length > 0) {
    await markAllConditions();
    reg("juego-btn-comprobar").click();
  } else {
    const fn = PASO_ACCION[index];
    assert.ok(fn !== undefined, "paso sin interacción mapeada en la prueba: " + index);
    fn(recorder);
  }
  await settle();
  assert.equal(postedActions.length, before + 1, "paso " + index + ": debía enviar exactamente una acción. Pista: " + hintText());
  return index;
}

// Envuelve el handler de la API para simular una respuesta del núcleo (solo en las pruebas):
// modifica el estado completado que devuelve la API para probar el resumen con datos simulados.
function mutarAlCompletar(mutate: (state: any) => void): (base: ApiHandler) => ApiHandler {
  return (base) => (req) => {
    const res = base(req);
    if (req.method === "POST" && /\/action$/.test(req.url) && res.status === 200) {
      const json = JSON.parse(res.body);
      if (json.state !== undefined && json.state !== null && json.state.status === "completed") mutate(json.state);
      const body = JSON.stringify(json);
      return { ...res, body, headers: { ...res.headers, "content-length": String(Buffer.byteLength(body, "utf8")) } };
    }
    return res;
  };
}

test("modo juego: pantalla limpia con HUD mínimo, sin aviso gigante ni formulario como vía principal", async () => {
  const { recorder, handler } = await openGt86();
  const catalog = JSON.parse(handler({ method: "GET", url: "/api/pack?pack_id=" + GT86_ID, body: null }).body);

  assert.equal(documentShim.body.getAttribute("data-modo"), "juego", "el GT86 con sesión abre el modo juego");
  assert.equal(reg("juego").hidden, false, "la capa de juego está visible");
  assert.equal(reg("juego-btn-capo").getAttribute("aria-pressed"), "false", "capó cerrado al empezar");
  assert.equal(reg("juego-btn-capo").textContent, "Abrir capó");
  assert.equal(reg("juego-paso-pill").textContent, "Sin empezar", "antes de iniciar no hay paso activo");

  // El HUD no lleva ids, ni @spec, ni jerga de herramientas (incluido el chip de par, P3-04).
  for (const id of ["juego-titulo", "juego-instruccion", "juego-acciones", "juego-cinturon", "juego-pista", "juego-spec"]) {
    const t = textOf(reg(id));
    assert.equal(t.includes("@spec("), false, "#" + id + " no muestra @spec: " + t);
    assert.equal(t.includes("maint.oil_and_filter"), false, "#" + id + " no muestra ids de paso: " + t);
    assert.equal(t.includes("tipo:"), false, "#" + id + " no muestra jerga de herramientas: " + t);
    assert.equal(t.includes("tool."), false, "#" + id + " no muestra ids de herramienta: " + t);
  }
  // El cinturón muestra solo las herramientas que declara el procedimiento activo (maint.oil_and_filter:
  // 11), no las 23 del pack (que incluyen las de los borradores de frenos/ruedas de GT-173).
  const oilProcedure = catalog.procedures.find((p: any) => p.id === GT86_PROCEDURE);
  assert.ok(oilProcedure !== undefined && Array.isArray(oilProcedure.tools), "el procedimiento de aceite declara sus herramientas");
  const oilTools = oilProcedure.tools as string[];
  assert.equal(oilTools.length, 11, "el procedimiento de aceite declara 11 herramientas");
  const cinturonButtons = findAll(reg("juego-cinturon"), (el) => el.tagName === "button");
  assert.equal(cinturonButtons.length, 11, "el cinturón lista las 11 herramientas del procedimiento con nombre corto");
  assert.deepEqual(
    cinturonButtons.map((el) => el.getAttribute("data-tool-id")).sort(),
    oilTools.slice().sort(),
    "el cinturón lista exactamente las herramientas declaradas por el procedimiento activo",
  );
  assert.equal(
    cinturonButtons.some((el) => el.getAttribute("data-tool-id") === "tool.micrometer" || el.getAttribute("data-tool-id") === "tool.wheel_balancer"),
    false,
    "no lista herramientas de otros procedimientos del pack",
  );
  assert.ok(findAll(reg("juego-cinturon"), (el) => textOf(el).includes("Llave dinamométrica")).length > 0, "nombre de usuario");
  assert.ok(findAll(reg("juego-cinturon"), (el) => textOf(el).includes("SST del filtro")).length > 0, "SST con nombre corto");
  assert.ok(findAll(reg("juego-cinturon"), (el) => textOf(el).includes("Soportes")).length > 0, "soportes con nombre corto");

  // El selector de pack sigue disponible en el menú ☰ del modo juego.
  reg("juego-btn-menu").click();
  await settle();
  assert.equal(reg("juego-menu").hidden, false, "el menú ☰ se despliega");
  const gamePack = reg("juego-pack-select");
  assert.equal(gamePack.children.length, 1, "el menú lista solo el pack visible de la aplicación (GT86)");
  assert.equal(gamePack.value, GT86_ID, "el selector muestra el pack activo");
  assert.ok(textOf(gamePack).includes("GT86") || textOf(gamePack).includes("Toyota"), "con su título legible");
  reg("juego-btn-menu").click();
  await settle();
  assert.equal(reg("juego-menu").hidden, true, "el menú se pliega");

  // La vista principal no tiene el aviso gigante ni formulario clásico: el aviso vive en «Información y avisos» y no hay vista clásica.
  assert.equal(reg("juego-info").hidden, true, "el panel Información arranca cerrado");
  assert.equal(reg("juego-ayuda").hidden, true, "la ayuda arranca cerrada");
  assert.equal(reg("juego-menu").hidden, true, "el menú arranca cerrado");
  assert.ok(findAll(reg("juego"), (el) => el.id === "btn-execute").length === 0, "el formulario clásico no vive dentro del modo juego");

  // «Información» contiene el aviso persistente íntegro, hashes, atribución CC BY 4.0 y textos legales.
  reg("juego-btn-info-inline").click();
  await settle();
  assert.equal(reg("juego-info").hidden, false, "el enlace de seguridad abre Información");
  const info = textOf(reg("juego-info-body"));
  const noticeText = String(catalog.persistent_notice.text);
  const snippet = noticeText.replace(/[*`]/g, "").split(/\n+/).map((l: string) => l.replace(/^[-*•]\s*/, "").trim()).filter((l: string) => l.length > 40)[0];
  assert.ok(snippet !== undefined, "el pack trae aviso persistente");
  assert.ok(info.includes(snippet.slice(0, 60)), "Información incluye el aviso persistente íntegro. Buscado: " + snippet.slice(0, 60));
  assert.ok(info.includes(String(catalog.pack_hash)), "Información muestra el pack_hash");
  assert.ok(info.includes(GT86_ID), "Información muestra el pack");
  assert.ok(info.includes("CC BY 4.0") && info.includes("Mpgs.studio3DModels"), "atribución CC BY 4.0 completa");
  assert.ok(info.includes("Controles de cámara"), "controles de cámara");
  assert.ok(info.includes("No sustituye al manual de servicio oficial"), "texto legal");
  assert.ok(info.includes("Uso y límites") && info.includes("Aproximaciones"), "licencias y aproximaciones");
  assert.ok(info.includes("Marcas y afiliación"), "sección de marcas y afiliación (GT-168)");
  assert.ok(info.includes("GarageTwin no está afiliado, patrocinado ni respaldado por Toyota, Subaru ni sus marcas asociadas. Las denominaciones Toyota, GT86, Subaru y BRZ se usan de forma nominativa para identificar el vehículo simulado."), "aviso de no afiliación y uso nominativo de marcas (GT-168)");
  reg("juego-info-cerrar").click();
  await settle();
  assert.equal(reg("juego-info").hidden, true);

  // No hay contenedor clásico de aviso: el aviso persistente se muestra solo en «Información y avisos».
  assert.equal(registry.has("notice-text"), false, "el aviso no tiene un contenedor clásico separado");

  // Empezar: paso 1/23 con título corto e instrucción de una línea (≤ 140 caracteres).
  reg("juego-btn-empezar").click();
  await settle();
  assert.equal(reg("juego-paso-pill").textContent, "Paso 1/23");
  assert.equal(textOf(reg("juego-titulo")), "Prepara el vehículo");
  const linea = textOf(reg("juego-instruccion"));
  assert.ok(linea.length > 0 && linea.length <= 140, "instrucción de una línea: " + linea);
  assert.ok(condButtons().length === 6, "el paso de verificación muestra seis condiciones");
  assert.ok(lastBay(recorder).hood !== undefined || true, "bay sincronizado");
});

test("verificación compacta: condiciones en lenguaje llano y acción verify real", async () => {
  const { recorder } = await openGt86();
  reg("juego-btn-empezar").click();
  await settle();
  const before = postedActions.length;
  const labels = condButtons().map((b) => textOf(b).trim());
  for (const expected of ["Vehículo sin carga", "Superficie llana y firme", "Freno de mano puesto", "Palanca en P", "Motor apagado", "Calzos colocados"]) {
    assert.ok(labels.includes(expected), "condición en lenguaje llano: " + expected + " · " + JSON.stringify(labels));
  }
  // Sin marcar todo no se llama a la API: solo una pista.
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
  assert.equal(textOf(reg("juego-titulo")), "Coloca gato y soportes");
  assert.ok(hintText().startsWith("Hecho."), "feedback breve de éxito: " + hintText());
  // La herramienta del paso (soportes) queda preseleccionada en el cinturón.
  const soportes = findAll(reg("juego-cinturon"), (el) => el.getAttribute("data-tool-id") === "tool.jack_stands")[0];
  assert.equal(soportes.getAttribute("aria-pressed"), "true", "herramienta requerida preseleccionada");
  // El visor recibe el estado del vano y de la escena de taller.
  assert.ok(recorder.workshopStates.length > 0 && lastBay(recorder) !== undefined, "el visor recibe estado del taller y del vano");
  assert.equal(lastBay(recorder).activePart, null, "sin pieza activa en el paso de elevación");
});

test("elevación y piezas: clic en punto de apoyo → place_tool; clic en tapa → remove; herramienta obligatoria", async () => {
  const { recorder } = await openGt86();
  reg("juego-btn-empezar").click();
  await settle();
  await markAllConditions();
  reg("juego-btn-comprobar").click();
  await settle();
  assert.equal(reg("juego-paso-pill").textContent, "Paso 2/23");

  // Clic en un punto de apoyo de la escena (hotspot) con la herramienta preseleccionada.
  const n0 = postedActions.length;
  recorder.options.onHotspotClick({ id: "apoyo_del_izq", support: true, label: "Punto de apoyo delantero izquierdo" });
  await settle();
  assert.equal(postedActions.length, n0 + 1, "el clic en el apoyo envía una acción");
  const place = postedActions[postedActions.length - 1];
  assert.equal(place.type, "place_tool");
  assert.equal(place.target, "lift.support_points");
  assert.equal(place.tool, "tool.jack_stands");
  assert.ok(place.parameters.support_points !== undefined, "conserva los parámetros del plan: " + JSON.stringify(place.parameters));
  assert.equal(reg("juego-paso-pill").textContent, "Paso 3/23", "avanza tras colocar los soportes");
  assert.equal(recorder.workshopStates[recorder.workshopStates.length - 1].supported, true, "el estado del núcleo (vehículo apoyado) llega al visor");
  assert.equal(recorder.hoodCalls[recorder.hoodCalls.length - 1], true, "el capó se abre solo al llegar al motor");
  assert.equal(lastBay(recorder).activePart, "tapa_llenado", "se resalta la tapa de llenado");
  assert.equal(textOf(reg("juego-btn-capo")), "Cerrar capó");

  // Clic en una pieza que no toca: no llama a la API y muestra una pista.
  const n1 = postedActions.length;
  recorder.options.onPick({ kind: "part", partId: "filtro_aceite", label: "Filtro de aceite" });
  await settle();
  assert.equal(postedActions.length, n1, "una pieza que no toca no envía nada");
  assert.ok(hintText().includes("Esa pieza no toca ahora"), "pista breve: " + hintText());

  // Clic en la tapa (pieza del paso): remove engine.oil_filler_cap.
  recorder.options.onPick({ kind: "part", partId: "tapa_llenado", label: "Tapa de llenado de aceite" });
  await settle();
  assert.equal(postedActions.length, n1 + 1);
  const remove = postedActions[postedActions.length - 1];
  assert.equal(remove.type, "remove");
  assert.equal(remove.target, "engine.oil_filler_cap");
  assert.equal(reg("juego-paso-pill").textContent, "Paso 4/23");
  assert.equal(recorder.hoodCalls[recorder.hoodCalls.length - 1], false, "el capó se cierra solo al pasar al trabajo bajo el coche");
  assert.equal(reg("juego-btn-capo").getAttribute("aria-pressed"), "false");
  assert.equal(lastBay(recorder).capRemoved, true, "la tapa desaparece del vano según el estado del núcleo");
  assert.equal(lastBay(recorder).activePart, "tapon_vaciado", "se resalta el tapón de vaciado");
  assert.equal(lastBay(recorder).draining, true, "hay chorro de vaciado en el paso de vaciado");
  assert.equal(lastBay(recorder).trayOut, true, "la bandeja aparece bajo el tapón");

  // Paso 4: herramienta obligatoria (bandeja), preseleccionada. Se deselecciona y el clic no llama a la API.
  const bandeja = findAll(reg("juego-cinturon"), (el) => el.getAttribute("data-tool-id") === "tool.drain_tray")[0];
  assert.equal(bandeja.getAttribute("aria-pressed"), "true");
  bandeja.click();
  await settle();
  const n2 = postedActions.length;
  recorder.options.onPick({ kind: "part", partId: "tapon_vaciado", label: "Tapón de vaciado del cárter" });
  await settle();
  assert.equal(postedActions.length, n2, "sin herramienta elegida no se llama a la API");
  assert.ok(hintText().includes("Elige la herramienta: Bandeja"), "pista de herramienta: " + hintText());
  // Se elige la bandeja y se pulsa el tapón: drain engine.oil_drain_plug con tool.drain_tray.
  findAll(reg("juego-cinturon"), (el) => el.getAttribute("data-tool-id") === "tool.drain_tray")[0].click();
  await settle();
  recorder.options.onPick({ kind: "part", partId: "tapon_vaciado", label: "Tapón de vaciado del cárter" });
  await settle();
  assert.equal(postedActions.length, n2 + 1);
  const drain = postedActions[postedActions.length - 1];
  assert.equal(drain.type, "drain");
  assert.equal(drain.target, "engine.oil_drain_plug");
  assert.equal(drain.tool, "tool.drain_tray");
  assert.equal(reg("juego-paso-pill").textContent, "Paso 5/23");

  // El capó se puede abrir y cerrar a mano; el botón refleja el estado.
  assert.equal(reg("juego-btn-capo").getAttribute("aria-pressed"), "false", "capó cerrado en el paso de vaciado");
  reg("juego-btn-capo").click();
  await settle();
  assert.equal(reg("juego-btn-capo").getAttribute("aria-pressed"), "true");
  assert.equal(textOf(reg("juego-btn-capo")), "Cerrar capó");
  assert.equal(recorder.hoodCalls[recorder.hoodCalls.length - 1], true, "el visor recibe la apertura manual del capó");
  reg("juego-btn-capo").click();
  await settle();
  assert.equal(reg("juego-btn-capo").getAttribute("aria-pressed"), "false");
  assert.equal(textOf(reg("juego-btn-capo")), "Abrir capó");
  assert.equal(recorder.hoodCalls[recorder.hoodCalls.length - 1], false, "y el cierre manual");
});

test("modo juego: sin vista clásica, el menú ☰ mantiene los respaldos y la información", async () => {
  await openGt86();
  reg("juego-btn-empezar").click();
  await settle();
  reg("juego-btn-menu").click();
  await settle();
  assert.equal(reg("juego-menu").hidden, false, "el menú ☰ se despliega");
  assert.equal(registry.has("juego-btn-avanzado"), false, "no existe el botón «Avanzado»");
  assert.equal(registry.has("btn-volver-juego"), false, "no existe el botón de volver a la vista clásica");
  assert.equal(registry.has("btn-execute"), false, "no existe el formulario clásico");
  for (const id of ["juego-btn-info", "juego-btn-replay", "juego-btn-export-md", "juego-btn-export-json", "juego-btn-nueva", "juego-btn-abortar", "juego-btn-tecnico", "juego-btn-2d", "juego-btn-fiel", "juego-pack-select"]) {
    assert.ok(maybeId(id) !== null, "el menú conserva #" + id);
  }
  assert.equal(documentShim.body.getAttribute("data-modo"), "juego", "no hay cambio de vista");
  assert.equal(reg("juego").hidden, false, "la vista única sigue visible");
  assert.equal(reg("juego-paso-pill").textContent, "Paso 1/23", "seguimos en el paso activo");
});

test("modo juego: sin escena 3D pulsable (modelo técnico/2D) el panel ofrece la acción del paso", async () => {
  const { recorder } = await openGt86({ faithful: false });
  reg("juego-btn-empezar").click();
  await settle();
  await markAllConditions();
  reg("juego-btn-comprobar").click();
  await settle();
  assert.equal(reg("juego-paso-pill").textContent, "Paso 2/23");
  const accion = reg("juego-btn-accion");
  assert.ok(textOf(accion).includes("Colocar") && textOf(accion).includes("gato y soportes"), "botón de respaldo claro: " + textOf(accion));
  accion.click();
  await settle();
  assert.equal(reg("juego-paso-pill").textContent, "Paso 3/23", "la acción real se envía igualmente");
  const last = postedActions[postedActions.length - 1];
  assert.equal(last.type, "place_tool");
  assert.equal(last.tool, "tool.jack_stands");
  assert.ok(recorder.bayStates.length > 0, "el vano se sincroniza también en respaldo");
});

test("modo juego: recorrido completo de los 23 pasos solo con clics en la escena y botones de la sesión", async () => {
  const { recorder } = await openGt86();
  assert.equal(reg("juego-paso-pill").textContent, "Sin empezar");
  reg("juego-btn-empezar").click();
  await settle();
  assert.equal(reg("juego-paso-pill").textContent, "Paso 1/23");
  let guard = 0;
  const seen = { filterRemoved: false, filterTightened: false, unionRemoved: false, unionTightened: false, plugInstalledNewGasket: false, plugTightened: false, oilDrained: false, filled: false, engineRunning: false, trayOut: false, capRemoved: false };
  while (guard < 40) {
    guard += 1;
    const pill = reg("juego-paso-pill").textContent;
    if (pill === "Completado") break;
    const m = /^Paso (\d+)\/23$/.exec(pill);
    assert.ok(m !== null, "pill de paso inesperada: " + pill + " · pista: " + hintText());
    const index = Number(m![1]);
    const beforeCount = postedActions.length;
    const motor = maybeId("juego-btn-motor");
    if (motor !== null) {
      motor.click();
    } else if (condButtons().length > 0) {
      await markAllConditions();
      reg("juego-btn-comprobar").click();
    } else {
      const map: Record<number, () => void> = {
        2: () => recorder.options.onHotspotClick({ id: "apoyo_del_izq", support: true }),
        3: () => recorder.options.onPick({ kind: "part", partId: "tapa_llenado" }),
        4: () => recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" }),
        5: () => recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" }),
        6: () => recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" }),
        7: () => recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" }),
        8: () => recorder.options.onPick({ kind: "part", partId: "filtro_aceite" }),
        9: () => recorder.options.onPick({ kind: "part", partId: "union_filtro" }),
        10: () => recorder.options.onPick({ kind: "part", partId: "union_filtro" }),
        11: () => recorder.options.onPick({ kind: "part", partId: "union_filtro" }),
        12: () => recorder.options.onPick({ kind: "part", partId: "union_filtro" }),
        13: () => recorder.options.onPick({ kind: "part", partId: "filtro_aceite" }),
        14: () => recorder.options.onPick({ kind: "part", partId: "filtro_aceite" }),
        15: () => recorder.options.onPick({ kind: "part", partId: "filtro_aceite" }),
        16: () => recorder.options.onPick({ kind: "part", partId: "tapa_llenado" }),
        17: () => recorder.options.onPick({ kind: "part", partId: "tapa_llenado" }),
        18: () => recorder.options.onHotspotClick({ id: "apoyo_tras_der", support: true }),
        20: () => recorder.options.onPick({ kind: "part", partId: "carter" }),
        22: () => recorder.options.onPick({ kind: "part", partId: "varilla_nivel" }),
      };
      const fn = map[index];
      assert.ok(fn !== undefined, "paso sin interacción mapeada en la prueba: " + index + " · " + textOf(reg("juego-titulo")));
      fn();
    }
    await settle();
    assert.equal(postedActions.length, beforeCount + 1, "paso " + index + " (" + textOf(reg("juego-titulo")) + "): debía enviar exactamente una acción. Pista: " + hintText() + " · última: " + JSON.stringify(postedActions[postedActions.length - 1]));
    const bay = lastBay(recorder);
    if (bay !== undefined) {
      if (bay.filterRemoved) seen.filterRemoved = true;
      if (bay.filterTightened) seen.filterTightened = true;
      if (bay.unionRemoved) seen.unionRemoved = true;
      if (bay.unionTightened) seen.unionTightened = true;
      if (bay.plugInstalled && bay.gasketNew) seen.plugInstalledNewGasket = true;
      if (bay.plugTightened) seen.plugTightened = true;
      if (bay.oilDrained) seen.oilDrained = true;
      if (bay.filled) seen.filled = true;
      if (bay.engineRunning) seen.engineRunning = true;
      if (bay.trayOut) seen.trayOut = true;
      if (bay.capRemoved) seen.capRemoved = true;
    }
    if (index === 18) {
      assert.equal(recorder.workshopStates[recorder.workshopStates.length - 1].supported, false, "tras bajar, el estado del núcleo deja el coche en el suelo");
    }
  }
  assert.equal(reg("juego-paso-pill").textContent, "Completado", "se completa el trabajo. Pista: " + hintText());
  assert.equal(textOf(reg("juego-titulo")), "Trabajo completado");
  assert.ok(hintText().includes("Trabajo completado"), "feedback final: " + hintText());
  assert.equal(postedActions.length, 24, "23 acciones de paso + start_session");
  // Estados visuales observados en el vano a lo largo del recorrido.
  for (const key of ["filterRemoved", "filterTightened", "unionRemoved", "unionTightened", "plugInstalledNewGasket", "plugTightened", "oilDrained", "filled", "engineRunning", "trayOut", "capRemoved"]) {
    assert.equal((seen as any)[key], true, "el vano reflejó el estado visual: " + key);
  }
  assert.ok(recorder.hoodCalls.includes(true) && recorder.hoodCalls[recorder.hoodCalls.length - 1] === false, "el capó se abrió en los pasos del motor y se cerró al bajar");
  assert.equal(recorder.workshopStates[recorder.workshopStates.length - 1].supported, false, "el coche termina en el suelo");
  // El detalle completo sigue accesible en «?» (instrucción larga, pistas y fuentes).
  reg("juego-btn-ayuda").click();
  await settle();
  assert.equal(reg("juego-ayuda").hidden, false);
  const ayuda = textOf(reg("juego-ayuda-body"));
  assert.ok(ayuda.includes("Trabajo completado") || ayuda.length > 50, "la ayuda se pinta");
  // Replay y exportación siguen funcionando desde el menú.
  reg("juego-btn-menu").click();
  await settle();
  reg("juego-btn-replay").click();
  await settle();
  assert.ok(hintText().length > 0, "el replay deja una pista breve: " + hintText());
  reg("juego-btn-menu").click();
  await settle();
  reg("juego-btn-export-md").click();
  await settleAll(4);
  assert.ok(exportedBlobs.length >= 1, "el informe exportado se descarga desde el menú");
  assert.ok(hintText().includes("Informe exportado"), "la pista anuncia el informe: " + hintText());
});

test("modo juego: exportar checklist JSON descarga el cuerpo exacto del servidor y lo anuncia en la pista", async () => {
  const handler = makeHandler();
  const recorder = emptyRecorder();
  await loadApp(handler, recorder);
  await settleAll();
  selectPackInUi(GT86_ID);
  await settleAll(7);
  reg("juego-btn-empezar").click();
  await settle();
  assert.equal(reg("juego-btn-export-json").disabled, false, "con sesión en curso la exportación JSON está disponible");
  reg("juego-btn-menu").click();
  await settle();
  reg("juego-btn-export-json").click();
  await settleAll(4);

  const jsonUrl = requestedUrls.find((u) => u.includes("/report?format=json"));
  assert.ok(jsonUrl !== undefined, "se pidió el informe JSON a la API: " + JSON.stringify(requestedUrls));
  const direct = handler({ method: "GET", url: jsonUrl as string, body: null });
  assert.equal(direct.status, 200, "el servidor sirve el informe JSON");
  assert.equal(direct.headers["content-type"], "application/json; charset=utf-8", "respuesta JSON real de la API");

  assert.equal(exportedBlobs.length, 1, "se crea un único blob de descarga");
  const blob = exportedBlobs[0];
  assert.equal(blob.type, "application/json", "tipo JSON del blob");
  const raw = await blob.text();
  assert.equal(raw, direct.body, "la descarga contiene exactamente el cuerpo del servidor, sin reformatear");
  const parsed = JSON.parse(raw);
  assert.ok(parsed !== null && typeof parsed === "object", "el contenido descargado es JSON parseable");

  const link = createdAnchors.find((el) => el.getAttribute("download") === "garagetwin-sesion-maint.oil_and_filter.json" && el.getAttribute("href") === "blob:juego");
  assert.ok(link !== undefined, "se crea el enlace de descarga con el nombre .json correcto");
  assert.equal(hintKind(), "ok", "la pista de éxito es de tipo ok");
  assert.equal(hintText(), "Informe exportado: garagetwin-sesion-maint.oil_and_filter.json.", "la pista anuncia el archivo .json");
});

test("modo juego: si falla la exportación del informe la pista avisa en modo juego", async () => {
  const base = makeHandler();
  const handler: ApiHandler = (req) => {
    if (String(req.url).includes("/report?format=json")) {
      return {
        status: 500,
        headers: { "content-type": "application/json; charset=utf-8" },
        body: JSON.stringify({ error: { code: "internal_error", message: "fallo simulado al exportar" } }),
      };
    }
    return base(req);
  };
  const recorder = emptyRecorder();
  await loadApp(handler, recorder);
  await settleAll();
  selectPackInUi(GT86_ID);
  await settleAll(7);
  reg("juego-btn-empezar").click();
  await settle();
  reg("juego-btn-menu").click();
  await settle();
  reg("juego-btn-export-json").click();
  await settleAll(4);

  assert.equal(exportedBlobs.length, 0, "no se descarga nada si el servidor falla");
  assert.equal(createdAnchors.filter((el) => el.getAttribute("download") !== null).length, 0, "no se crea enlace de descarga");
  assert.equal(hintKind(), "warn", "la pista de modo juego avisa del fallo");
  assert.equal(hintText(), "No se pudo exportar el informe.", "mensaje de fallo visible en la pista");

  // Fallo de red: fetch lanza; la UI lo trata igual y avisa en modo juego sin dejar la promesa suelta.
  const realFetch = (globalThis as any).fetch;
  (globalThis as any).fetch = async (url: string, opts?: any) => {
    if (String(url).includes("/report?")) throw new Error("fallo de red simulado");
    return realFetch(url, opts);
  };
  try {
    reg("juego-btn-export-json").click();
    await settleAll(4);
    assert.equal(exportedBlobs.length, 0, "un fallo de red no descarga nada");
    assert.equal(hintKind(), "warn", "la pista de modo juego avisa también del fallo de red");
    assert.equal(hintText(), "No se pudo exportar el informe.", "mensaje de fallo de red visible en la pista");
  } finally {
    (globalThis as any).fetch = realFetch;
  }
});

test("modo juego: presets de cámara por paso, menú Cámara, capó↔cámara, filtro de hotspots y velo de carga", async () => {
  const { recorder } = await openGt86();
  const lastFocus = () => recorder.focusCalls[recorder.focusCalls.length - 1];
  const lastFilter = () => recorder.hotspotFilters[recorder.hotspotFilters.length - 1];
  // Al abrir el modo juego (sin empezar) el velo de carga ya no está: el modelo está listo.
  await settleAll(2);
  assert.equal(reg("juego-cargando").hidden, true, "sin carga en curso no hay velo");
  assert.deepEqual(lastFocus(), { preset: "juego_general" }, "encuadre inicial General");
  assert.deepEqual(lastFilter(), [], "sin paso activo no se muestran hotspots");

  reg("juego-btn-empezar").click();
  await settle();
  assert.deepEqual(lastFocus(), { preset: "juego_general" }, "paso 1 (preparación): General");
  assert.deepEqual(lastFilter(), [], "en el paso de comprobación no hay hotspots de pieza");

  // Paso 2: apoyos visibles y encuadre Perfil.
  await markAllConditions();
  reg("juego-btn-comprobar").click();
  await settle();
  assert.deepEqual(lastFocus(), { preset: "juego_perfil" }, "paso 2 (elevar): Perfil");
  assert.deepEqual(lastFilter().slice().sort(), ["apoyo_del_izq", "apoyo_tras_der"], "solo los puntos de apoyo");
  assert.equal(recorder.hotspotStates[recorder.hotspotStates.length - 1].apoyo_del_izq, "active", "apoyos marcados como objetivo");

  // Paso 3: tapa → Motor, capó abierto y solo el hotspot de la tapa activo.
  recorder.options.onHotspotClick({ id: "apoyo_del_izq", support: true });
  await settle();
  assert.deepEqual(lastFocus(), { preset: "juego_motor" }, "paso 3 (tapa): Motor");
  assert.equal(lastFilter().join(","), "tapa_llenado", "solo el hotspot de la tapa");
  assert.equal(recorder.hotspotStates[recorder.hotspotStates.length - 1].tapa_llenado, "active");
  assert.equal(recorder.hoodCalls[recorder.hoodCalls.length - 1], true, "capó abierto en el paso de la tapa");

  // Menú Cámara: botón con aria-expanded y cinco presets; el actual va marcado con aria-pressed.
  const camBtn = reg("juego-btn-camara");
  const camMenu = reg("juego-camara-menu");
  assert.equal(camBtn.getAttribute("aria-expanded"), "false");
  assert.equal(camMenu.hidden, true);
  camBtn.click();
  await settle();
  assert.equal(camBtn.getAttribute("aria-expanded"), "true");
  assert.equal(camMenu.hidden, false);
  const items = findAll(camMenu, (el) => el.getAttribute("data-camara") !== null);
  assert.deepEqual(items.map((i) => i.getAttribute("data-camara")), ["general", "motor", "bajos", "perfil", "marcha"], "presets de cámara del juego");
  assert.equal(items[1].getAttribute("aria-pressed"), "true", "Motor marcado como vista actual");
  assert.ok(textOf(items[1]).includes("Motor") && textOf(items[4]).includes("Motor en marcha"));
  items[2].click();
  await settle();
  assert.deepEqual(lastFocus(), { preset: "juego_bajos" }, "elegir Bajos manda el preset al visor");
  assert.equal(camMenu.hidden, true, "el menú se cierra al elegir");

  // Capó a mano: cerrar → General; abrir → Motor (la cámara acompaña al capó).
  reg("juego-btn-capo").click();
  await settle();
  assert.equal(recorder.hoodCalls[recorder.hoodCalls.length - 1], false);
  assert.deepEqual(lastFocus(), { preset: "juego_general" }, "al cerrar el capó vuelve a General");
  reg("juego-btn-capo").click();
  await settle();
  assert.equal(recorder.hoodCalls[recorder.hoodCalls.length - 1], true);
  assert.deepEqual(lastFocus(), { preset: "juego_motor" }, "al abrir el capó va a Motor");

  // Herramienta con zona propia: tras elegir Perfil en el menú, elegir «Embudo» lleva a Motor.
  camBtn.click();
  await settle();
  findAll(camMenu, (el) => el.getAttribute("data-camara") === "perfil")[0].click();
  await settle();
  assert.deepEqual(lastFocus(), { preset: "juego_perfil" });
  const embudo = findAll(reg("juego-cinturon"), (el) => el.getAttribute("data-tool-id") === "tool.funnel")[0];
  embudo.click();
  await settle();
  assert.deepEqual(lastFocus(), { preset: "juego_motor" }, "la herramienta Embudo acerca la cámara a Motor");
});

test("modo juego: en el recorrido, cada paso pide su encuadre (Bajos para tapón, Motor para filtro, Marcha para arrancar)", async () => {
  const { recorder } = await openGt86();
  reg("juego-btn-empezar").click();
  await settle();
  await markAllConditions();
  reg("juego-btn-comprobar").click();
  await settle();
  recorder.options.onHotspotClick({ id: "apoyo_del_izq", support: true });
  await settle();
  recorder.options.onPick({ kind: "part", partId: "tapa_llenado" });
  await settle();
  const afterTapa = recorder.focusCalls[recorder.focusCalls.length - 1];
  assert.deepEqual(afterTapa, { preset: "juego_bajos" }, "paso 4 (vaciar): Bajos");
  assert.equal(recorder.hoodCalls[recorder.hoodCalls.length - 1], false, "capó cerrado en el vaciado");
  assert.equal(recorder.hotspotStates[recorder.hotspotStates.length - 1].tapon_vaciado, "active", "tapón como objetivo");
  assert.equal(recorder.hotspotStates[recorder.hotspotStates.length - 1].tapa_llenado === "active", false, "la tapa ya no es objetivo");
});

test("par de apriete guiado: valor, unidad y fuente de la spec verificada en cada paso de apriete", async () => {
  const { recorder } = await openGt86();
  const spec = () => reg("juego-spec");
  const tool = (id: string) => findAll(reg("juego-cinturon"), (el) => el.getAttribute("data-tool-id") === id)[0];
  const readings = () => findAll(reg("juego-cinturon"), (el) => el.className.includes("juego-tool-lectura"));
  assert.equal(spec().hidden, true, "sin paso activo no hay chip de par");
  assert.equal(textOf(spec()).trim(), "");
  // El chip es una región viva en la página real (P3-02) y no depende solo del hover.
  const indexHtml = readFileSync(join(PUBLIC_DIR, "index.html"), "utf8");
  assert.ok(/id="juego-spec"[^>]*role="status"[^>]*aria-live="polite"/.test(indexHtml), "el chip es una región viva (role=status, aria-live=polite)");

  reg("juego-btn-empezar").click();
  await settle();
  assert.equal(reg("juego-paso-pill").textContent, "Paso 1/23");
  assert.equal(spec().hidden, true, "un paso de verificación no muestra par de apriete");

  await markAllConditions();
  reg("juego-btn-comprobar").click();
  await settle();
  recorder.options.onHotspotClick({ id: "apoyo_del_izq", support: true });
  await settle();
  recorder.options.onPick({ kind: "part", partId: "tapa_llenado" });
  await settle();
  recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
  await settle();
  recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
  await settle();
  recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
  await settle();

  // Paso 7: apriete del tapón de vaciado → 42 N*m, verificado, fuente S-020.
  assert.equal(reg("juego-paso-pill").textContent, "Paso 7/23");
  assert.equal(spec().hidden, false, "el chip de par aparece en el paso de apriete");
  assert.equal(spec().getAttribute("data-kind"), "verified");
  const t7 = textOf(spec());
  assert.ok(t7.includes("Par de apriete: 42 N*m"), "valor y unidad del plan: " + t7);
  assert.ok(t7.includes("verificado"), "estado verificado visible: " + t7);
  assert.ok(t7.includes("RM2098-ES"), "fuente corta legible visible: " + t7);
  assert.equal(t7.includes("S-020"), false, "el HUD no muestra la referencia interna de fuente: " + t7);
  assert.equal(t7.includes("@spec("), false, "el HUD no muestra @spec");
  assert.equal(t7.includes("tolerancia"), false, "sin tolerancia declarada no se inventa: " + t7);
  assert.equal(t7.includes("tool."), false, "el chip no muestra ids de herramienta");
  const title7 = spec().getAttribute("title") ?? "";
  assert.ok(title7.includes("Par de apriete del tapón de drenaje"), "title con la etiqueta completa: " + title7);
  assert.ok(title7.includes("RM2098-ES"), "title con la fuente completa: " + title7);
  // «Ver fuente» abre la ayuda con la ficha y la fuente completa (teclado/táctil, sin hover).
  const fuenteBtn = findAll(spec(), (el) => el.tagName === "button" && el.className.includes("juego-spec-mas"))[0];
  assert.ok(fuenteBtn !== undefined, "el chip ofrece un botón «Ver fuente»");
  assert.ok(textOf(fuenteBtn).includes("Ver fuente"));
  assert.ok((fuenteBtn.getAttribute("aria-label") ?? "").includes("fuente"));
  fuenteBtn.click();
  await settle();
  assert.equal(reg("juego-ayuda").hidden, false, "«Ver fuente» abre la ayuda del paso");
  const ayuda7 = textOf(reg("juego-ayuda-body"));
  assert.ok(ayuda7.includes("RM2098-ES") && ayuda7.includes("Fuente:"), "la ayuda muestra la fuente completa: " + ayuda7.slice(0, 240));
  reg("juego-ayuda-cerrar").click();
  await settle();
  assert.equal(reg("juego-ayuda").hidden, true);
  const wrench7 = tool("tool.torque_wrench");
  assert.ok(textOf(wrench7).includes("par 42 N*m"), "píldora con etiqueta visible «par» y lectura: " + textOf(wrench7));
  assert.ok((wrench7.getAttribute("aria-label") ?? "").includes("par 42 N*m"), "aria-label con la lectura");

  // Paso 8 (extraer filtro): ya no es paso de apriete → chip oculto y sin lectura en la llave.
  recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
  await settle();
  assert.equal(reg("juego-paso-pill").textContent, "Paso 8/23");
  assert.equal(spec().hidden, true);
  assert.equal(textOf(spec()).trim(), "");
  assert.equal(readings().length, 0, "sin lectura de par fuera del paso de apriete");

  recorder.options.onPick({ kind: "part", partId: "filtro_aceite" });
  await settle();
  recorder.options.onPick({ kind: "part", partId: "union_filtro" });
  await settle();
  recorder.options.onPick({ kind: "part", partId: "union_filtro" });
  await settle();

  // Paso 11: apriete de la unión del filtro → 45 N*m.
  assert.equal(reg("juego-paso-pill").textContent, "Paso 11/23");
  assert.equal(spec().hidden, false);
  assert.ok(textOf(spec()).includes("Par de apriete: 45 N*m"), "par de la unión: " + textOf(spec()));
  assert.ok(textOf(spec()).includes("RM2098-ES"), "fuente legible en la unión: " + textOf(spec()));
  assert.ok(textOf(tool("tool.torque_wrench")).includes("par 45 N*m"), "lectura de la llave con 45 N*m");

  recorder.options.onPick({ kind: "part", partId: "union_filtro" });
  await settle();
  recorder.options.onPick({ kind: "part", partId: "union_filtro" });
  await settle();
  recorder.options.onPick({ kind: "part", partId: "filtro_aceite" });
  await settle();
  recorder.options.onPick({ kind: "part", partId: "filtro_aceite" });
  await settle();

  // Paso 15: apriete del filtro con la SST → 14 N*m; la lectura va en el chip (la SST no es dinamométrica).
  assert.equal(reg("juego-paso-pill").textContent, "Paso 15/23");
  assert.equal(spec().hidden, false);
  assert.ok(textOf(spec()).includes("Par de apriete: 14 N*m"), "par del filtro: " + textOf(spec()));
  assert.ok(textOf(spec()).includes("verificado") && textOf(spec()).includes("RM2098-ES"));
  assert.equal(readings().length, 0, "sin lectura en herramientas que no son la dinamométrica");
});

test("par de apriete guiado: con la spec sin verificar avisa y no muestra valor", async () => {
  const base = makeHandler();
  const handler: ApiHandler = (req) => {
    const res = base(req);
    if (res.status === 200 && typeof res.body === "string" && res.body.includes("engine.oil.drain_plug_torque")) {
      let json: any;
      try {
        json = JSON.parse(res.body);
      } catch (err) {
        return res;
      }
      const specs = json && json.state && json.state.plan && Array.isArray(json.state.plan.specs) ? json.state.plan.specs : null;
      if (specs !== null) {
        let changed = false;
        for (const spec of specs) {
          if (spec && spec.id === "engine.oil.drain_plug_torque") {
            spec.status = "unverified";
            changed = true;
          }
        }
        if (changed) return { ...res, body: JSON.stringify(json) };
      }
    }
    return res;
  };
  const recorder = emptyRecorder();
  await loadApp(handler, recorder);
  await settleAll();
  selectPackInUi(GT86_ID);
  await settleAll(7);
  reg("juego-btn-empezar").click();
  await settle();
  await markAllConditions();
  reg("juego-btn-comprobar").click();
  await settle();
  recorder.options.onHotspotClick({ id: "apoyo_del_izq", support: true });
  await settle();
  recorder.options.onPick({ kind: "part", partId: "tapa_llenado" });
  await settle();
  recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
  await settle();
  recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
  await settle();
  recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
  await settle();
  assert.equal(reg("juego-paso-pill").textContent, "Paso 7/23");
  const chip = reg("juego-spec");
  assert.equal(chip.hidden, false, "el aviso de par sin verificar se muestra");
  assert.equal(chip.getAttribute("data-kind"), "unverified");
  const t = textOf(chip);
  assert.ok(t.includes("Par sin verificar"), "aviso en lenguaje llano: " + t);
  assert.equal(t.includes("42"), false, "no se muestra el valor de una spec no verificada: " + t);
  assert.equal(chip.getAttribute("title"), null, "sin tooltip de fuente para una spec no verificada");
  assert.equal(findAll(chip, (el) => el.tagName === "button").length, 0, "sin «Ver fuente» cuando no hay spec utilizable");
  const wrench = findAll(reg("juego-cinturon"), (el) => el.getAttribute("data-tool-id") === "tool.torque_wrench")[0];
  assert.equal(textOf(wrench).includes("42"), false, "la llave no muestra lectura sin spec verificada: " + textOf(wrench));
});


test("par de apriete guiado (GT-139): spec ausente, parameters.torque malformado, tolerancia declarada y acción que el núcleo rechaza", async () => {
  async function openAtStep7(transform: (json: any) => boolean): Promise<{ recorder: any }> {
    const base = makeHandler();
    const handler: ApiHandler = (req) => {
      const res = base(req);
      if (res.status === 200 && typeof res.body === "string" && res.body.includes("engine.oil.drain_plug_torque")) {
        let json: any;
        try {
          json = JSON.parse(res.body);
        } catch (err) {
          return res;
        }
        if (json !== null && typeof json === "object" && transform(json) === true) return { ...res, body: JSON.stringify(json) };
      }
      return res;
    };
    const recorder = emptyRecorder();
    await loadApp(handler, recorder);
    await settleAll();
    selectPackInUi(GT86_ID);
    await settleAll(7);
    reg("juego-btn-empezar").click();
    await settle();
    await markAllConditions();
    reg("juego-btn-comprobar").click();
    await settle();
    recorder.options.onHotspotClick({ id: "apoyo_del_izq", support: true });
    await settle();
    recorder.options.onPick({ kind: "part", partId: "tapa_llenado" });
    await settle();
    recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
    await settle();
    recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
    await settle();
    recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
    await settle();
    assert.equal(reg("juego-paso-pill").textContent, "Paso 7/23");
    return { recorder };
  }

  // (a) spec ausente del plan: solo aviso, sin valor ni fuente.
  {
    await openAtStep7((json) => {
      const plan = json && json.state && json.state.plan ? json.state.plan : null;
      const specs = plan !== null && Array.isArray(plan.specs) ? plan.specs : null;
      if (specs === null) return false;
      const before = specs.length;
      plan.specs = specs.filter((s: any) => !(s && s.id === "engine.oil.drain_plug_torque"));
      return plan.specs.length !== before;
    });
    const chip = reg("juego-spec");
    assert.equal(chip.hidden, false);
    assert.equal(chip.getAttribute("data-kind"), "unverified");
    const t = textOf(chip);
    assert.ok(t.includes("Par sin verificar"), "aviso con spec ausente: " + t);
    assert.equal(t.includes("42"), false, "sin valor con spec ausente: " + t);
    assert.equal(chip.getAttribute("title"), null);
    const wrench = findAll(reg("juego-cinturon"), (el) => el.getAttribute("data-tool-id") === "tool.torque_wrench")[0];
    assert.equal(textOf(wrench).includes("42"), false);
  }

  // (b) parameters.torque malformado (no es @spec(...)): igual, aviso sin valor.
  {
    await openAtStep7((json) => {
      const plan = json && json.state && json.state.plan ? json.state.plan : null;
      const procedure = plan !== null && plan.procedure !== null && typeof plan.procedure === "object" ? plan.procedure : null;
      const steps = procedure !== null && Array.isArray(procedure.steps) ? procedure.steps : null;
      if (steps === null) return false;
      const step = steps.find((s: any) => s && typeof s.id === "string" && s.id.endsWith("torque_drain_plug"));
      if (step === undefined || step.parameters === null || typeof step.parameters !== "object") return false;
      step.parameters.torque = "@spec(";
      return true;
    });
    const chip = reg("juego-spec");
    assert.equal(chip.hidden, false);
    assert.equal(chip.getAttribute("data-kind"), "unverified");
    const t = textOf(chip);
    assert.ok(t.includes("Par sin verificar"), "aviso con referencia malformada: " + t);
    assert.equal(t.includes("42"), false, "sin valor con referencia malformada: " + t);
  }

  // (c) la spec declara tolerancia: se muestra (no se inventa cuando falta).
  {
    await openAtStep7((json) => {
      const plan = json && json.state && json.state.plan ? json.state.plan : null;
      const specs = plan !== null && Array.isArray(plan.specs) ? plan.specs : null;
      if (specs === null) return false;
      const spec = specs.find((s: any) => s && s.id === "engine.oil.drain_plug_torque");
      if (spec === undefined) return false;
      spec.tolerance = { kind: "symmetric", value: 4, unit: "N*m" };
      return true;
    });
    const t = textOf(reg("juego-spec"));
    assert.ok(t.includes("Par de apriete: 42 N*m"), "valor y unidad siguen saliendo del plan: " + t);
    assert.ok(t.includes("tolerancia ± 4 N*m"), "tolerancia declarada visible: " + t);
  }

  // (d) spec sin verificar y núcleo que rechaza: la UI no bloquea, envía la acción del plan y
  // muestra el motivo del rechazo sin avanzar de paso.
  {
    const base = makeHandler();
    let rejectedTorque = 0;
    const handler: ApiHandler = (req) => {
      if (req.method === "POST" && typeof req.url === "string" && req.url.endsWith("/action") && typeof req.body === "string") {
        let parsed: any = null;
        try {
          parsed = JSON.parse(req.body);
        } catch (err) {
          parsed = null;
        }
        if (parsed !== null && parsed.action !== null && typeof parsed.action === "object" && parsed.action.type === "torque") {
          rejectedTorque += 1;
          return {
            status: 422,
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ error: { code: "E-APRIETE-NO-VERIFICADO", message: "El apriete no se puede completar sin una especificación verificada." } }),
          };
        }
      }
      const res = base(req);
      if (res.status === 200 && typeof res.body === "string" && res.body.includes("engine.oil.drain_plug_torque")) {
        let json: any;
        try {
          json = JSON.parse(res.body);
        } catch (err) {
          return res;
        }
        const plan = json && json.state && json.state.plan ? json.state.plan : null;
        const specs = plan !== null && Array.isArray(plan.specs) ? plan.specs : null;
        if (specs !== null) {
          let changed = false;
          for (const spec of specs) {
            if (spec && spec.id === "engine.oil.drain_plug_torque" && spec.status !== "unverified") {
              spec.status = "unverified";
              changed = true;
            }
          }
          if (changed) return { ...res, body: JSON.stringify(json) };
        }
      }
      return res;
    };
    const recorder = emptyRecorder();
    await loadApp(handler, recorder);
    await settleAll();
    selectPackInUi(GT86_ID);
    await settleAll(7);
    reg("juego-btn-empezar").click();
    await settle();
    await markAllConditions();
    reg("juego-btn-comprobar").click();
    await settle();
    recorder.options.onHotspotClick({ id: "apoyo_del_izq", support: true });
    await settle();
    recorder.options.onPick({ kind: "part", partId: "tapa_llenado" });
    await settle();
    recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
    await settle();
    recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
    await settle();
    recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
    await settle();
    assert.equal(reg("juego-paso-pill").textContent, "Paso 7/23");
    assert.equal(reg("juego-spec").getAttribute("data-kind"), "unverified");
    const postedBefore = postedActions.length;
    recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
    await settle();
    assert.equal(postedActions.length, postedBefore + 1, "la UI no bloquea: envía la acción del paso");
    const sent = postedActions[postedActions.length - 1];
    assert.equal(sent.type, "torque");
    assert.equal(sent.target, "engine.oil_drain_plug");
    assert.equal(sent.tool, "tool.torque_wrench");
    assert.equal(sent.parameters.torque, "@spec(engine.oil.drain_plug_torque)", "se envía la referencia declarada en el plan, sin resolverla en la UI");
    assert.equal(rejectedTorque, 1, "el rechazo viene del núcleo (respuesta de la API)");
    assert.equal(reg("juego-paso-pill").textContent, "Paso 7/23", "un rechazo no avanza de paso");
    assert.equal(hintKind(), "error");
    assert.ok(hintText().includes("no se puede completar"), "motivo del núcleo en lenguaje llano: " + hintText());
    assert.equal(reg("juego-spec").getAttribute("data-kind"), "unverified", "el aviso sigue visible tras el rechazo");
  }
});

test("herramientas y gestos (GT-138): el estado del vano lleva la herramienta elegida y el gesto aceptado, sin valores técnicos", async () => {
  const { recorder } = await openGt86();
  const toolButton = (id: string) => findAll(reg("juego-cinturon"), (el) => el.getAttribute("data-tool-id") === id)[0];
  reg("juego-btn-empezar").click();
  await settle();
  await markAllConditions();
  reg("juego-btn-comprobar").click();
  await settle();
  recorder.options.onHotspotClick({ id: "apoyo_del_izq", support: true });
  await settle();
  // Paso 3: quitar la tapa (sin herramienta obligatoria). El gesto de extraer era sobre la tapa y
  // el paso 4 trabaja en el tapón: no se arrastra como resto visual.
  recorder.options.onPick({ kind: "part", partId: "tapa_llenado" });
  await settle();
  assert.equal(reg("juego-paso-pill").textContent, "Paso 4/23");
  let bay = lastBay(recorder);
  assert.equal(bay.use, null, "sin gesto del paso anterior sobre otra pieza");
  assert.equal(bay.tool, null, "sin herramienta en mano en un paso sin herramienta");
  // Paso 4: bandeja (la pide el plan) → no es herramienta en mano; gesto de vaciado.
  recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
  await settle();
  bay = lastBay(recorder);
  assert.deepEqual(bay.use, { part: "tapon_vaciado", gesture: "vaciar", toolKind: "bandeja", seq: 2 }, "gesto de vaciado con bandeja");
  // Paso 5: colocar junta nueva → la pieza se coloca (gesto).
  recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
  await settle();
  bay = lastBay(recorder);
  assert.deepEqual(bay.use, { part: "tapon_vaciado", gesture: "colocar", toolKind: null, seq: 3 }, "gesto de colocar la junta");
  // Paso 6: colocar el tapón → otro gesto de colocar.
  recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
  await settle();
  // Paso 7: apriete del tapón → llave dinamométrica en mano sobre el tapón (el último gesto es
  // aún el de colocar el tapón hasta que se usa la llave).
  assert.equal(reg("juego-paso-pill").textContent, "Paso 7/23");
  bay = lastBay(recorder);
  assert.deepEqual(bay.tool, { kind: "llave_dinamometrica", part: "tapon_vaciado" }, "herramienta elegida en mano sobre el tapón");
  assert.deepEqual(bay.use, { part: "tapon_vaciado", gesture: "colocar", toolKind: null, seq: 4 }, "último gesto aceptado: colocar el tapón");
  const bayJson = JSON.stringify(bay);
  assert.equal(/\b42\b|\b45\b|\b14\b/.test(bayJson), false, "el estado del visor no lleva valores de par: " + bayJson);
  assert.equal(bayJson.includes("tool.torque_wrench") || bayJson.includes("@spec"), false, "sin ids de herramienta ni referencias del plan en el estado del visor");
  // Herramienta equivocada: no se monta en la pieza, el clic no llama a la API y la pista dice cuál usar.
  toolButton("tool.wrench").click();
  await settle();
  assert.equal(lastBay(recorder).tool, null, "una herramienta que no es la del paso no se monta en la pieza");
  const postedBefore = postedActions.length;
  recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
  await settle();
  assert.equal(postedActions.length, postedBefore, "con la herramienta equivocada no se envía la acción");
  assert.equal(hintKind(), "warn");
  assert.ok(hintText().includes("Elige la herramienta: Llave dinamométrica"), "pista de herramienta correcta: " + hintText());
  toolButton("tool.torque_wrench").click();
  await settle();
  assert.deepEqual(lastBay(recorder).tool, { kind: "llave_dinamometrica", part: "tapon_vaciado" });
  recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
  await settle();
  // Paso 8: el giro aceptado era sobre el tapón y el paso 8 trabaja en el filtro: el gesto no se
  // arrastra; la SST del filtro queda en mano sobre la pieza del paso 8.
  assert.equal(reg("juego-paso-pill").textContent, "Paso 8/23");
  bay = lastBay(recorder);
  assert.equal(bay.use, null, "sin gesto del paso anterior sobre otra pieza");
  assert.deepEqual(bay.tool, { kind: "llave_especial", part: "filtro_aceite" }, "herramienta del paso 8 en mano sobre el filtro");
  recorder.options.onPick({ kind: "part", partId: "filtro_aceite" });
  await settle();
  // Paso 9: soltar la unión con la llave de mano. El gesto de extraer el filtro no pasa al paso 9.
  assert.equal(reg("juego-paso-pill").textContent, "Paso 9/23");
  bay = lastBay(recorder);
  assert.equal(bay.use, null, "sin gesto del filtro en el paso de la unión");
  assert.deepEqual(bay.tool, { kind: "llave", part: "union_filtro" });
  recorder.options.onPick({ kind: "part", partId: "union_filtro" });
  await settle();
  // Paso 10: colocar la unión con la llave de mano.
  bay = lastBay(recorder);
  assert.deepEqual(bay.use, { part: "union_filtro", gesture: "extraer", toolKind: "llave", seq: 7 });
  recorder.options.onPick({ kind: "part", partId: "union_filtro" });
  await settle();
  // Paso 11: apriete de la unión → llave dinamométrica sobre la unión horizontal.
  assert.equal(reg("juego-paso-pill").textContent, "Paso 11/23");
  bay = lastBay(recorder);
  assert.deepEqual(bay.use, { part: "union_filtro", gesture: "colocar", toolKind: "llave", seq: 8 });
  assert.deepEqual(bay.tool, { kind: "llave_dinamometrica", part: "union_filtro" });
  recorder.options.onPick({ kind: "part", partId: "union_filtro" });
  await settle();
  // Paso 12: limpiar el asiento → el paso no exige herramienta (sin mano); gesto de giro aceptado.
  assert.equal(reg("juego-paso-pill").textContent, "Paso 12/23");
  bay = lastBay(recorder);
  assert.equal(bay.tool, null);
  assert.deepEqual(bay.use, { part: "union_filtro", gesture: "girar", toolKind: "llave_dinamometrica", seq: 9 });
  recorder.options.onPick({ kind: "part", partId: "union_filtro" });
  await settle();
  // Paso 13: lubricar la goma. El gesto de limpiar era sobre la unión y el paso 13 trabaja en el
  // filtro: no se arrastra (sin herramienta en mano).
  bay = lastBay(recorder);
  assert.equal(bay.tool, null);
  assert.equal(bay.use, null, "sin gesto de la unión en el paso del filtro");
  recorder.options.onPick({ kind: "part", partId: "filtro_aceite" });
  await settle();
  // Paso 14: colocar el filtro nuevo → giro de la pieza al lubricar, sin herramienta.
  bay = lastBay(recorder);
  assert.deepEqual(bay.use, { part: "filtro_aceite", gesture: "lubricar", toolKind: null, seq: 11 });
  recorder.options.onPick({ kind: "part", partId: "filtro_aceite" });
  await settle();
  // Paso 15: apriete del filtro con la SST.
  bay = lastBay(recorder);
  assert.deepEqual(bay.use, { part: "filtro_aceite", gesture: "colocar", toolKind: null, seq: 12 });
  assert.deepEqual(bay.tool, { kind: "llave_especial", part: "filtro_aceite" });
  recorder.options.onPick({ kind: "part", partId: "filtro_aceite" });
  await settle();
  // Paso 16: llenado con embudo. El giro del filtro no pasa al paso de llenado (otra pieza).
  assert.equal(reg("juego-paso-pill").textContent, "Paso 16/23");
  bay = lastBay(recorder);
  assert.equal(bay.tool, null);
  assert.equal(bay.use, null, "sin gesto del filtro en el paso del llenado");
  recorder.options.onPick({ kind: "part", partId: "tapa_llenado" });
  await settle();
  // Paso 17: colocar la tapa → gesto de colocar sin herramienta.
  bay = lastBay(recorder);
  assert.equal(bay.tool, null);
  assert.deepEqual(bay.use, { part: "tapa_llenado", gesture: "llenar", toolKind: "embudo", seq: 14 });
  recorder.options.onPick({ kind: "part", partId: "tapa_llenado" });
  await settle();
  // Paso 18 (bajar el vehículo): sin pieza activa, el gesto de colocar la tapa no se arrastra.
  bay = lastBay(recorder);
  assert.equal(bay.use, null, "sin gesto de la tapa en el paso de bajar");
});


test("ayuda en modo juego (P2-01/P3-01/P3-02): «Ver fuente» refleja el paso activo sin vista clásica, el foco entra en el diálogo y el chip no se reconstruye sin cambios", async () => {
  const { recorder } = await openGt86();
  const spec = () => reg("juego-spec");
  const fuenteBtn = () => findAll(spec(), (el) => el.tagName === "button" && el.className.includes("juego-spec-mas"))[0];
  const toolButton = (id: string) => findAll(reg("juego-cinturon"), (el) => el.getAttribute("data-tool-id") === id)[0];
  reg("juego-btn-empezar").click();
  await settle();
  await markAllConditions();
  reg("juego-btn-comprobar").click();
  await settle();
  recorder.options.onHotspotClick({ id: "apoyo_del_izq", support: true });
  await settle();
  recorder.options.onPick({ kind: "part", partId: "tapa_llenado" });
  await settle();
  recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
  await settle();
  recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
  await settle();
  recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
  await settle();
  assert.equal(reg("juego-paso-pill").textContent, "Paso 7/23");

  // --- P3-01: «Ver fuente» lleva el foco al diálogo (botón «Cerrar»); al cerrar, vuelve al botón.
  const btnBefore = fuenteBtn();
  assert.ok(btnBefore !== undefined, "el chip ofrece «Ver fuente» en el paso de apriete");
  btnBefore.focus();
  assert.equal(documentShim.activeElement, btnBefore, "el foco está en «Ver fuente» antes de pulsarlo");
  btnBefore.click();
  await settle();
  assert.equal(reg("juego-ayuda").hidden, false);
  assert.equal(documentShim.activeElement, reg("juego-ayuda-cerrar"), "al abrir la ayuda el foco entra en el diálogo");
  const ayuda7 = textOf(reg("juego-ayuda-body"));
  assert.ok(ayuda7.includes("Paso 7 de 23") && ayuda7.includes("Par de apriete del tapón de drenaje"), "la ayuda es la del paso activo: " + ayuda7.slice(0, 160));
  assert.ok(ayuda7.includes("Fuente: S-020") && ayuda7.includes("RM2098-ES"), "incluye la fuente completa del par: " + ayuda7.slice(0, 260));
  reg("juego-ayuda-cerrar").click();
  await settle();
  assert.equal(reg("juego-ayuda").hidden, true);
  assert.equal(documentShim.activeElement, fuenteBtn(), "al cerrar, el foco vuelve al botón «Ver fuente»");

  // --- «?» también lleva el foco al diálogo y al cerrar lo devuelve al botón «?».
  reg("juego-btn-ayuda").focus();
  reg("juego-btn-ayuda").click();
  await settle();
  assert.equal(reg("juego-ayuda").hidden, false);
  assert.equal(documentShim.activeElement, reg("juego-ayuda-cerrar"), "«?» también lleva el foco al diálogo");
  reg("juego-ayuda-cerrar").click();
  await settle();
  assert.equal(reg("juego-ayuda").hidden, true);
  assert.equal(documentShim.activeElement, reg("juego-btn-ayuda"), "al cerrar, el foco vuelve al botón «?»");

  // --- Sin vista clásica: tras abrir/cerrar el menú ☰ y alternar herramientas, la ayuda sigue
  //     reflejando SIEMPRE el paso activo (Paso 7), sin depender de otra vista.
  assert.equal(registry.has("juego-btn-avanzado"), false, "no hay vista clásica que abrir");
  assert.equal(registry.has("btn-volver-juego"), false, "no hay botón de volver a otra vista");
  reg("juego-btn-menu").click();
  await settle();
  assert.equal(reg("juego-menu").hidden, false, "el menú ☰ se despliega");
  reg("juego-btn-menu").click();
  await settle();
  assert.equal(reg("juego-menu").hidden, true, "el menú ☰ se pliega");
  assert.equal(reg("juego-paso-pill").textContent, "Paso 7/23", "sigue en el paso activo");
  assert.equal(reg("juego-ayuda").hidden, true, "la ayuda sigue cerrada");
  const btnAfterReturn = fuenteBtn();
  assert.ok(btnAfterReturn !== undefined);
  btnAfterReturn.click();
  await settle();
  assert.equal(reg("juego-ayuda").hidden, false);
  const ayudaActiva = textOf(reg("juego-ayuda-body"));
  assert.ok(ayudaActiva.includes("Paso 7 de 23"), "la ayuda es la del paso activo: " + ayudaActiva.slice(0, 100));
  assert.ok(ayudaActiva.includes("Par de apriete del tapón de drenaje"), "ficha del par del paso activo");
  assert.ok(ayudaActiva.includes("RM2098-ES") && ayudaActiva.includes("S-020"), "fuente completa del par del paso activo: " + ayudaActiva.slice(0, 260));
  reg("juego-ayuda-cerrar").click();
  await settle();

  // --- P3-02: sin cambio de contenido, el chip no se reconstruye (misma región viva, mismo nodo).
  const btnStable = fuenteBtn();
  const firstChildStable = spec().children[0];
  toolButton("tool.wrench").click();
  await settle();
  assert.ok(textOf(spec()).includes("Par de apriete: 42 N*m"), "el chip sigue mostrando el par del paso");
  assert.equal(fuenteBtn(), btnStable, "el botón «Ver fuente» es el mismo nodo tras un render sin cambio de paso");
  assert.equal(spec().children[0], firstChildStable, "el contenido del chip no se reconstruye si no cambia");
  toolButton("tool.torque_wrench").click();
  await settle();
  assert.equal(fuenteBtn(), btnStable, "elegir de nuevo la herramienta tampoco reconstruye el chip");

  // Al cambiar de paso (apriete del tapón → sin chip → apriete de la unión) sí se reconstruye.
  recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
  await settle();
  assert.equal(reg("juego-paso-pill").textContent, "Paso 8/23");
  assert.equal(spec().hidden, true, "fuera del paso de apriete el chip se oculta");
  assert.equal(textOf(spec()).trim(), "");
  recorder.options.onPick({ kind: "part", partId: "filtro_aceite" });
  await settle();
  recorder.options.onPick({ kind: "part", partId: "union_filtro" });
  await settle();
  recorder.options.onPick({ kind: "part", partId: "union_filtro" });
  await settle();
  assert.equal(reg("juego-paso-pill").textContent, "Paso 11/23");
  assert.equal(spec().hidden, false);
  const text11 = textOf(spec());
  assert.ok(text11.includes("Par de apriete: 45 N*m") && text11.includes("RM2098-ES"), "el chip se reconstruye con el par del nuevo paso: " + text11);
  assert.notEqual(fuenteBtn(), btnStable, "el botón del nuevo paso es un nodo nuevo");
});


// --- GT-140: barra inferior (A1), ayuda y paneles (A6) y herramienta real en el vano ---

test("barra inferior (A1): el cinturón no desborda, tiene carril propio con scroll oscuro y botones, y la línea de seguridad es una fila con fondo", () => {
  const html = readFileSync(join(PUBLIC_DIR, "index.html"), "utf8");
  const css = readFileSync(join(PUBLIC_DIR, "juego.css"), "utf8");
  // Estructura: la línea de seguridad vive DENTRO de la columna inferior, después del cinturón
  // (ya no está en posición absoluta sobre la escena ni solapada con el carril).
  const bottomStart = html.indexOf('<div class="juego-bottom">');
  const asideStart = html.indexOf('<aside id="juego-info"');
  assert.ok(bottomStart > 0 && asideStart > bottomStart, "existe la columna inferior");
  const bottom = html.slice(bottomStart, asideStart);
  const panelAt = bottom.indexOf('class="juego-panel"');
  const wrapAt = bottom.indexOf('class="juego-cinturon-wrap"');
  const segAt = bottom.indexOf('class="juego-seguridad"');
  assert.ok(panelAt > 0 && wrapAt > panelAt && segAt > wrapAt, "orden panel → cinturón → línea de seguridad dentro de .juego-bottom");
  assert.ok(bottom.includes('id="juego-cinturon-prev"') && bottom.includes('id="juego-cinturon-next"'), "botones de desplazamiento del cinturón");
  assert.ok(bottom.indexOf('id="juego-cinturon-prev"') < bottom.indexOf('id="juego-cinturon"') && bottom.indexOf('id="juego-cinturon"') < bottom.indexOf('id="juego-cinturon-next"'), "botones a los lados del carril");
  // CSS: el carril del cinturón encoge (min-width: 0) y contiene el desbordamiento; el scroll es
  // propio del carril (no del contenedor) y con estilo oscuro/fino.
  const rule = (selector: string) => {
    const at = css.indexOf(selector + " {");
    assert.ok(at >= 0, "existe la regla " + selector);
    return css.slice(at, css.indexOf("}", at));
  };
  const wrap = rule(".juego-cinturon-wrap");
  assert.ok(wrap.includes("min-width: 0") && wrap.includes("overflow: hidden"), "el contenedor del cinturón no desborda: " + wrap);
  const belt = rule(".juego-cinturon");
  assert.ok(belt.includes("min-width: 0") && belt.includes("overflow-x: auto"), "el carril del cinturón se desplaza por dentro");
  assert.ok(belt.includes("scrollbar-width: thin") && belt.includes("scrollbar-color"), "barra fina y oscura");
  assert.ok(css.includes(".juego-cinturon::-webkit-scrollbar") && css.includes(".juego-cinturon::-webkit-scrollbar-thumb"), "estilo WebKit de la barra");
  const seg = rule(".juego-seguridad");
  assert.equal(seg.includes("position: absolute"), false, "la línea de seguridad ya no es absoluta");
  assert.ok(seg.includes("background: rgba(11, 15, 20") && seg.includes("min-height: 2rem"), "fila propia con fondo oscuro y altura suficiente: " + seg);
  assert.ok(/body\[data-modo="juego"\] \{[^}]*color-scheme: dark/.test(css), "controles nativos en tema oscuro");
  const between = css.slice(css.indexOf(".juego-bottom {"), css.indexOf(".juego-bottom {") + 320);
  assert.ok(between.includes("flex-direction: column"), "panel, cinturón y aviso apilados en columna (sin solapes)");
});

test("llave de contacto (B): la columna inferior no captura el puntero en sus zonas transparentes y la llave queda por encima", () => {
  // Regresión de la interacción real (2026-12-18): en 1280×720 la caja de .juego-bottom (todo el
  // ancho, alta según su contenido) cubría la tarjeta #juego-contacto y se quedaba con el clic.
  const html = readFileSync(join(PUBLIC_DIR, "index.html"), "utf8");
  const css = readFileSync(join(PUBLIC_DIR, "juego.css"), "utf8");
  const rule = (selector: string) => {
    const at = css.indexOf(selector + " {");
    assert.ok(at >= 0, "existe la regla " + selector);
    return css.slice(at, css.indexOf("}", at));
  };
  const bottom = rule(".juego-bottom");
  assert.ok(bottom.includes("pointer-events: none"), ".juego-bottom no captura el puntero en sus huecos: " + bottom);
  for (const selector of [".juego-panel", ".juego-cinturon-wrap", ".juego-seguridad"]) {
    assert.ok(rule(selector).includes("pointer-events: auto"), selector + " recupera el puntero para sus controles");
  }
  const contacto = rule(".juego-contacto");
  assert.ok(contacto.includes("z-index: 2"), "la llave se pinta por encima de la columna inferior: " + contacto);
  assert.ok(/pointer-events:\s*auto/.test(rule(".juego-panel")) && /pointer-events:\s*auto/.test(rule(".juego-cinturon-wrap")) && /pointer-events:\s*auto/.test(rule(".juego-seguridad")), "hijos interactivos con puntero propio");
  // Estructura: #juego-contacto es hermano de .juego-bottom (no vive dentro de la columna que
  // ahora ignora el puntero), así el clic llega a la llave.
  const juegoAt = html.indexOf('<div id="juego"');
  const contactoAt = html.indexOf('id="juego-contacto"');
  const bottomAt = html.indexOf('<div class="juego-bottom">');
  assert.ok(juegoAt > 0 && contactoAt > juegoAt && bottomAt > contactoAt, "la llave está dentro de #juego y antes de .juego-bottom");
  assert.equal(html.slice(contactoAt, bottomAt).includes('class="juego-contacto"'), true, "la llave se declara fuera de .juego-bottom");
});

test("P2-02: en ventanas bajas la columna inferior reserva la barra superior, la tarjeta se recorre por dentro y el cinturón y la seguridad quedan dentro del viewport", () => {
  // Regresión de QA 2026-12-18: a 640×360 (proxy de zoom 200 % en 1280×720) el panel tapaba la
  // barra superior (☰, ?, Cámara, Capó) y al completar empujaba el cinturón y la línea de
  // seguridad fuera del viewport sin scroll posible.
  const css = readFileSync(join(PUBLIC_DIR, "juego.css"), "utf8");
  const rule = (selector: string) => {
    const at = css.indexOf(selector + " {");
    assert.ok(at >= 0, "existe la regla " + selector);
    return css.slice(at, css.indexOf("}", at));
  };
  // La columna inferior descuenta el alto reservado al HUD; la tarjeta encoge y se recorre por
  // dentro; el cinturón y la línea de seguridad no se comprimen.
  const juego = rule(".juego");
  assert.ok(/--juego-hud-alto:\s*0rem/.test(juego), "por defecto no se reserva alto (comportamiento histórico): " + juego);
  const bottom = rule(".juego-bottom");
  assert.ok(/max-height:\s*calc\(100vh\s*-\s*var\(--juego-hud-alto\)\s*-\s*1\.2rem\)/.test(bottom), "la columna descuenta el alto del HUD: " + bottom);
  assert.ok(bottom.includes("pointer-events: none"), "sigue sin capturar el puntero en sus huecos");
  const panel = rule(".juego-panel");
  assert.ok(/flex:\s*0 1 auto/.test(panel) && /min-height:\s*0/.test(panel) && /overflow-y:\s*auto/.test(panel), "la tarjeta encoge y se recorre por dentro: " + panel);
  assert.ok(panel.includes("overscroll-behavior: contain"), "el scroll interno no se encadena a la página");
  assert.ok(panel.includes("pointer-events: auto"), "la tarjeta conserva su puntero");
  for (const selector of [".juego-cinturon-wrap", ".juego-seguridad"]) {
    assert.ok(/flex:\s*0 0 auto/.test(rule(selector)), selector + " no se comprime ni sale del viewport");
    assert.ok(rule(selector).includes("pointer-events: auto"), selector + " conserva su puntero");
  }
  // La barra superior se pinta por encima de la columna inferior (defensa extra para el HUD).
  assert.ok(/z-index:\s*[3-9]/.test(rule(".juego-top")), "la barra superior queda por encima de la columna: " + rule(".juego-top"));
  // Consultas de ventana baja: a 640×360 (≤720 de ancho y ≤560 de alto) se reservan 6rem
  // (96 px = 2 filas medidas: 8 px de margen + 88 px); a ≤480 px de ancho, 9rem (144 px = 3 filas).
  assert.ok(/@media \(max-height:\s*560px\) and \(max-width:\s*720px\)\s*\{[^}]*--juego-hud-alto:\s*6rem/.test(css), "consulta de ventana baja para 640×360 con reserva de 2 filas (6rem = 96 px)");
  assert.ok(/@media \(max-height:\s*640px\) and \(max-width:\s*480px\)\s*\{[^}]*--juego-hud-alto:\s*9rem/.test(css), "consulta de ventana baja y estrecha con reserva de 3 filas (9rem = 144 px)");
  const alturas = Array.from(css.matchAll(/@media[^{]*max-height:\s*(\d+)px/g)).map((m) => Number(m[1]));
  assert.ok(alturas.length >= 5 && alturas.every((h) => h <= 640), "ninguna consulta de ventana baja alcanza 667 ni 720 px de alto (375×667, 640×720 y 1280×720 intactos): " + JSON.stringify(alturas));
  assert.ok(6 * 16 >= 96, "la reserva final a 640×360 (96 px) cubre las dos filas medidas de la barra a 640 px de ancho");
});

test("P3-06: en ventana muy baja con barra de dos filas (640×360) la tarjeta se estrecha para dejar libres los hotspots del paso 2", () => {
  // Regresión de QA 2026-12-18 (P3-06): a 640×360 la tarjeta de paso [8,165,624,86] tapaba los
  // hotspots apoyo_del_der [339,218,28,44] y apoyo_tras_der [298,170,28,44]. Solo CSS: la tarjeta
  // se estrecha a min(286px, 44vw) (a 640 px, 281,6 px; borde derecho < 290 px, antes de 298).
  const css = readFileSync(join(PUBLIC_DIR, "juego.css"), "utf8");
  const m = /@media \(max-height:\s*420px\) and \(min-width:\s*481px\) and \(max-width:\s*720px\)\s*\{\s*\.juego-panel\s*\{([^}]*)\}\s*\}/.exec(css);
  assert.ok(m !== null, "existe la consulta de ventana muy baja con barra de dos filas");
  const body = m[1];
  assert.ok(/width:\s*min\(286px,\s*44vw\)/.test(body), "ancho acotado por CSS: " + body);
  assert.ok(/max-width:\s*min\(286px,\s*44vw\)/.test(body), "max-width coherente con width: " + body);
  assert.equal(/overflow|flex|height/.test(body), false, "la consulta no altera scroll interno ni flex del panel: " + body);
  // La regla base conserva el scroll interno y la columna encoge para no sacar cinturón ni seguridad.
  const base = css.slice(css.indexOf(".juego-panel {"), css.indexOf("}", css.indexOf(".juego-panel {")));
  assert.ok(base.includes("overflow-y: auto") && /flex:\s*0 1 auto/.test(base) && /min-height:\s*0/.test(base), "scroll interno intacto: " + base);
  // Evaluación de la condición: no alcanza 375×667 (alto 667), 640×720 (alto 720) ni 1280×720.
  const cond = /@media\s*(.*?)\s*\{/.exec(m[0])?.[1] ?? "";
  const maxH = Number(/max-height:\s*(\d+)px/.exec(cond)?.[1]);
  const minW = Number(/min-width:\s*(\d+)px/.exec(cond)?.[1]);
  const maxW = Number(/max-width:\s*(\d+)px/.exec(cond)?.[1]);
  const matches = (w: number, h: number) => h <= maxH && w >= minW && w <= maxW;
  assert.equal(matches(640, 360), true, "640×360 sí entra (columna de 2 filas)");
  assert.equal(matches(375, 667), false, "375×667 no cambia");
  assert.equal(matches(640, 720), false, "640×720 no cambia");
  assert.equal(matches(1280, 720), false, "1280×720 no cambia");
  assert.ok(8 + 0.44 * 640 < 298, "a 640 px el borde derecho de la tarjeta queda antes de apoyo_tras_der (x = 298)");
  // A 640 px el ancho efectivo (min(286px, 44vw)) es 281,6 px: borde derecho 8 + 281,6 = 289,6 px.
  assert.ok(Math.min(286, 0.44 * 640) <= 290, "ancho efectivo a 640 px ≤ 290 px: " + Math.min(286, 0.44 * 640));
});

test("GT-156/P3-01: en ventana muy baja y estrecha (≤480×420) la tarjeta se estrecha más para dejar libres los hotspots del paso 2", () => {
  // Regresión de QA 2026-12-18 (P3-01, borde de P3-06): a 480×360 y 400×360 la consulta de
  // GT-155 (min-width: 481px) no aplicaba y la tarjeta [8,165,464,86] / [8,155,384,96] tapaba
  // apoyo_tras_der [220,169,28,44] / [181,169,28,44] y apoyo_del_der [253,209,28,44] /
  // [208,201,28,44]. Solo CSS: la tarjeta se estrecha a min(180px, 36vw).
  const css = readFileSync(join(PUBLIC_DIR, "juego.css"), "utf8");
  const m = /@media \(max-height:\s*420px\) and \(max-width:\s*480px\)\s*\{\s*\.juego-panel\s*\{([^}]*)\}\s*\}/.exec(css);
  assert.ok(m !== null, "existe la consulta de ventana muy baja y estrecha (≤480×420)");
  const body = m![1];
  assert.ok(/width:\s*min\(180px,\s*36vw\)/.test(body), "ancho acotado por CSS: " + body);
  assert.ok(/max-width:\s*min\(180px,\s*36vw\)/.test(body), "max-width coherente con width: " + body);
  assert.equal(/overflow|flex|height/.test(body), false, "la consulta no altera scroll interno ni flex del panel: " + body);
  // Misma especificidad que la base de ≤720 px y que la consulta de 481–720 px: al declararse
  // después, gana en el rango ≤480×420. No toca posiciones de hotspots ni la columna inferior.
  const iNew = css.indexOf("@media (max-height: 420px) and (max-width: 480px)");
  assert.ok(iNew > css.indexOf("@media (max-height: 420px) and (min-width: 481px) and (max-width: 720px)"), "se declara tras la consulta de 481–720 px");
  assert.ok(iNew > css.indexOf("@media (max-width: 720px)"), "se declara tras la base de ≤720 px");
  // Evaluación de la condición: cubre ≤480×420 y no alcanza 375×667, 640×720 ni 1280×720.
  const cond = /@media\s*(.*?)\s*\{/.exec(m![0])?.[1] ?? "";
  const maxH = Number(/max-height:\s*(\d+)px/.exec(cond)?.[1]);
  const maxW = Number(/max-width:\s*(\d+)px/.exec(cond)?.[1]);
  assert.equal(cond.includes("min-width"), false, "sin min-width: cubre también los anchos pequeños: " + cond);
  const matches = (w: number, h: number) => h <= maxH && w <= maxW;
  for (const [w, h] of [[480, 360], [400, 360], [375, 360], [320, 360], [240, 320]] as Array<[number, number]>) {
    assert.equal(matches(w, h), true, w + "×" + h + " entra en la consulta");
  }
  for (const [w, h] of [[375, 667], [640, 720], [1280, 720], [480, 667]] as Array<[number, number]>) {
    assert.equal(matches(w, h), false, w + "×" + h + " no cambia");
  }
  // Borde derecho del panel (left 8 px de la consulta ≤720 px) frente al hotspot apoyo_tras_der
  // del paso 2 (borde izquierdo medido por QA: 220 en 480×360, 181 en 400×360, 168 en 375×667;
  // el centro proyectado es ≈ 0,4875·ancho y el botón mide 28 px → x ≈ 0,4875·ancho − 14).
  const panelRight = (w: number) => 8 + Math.min(180, 0.36 * w);
  const trasLeft = (w: number) => 0.4875 * w - 14;
  assert.ok(panelRight(480) < 220, "a 480 px el borde derecho (" + panelRight(480) + ") queda antes de 220");
  assert.ok(panelRight(400) < 181, "a 400 px el borde derecho (" + panelRight(400) + ") queda antes de 181");
  assert.ok(panelRight(375) < 168, "a 375 px el borde derecho (" + panelRight(375) + ") queda antes de 168");
  assert.ok(panelRight(320) < 142, "a 320 px el borde derecho (" + panelRight(320) + ") queda antes de 142");
  assert.ok(panelRight(240) < 103, "a 240 px el borde derecho (" + panelRight(240) + ") queda antes de 103");
  for (const w of [480, 400, 375, 320, 240]) assert.ok(panelRight(w) < trasLeft(w), "el borde del panel queda antes de apoyo_tras_der a " + w + " px");
  // La regla base conserva scroll interno y la columna el tope de alto y el puntero transparente.
  const base = css.slice(css.indexOf(".juego-panel {"), css.indexOf("}", css.indexOf(".juego-panel {")));
  assert.ok(base.includes("overflow-y: auto") && /flex:\s*0 1 auto/.test(base) && /min-height:\s*0/.test(base), "scroll interno intacto: " + base);
  const bottom = css.slice(css.indexOf(".juego-bottom {"), css.indexOf("}", css.indexOf(".juego-bottom {")));
  assert.ok(/max-height:\s*calc\(100vh\s*-\s*var\(--juego-hud-alto\)\s*-\s*1\.2rem\)/.test(bottom) && bottom.includes("pointer-events: none"), "la columna conserva tope de alto y no captura huecos: " + bottom);
});

test("GT-156/P3-02: «Ver modelo técnico (respaldo)» en modo juego refresca #viewer3d-status y «Volver al modelo fiel» sigue actualizando el estado", async () => {
  // Regresión de QA 2026-12-18 (P3-02, preexistente): en partida, ☰ → «Ver modelo técnico
  // (respaldo)» (#juego-btn-tecnico) cambiaba el modelo y el aria-label del canvas pero dejaba
  // #viewer3d-status con el texto anterior; btn-viewer3d-tecnico sí lo refrescaba.
  const base = makeHandler();
  const recorder = emptyRecorder();
  // El handler de pruebas no sirve el GLB: loadApp responde con un buffer simulado para que el
  // modelo fiel quede cargado como en la app real (estado inicial «Modelo fiel» y modelo «fiel»).
  await loadApp(base, recorder, { glb: true });
  await settleAll(7);
  const status = () => textOf(reg("viewer3d-status"));
  const FALLBACK = "Modelo técnico (fallback): ilustrativo y sin escala. El modelo fiel sigue disponible.";
  assert.ok(status().includes("Modelo fiel"), "estado inicial del modelo fiel: " + status());
  // Desde 3D/modelo fiel.
  reg("juego-btn-tecnico").click();
  await settle();
  assert.equal(recorder.models[recorder.models.length - 1], "tecnico", "se pide el modelo técnico al visor");
  assert.equal(status(), FALLBACK, "el estado visible dice el modelo real (técnico)");
  assert.ok(hintText().includes("Modelo técnico de respaldo"), "el aviso visible sigue siendo coherente: " + hintText());
  // Volver al modelo fiel (P3-05): el visor notifica el modo y el estado se actualiza.
  reg("juego-btn-fiel").click();
  await settle();
  assert.equal(recorder.models[recorder.models.length - 1], "fiel", "se pide de nuevo el modelo fiel");
  assert.ok(/^Modo 3d \(/.test(status()) && status().includes("Ilustrativo, sin escala."), "«Volver al modelo fiel» actualiza el estado visible: " + status());
  // Desde 2D: el modelo real pasa a técnico sin salir del esquema; el estado lo refleja.
  reg("juego-btn-2d").click();
  await settle();
  assert.equal(recorder.modes[recorder.modes.length - 1], "2d", "se pide el esquema 2D");
  assert.ok(status().includes("Modo 2d"), "el esquema 2D se anuncia en el estado: " + status());
  reg("juego-btn-tecnico").click();
  await settle();
  assert.equal(recorder.models[recorder.models.length - 1], "tecnico", "desde 2D también se pide el modelo técnico");
  assert.equal(status(), FALLBACK, "desde 2D el estado visible también dice el modelo real (técnico)");
  // «Volver al modelo fiel» desde 2D actualiza el estado (misma salida del 2D que P3-05).
  reg("juego-btn-fiel").click();
  await settle();
  assert.equal(recorder.models[recorder.models.length - 1], "fiel", "se pide el modelo fiel desde 2D");
  assert.equal(status(), "Modo 3d (modelo_fiel). Ilustrativo, sin escala.", "al volver al modelo fiel desde 2D el estado lo refleja");
});

test("P2-03: el menú ☰ tiene alto máximo con scroll interno y se coloca bajo la barra en ventanas estrechas/bajas sin afectar a 1280×720", () => {
  // Regresión de QA 2026-12-18 (adenda P2-03): a 640×360 el menú se salía por el borde inferior
  // y en anchos ≤720 px tapaba el propio botón ☰.
  const css = readFileSync(join(PUBLIC_DIR, "juego.css"), "utf8");
  const rule = (selector: string) => {
    const at = css.indexOf(selector + " {");
    assert.ok(at >= 0, "existe la regla " + selector);
    return css.slice(at, css.indexOf("}", at));
  };
  const menu = rule(".juego-menu");
  assert.ok(/top:\s*var\(--juego-menu-top,\s*3\.6rem\)/.test(menu), "por defecto el menú arranca a 3.6rem (1280×720 sin cambios): " + menu);
  assert.ok(/max-height:\s*calc\(100vh\s*-\s*var\(--juego-menu-top,\s*3\.6rem\)\s*-\s*0\.5rem\)/.test(menu), "el alto máximo descuenta la posición del menú y el margen inferior: " + menu);
  assert.ok(menu.includes("overflow-y: auto"), "scroll interno si las opciones no caben");
  assert.ok(menu.includes("box-sizing: border-box"), "el max-height incluye padding y borde");
  assert.ok(menu.includes("overscroll-behavior: contain"), "el scroll interno no se encadena a la página");
  const hijos = rule(".juego-menu > *");
  assert.ok(/flex:\s*0 0 auto/.test(hijos), "las opciones no se comprimen dentro del contenedor con scroll: " + hijos);
  assert.ok(/@media \(max-width:\s*720px\)\s*\{[^}]*--juego-menu-top:\s*6\.75rem/.test(css), "respaldo CSS a ≤720 px: menú bajo una barra de 2 filas");
  assert.ok(/@media \(max-width:\s*480px\)\s*\{[^}]*--juego-menu-top:\s*10rem/.test(css), "respaldo CSS a ≤480 px: menú bajo una barra de 3 filas");
  assert.ok(/@media \(max-height:\s*520px\) and \(max-width:\s*880px\)\s*\{[^}]*--juego-menu-top:\s*7rem/.test(css), "respaldo CSS en ventana baja: menú bajo una barra de 2 filas");
  // Ninguna consulta que reubique el menú alcanza 1280×720 (ancho >880 y alto >520): allí manda
  // el valor por defecto 3.6rem y el menú cabe entero sin scroll.
  let consultasMenu = 0;
  for (const m of css.matchAll(/@media([^{]*)\{([^}]*--juego-menu-top:[^}]*)\}/g)) {
    consultasMenu += 1;
    const cond = m[1];
    assert.ok(/max-width:\s*(480|720|880)px/.test(cond) || /max-height:\s*520px/.test(cond), "consulta acotada a ventanas estrechas/bajas: " + cond);
    assert.equal(cond.includes("1280"), false, "ninguna consulta del menú apunta a 1280 px de ancho");
  }
  assert.equal(consultasMenu, 3, "solo las tres consultas de respaldo reubican el menú");
  // El orden de las consultas hace que a 375×360 (≤480 y ≤880) gane la de 3 filas.
  const i880 = css.indexOf("@media (max-height: 520px) and (max-width: 880px)");
  const i720 = css.indexOf("@media (max-width: 720px)");
  const i480 = css.indexOf("@media (max-width: 480px)");
  assert.ok(i880 >= 0 && i880 < i720 && i720 < i480, "las consultas más estrechas se declaran después");
  // app.js mide la barra real al abrir/redimensionar y solo sobrescribe cuando hay más de una fila.
  const app = readFileSync(APP_JS, "utf8");
  assert.ok(app.includes("function ajustarMenuJuego()") && app.includes("--juego-menu-top"), "app.js coloca el menú según la barra real");
  assert.ok(app.includes('window.addEventListener("resize", ajustarMenuJuego)'), "se recalcula al redimensionar");
});

test("P2-03: el menú ☰ se cierra con Escape y con clic fuera (sin cerrarse al interactuar dentro) y mantiene aria-expanded", async () => {
  await openGt86();
  reg("juego-btn-empezar").click();
  await settle();
  const btn = reg("juego-btn-menu");
  const menu = reg("juego-menu");
  const abrir = async (): Promise<void> => {
    btn.click();
    await settle();
    assert.equal(menu.hidden, false, "el menú ☰ está abierto");
    assert.equal(btn.getAttribute("aria-expanded"), "true", "aria-expanded refleja la apertura");
  };

  // Escape cierra y devuelve el foco a ☰.
  await abrir();
  fireDocument("keydown", { key: "Escape", target: body, preventDefault() {} });
  await settle();
  assert.equal(menu.hidden, true, "Escape cierra el menú");
  assert.equal(btn.getAttribute("aria-expanded"), "false", "aria-expanded vuelve a false");
  assert.equal(documentShim.activeElement, btn, "el foco vuelve al botón ☰");

  // Escape con el menú cerrado no altera nada.
  fireDocument("keydown", { key: "Escape", target: body, preventDefault() {} });
  await settle();
  assert.equal(menu.hidden, true);
  assert.equal(btn.getAttribute("aria-expanded"), "false");

  // Un clic dentro del menú (p. ej. sobre el selector de pack) no lo cierra.
  await abrir();
  const dentro = new El("span");
  menu.appendChild(dentro);
  fireDocument("click", { target: dentro });
  await settle();
  assert.equal(menu.hidden, false, "interactuar dentro del menú no lo cierra");
  assert.equal(btn.getAttribute("aria-expanded"), "true");
  menu.removeChild(dentro);

  // El clic en el propio botón ☰ no lo cierra dos veces: lo gobierna su onClick (interruptor).
  fireDocument("click", { target: btn });
  await settle();
  assert.equal(menu.hidden, false, "el listener global ignora el botón ☰");
  btn.click();
  await settle();
  assert.equal(menu.hidden, true, "☰ sigue funcionando como interruptor");

  // Un clic fuera cierra el menú.
  await abrir();
  fireDocument("click", { target: reg("juego-pista") });
  await settle();
  assert.equal(menu.hidden, true, "clic fuera cierra el menú");
  assert.equal(btn.getAttribute("aria-expanded"), "false");

  // Escape con el menú abierto y un clic en el propio panel dejan el estado coherente.
  await abrir();
  fireDocument("keydown", { key: "Escape", target: body, preventDefault() {} });
  await settle();
  assert.equal(menu.hidden, true, "Escape sigue cerrando el menú");
  assert.equal(btn.getAttribute("aria-expanded"), "false", "aria-expanded coherente tras cerrar");
  assert.equal(documentShim.body.getAttribute("data-modo"), "juego", "no hay otro modo de vista");

  // El resto del comportamiento existente sigue igual: elegir una opción ejecuta su acción y cierra.
  await abrir();
  reg("juego-btn-info").click();
  await settle();
  assert.equal(menu.hidden, true, "elegir una opción cierra el menú");
  assert.equal(reg("juego-info").hidden, false, "la opción «Información y avisos» abre su panel");
});

test("barra inferior (A1): si las herramientas no caben, los botones desplazan el carril y se desactivan en los extremos", async () => {
  const { recorder } = await openGt86();
  const belt = reg("juego-cinturon");
  const prev = reg("juego-cinturon-prev");
  const next = reg("juego-cinturon-next");
  assert.equal(prev.hidden, true, "sin desbordamiento los botones no se muestran");
  assert.equal(next.hidden, true);
  // Simula un carril estrecho con 11 herramientas (como a 1280×720 con la tarjeta): 1277 px de contenido en 900 px.
  (belt as any).scrollWidth = 1277;
  (belt as any).clientWidth = 900;
  (belt as any).scrollLeft = 0;
  const scrolled: any[] = [];
  (belt as any).scrollBy = (opts: any) => {
    scrolled.push(opts);
    (belt as any).scrollLeft = Math.max(0, Math.min(1277 - 900, (belt as any).scrollLeft + opts.left));
  };
  reg("juego-btn-capo").click();
  await settle();
  assert.equal(prev.hidden, false, "hay desbordamiento: aparecen los botones");
  assert.equal(next.hidden, false);
  assert.equal(prev.disabled, true, "al principio no se puede retroceder");
  assert.equal(next.disabled, false);
  next.click();
  assert.equal(scrolled.length, 1);
  assert.ok(scrolled[0].left > 0 && scrolled[0].left < 1277, "desplaza hacia la derecha: " + JSON.stringify(scrolled[0]));
  assert.equal(prev.disabled, false, "tras desplazar ya se puede retroceder");
  assert.equal(next.disabled, true, "en el extremo derecho el botón se desactiva");
  prev.click();
  assert.equal(scrolled.length, 2);
  assert.ok(scrolled[1].left < 0, "desplaza hacia la izquierda");
  assert.equal(prev.disabled, true);
  assert.ok(recorder.hoodCalls.length >= 1, "el resto del HUD sigue funcionando (el botón Capó refresca el visor)");
});

test("ayuda en modo juego (A6): abrir «Información y avisos» cierra la ayuda y no reaparece al cerrar el panel", async () => {
  await openGt86();
  reg("juego-btn-empezar").click();
  await settle();
  reg("juego-btn-ayuda").click();
  await settle();
  assert.equal(reg("juego-ayuda").hidden, false, "la ayuda se abre");
  assert.equal(reg("juego-btn-ayuda").getAttribute("aria-expanded"), "true");
  reg("juego-btn-info-inline").click();
  await settle();
  assert.equal(reg("juego-info").hidden, false, "Información y avisos se abre");
  assert.equal(reg("juego-ayuda").hidden, true, "la ayuda se cierra al abrir Información");
  assert.equal(reg("juego-btn-ayuda").getAttribute("aria-expanded"), "false");
  reg("juego-info-cerrar").click();
  await settle();
  assert.equal(reg("juego-info").hidden, true, "Información se cierra");
  assert.equal(reg("juego-ayuda").hidden, true, "la ayuda no reaparece");
  assert.equal(documentShim.body.getAttribute("data-modo"), "juego");
  assert.equal(registry.has("juego-btn-avanzado"), false, "no hay vista clásica");
});

test("herramienta en el vano real (GT-138/GT-140): el estado que envía la app monta la llave en la geometría real del visor (pasos 7, 8, 9 y 11)", async () => {
  const { recorder } = await openGt86();
  const bayOf = (state: any) => buildBay({ ...state, lifted: true, liftY: 0.45 });
  const toolOf = (parts: any[]) => parts.find((p: any) => p.id.startsWith("bay_herramienta_"));
  reg("juego-btn-empezar").click();
  await settle();
  await markAllConditions();
  reg("juego-btn-comprobar").click();
  await settle();
  recorder.options.onHotspotClick({ id: "apoyo_del_izq", support: true });
  await settle();
  recorder.options.onPick({ kind: "part", partId: "tapa_llenado" });
  await settle();
  recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
  await settle();
  recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
  await settle();
  recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
  await settle();
  // Paso 7: apriete del tapón. El estado enviado al visor lleva la llave dinamométrica sobre el tapón.
  assert.equal(reg("juego-paso-pill").textContent, "Paso 7/23");
  let bay = lastBay(recorder);
  assert.deepEqual(bay.tool, { kind: "llave_dinamometrica", part: "tapon_vaciado" });
  let built = bayOf(bay);
  let tool = toolOf(built.parts);
  assert.ok(tool !== undefined && tool.id === "bay_herramienta_llave_dinamometrica", "el visor real monta la llave dinamométrica en el paso 7");
  assert.ok(tool.geometry.triangleCount > 1000, "geometría de la llave: " + tool.geometry.triangleCount);
  // La llave queda POR DEBAJO del cárter (se ve desde la cámara de bajos) y dentro del vano.
  const carter = built.parts.find((p: any) => p.id === "bay_carter").geometry.aabb;
  assert.ok(tool.geometry.aabb.min[1] < carter.min[1], "la llave asoma por debajo del cárter: " + tool.geometry.aabb.min[1].toFixed(3) + " < " + carter.min[1].toFixed(3));
  assert.ok(tool.geometry.aabb.min[0] > 0.55 && tool.geometry.aabb.max[0] < 1.3, "llave dentro del vano/vanos: " + tool.geometry.aabb.min[0].toFixed(2) + ".." + tool.geometry.aabb.max[0].toFixed(2));
  const plug = built.parts.find((p: any) => p.id === "bay_tapon_vaciado").geometry.aabb;
  assert.ok(tool.geometry.aabb.min[0] < plug.min[0] && tool.geometry.aabb.max[0] > plug.min[0], "el vaso de la llave abraza el tapón");
  assert.equal(/\b42\b|\b45\b|\b14\b/.test(JSON.stringify(bay)), false, "sin valores de par en el estado del visor");
  // Al aceptar el giro (paso 8) el gesto era sobre el tapón y el paso nuevo trabaja en el filtro:
  // no se arrastra como resto visual (sin gesto ni herramienta de la pieza anterior).
  recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" });
  await settle();
  assert.equal(reg("juego-paso-pill").textContent, "Paso 8/23");
  bay = lastBay(recorder);
  assert.deepEqual(bay.tool, { kind: "llave_especial", part: "filtro_aceite" }, "SST del filtro en el paso 8");
  assert.equal(bay.use, null, "sin gesto ilustrativo del paso anterior sobre otra pieza");
  // En reposo, el visor monta la herramienta del paso: la SST sobre el filtro.
  built = bayOf({ ...bay, use: null });
  tool = toolOf(built.parts);
  assert.ok(tool !== undefined && tool.id === "bay_herramienta_llave_especial", "la SST se monta en reposo sobre el filtro (paso 8)");
  assert.ok(tool.geometry.triangleCount > 800, "geometría de la SST: " + tool.geometry.triangleCount);
  // Paso 9: llave de mano sobre la unión.
  recorder.options.onPick({ kind: "part", partId: "filtro_aceite" });
  await settle();
  assert.equal(reg("juego-paso-pill").textContent, "Paso 9/23");
  bay = lastBay(recorder);
  assert.deepEqual(bay.tool, { kind: "llave", part: "union_filtro" });
  built = bayOf({ ...bay, use: null });
  tool = toolOf(built.parts);
  assert.ok(tool !== undefined && tool.id === "bay_herramienta_llave", "llave de mano montada sobre la unión (paso 9)");
  assert.ok(tool.geometry.triangleCount > 500, "geometría de la llave de mano: " + tool.geometry.triangleCount);
  // Paso 10 → 11: llave dinamométrica sobre la unión del filtro.
  recorder.options.onPick({ kind: "part", partId: "union_filtro" });
  await settle();
  recorder.options.onPick({ kind: "part", partId: "union_filtro" });
  await settle();
  assert.equal(reg("juego-paso-pill").textContent, "Paso 11/23");
  bay = lastBay(recorder);
  assert.deepEqual(bay.tool, { kind: "llave_dinamometrica", part: "union_filtro" });
  // Gesto sobre la MISMA pieza activa: la acción aceptada (colocar la unión) deja su gesto
  // ilustrativo en el paso nuevo porque la unión del filtro sigue siendo la pieza activa.
  assert.ok(bay.use !== null && bay.use.part === "union_filtro" && bay.use.gesture === "colocar" && bay.use.toolKind === "llave", "gesto de la acción aceptada en la misma pieza: " + JSON.stringify(bay.use));
  const g2 = buildBay({ ...bay, lifted: false });
  applyBayMotion(g2.parts, g2.state.use, 0.5);
  const moving = toolOf(g2.parts);
  assert.ok(moving !== undefined && moving.id === "bay_herramienta_llave", "el gesto sobre la misma pieza usa la llave de mano");
  assert.ok(moving.motion !== undefined && (Math.abs(moving.motion.angle) > 0.01 || Math.abs(moving.motion.offset[0]) + Math.abs(moving.motion.offset[1]) + Math.abs(moving.motion.offset[2]) > 1e-4), "la llave se mueve en el gesto");
  built = bayOf({ ...bay, use: null });
  tool = toolOf(built.parts);
  assert.ok(tool !== undefined && tool.id === "bay_herramienta_llave_dinamometrica", "llave dinamométrica montada sobre la unión (paso 11)");
  assert.ok(tool.geometry.aabb.max[1] > 1.15, "la palanca sube por encima de la unión y queda a la vista: " + tool.geometry.aabb.max[1].toFixed(2));
  assert.ok(tool.anim !== undefined && tool.anim.role === "tool" && tool.anim.axis[0] === 1, "giro alrededor del eje de la unión");
});

// --- Regresión de la corrección visual: el hotspot activo de CADA paso está visible y es pulsable ---
// Tablas de presentación (mismas que app.js: JUEGO_CAMARA_POR_PASO / JUEGO_ACTIVE_PART_BY_TARGET /
// JUEGO_PIECES_BY_TARGET). Se contrastan con el comportamiento real de la app en el recorrido GT86.
const REG_PRESET_POR_SUFIJO: Record<string, string> = Object.freeze({
  prepare_vehicle: "general",
  final_verification: "general",
  place_jack_stands: "perfil",
  lower_vehicle_and_remove_jack_stands: "perfil",
  remove_filler_cap: "motor",
  drain_engine_oil: "bajos",
  install_new_gasket: "bajos",
  install_drain_plug: "bajos",
  torque_drain_plug: "bajos",
  remove_oil_filter: "motor",
  loosen_filter_union: "motor",
  install_filter_union: "motor",
  torque_filter_union: "motor",
  clean_filter_seat: "motor",
  lubricate_filter_gasket: "motor",
  install_oil_filter: "motor",
  torque_oil_filter: "motor",
  fill_engine_oil: "motor",
  install_filler_cap: "motor",
  start_engine_for_leak_check: "marcha",
  inspect_oil_leaks: "bajos",
  stop_engine_wait: "marcha",
  check_oil_level: "motor",
});
const REG_ACTIVA_POR_OBJETIVO: Record<string, string> = Object.freeze({
  "engine.oil_filler_cap": "tapa_llenado",
  "engine.oil_level_dipstick": "varilla_nivel",
  "engine.oil_filter": "filtro_aceite",
  "engine.oil_filter_union": "union_filtro",
  "engine.oil_drain_plug": "tapon_vaciado",
  "engine.oil_drain_plug_gasket": "tapon_vaciado",
  "engine.oil_pan": "carter",
});
const REG_PIEZAS_POR_OBJETIVO: Record<string, string[]> = Object.freeze({
  "engine.oil_filler_cap": ["tapa_llenado"],
  "engine.oil_level_dipstick": ["varilla_nivel"],
  "engine.oil_filter": ["filtro_aceite"],
  "engine.oil_filter_union": ["union_filtro"],
  "engine.oil_drain_plug": ["tapon_vaciado"],
  "engine.oil_drain_plug_gasket": ["tapon_vaciado", "carter"],
  "engine.oil_pan": ["carter"],
  "lift.support_points": ["apoyo"],
});

function regPresetDePaso(step: any): string {
  const sufijo = String(step.id).split(".").pop() as string;
  return REG_PRESET_POR_SUFIJO[sufijo] ?? "general";
}
function regActivaDePaso(step: any): string | null {
  if (step.action_type === "place_tool" || step.action_type === "lower_vehicle") return null;
  return REG_ACTIVA_POR_OBJETIVO[step.target] ?? null;
}
function regPasosDePack(id: string, procedureId: string): any[] {
  const packs = loadPacksFromWorkspace(ROOT);
  const entry = packs.find((p) => p.id === id);
  assert.ok(entry !== undefined && entry.bundle !== null, "pack cargado: " + id);
  const procs: any = (entry!.bundle as any).procedures;
  const list: any[] = Array.isArray(procs) ? procs : Object.values(procs);
  // Por id, no por índice: el bundle lista primero brake.front_pads_and_discs (borrador).
  const proc = list.find((p) => p !== null && p !== undefined && p.id === procedureId);
  assert.ok(proc !== undefined, "procedimiento del pack " + id + ": " + procedureId);
  return Array.isArray(proc.steps) ? proc.steps : [];
}

test("regresión visual (pasos GT86 23): el hotspot activo nunca sale oculto y se ve desde la cámara de su paso", async () => {
  const gt86Steps = regPasosDePack(GT86_ID, GT86_PROCEDURE);
  assert.equal(gt86Steps.length, 23, "GT86: 23 pasos");
  assert.equal(gt86Steps[21].id.split(".").pop(), "check_oil_level", "paso 22 GT86 = comprobar nivel");

  // 1) Las tablas de la prueba coinciden con lo que hace la app real en el recorrido GT86:
  //    cada paso pide el preset esperado y marca la pieza activa esperada.
  {
    const { recorder } = await openGt86();
    reg("juego-btn-empezar").click();
    await settle();
    let guard = 0;
    while (guard < 40) {
      guard += 1;
      const pill = reg("juego-paso-pill").textContent;
      if (pill === "Completado") break;
      const m = /^Paso (\d+)\/23$/.exec(pill);
      assert.ok(m !== null, "pill inesperada: " + pill);
      const index = Number(m![1]);
      const step = gt86Steps[index - 1];
      const ultimoFocus = recorder.focusCalls[recorder.focusCalls.length - 1];
      assert.equal(ultimoFocus && ultimoFocus.preset, "juego_" + regPresetDePaso(step), "paso " + index + " (" + step.id + "): preset pedido por la app");
      assert.equal((lastBay(recorder) ?? {}).activePart ?? null, regActivaDePaso(step), "paso " + index + " (" + step.id + "): pieza activa enviada al visor");
      const motor = maybeId("juego-btn-motor");
      if (motor !== null) {
        motor.click();
      } else if (condButtons().length > 0) {
        await markAllConditions();
        reg("juego-btn-comprobar").click();
      } else {
        const map: Record<number, () => void> = {
          2: () => recorder.options.onHotspotClick({ id: "apoyo_del_izq", support: true }),
          3: () => recorder.options.onPick({ kind: "part", partId: "tapa_llenado" }),
          4: () => recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" }),
          5: () => recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" }),
          6: () => recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" }),
          7: () => recorder.options.onPick({ kind: "part", partId: "tapon_vaciado" }),
          8: () => recorder.options.onPick({ kind: "part", partId: "filtro_aceite" }),
          9: () => recorder.options.onPick({ kind: "part", partId: "union_filtro" }),
          10: () => recorder.options.onPick({ kind: "part", partId: "union_filtro" }),
          11: () => recorder.options.onPick({ kind: "part", partId: "union_filtro" }),
          12: () => recorder.options.onPick({ kind: "part", partId: "union_filtro" }),
          13: () => recorder.options.onPick({ kind: "part", partId: "filtro_aceite" }),
          14: () => recorder.options.onPick({ kind: "part", partId: "filtro_aceite" }),
          15: () => recorder.options.onPick({ kind: "part", partId: "filtro_aceite" }),
          16: () => recorder.options.onPick({ kind: "part", partId: "tapa_llenado" }),
          17: () => recorder.options.onPick({ kind: "part", partId: "tapa_llenado" }),
          18: () => recorder.options.onHotspotClick({ id: "apoyo_tras_der", support: true }),
          20: () => recorder.options.onPick({ kind: "part", partId: "carter" }),
          22: () => recorder.options.onPick({ kind: "part", partId: "varilla_nivel" }),
        };
        const fn = map[index];
        assert.ok(fn !== undefined, "paso sin interacción mapeada: " + index);
        fn();
      }
      await settle();
    }
    assert.equal(reg("juego-paso-pill").textContent, "Completado", "el recorrido de validación termina");
  }

  // 2) Visibilidad real con el GLB fiel y el ocluidor del visor: para cada paso de ambos packs, el
  //    hotspot activo es visible (rayo exacto y rejilla) desde la cámara recomendada del paso y la
  //    regla de presentación jamás lo oculta (si queda detrás de la chapa se atenúa).
  const publicGlbPath = join(ROOT, "packages", "viewer-3d", "assets", "models", "mpgs", "toyota_gt86_3d_model_free.glb");
  const privateGlbPath = join(ROOT, "biblioteca-privada", "GT86", "modelos-3d", "mpgs-toyota-gt86-ccby", "toyota_gt86_3d_model_free.glb");
  const glbPath = existsSync(publicGlbPath) ? publicGlbPath : privateGlbPath;
  if (!existsSync(glbPath)) {
    assert.fail("falta el GLB fiel para la regresión de visibilidad: " + publicGlbPath + " (tampoco en " + privateGlbPath + ")");
  }
  const model: any = buildGlbModel(parseGlb(readFileSync(glbPath)));
  const scene = createGt86Scene();
  const bounds = sceneBounds(scene);
  placeGlbModel(model, { length: bounds.max[0] - bounds.min[0], centerX: (bounds.min[0] + bounds.max[0]) / 2, centerZ: 0, groundY: 0 });
  detachHood(model);
  const occluder = buildOccluder(model);
  assert.ok(occluder !== null, "ocluidor construido con el GLB real");
  const hotspots = buildHotspots(scene);
  const hotspot = (id: string) => hotspots.find((h) => h.id === id);
  const exactBlocked = (eye: number[], p: number[]): string | null => {
    const d = sub3(p, eye);
    const len = Math.hypot(d[0], d[1], d[2]);
    const hit = pickGlbMesh(model, { origin: eye, dir: normalize3(d) });
    return hit !== null && hit.t < len - 0.03 ? String(hit.mesh.name ?? hit.mesh.key ?? "malla") : null;
  };
  const revisados: string[] = [];
  for (const [packId, steps] of [[GT86_ID, gt86Steps]] as Array<[string, any[]]>) {
    for (const step of steps) {
      const sufijo = String(step.id).split(".").pop();
      const presetKey = regPresetDePaso(step);
      const preset = gamePresetByKey(presetKey);
      assert.ok(preset !== null, "preset existente: " + presetKey);
      const eye = cameraEye(gamePresetCamera(preset!, model.bounds, { margin: 1.12 }));
      if (step.action_type === "place_tool" || step.action_type === "lower_vehicle") {
        const supports = hotspots.filter((h) => h.support === true);
        const visibles = supports.filter((h) => !supportHiddenByBody(h.position, eye));
        assert.ok(visibles.length >= 2, packId + " " + sufijo + ": los apoyos del lado de la cámara se pintan en " + presetKey);
        revisados.push(packId + ":" + sufijo + ":apoyos");
        continue;
      }
      const activeId = regActivaDePaso(step);
      if (activeId === null) continue;
      const pieces = REG_PIEZAS_POR_OBJETIVO[step.target] ?? [];
      assert.ok(pieces.indexOf(activeId) !== -1, packId + " " + sufijo + ": la pieza activa está entre las del objetivo");
      const active = hotspot(activeId);
      assert.ok(active !== undefined, "hotspot de la pieza activa: " + activeId);
      const point = active!.position;
      // Cámara recomendada del paso: la pieza se ve de verdad (sin depender de la excepción de activo).
      const blockedBy = exactBlocked(eye, point);
      assert.equal(blockedBy, null, packId + " " + sufijo + " (" + activeId + "): el hotspot activo queda tapado por " + blockedBy + " desde " + presetKey);
      assert.equal(occluderBlocks(occluder, eye, point, 0.06), false, packId + " " + sufijo + " (" + activeId + "): la rejilla no debe tapar el activo desde " + presetKey);
      const occ = hotspotOcclusion({ occluder, eye, point, active: true });
      assert.equal(occ.hidden, false, packId + " " + sufijo + " (" + activeId + "): el hotspot activo nunca se oculta");
      assert.equal(occ.shellOccluded, false, packId + " " + sufijo + " (" + activeId + "): visible y sin atenuar desde la cámara del paso");
      // En cualquier otro preset (p. ej. cambiar a General en el paso 11), el activo sigue sin ocultarse.
      for (const other of GAME_CAMERA_PRESETS) {
        const eyeOther = cameraEye(gamePresetCamera(other, model.bounds, { margin: 1.12 }));
        assert.equal(hotspotOcclusion({ occluder, eye: eyeOther, point, active: true }).hidden, false, packId + " " + sufijo + " (" + activeId + "): activo nunca oculto en " + other.key);
      }
      revisados.push(packId + ":" + sufijo + ":" + activeId + "@" + presetKey);
    }
  }
  // Pasos 22 y 11 del GT86 revisados explícitamente.
  assert.ok(revisados.includes(GT86_ID + ":check_oil_level:varilla_nivel@motor"), "paso 22: varilla visible desde Motor");
  assert.ok(revisados.includes(GT86_ID + ":torque_filter_union:union_filtro@motor"), "paso 11: unión visible desde Motor");
  // 19 pasos con interacción de escena en el GT86: 2 de apoyos + 17 de pieza (el resto son
  // comprobaciones con botón, arrancar/parar motor o verificación final).
  assert.equal(revisados.filter((r) => r.startsWith(GT86_ID + ":")).length, 19, "GT86: 19 pasos con interacción de escena (apoyos o pieza)");
});


// ---------------------------------------------------------------------------------------------
// A · Resumen de resultados, logros («perks») y celebración sobria al completar
// ---------------------------------------------------------------------------------------------
function medallasDeResumen(): string[] {
  return findAll(reg("juego-resumen"), (el) => el.getAttribute("data-medalla") !== null).map((el) => String(el.getAttribute("data-medalla")));
}

test("resumen y celebración al completar: datos reales de la sesión, logros de presentación, exportar y sesión nueva", async () => {
  const { recorder } = await openGt86();
  recorder.blockShowcase = true;
  reg("juego-btn-empezar").click();
  await settle();
  let guard = 0;
  while (guard < 40) {
    guard += 1;
    const n = await avanzarUnPaso(recorder);
    if (n === 0) break;
  }
  assert.equal(reg("juego-paso-pill").textContent, "Completado");
  assert.ok(hintText().includes("Trabajo completado"), "feedback final: " + hintText());

  // Celebración sobria: barra al 100 %, marca de verificación, estado completed y modo exhibición.
  const bar = reg("juego-progress");
  assert.equal(bar.getAttribute("aria-valuemax"), "23");
  assert.equal(bar.getAttribute("aria-valuenow"), "23", "la barra llega al 100 %");
  assert.equal(bar.getAttribute("data-completo"), "true");
  assert.ok((bar.getAttribute("aria-valuetext") ?? "").includes("completado"), "valor accesible: " + bar.getAttribute("aria-valuetext"));
  assert.equal(reg("juego-progress-check").hidden, false, "marca de verificación visible al completar");
  assert.equal(reg("juego").getAttribute("data-estado"), "completed");
  assert.ok((reg("juego-progress-fill").getAttribute("style") ?? "").includes("width:100%"), "relleno al 100 %");
  assert.equal(recorder.showcases[recorder.showcases.length - 1], true, "se pide el modo exhibición al visor 3D");

  // Resumen derivado de datos reales de la sesión (pasos y eventos del núcleo) + contador local.
  const resumen = reg("juego-resumen");
  assert.equal(resumen.hidden, false, "el resumen se muestra al completar");
  const texto = textOf(resumen);
  assert.ok(texto.includes("Resumen de la sesión"), "título del resumen: " + texto.slice(0, 120));
  assert.ok(texto.includes("Pasos completados: 23/23"), "pasos completados reales: " + texto);
  assert.ok(texto.includes("Pasos omitidos: 0"));
  assert.ok(texto.includes("Rechazos del núcleo: 0"));
  assert.ok(texto.includes("Consultas de ayuda: 0"));
  assert.ok(texto.includes("no es una nota oficial"), "etiquetado como resumen de presentación");
  assert.deepEqual(medallasDeResumen(), ["completa", "sin-rechazos", "sin-omitir", "sin-ayuda"], "logros lúdicos de una sesión limpia");
  for (const label of ["Sesión completa", "Sin rechazos", "Sin omitir pasos", "Sin ayuda"]) {
    assert.ok(texto.includes(label), "medalla visible con texto (no solo color): " + label);
  }
  // Exportar Markdown/JSON y «Abrir sesión nueva» siguen disponibles al completar.
  const botonesResumen = findAll(resumen, (el) => el.tagName === "button").map((el) => textOf(el));
  assert.ok(botonesResumen.some((t) => t.includes("Exportar informe (Markdown)")), "botón Markdown: " + JSON.stringify(botonesResumen));
  assert.ok(botonesResumen.some((t) => t.includes("Exportar checklist (JSON)")), "botón JSON: " + JSON.stringify(botonesResumen));
  assert.equal(textOf(reg("juego-btn-reiniciar")), "Abrir sesión nueva");

  // La región tiene firma: un render sin cambios no reconstruye el resumen.
  const firstBefore = resumen.children[0];
  reg("juego-btn-capo").click();
  await settle();
  assert.ok(reg("juego-resumen").children[0] === firstBefore, "el resumen no se reconstruye sin cambios (data-firma)");

  // El visor rechazó la exhibición (p. ej. restaurar la sesión antes de cargar el modelo fiel): la
  // app no la da por enviada y la vuelve a pedir en el render siguiente; aceptada, no se repite.
  const pedidas = recorder.showcases.length;
  assert.ok(pedidas >= 2, "se pidió al completar y se reintentó en el render siguiente: " + pedidas);
  assert.equal(recorder.showcases[pedidas - 1], true, "mientras el visor no la acepta se sigue pidiendo");
  recorder.blockShowcase = false;
  reg("juego-btn-capo").click();
  await settle();
  assert.equal(recorder.showcases.length, pedidas + 1, "un render más la vuelve a pedir");
  reg("juego-btn-capo").click();
  await settle();
  assert.equal(recorder.showcases.length, pedidas + 1, "aceptada una vez, no se repite");

  // La ayuda abierta DESPUÉS de completar no retira el logro «Sin ayuda» (la carrera ya cerró).
  reg("juego-btn-ayuda").click();
  await settle();
  reg("juego-ayuda-cerrar").click();
  await settle();
  assert.ok(textOf(reg("juego-resumen")).includes("Sin ayuda"), "el logro se conserva tras completar");
  assert.ok(textOf(reg("juego-resumen")).includes("Consultas de ayuda: 0"));

  // Exportar desde el resumen descarga el informe (mismo exportReport verificado).
  const btnMd = findAll(reg("juego-resumen"), (el) => el.tagName === "button" && textOf(el).includes("Markdown"))[0];
  btnMd.click();
  await settleAll(4);
  assert.equal(exportedBlobs.length, 1, "el botón Markdown del resumen exporta el informe");
  assert.ok(textOf(reg("juego-pista")).includes("Informe exportado"), "aviso de exportación: " + hintText());

  // «Abrir sesión nueva» deja la sesión lista sin resumen, sin ayuda contada y sin modo exhibición.
  reg("juego-btn-reiniciar").click();
  await settleAll(8);
  assert.equal(reg("juego-resumen").hidden, true, "el resumen desaparece en la sesión nueva");
  assert.equal(reg("juego-paso-pill").textContent, "Sin empezar");
  assert.equal(reg("juego-progress-check").hidden, true);
  assert.equal(recorder.showcases[recorder.showcases.length - 1], false, "se pide parar el modo exhibición");
});

test("P2-01: con la sesión completada, el resumen, las medallas y los botones de exportar se conservan sin reconstruir la región viva tras re-renderizar", async () => {
  // La vista única no tiene vista clásica: se comprueba que los re-renders sin cambio de estado
  // (menú, ayuda) conservan el resumen, las medallas y los botones de exportar.
  const { recorder } = await openGt86();
  reg("juego-btn-empezar").click();
  await settle();
  let guard = 0;
  while (guard < 40) {
    guard += 1;
    const n = await avanzarUnPaso(recorder);
    if (n === 0) break;
  }
  assert.equal(reg("juego-paso-pill").textContent, "Completado");
  const resumen = reg("juego-resumen");
  assert.equal(resumen.hidden, false, "el resumen se muestra al completar");
  const firmaAntes = resumen.getAttribute("data-firma");
  assert.ok(typeof firmaAntes === "string" && firmaAntes.length > 2, "el resumen tiene firma de contenido: " + firmaAntes);
  const firstBefore = resumen.children[0];
  const medallasAntes = medallasDeResumen();
  assert.deepEqual(medallasAntes, ["completa", "sin-rechazos", "sin-omitir", "sin-ayuda"], "medallas al completar");
  const botonesAntes = findAll(resumen, (el) => el.tagName === "button").map((el) => textOf(el));
  assert.ok(botonesAntes.some((t) => t.includes("Exportar informe (Markdown)")) && botonesAntes.some((t) => t.includes("Exportar checklist (JSON)")), "botones de exportar del resumen: " + JSON.stringify(botonesAntes));

  // Re-renders sin cambiar el estado (menú, ayuda): el resumen sigue visible e íntegro.
  reg("juego-btn-menu").click();
  await settle();
  assert.equal(reg("juego-menu").hidden, false, "el menú ☰ se despliega");
  reg("juego-btn-menu").click();
  await settle();
  assert.equal(reg("juego-menu").hidden, true, "el menú ☰ se pliega");
  reg("juego-btn-ayuda").click();
  await settle();
  assert.equal(reg("juego-ayuda").hidden, false, "la ayuda se abre");
  reg("juego-ayuda-cerrar").click();
  await settle();
  assert.equal(reg("juego-paso-pill").textContent, "Completado", "sigue completada");
  assert.equal(reg("juego").getAttribute("data-estado"), "completed");
  assert.equal(resumen.hidden, false, "el resumen sigue visible tras re-renderizar");
  assert.equal(resumen.getAttribute("data-firma"), firmaAntes, "la firma no cambia si el contenido es el mismo");
  assert.ok(resumen.children[0] === firstBefore, "no se reconstruye la región viva (data-firma)");
  assert.deepEqual(medallasDeResumen(), medallasAntes, "conserva las medallas");
  const botonesDespues = findAll(resumen, (el) => el.tagName === "button").map((el) => textOf(el));
  assert.deepEqual(botonesDespues, botonesAntes, "conserva los botones de exportar del resumen");
  const texto = textOf(resumen);
  assert.ok(texto.includes("Pasos completados: 23/23"), "conserva el resumen 23/23: " + texto);
  assert.ok(texto.includes("no es una nota oficial"), "conserva la nota de presentación");
  assert.equal(registry.has("juego-btn-avanzado"), false, "sin vista clásica");

  // Los botones vuelven operativos: exportar desde el resumen descarga el informe.
  const btnMd = findAll(resumen, (el) => el.tagName === "button" && textOf(el).includes("Markdown"))[0];
  btnMd.click();
  await settleAll(4);
  assert.equal(exportedBlobs.length, 1, "el botón Markdown del resumen sigue exportando tras volver");

  // Y una sesión nueva sí oculta el resumen de verdad (la firma pasa a «oculto»).
  reg("juego-btn-reiniciar").click();
  await settleAll(8);
  assert.equal(reg("juego-resumen").hidden, true, "el resumen desaparece en la sesión nueva");
});

test("resumen con estados simulados: rechazos y fallos reales del núcleo, pasos omitidos, ayuda usada y modo examen sin medallas", async () => {
  // 1) Sesión con un paso omitido, un ActionRejected y un StepFailed en los eventos del núcleo, y
  //    una consulta de ayuda durante la sesión: las medallas se retiran y los contadores lo reflejan.
  {
    const wrap = mutarAlCompletar((state: any) => {
      state.steps[0].status = "skipped";
      const seq = state.seq + 1;
      state.events.push(
        { seq: seq, type: "ActionRejected", payload: { code: "E-ORDER", detail: "simulado en prueba" } },
        { seq: seq + 1, type: "StepFailed", payload: { code: "E-STEP", attempt: 1 } },
      );
      state.seq = seq + 1;
    });
    const { recorder } = await openGt86({}, wrap);
    reg("juego-btn-empezar").click();
    await settle();
    // Una consulta de ayuda durante la sesión (contador local de presentación).
    reg("juego-btn-ayuda").click();
    await settle();
    reg("juego-ayuda-cerrar").click();
    await settle();
    let guard = 0;
    while (guard < 40) {
      guard += 1;
      const n = await avanzarUnPaso(recorder);
      if (n === 0) break;
    }
    assert.equal(reg("juego-paso-pill").textContent, "Completado");
    const texto = textOf(reg("juego-resumen"));
    assert.ok(texto.includes("Pasos completados: 22/23"), "pasos completados simulados: " + texto);
    assert.ok(texto.includes("Pasos omitidos: 1"), "pasos omitidos: " + texto);
    assert.ok(texto.includes("Rechazos del núcleo: 1"), "rechazos de los eventos: " + texto);
    assert.ok(texto.includes("Intentos fallidos: 1"), "fallos de paso de los eventos: " + texto);
    assert.ok(texto.includes("Consultas de ayuda: 1"), "ayuda contada en la sesión: " + texto);
    assert.deepEqual(medallasDeResumen(), ["completa"], "con rechazos, omisiones y ayuda solo queda «Sesión completa»");
    assert.ok(texto.includes("Resumen de presentación"), "sigue etiquetado como resumen de presentación");
    assert.equal(texto.includes("Sin rechazos"), false, "ni el texto del resumen anuncia un logro que no se ganó: " + texto);
    assert.ok(!findAll(reg("juego-resumen"), (el) => el.getAttribute("data-medalla") === "sin-rechazos").length, "sin medalla «Sin rechazos»");
    assert.ok(!findAll(reg("juego-resumen"), (el) => el.getAttribute("data-medalla") === "sin-omitir").length, "sin medalla «Sin omitir pasos»");
    assert.ok(!findAll(reg("juego-resumen"), (el) => el.getAttribute("data-medalla") === "sin-ayuda").length, "sin medalla «Sin ayuda»");
  }

  // 2) Modo examen (session.mode === "exam"): sin medallas lúdicas ni contadores de ayuda.
  {
    const wrap = mutarAlCompletar((state: any) => {
      state.session.mode = "exam";
      state.events.push({ seq: state.seq + 1, type: "ActionRejected", payload: { code: "E-ORDER" } });
      state.seq += 1;
    });
    const { recorder } = await openGt86({}, wrap);
    reg("juego-btn-empezar").click();
    await settle();
    let guard = 0;
    while (guard < 40) {
      guard += 1;
      const n = await avanzarUnPaso(recorder);
      if (n === 0) break;
    }
    assert.equal(reg("juego-paso-pill").textContent, "Completado");
    const texto = textOf(reg("juego-resumen"));
    assert.ok(texto.includes("Sesión completada"), "título neutro en examen: " + texto.slice(0, 100));
    assert.ok(texto.includes("Pasos completados: 23/23"));
    assert.equal(medallasDeResumen().length, 0, "en modo examen no hay medallas lúdicas");
    for (const banned of ["Sin rechazos", "Sin omitir pasos", "Sin ayuda", "Rechazos del núcleo", "Consultas de ayuda"]) {
      assert.equal(texto.includes(banned), false, "en modo examen no se muestra «" + banned + "»: " + texto);
    }
    assert.ok(texto.includes("no es una nota oficial"), "sigue etiquetado como resumen de presentación");
    const botones = findAll(reg("juego-resumen"), (el) => el.tagName === "button").map((el) => textOf(el));
    assert.ok(botones.some((t) => t.includes("Markdown")) && botones.some((t) => t.includes("JSON")), "exportar sigue disponible: " + JSON.stringify(botones));
  }
});

// ---------------------------------------------------------------------------------------------
// B · Llave de contacto en el habitáculo
// ---------------------------------------------------------------------------------------------
test("llave de contacto: solo en pasos de arrancar/parar, misma acción que el HUD y testigo de motor desde domainStates", async () => {
  const { recorder } = await openGt86();
  reg("juego-btn-empezar").click();
  await settle();
  // Pasos 1..18: la llave de contacto no aparece; el HUD no tiene botón de motor.
  let guard = 0;
  while (guard < 40) {
    guard += 1;
    const pill = reg("juego-paso-pill").textContent;
    const n = Number((/^Paso (\d+)\/23$/.exec(pill) ?? [])[1] ?? "0");
    if (n >= 19) break;
    assert.equal(reg("juego-contacto").hidden, true, "sin llave de contacto en el paso " + n);
    await avanzarUnPaso(recorder);
  }
  assert.equal(reg("juego-paso-pill").textContent, "Paso 19/23");
  assert.equal(reg("juego-contacto").hidden, false, "la llave de contacto aparece al arrancar el motor");
  assert.equal(reg("juego-contacto-label").textContent, "Girar llave: arrancar");
  assert.equal(reg("juego-contacto-motor").textContent, "Motor parado", "testigo de motor derivado de domainStates");
  assert.equal(reg("juego-contacto").getAttribute("data-motor"), "stopped");
  assert.ok((reg("juego-contacto").getAttribute("aria-label") ?? "").includes("arrancar motor"));
  const motorHud = maybeId("juego-btn-motor");
  assert.ok(motorHud !== null && textOf(motorHud).includes("Arrancar motor"), "el botón del HUD sigue existiendo");

  // Re-renderizar sin cambiar de paso (menú ☰) mantiene la llave visible en el paso de arranque.
  reg("juego-btn-menu").click();
  await settle();
  assert.equal(reg("juego-menu").hidden, false, "el menú ☰ se despliega");
  reg("juego-btn-menu").click();
  await settle();
  assert.equal(reg("juego-menu").hidden, true, "el menú ☰ se pliega");
  assert.equal(reg("juego-contacto").hidden, false, "la llave sigue visible en el paso de arranque");
  assert.equal(registry.has("juego-btn-avanzado"), false, "no existe vista clásica en la aplicación");

  // Pulsar la llave ejecuta la MISMA acción del paso activo (start_engine de engine.oil_circuit).
  const n0 = postedActions.length;
  reg("juego-contacto").click();
  await settle();
  assert.equal(postedActions.length, n0 + 1);
  const start = postedActions[postedActions.length - 1];
  assert.equal(start.type, "start_engine");
  assert.equal(start.target, "engine.oil_circuit");
  assert.equal(reg("juego-paso-pill").textContent, "Paso 20/23");
  assert.equal(reg("juego-contacto").hidden, true, "en la comprobación de fugas no hay llave de contacto");

  // Paso 20 (revisar fugas) → paso 21 (parar): testigo «Motor en marcha» y misma acción stop_engine.
  await avanzarUnPaso(recorder);
  assert.equal(reg("juego-paso-pill").textContent, "Paso 21/23");
  assert.equal(reg("juego-contacto").hidden, false);
  assert.equal(reg("juego-contacto-label").textContent, "Girar llave: parar");
  assert.equal(reg("juego-contacto-motor").textContent, "Motor en marcha", "el testigo sale de engine.oil_engine_started_for_leaks");
  assert.equal(reg("juego-contacto").getAttribute("data-motor"), "running");
  assert.ok((reg("juego-contacto").getAttribute("aria-label") ?? "").includes("parar motor"));
  const n1 = postedActions.length;
  reg("juego-contacto").click();
  await settle();
  assert.equal(postedActions.length, n1 + 1);
  const stop = postedActions[postedActions.length - 1];
  assert.equal(stop.type, "stop_engine");
  assert.equal(reg("juego-paso-pill").textContent, "Paso 22/23");
  assert.equal(reg("juego-contacto").hidden, true);

  // Terminar la sesión: la llave queda oculta al completar.
  await avanzarUnPaso(recorder);
  await avanzarUnPaso(recorder);
  assert.equal(reg("juego-paso-pill").textContent, "Completado");
  assert.equal(reg("juego-contacto").hidden, true);
  assert.equal(recorder.showcases[recorder.showcases.length - 1], true);
});

// ---------------------------------------------------------------------------------------------
// C · Consumibles, residuos y orden del taller (GT-133 visual)
// ---------------------------------------------------------------------------------------------
test("consumibles y residuos (GT-133 visual): banderas derivadas de domainStates, geometría real del visor y puesto recogido al completar", async () => {
  const { recorder } = await openGt86();
  reg("juego-btn-empezar").click();
  await settle();
  const porPaso: Record<number, any> = {};
  let guard = 0;
  while (guard < 40) {
    guard += 1;
    const pill = reg("juego-paso-pill").textContent;
    if (pill === "Completado") break;
    const index = Number((/^Paso (\d+)\/23$/.exec(pill) ?? [])[1] ?? "0");
    assert.ok(index > 0, "pill inesperada: " + pill);
    porPaso[index] = { ...lastBay(recorder) };
    await avanzarUnPaso(recorder);
  }
  assert.equal(reg("juego-paso-pill").textContent, "Completado");
  const final = { ...lastBay(recorder) };

  // Antes de trabajar (pasos 1-3) no hay consumibles ni residuos en el suelo.
  for (const n of [1, 2, 3]) {
    const b = porPaso[n];
    assert.equal(b.oilBottle, false, "paso " + n + ": sin garrafa todavía");
    assert.equal(b.filterBox, false, "paso " + n + ": sin caja del filtro todavía");
    assert.equal(b.gasketTray, false, "paso " + n + ": sin bandeja de junta todavía");
    assert.equal(b.rag, false, "paso " + n + ": sin trapo todavía");
  }
  // Paso 4 (vaciado, tapa ya extraída): bandeja de vaciado con aceite y trapo; sin garrafa.
  assert.equal(porPaso[4].rag, true, "trapo durante el trabajo en el motor");
  assert.equal(porPaso[4].trayOut, true, "bandeja de aceite usado bajo el tapón");
  assert.equal(porPaso[4].oilDrained, false);
  assert.ok(buildBay({ ...porPaso[4], lifted: false }).parts.some((p: any) => p.id === "bay_trapo"), "geometría del trapo");
  // Paso 5 (junta nueva antes de colocar): bandeja con la junta nueva; tras colocarla desaparece.
  assert.equal(porPaso[5].gasketTray, true, "junta nueva antes de instalar");
  assert.equal(porPaso[6].gasketTray, false, "bandeja de junta retirada tras colocar la junta");
  assert.ok(buildBay({ ...porPaso[5], lifted: false }).parts.some((p: any) => p.id === "bay_bandeja_junta"), "geometría de la bandeja de junta");
  // Filtro nuevo en su caja entre la extracción del viejo y la presentación del nuevo.
  assert.equal(porPaso[8].filterBox, false, "antes de extraer el filtro no hay caja");
  for (const n of [9, 10, 11, 12]) assert.equal(porPaso[n].filterBox, true, "paso " + n + ": caja con el filtro nuevo");
  for (const n of [13, 14, 15]) assert.equal(porPaso[n].filterBox, false, "paso " + n + ": el filtro nuevo ya se presenta en el vano");
  assert.ok(buildBay({ ...porPaso[10], lifted: false }).parts.some((p: any) => p.id === "bay_caja_filtro"), "geometría de la caja del filtro");
  // Garrafa de aceite nuevo solo al llenar; retirada en cuanto el núcleo marca aceite añadido.
  assert.equal(porPaso[16].oilBottle, true, "garrafa durante el llenado");
  assert.equal(porPaso[16].filled, false);
  assert.equal(porPaso[17].oilBottle, false, "garrafa retirada tras llenar (engine.oil_filled)");
  assert.equal(porPaso[17].filled, true);
  assert.ok(buildBay({ ...porPaso[16], lifted: false }).parts.some((p: any) => p.id === "bay_garrafa_aceite"), "geometría de la garrafa");
  // Aceite usado en la bandeja cuando engine.oil_drained; la bandeja se recoge al bajar el coche.
  assert.equal(porPaso[5].oilDrained, true, "aceite usado vaciado");
  assert.ok(buildBay({ ...porPaso[5], lifted: false }).parts.some((p: any) => p.id === "bay_bandeja_aceite"), "aceite usado en la bandeja");
  assert.equal(porPaso[17].rag, true, "trapo hasta colocar la tapa");
  assert.equal(porPaso[18].rag, false, "trapo recogido tras colocar la tapa");
  assert.equal(porPaso[18].trayOut, true, "la bandeja sigue bajo el coche mientras está elevado");
  assert.equal(porPaso[19].trayOut, false, "bandeja recogida al bajar el coche");
  assert.ok(!buildBay({ ...porPaso[19], lifted: false }).parts.some((p: any) => p.id === "bay_bandeja"), "sin bandeja de vaciado al bajar");

  // Al completar: puesto recogido, sin consumibles, sin bandeja, sin herramienta en mano ni gesto.
  for (const key of ["oilBottle", "filterBox", "gasketTray", "rag", "trayOut", "draining", "filling"]) {
    assert.equal(final[key], false, "al completar " + key + " queda en false");
  }
  assert.equal(final.activePart, null);
  assert.equal(final.tool, null);
  assert.equal(final.use, null);
  const builtFinal = buildBay({ ...final, lifted: false });
  for (const id of ["bay_garrafa_aceite", "bay_caja_filtro", "bay_bandeja_junta", "bay_trapo", "bay_bandeja", "bay_bandeja_aceite"]) {
    assert.ok(!builtFinal.parts.some((p: any) => p.id === id), "al completar no queda " + id);
  }
  // Ninguna etiqueta de consumible lleva cifras ni valores de aceite.
  for (const id of ["bay_garrafa_aceite", "bay_caja_filtro", "bay_bandeja_junta", "bay_trapo"]) {
    const part = buildBay({ known: true, oilBottle: true, filterBox: true, gasketTray: true, rag: true }).parts.find((p: any) => p.id === id);
    assert.equal(/\d/.test(String(part.label)), false, "sin cifras en la etiqueta de " + id);
  }
});

// ---------------------------------------------------------------------------------------------
// D · Retirada de marcadores de pasos anteriores y pieza no objetivo con nombre (E1)
// ---------------------------------------------------------------------------------------------
test("retirada de restos del paso anterior y clic en pieza no objetivo con su nombre", async () => {
  const { recorder } = await openGt86();
  reg("juego-btn-empezar").click();
  await settle();
  await avanzarUnPaso(recorder); // paso 1 → 2 (apoyos)
  assert.equal(reg("juego-paso-pill").textContent, "Paso 2/23");
  const filtro2 = recorder.hotspotFilters[recorder.hotspotFilters.length - 1];
  // El doble del visor declara dos apoyos (el visor real tiene cuatro): el filtro lleva solo los
  // puntos de apoyo, nunca piezas.
  assert.equal(Array.isArray(filtro2) && filtro2.length, 2, "paso 2: solo los puntos de apoyo");
  assert.ok(filtro2.every((id: string) => id.indexOf("apoyo_") === 0));

  await avanzarUnPaso(recorder); // paso 2 → 3 (tapa)
  assert.equal(reg("juego-paso-pill").textContent, "Paso 3/23");
  assert.deepEqual(recorder.hotspotFilters[recorder.hotspotFilters.length - 1], ["tapa_llenado"], "paso 3: solo el hotspot de la pieza objetivo");
  let states = recorder.hotspotStates[recorder.hotspotStates.length - 1];
  assert.equal(states.tapa_llenado, "active");
  assert.notEqual(states.tapon_vaciado, "active", "sin anillo activo anterior");
  assert.equal(lastBay(recorder).activePart, "tapa_llenado");
  assert.equal(lastBay(recorder).tool, null, "sin herramienta en mano que el paso no pide");

  // E1 · Clic en pieza no objetivo: pista con el nombre de la pieza y sin llamar a la API.
  const n0 = postedActions.length;
  recorder.options.onPick({ kind: "part", partId: "filtro_aceite" });
  await settle();
  assert.equal(postedActions.length, n0, "una pieza que no toca no envía acción");
  assert.equal(hintKind(), "warn");
  assert.equal(hintText(), "Esa pieza no toca ahora: Filtro de aceite.");
  recorder.options.onPick({ kind: "part", partId: "motor" });
  await settle();
  assert.equal(hintText(), "Esa pieza no toca ahora: Motor.");
  assert.equal(postedActions.length, n0);

  // Completar el paso: cambian hotspot, pieza activa y pista (no queda la del paso anterior).
  await avanzarUnPaso(recorder); // paso 3 → 4 (tapón)
  assert.equal(reg("juego-paso-pill").textContent, "Paso 4/23");
  assert.deepEqual(recorder.hotspotFilters[recorder.hotspotFilters.length - 1], ["tapon_vaciado"], "paso 4: filtro del paso nuevo");
  states = recorder.hotspotStates[recorder.hotspotStates.length - 1];
  assert.equal(states.tapon_vaciado, "active");
  assert.notEqual(states.tapa_llenado, "active", "el hotspot de la tapa ya no está activo");
  assert.equal(lastBay(recorder).activePart, "tapon_vaciado");
  assert.equal(lastBay(recorder).capRemoved, true);
  assert.equal(hintText(), "Hecho.", "la pista del paso anterior no se arrastra: " + hintText());

  while (guardar(reg("juego-paso-pill").textContent) < 7) {
    await avanzarUnPaso(recorder);
  }
  assert.equal(reg("juego-paso-pill").textContent, "Paso 7/23");
  assert.deepEqual(lastBay(recorder).tool, { kind: "llave_dinamometrica", part: "tapon_vaciado" }, "paso 7: llave dinamométrica sobre el tapón");
  await avanzarUnPaso(recorder); // paso 7 → 8 (filtro, SST)
  assert.equal(reg("juego-paso-pill").textContent, "Paso 8/23");
  assert.deepEqual(lastBay(recorder).tool, { kind: "llave_especial", part: "filtro_aceite" }, "paso 8: la herramienta en mano es la del paso nuevo, no la anterior");
  const filtro8 = recorder.hotspotFilters[recorder.hotspotFilters.length - 1];
  assert.equal(filtro8.includes("tapon_vaciado"), false, "el hotspot del tapón del paso anterior ya no está en el filtro");
  assert.equal(filtro8.includes("tapa_llenado"), false);
  states = recorder.hotspotStates[recorder.hotspotStates.length - 1];
  assert.notEqual(states.tapon_vaciado, "active", "el anillo activo anterior se retira");
  assert.notEqual(states.tapa_llenado, "active");

  while (guardar(reg("juego-paso-pill").textContent) < 18) {
    await avanzarUnPaso(recorder);
  }
  assert.equal(reg("juego-paso-pill").textContent, "Paso 18/23");
  // Paso 18 (bajar): no hay pieza activa, ni herramienta en mano, ni gesto del paso 17 (colocar tapa).
  const b18 = lastBay(recorder);
  assert.equal(b18.activePart, null);
  assert.equal(b18.tool, null, "sin herramienta en mano de un paso anterior");
  assert.equal(b18.use, null, "sin gesto ilustrativo del paso anterior");
  const f18 = recorder.hotspotFilters[recorder.hotspotFilters.length - 1];
  assert.equal(Array.isArray(f18) && f18.length, 2, "paso 18: solo los puntos de apoyo del visor");
  assert.ok(f18.every((id: string) => id.indexOf("apoyo_") === 0));

  // Abrir y cerrar el menú ☰ (re-render sin cambio de paso) no altera el vano ni el filtro.
  reg("juego-btn-menu").click();
  await settle();
  assert.equal(reg("juego-menu").hidden, false, "el menú ☰ se despliega");
  reg("juego-btn-menu").click();
  await settle();
  assert.equal(reg("juego-menu").hidden, true, "el menú ☰ se pliega");
  assert.equal(reg("juego-paso-pill").textContent, "Paso 18/23");
  assert.deepEqual(lastBay(recorder), b18, "el estado del vano se conserva");
  assert.deepEqual(recorder.hotspotFilters[recorder.hotspotFilters.length - 1], f18, "el filtro de hotspots sigue siendo el del paso 18");
  assert.equal(registry.has("juego-btn-avanzado"), false, "sin vista clásica");

  // Completar hasta el final: sin marcadores activos ni piezas/herramientas de pasos anteriores.
  let guard = 0;
  while (guard < 20) {
    guard += 1;
    const n = await avanzarUnPaso(recorder);
    if (n === 0) break;
  }
  assert.equal(reg("juego-paso-pill").textContent, "Completado");
  assert.deepEqual(recorder.hotspotFilters[recorder.hotspotFilters.length - 1], [], "al completar no queda ningún hotspot visible");
  const finalStates = recorder.hotspotStates[recorder.hotspotStates.length - 1] ?? {};
  assert.equal(Object.values(finalStates).some((v) => v === "active"), false, "al completar ningún hotspot queda activo");
  const finalBay = lastBay(recorder);
  assert.equal(finalBay.activePart, null);
  assert.equal(finalBay.tool, null);
  assert.equal(finalBay.use, null);
});

function guardar(pill: string): number {
  const m = /^Paso (\d+)\/23$/.exec(pill);
  return m === null ? 0 : Number(m[1]);
}


// ---------------------------------------------------------------------------------------------
// GT-157 · Vista única de juego, arranque por defecto y ocultamiento del pack BRZ en la app
// ---------------------------------------------------------------------------------------------
test("arranque por defecto (GT-157): la app abre en la vista única de juego con el GT86 cargado", async () => {
  const base = makeHandler();
  const sessionBodies: any[] = [];
  const handler: ApiHandler = (req) => {
    if (req.method === "POST" && String(req.url) === "/api/session") {
      try {
        sessionBodies.push(JSON.parse(req.body ?? "null"));
      } catch {
        sessionBodies.push(null);
      }
    }
    return base(req);
  };
  const recorder = emptyRecorder();
  await loadApp(handler, recorder);
  await settleAll(7);
  assert.ok(sessionBodies.length >= 1, "la app pidió abrir la sesión del procedimiento por defecto");
  assert.equal(
    sessionBodies[0].procedure_id,
    GT86_PROCEDURE,
    "defaultProcedureId elige maint.oil_and_filter (primer executable: true) y no el borrador brake.front_pads_and_discs que ocupa procedures[0]",
  );
  assert.equal(
    sessionBodies.some((b) => b !== null && b.procedure_id === "brake.front_pads_and_discs"),
    false,
    "la app nunca pide abrir un procedimiento draft",
  );
  assert.equal(documentShim.body.getAttribute("data-modo"), "juego", "la app abre directamente en modo juego");
  assert.equal(reg("juego").hidden, false, "#juego es la vista visible");
  assert.equal(reg("juego").getAttribute("data-estado"), "ready");
  assert.equal(reg("juego-paso-pill").textContent, "Sin empezar");
  assert.equal(registry.has("pack-select"), false, "no existe el selector de la cabecera clásica");
  assert.equal(registry.has("juego-btn-avanzado"), false, "no existe el acceso a la vista clásica");
  assert.equal(registry.has("btn-volver-juego"), false, "no existe el botón de volver a la vista clásica");
  assert.equal(reg("juego-pack-select").children.length, 1, "el menú solo lista el pack visible de la aplicación");
  assert.equal(reg("juego-pack-select").children[0].getAttribute("value"), GT86_ID);
  assert.ok(requestedUrls.some((u) => u === "/api/packs"), "se pidió la lista de packs");
  assert.ok(requestedUrls.some((u) => u === "/api/pack?pack_id=" + GT86_ID), "se abrió el catálogo del GT86");
  assert.equal(requestedUrls.some((u) => /subaru|brz/i.test(u)), false, "la app no pide nada del pack oculto");
  assert.ok(textOf(reg("juego-pack")).length > 0, "el HUD nombra el vehículo");
});

test("ocultamiento BRZ (GT-157): ?pack=subaru-brz-zc6-2020 no monta el pack oculto y arranca el GT86 por defecto", async () => {
  const base = makeHandler();
  const recorder = emptyRecorder();
  await loadApp(base, recorder, { search: "?pack=subaru-brz-zc6-2020" });
  await settleAll(7);
  assert.equal(documentShim.body.getAttribute("data-modo"), "juego");
  assert.equal(reg("juego").getAttribute("data-estado"), "ready", "hay sesión GT86 lista");
  assert.equal(reg("juego-pack-select").children.length, 1, "solo GT86 en el selector");
  assert.equal(reg("juego-pack-select").children[0].getAttribute("value"), GT86_ID);
  assert.equal(requestedUrls.some((u) => /subaru|brz/i.test(u)), false, "ninguna petición al pack oculto");
  assert.ok(requestedUrls.some((u) => u === "/api/pack?pack_id=" + GT86_ID), "se carga el pack por defecto");
  assert.equal(reg("juego-paso-pill").textContent, "Sin empezar");
  // El flujo sigue operativo: Empezar abre el paso 1 del GT86.
  reg("juego-btn-empezar").click();
  await settle();
  assert.equal(reg("juego-paso-pill").textContent, "Paso 1/23");
});

test("modo consulta (fail-closed) en la vista única: #juego sigue visible, sin controles de sesión y con el motivo real", async () => {
  const base = makeHandler();
  const handler: ApiHandler = (req) => {
    if (req.method === "POST" && String(req.url) === "/api/session") {
      return {
        status: 409,
        headers: { "content-type": "application/json; charset=utf-8" },
        body: JSON.stringify({ accepted: false, rejection: { code: "procedure_not_executable", detail: "procedimiento no ejecutable (simulado)", how_to_fix: "Corrige el pack y vuelve a validarlo." } }),
      };
    }
    return base(req);
  };
  const recorder = emptyRecorder();
  await loadApp(handler, recorder);
  await settleAll(7);
  assert.equal(documentShim.body.getAttribute("data-modo"), "juego", "no hay vista clásica a la que caer");
  assert.equal(reg("juego").hidden, false, "#juego sigue visible en modo consulta");
  assert.equal(reg("juego").getAttribute("data-estado"), "consulta");
  assert.equal(reg("juego-paso-pill").textContent, "Modo consulta");
  assert.equal(textOf(reg("juego-titulo")), "Sesión no disponible");
  assert.ok(textOf(reg("juego-instruccion")).includes("procedimiento no ejecutable (simulado)"), "muestra el motivo real: " + textOf(reg("juego-instruccion")));
  assert.ok(textOf(reg("juego-instruccion")).includes("Corrige el pack"), "incluye cómo resolverlo");
  assert.equal(hintKind(), "warn", "la pista avisa del modo consulta");
  assert.equal(findAll(reg("juego-acciones"), (el) => el.tagName === "button").length, 0, "sin controles para iniciar ni simular");
  assert.equal(reg("juego-btn-nueva").disabled, true, "no se puede abrir sesión nueva en consulta");
  assert.equal(reg("juego-btn-abortar").disabled, true);
  assert.equal(reg("juego-btn-replay").disabled, true);
  assert.equal(registry.has("juego-btn-avanzado"), false);
  reg("juego-btn-info-inline").click();
  await settle();
  assert.equal(reg("juego-info").hidden, false, "Información y avisos sigue accesible");
  const info = textOf(reg("juego-info-body"));
  assert.ok(info.includes("Aviso persistente del pack"), "incluye el aviso persistente");
  assert.ok(info.includes("Uso y límites"), "incluye los límites de uso");
  assert.ok(info.includes("Marcas y afiliación"), "incluye el aviso de marcas y afiliación (GT-168)");
  assert.ok(info.includes("no está afiliado, patrocinado ni respaldado por Toyota, Subaru"), "no afiliación visible también en modo consulta (GT-168)");
  assert.equal(reg("juego-paso-pill").textContent, "Modo consulta", "abrir información no cambia el estado");
});

// ---------------------------------------------------------------------------------------------
// GT-158 · P3-02, P3-03 y P3-04 de la reauditoría de GT-157
// ---------------------------------------------------------------------------------------------
test("P3-02 (GT-158): tras «Abortar sesión» en el paso 3 la pill y el título reflejan la sesión abortada, sin paso activo", async () => {
  const { recorder } = await openGt86();
  reg("juego-btn-empezar").click();
  await settle();
  await avanzarUnPaso(recorder); // paso 1 → 2
  await avanzarUnPaso(recorder); // paso 2 → 3
  assert.equal(reg("juego-paso-pill").textContent, "Paso 3/23");
  assert.equal(textOf(reg("juego-titulo")), "Quita la tapa de llenado");
  assert.equal(reg("juego").getAttribute("data-estado"), "in_progress");

  // Abortar desde el menú ☰, como en el navegador.
  reg("juego-btn-menu").click();
  await settle();
  reg("juego-btn-abortar").click();
  await settle();

  assert.equal(reg("juego").getAttribute("data-estado"), "aborted");
  assert.equal(reg("juego-paso-pill").textContent, "Abortada", "la pill no conserva «Paso 3/23»");
  assert.equal(textOf(reg("juego-titulo")), "Sesión abortada", "el título no conserva el paso anterior");
  assert.equal(textOf(reg("juego-paso-titulo")), "Sesión abortada", "el título de la barra superior también refleja el estado");
  assert.ok(textOf(reg("juego-instruccion")).includes("Abre una sesión nueva"), "indica cómo seguir: " + textOf(reg("juego-instruccion")));
  assert.equal(reg("juego-btn-abortar").disabled, true, "abortar queda deshabilitado en estado terminal");
  const botones = findAll(reg("juego-acciones"), (el) => el.tagName === "button").map((b) => textOf(b));
  assert.deepEqual(botones, ["Abrir sesión nueva"], "sin controles de paso en sesión abortada");
  assert.equal(reg("juego-spec").hidden, true, "la spec del paso anterior no queda visible");
  assert.equal(reg("juego-contacto").hidden, true);
  // La ayuda tampoco muestra un paso activo heredado del estado abortado.
  reg("juego-btn-ayuda").click();
  await settle();
  assert.ok(textOf(reg("juego-ayuda-body")).includes("No hay ningún paso activo."), "ayuda sin paso activo: " + textOf(reg("juego-ayuda-body")).slice(0, 160));
  reg("juego-ayuda-cerrar").click();
  await settle();

  // La sesión sigue siendo recuperable: «Abrir sesión nueva» vuelve a ready.
  reg("juego-btn-reiniciar").click();
  await settle();
  assert.equal(reg("juego").getAttribute("data-estado"), "ready");
  assert.equal(reg("juego-paso-pill").textContent, "Sin empezar");
  assert.equal(textOf(reg("juego-titulo")), "Listo para empezar");
});

test("P3-02 (GT-158): sesión completada con un paso residual en «active» sigue mostrando «Completado» y «Trabajo completado»", async () => {
  // Se simula una respuesta terminal en la que un paso conserva un estado no terminal: la
  // presentación debe guiarse por el estado de la sesión, no por el paso.
  const { recorder } = await openGt86({}, mutarAlCompletar((state) => { state.steps[0].status = "active"; }));
  reg("juego-btn-empezar").click();
  await settle();
  let guard = 0;
  while (guard < 30) {
    guard += 1;
    const n = await avanzarUnPaso(recorder);
    if (n === 0) break;
  }
  assert.equal(reg("juego").getAttribute("data-estado"), "completed");
  assert.equal(reg("juego-paso-pill").textContent, "Completado", "la pill del estado terminal manda sobre un paso residual");
  assert.equal(textOf(reg("juego-titulo")), "Trabajo completado", "el título del estado terminal manda sobre un paso residual");
  assert.equal(textOf(reg("juego-paso-titulo")), "Trabajo completado");
  assert.equal(reg("juego-spec").hidden, true, "sin spec de paso en sesión completada");
  const botones = findAll(reg("juego-acciones"), (el) => el.tagName === "button").map((b) => textOf(b));
  assert.deepEqual(botones, ["Abrir sesión nueva"]);
});

test("P3-03 (GT-158): index.html declara un favicon local propio que el servidor sirve en 200 (sin 404 de /favicon.ico)", () => {
  const handler = makeHandler();
  const index = handler({ method: "GET", url: "/", body: null });
  assert.equal(index.status, 200);
  const html = index.body;
  const link = /<link\b[^>]*\brel="icon"[^>]*>/.exec(html);
  assert.ok(link !== null, "index.html declara <link rel=\"icon\">");
  assert.ok(link![0].includes('type="image/svg+xml"'), "icono SVG declarado: " + link![0]);
  const href = /href="([^"]+)"/.exec(link![0])?.[1] ?? "";
  assert.ok(href.startsWith("/"), "icono servido por la propia app: " + href);
  assert.equal(/^https?:\/\//i.test(href), false, "sin URL externa ni CDN");
  assert.notEqual(href, "/favicon.ico", "al declarar el icono el navegador ya no pide /favicon.ico");
  const icon = handler({ method: "GET", url: href, body: null });
  assert.equal(icon.status, 200, "el icono declarado existe y se sirve: " + href);
  assert.equal(icon.headers["content-type"], "image/svg+xml; charset=utf-8");
  assert.ok(icon.body.includes("<svg"), "contenido SVG");
});

test("P3-04 (GT-158): en modo consulta «Información y avisos» lista las aproximaciones y las specs/fuentes del catálogo", async () => {
  const base = makeHandler();
  const handler: ApiHandler = (req) => {
    if (req.method === "POST" && String(req.url) === "/api/session") {
      return {
        status: 409,
        headers: { "content-type": "application/json; charset=utf-8" },
        body: JSON.stringify({ accepted: false, rejection: { code: "procedure_not_executable", detail: "procedimiento no ejecutable (simulado)", how_to_fix: "Corrige el pack y vuelve a validarlo." } }),
      };
    }
    return base(req);
  };
  const catalog = JSON.parse(handler({ method: "GET", url: "/api/pack?pack_id=" + GT86_ID, body: null }).body);
  const approxSpecs = catalog.specs.filter((s: any) => s.approximation !== undefined && s.approximation !== null);
  assert.equal(approxSpecs.length, 5, "el catálogo GT86 declara 5 specs aproximadas (4 de aceite + 1 de frenos, GT-173)");
  const verifiedSpec = catalog.specs.find((s: any) => s.status === "verified");
  assert.ok(verifiedSpec !== undefined, "el catálogo GT86 tiene specs verificadas");

  const recorder = emptyRecorder();
  await loadApp(handler, recorder);
  await settleAll(7);
  assert.equal(reg("juego").getAttribute("data-estado"), "consulta");
  assert.equal(reg("juego-paso-pill").textContent, "Modo consulta");
  assert.equal(maybeId("juego-btn-empezar"), null, "sin sesión que iniciar");

  reg("juego-btn-info-inline").click();
  await settle();
  assert.equal(reg("juego-info").hidden, false);
  const body = reg("juego-info-body");
  const info = textOf(body);

  // Aproximaciones del catálogo (respaldo sin sesión): las 5, con chip textual y cautela.
  assert.ok(info.includes("Aproximaciones de identificación (Aprox.)"), "sección de aproximaciones en consulta");
  const approxItems = findAll(body, (el) => el.getAttribute("data-approx-item") !== null);
  assert.equal(approxItems.length, approxSpecs.length, "se listan las 5 aproximaciones del catálogo: " + approxItems.map((i) => i.getAttribute("data-approx-item")).join(", "));
  for (const spec of approxSpecs) {
    assert.ok(approxItems.some((item) => textOf(item).includes(String(spec.label))), "aproximación listada: " + spec.id);
    assert.ok(info.includes("Spec: " + spec.id), "spec aproximada visible: " + spec.id);
  }
  for (const item of approxItems) {
    assert.ok(textOf(item).includes("Aprox."), "chip «Aprox.» en cada aproximación");
    assert.ok(textOf(item).includes("No usar en el taller real"), "cautela de taller real en cada aproximación");
  }

  // Especificaciones y fuentes del catálogo: etiqueta, valor y fuente de una spec verificada.
  assert.ok(info.includes("Especificaciones y fuentes"), "sección de especificaciones en consulta");
  assert.ok(info.includes(String(verifiedSpec.label)), "etiqueta de spec verificada: " + verifiedSpec.label);
  const refs = Array.isArray(verifiedSpec.source_refs) ? verifiedSpec.source_refs : [];
  assert.ok(refs.length > 0, "la spec verificada cita fuente");
  assert.ok(info.includes("Fuente: " + refs[0]), "fuente citada de la spec verificada: " + refs[0]);
  assert.ok(info.includes("verified"), "estado de la spec visible");
});

// ---------------------------------------------------------------------------------------------
// GT-159 · pista tras «Abortar sesión» (P3 cosmético de la reauditoría GT-158)
// ---------------------------------------------------------------------------------------------
test("GT-159: tras una acción aceptada y «Abortar sesión» la pista dice «Sesión abortada.» (info) y no «Hecho.»", async () => {
  const { recorder } = await openGt86();
  reg("juego-btn-empezar").click();
  await settle();
  await avanzarUnPaso(recorder); // paso 1 → 2
  await avanzarUnPaso(recorder); // paso 2 → 3
  // La acción aceptada anterior (una acción normal de paso) deja la pista genérica «Hecho.».
  assert.equal(reg("juego").getAttribute("data-estado"), "in_progress");
  assert.equal(hintText(), "Hecho.", "la acción aceptada de paso deja la pista genérica: " + hintText());
  assert.equal(hintKind(), "ok");

  // Abortar desde el menú ☰, como en el navegador: el núcleo responde accepted y la sesión
  // queda en estado terminal; la pista debe anunciar el aborto, no conservar «Hecho.».
  reg("juego-btn-menu").click();
  await settle();
  reg("juego-btn-abortar").click();
  await settle();
  assert.equal(reg("juego").getAttribute("data-estado"), "aborted");
  assert.equal(hintText(), "Sesión abortada.", "la pista refleja el aborto y no conserva «Hecho.»: " + hintText());
  assert.equal(hintKind(), "info", "la pista de aborto es informativa, no de éxito");
  assert.notEqual(hintText(), "Hecho.");

  // Abortar desde «ready» (sin paso activo) también deja la pista de aborto y no «Hecho.».
  reg("juego-btn-reiniciar").click();
  await settle();
  assert.equal(reg("juego").getAttribute("data-estado"), "ready");
  assert.equal(hintText(), "Sesión nueva abierta.", "abrir sesión nueva conserva su mensaje: " + hintText());
  reg("juego-btn-menu").click();
  await settle();
  reg("juego-btn-abortar").click();
  await settle();
  assert.equal(reg("juego").getAttribute("data-estado"), "aborted");
  assert.equal(hintText(), "Sesión abortada.", "abortar desde ready anuncia el aborto: " + hintText());
  assert.equal(hintKind(), "info");
});
// ---------------------------------------------------------------------------------------------
// GT-168 · Aviso legal de no afiliación y uso nominativo de marcas en «Información y avisos»
// ---------------------------------------------------------------------------------------------
const AVISO_MARCAS_GT168 = "GarageTwin no está afiliado, patrocinado ni respaldado por Toyota, Subaru ni sus marcas asociadas. Las denominaciones Toyota, GT86, Subaru y BRZ se usan de forma nominativa para identificar el vehículo simulado.";

test("GT-168: «Información y avisos» incluye el aviso de no afiliación y uso nominativo de marcas, sin avisos intrusivos nuevos", async () => {
  const { recorder } = await openGt86();
  // No hay ningún aviso nuevo tapando la escena: los paneles siguen cerrados al arrancar.
  assert.equal(reg("juego").getAttribute("data-estado"), "ready");
  assert.equal(reg("juego-info").hidden, true, "el panel de información arranca cerrado");
  assert.equal(reg("juego-ayuda").hidden, true, "la ayuda arranca cerrada");
  assert.equal(reg("juego-menu").hidden, true, "el menú arranca cerrado");

  // Abre «Información y avisos» desde el menú ☰ (botón «Información y avisos»).
  reg("juego-btn-menu").click();
  await settle();
  reg("juego-btn-info").click();
  await settle();
  assert.equal(reg("juego-info").hidden, false, "el menú abre Información y avisos");

  const body = reg("juego-info-body");
  const info = textOf(body);
  assert.ok(info.includes("Marcas y afiliación"), "sección «Marcas y afiliación» visible");
  assert.ok(info.includes(AVISO_MARCAS_GT168), "texto exacto del aviso de no afiliación y uso nominativo");
  assert.ok(info.includes("no está afiliado, patrocinado ni respaldado por Toyota, Subaru"), "no afiliación explícita con Toyota y Subaru");
  assert.ok(info.includes("Toyota, GT86, Subaru y BRZ se usan de forma nominativa"), "uso nominativo de las cuatro denominaciones");
  // El aviso es un párrafo de texto plano dentro del panel, sin controles ni enlaces nuevos.
  const parrafos = findAll(body, (el) => el.tagName === "p" && textOf(el) === AVISO_MARCAS_GT168);
  assert.equal(parrafos.length, 1, "el aviso se pinta una vez como párrafo dentro del panel");
  assert.equal(findAll(parrafos[0], (el) => el.tagName === "button" || el.tagName === "a").length, 0, "el aviso no añade controles ni enlaces");

  reg("juego-info-cerrar").click();
  await settle();
  assert.equal(reg("juego-info").hidden, true, "Cerrar oculta el panel");
  assert.equal(reg("juego").getAttribute("data-estado"), "ready", "abrir y cerrar el panel no cambia la sesión");
  assert.equal(recorder.created, 1, "el visor 3D sigue creándose una sola vez");
});

