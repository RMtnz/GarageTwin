// packages/viewer-3d/test/external-model.test.ts
// Pruebas del modelo externo en el controlador del visor (src/viewer.js) con un DOM mínimo y un
// contexto WebGL simulado: carga bajo demanda, alternancia, rechazos y degradación.
// NO sustituye a una verificación en navegador: no compila shaders ni dibuja píxeles.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createGt86Scene } from "../src/gt86-model.js";
import { buildGlbModel, parseGlb } from "../src/glb.js";
import { simpleGlb } from "./glb-fixture.ts";
import { DEG, cameraForBounds } from "../src/math3d.js";
import { buildHotspots } from "../src/hotspots.js";

type Handler = (ev: any) => void;

class FakeNode {
  tagName: string;
  children: FakeNode[] = [];
  attributes: Record<string, string> = {};
  style: Record<string, string> = {};
  textContent = "";
  hidden = false;
  disabled = false;
  className = "";
  innerHTML = "";
  offsetWidth = 120;
  clientWidth = 800;
  clientHeight = 500;
  width = 0;
  height = 0;
  parentNode: FakeNode | null = null;
  listeners: Record<string, Handler[]> = {};
  contextFactory: ((kind: string) => unknown) | null = null;
  constructor(tag: string) {
    this.tagName = tag;
  }
  setAttribute(key: string, value: string): void {
    this.attributes[key] = String(value);
  }
  getAttribute(key: string): string | null {
    return Object.prototype.hasOwnProperty.call(this.attributes, key) ? this.attributes[key] : null;
  }
  appendChild(node: FakeNode): FakeNode {
    node.parentNode = this;
    this.children.push(node);
    return node;
  }
  append(...nodes: FakeNode[]): void {
    for (const n of nodes) this.appendChild(n);
  }
  replaceChildren(...nodes: FakeNode[]): void {
    for (const c of this.children) c.parentNode = null;
    this.children = [];
    for (const n of nodes) this.appendChild(n);
  }
  remove(): void {
    if (this.parentNode === null) return;
    this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
    this.parentNode = null;
  }
  addEventListener(type: string, fn: Handler): void {
    (this.listeners[type] ??= []).push(fn);
  }
  removeEventListener(type: string, fn: Handler): void {
    (this.listeners[type] ??= []).filter((f) => f !== fn);
  }
  dispatch(type: string, ev: Record<string, unknown> = {}): void {
    const event = { type, preventDefault() {}, stopPropagation() {}, ...ev };
    for (const fn of [...(this.listeners[type] ?? [])]) fn(event);
  }
  focus(): void {}
  setPointerCapture(): void {}
  getBoundingClientRect(): { left: number; top: number; width: number; height: number } {
    return { left: 0, top: 0, width: this.clientWidth, height: this.clientHeight };
  }
  get classList(): { toggle(name: string, on: boolean): void } {
    const self = this;
    return {
      toggle(name: string, on: boolean): void {
        const set = new Set(self.className.split(" ").filter((s) => s.length > 0));
        if (on) set.add(name);
        else set.delete(name);
        self.className = [...set].join(" ");
      },
    };
  }
  getContext(kind: string): unknown {
    return this.contextFactory === null ? null : this.contextFactory(kind);
  }
  descendants(): FakeNode[] {
    const out: FakeNode[] = [];
    for (const child of this.children) out.push(child, ...child.descendants());
    return out;
  }
  byClass(name: string): FakeNode[] {
    return this.descendants().filter((n) => n.className.split(" ").includes(name));
  }
}

function fakeGl(uintIndices: boolean): { gl: unknown; calls: string[]; sources: string[] } {
  const calls: string[] = [];
  const sources: string[] = [];
  const gl = new Proxy(
    {},
    {
      get(_target, prop) {
        if (typeof prop !== "string") return undefined;
        if (prop === "isContextLost") return () => false;
        if (prop === "shaderSource") {
          return (_shader: unknown, source: string) => {
            calls.push(prop);
            sources.push(String(source));
          };
        }
        if (prop === "getShaderParameter" || prop === "getProgramParameter") return () => true;
        if (prop === "getShaderInfoLog" || prop === "getProgramInfoLog") return () => "";
        if (prop === "getUniformLocation") return () => ({});
        if (prop === "createShader" || prop === "createProgram" || prop === "createBuffer") return () => ({});
        if (prop === "getExtension") return (name: string) => (name === "OES_element_index_uint" && uintIndices ? {} : null);
        if (/^[A-Z0-9_]+$/.test(prop)) return 1;
        return () => {
          calls.push(prop);
        };
      },
    },
  );
  return { gl, calls, sources };
}

const queue: Array<(now: number) => void> = [];
let now = 1000;

function mount(options: { webgl?: boolean; uintIndices?: boolean; hotspots?: any[] } = {}) {
  queue.length = 0;
  now = 1000;
  const models: string[] = [];
  const g = globalThis as any;
  const fake = fakeGl(options.uintIndices !== false);
  g.document = {
    createElement: (tag: string) => {
      const node = new FakeNode(tag);
      if (tag === "canvas") node.contextFactory = () => (options.webgl === false ? null : fake.gl);
      return node;
    },
  };
  g.window = {
    devicePixelRatio: 1,
    matchMedia: () => ({ matches: false }),
    addEventListener() {},
    removeEventListener() {},
  };
  g.requestAnimationFrame = (cb: (t: number) => void) => {
    queue.push(cb);
    return queue.length;
  };
  g.cancelAnimationFrame = () => {};

  const container = new FakeNode("div");
  const scene = createGt86Scene();
  const viewer = createViewer({
    container,
    scene,
    animate: false,
    hotspots: options.hotspots,
    onModelChange: (model: string) => models.push(model),
  });
  const canvas = container.descendants().find((n) => n.tagName === "canvas") as FakeNode;
  return {
    viewer,
    container,
    canvas,
    calls: fake.calls,
    sources: fake.sources,
    models,
    status: () => container.byClass("gtv3d-status")[0].textContent,
    markers: () => container.byClass("gtv3d-marker"),
    flush(frames = 1, stepMs = 16): void {
      for (let i = 0; i < frames; i++) {
        const cb = queue.shift();
        if (cb === undefined) break;
        now += stepMs;
        cb(now);
      }
    },
    cleanup(): void {
      viewer.destroy();
      delete g.document;
      delete g.window;
      delete g.requestAnimationFrame;
      delete g.cancelAnimationFrame;
    },
  };
}

const imported = await import("../src/viewer.js");
const createViewer = (imported as any).createViewer3D;

function syntheticModel(): any {
  const model = buildGlbModel(parseGlb(simpleGlb()));
  assert.equal(model.ok, true);
  return model;
}

test("la página arranca con el modelo técnico y no dibuja ningún modelo externo", () => {
  const h = mount();
  try {
    h.flush();
    const state = h.viewer.getState();
    assert.equal(state.model, "tecnico");
    assert.equal(state.external, null);
    assert.ok(h.calls.includes("drawArrays"), "dibuja las piezas del modelo técnico");
    assert.equal(h.calls.includes("drawElements"), false, "no hay ningún modelo externo cargado");
    assert.ok(h.markers().length > 0, "el modelo técnico conserva sus marcadores");
  } finally {
    h.cleanup();
  }
});

test("carga bajo demanda: setExternalModel pasa a «fiel», sin marcadores, y dibuja con índices", () => {
  const h = mount();
  try {
    h.flush();
    const model = syntheticModel();
    const result = h.viewer.setExternalModel(model, { source: "prueba" });
    assert.deepEqual(result, { ok: true, reason: null });
    const state = h.viewer.getState();
    assert.equal(state.model, "fiel");
    assert.equal(state.external.meshes, 1);
    assert.equal(state.external.triangles, 2);
    assert.equal(state.external.meta.source, "prueba");
    assert.equal(h.markers().length, 0, "el modelo de terceros no muestra marcadores del proyecto");
    h.flush();
    assert.ok(h.calls.includes("drawElements"), "el modelo externo se dibuja con índices");
    assert.ok(h.calls.includes("vertexAttrib3f"), "color constante por malla");
    assert.match(h.status(), /Modelo fiel de terceros/);
    assert.ok(h.models.includes("fiel"), "se notifica el cambio de modelo");
  } finally {
    h.cleanup();
  }
});

test("alternar entre el modelo fiel y el técnico", () => {
  const h = mount();
  try {
    h.flush();
    assert.deepEqual(h.viewer.setModel("fiel"), { ok: false, reason: "sin_modelo_fiel" }, "sin modelo cargado no se puede pasar a «fiel»");
    h.viewer.setExternalModel(syntheticModel());
    h.flush();
    assert.deepEqual(h.viewer.setModel("tecnico"), { ok: true, reason: null });
    assert.equal(h.viewer.getState().model, "tecnico");
    assert.ok(h.markers().length > 0, "vuelven los marcadores del modelo técnico");
    h.flush();
    assert.ok(h.calls.includes("drawArrays"));
    assert.deepEqual(h.viewer.setModel("fiel"), { ok: true, reason: null });
    assert.equal(h.viewer.getState().model, "fiel");
    assert.equal(h.markers().length, 0);
    // Quitar el modelo externo devuelve el visor al modelo técnico.
    h.viewer.setExternalModel(null);
    assert.equal(h.viewer.getState().model, "tecnico");
    assert.equal(h.viewer.getState().external, null);
  } finally {
    h.cleanup();
  }
});

test("sin índices de 32 bits el visor se queda con el modelo técnico", () => {
  const h = mount({ uintIndices: false });
  try {
    h.flush();
    const result = h.viewer.setExternalModel(syntheticModel());
    assert.deepEqual(result, { ok: false, reason: "sin_indices_uint32" });
    assert.equal(h.viewer.getState().model, "tecnico");
    assert.equal(h.viewer.getState().external, null);
  } finally {
    h.cleanup();
  }
});

test("sin WebGL no se acepta un modelo externo", () => {
  const h = mount({ webgl: false });
  try {
    const result = h.viewer.setExternalModel(syntheticModel());
    assert.deepEqual(result, { ok: false, reason: "webgl_no_disponible" });
    assert.equal(h.viewer.getState().model, "tecnico");
    assert.equal(h.viewer.getState().mode, "2d", "sin WebGL sigue el modo 2D");
  } finally {
    h.cleanup();
  }
});

test("rendimiento bajo con el modelo fiel: se vuelve al modelo técnico y se sigue en 3D", () => {
  const h = mount();
  try {
    h.flush();
    h.viewer.setExternalModel(syntheticModel());
    h.viewer.setSimulateSlow(true);
    h.flush(30, 120);
    const state = h.viewer.getState();
    assert.equal(state.model, "tecnico", "degradación progresiva: primero se deja el modelo fiel");
    assert.equal(state.mode, "3d", "el 3D sigue disponible con el modelo técnico");
    assert.equal(state.perf.degradeReason, "rendimiento_modelo_fiel");
    assert.match(h.status(), /se vuelve al modelo técnico/);
  } finally {
    h.cleanup();
  }
});


function zoneWithBottomView(): any {
  const scene = createGt86Scene();
  return scene.zones.find((z: any) => z.views.some((v: any) => v.id === "abajo"));
}

function otherZoneId(zoneId: string): string {
  const scene = createGt86Scene();
  const other = scene.zones.find((z: any) => z.id !== zoneId);
  return other === undefined ? zoneId : other.id;
}

test("al terminar la carga se activa el modelo fiel con vista general 3/4, sin heredar la vista técnica", () => {
  const h = mount();
  try {
    h.flush();
    const zone = zoneWithBottomView();
    h.viewer.selectZone(zone.id);
    h.viewer.selectView("abajo");
    h.flush();
    const before = h.viewer.getState().camera;
    assert.ok(before.pitch < 0, "la vista técnica «Desde abajo» mira desde abajo: " + before.pitch);

    const model = syntheticModel();
    assert.deepEqual(h.viewer.setExternalModel(model, { source: "prueba" }), { ok: true, reason: null });
    const state = h.viewer.getState();
    assert.equal(state.model, "fiel", "el modelo fiel queda activado al terminar la carga");
    assert.equal(state.mode, "3d");
    const expected = cameraForBounds(model.bounds, { yaw: 35 * DEG, pitch: 16 * DEG, margin: 1.25 });
    assert.deepEqual(state.camera, expected, "vista general 3/4 con el zoom que encuadra el modelo completo");
    assert.ok(state.camera.pitch > 0, "la vista general mira desde arriba, no desde abajo");
  } finally {
    h.cleanup();
  }
});

test("en modo fiel el estado no muestra la zona, la vista ni los soportes del modelo técnico", () => {
  const h = mount();
  try {
    h.flush();
    const zone = zoneWithBottomView();
    h.viewer.selectZone(zone.id);
    h.viewer.selectView("abajo");
    h.flush();
    assert.match(h.status(), /Zona:/, "con el modelo técnico el estado describe la zona");
    assert.match(h.status(), /soportes/);

    h.viewer.setExternalModel(syntheticModel());
    const status = h.status();
    assert.match(status, /Modelo fiel de terceros/);
    assert.equal(/Zona:|Vista:|soportes/.test(status), false, "sin textos técnicos en modo fiel: " + status);
    assert.match(h.canvas.getAttribute("aria-label") ?? "", /Modelo fiel de terceros/);

    // Cambiar de zona en modo fiel tampoco reintroduce el texto técnico.
    h.viewer.selectZone(otherZoneId(zone.id));
    assert.equal(/Zona:|Vista:|soportes/.test(h.status()), false, "sin textos técnicos tras cambiar de zona: " + h.status());

    h.viewer.setModel("tecnico");
    assert.match(h.status(), /Modelo técnico/);
    assert.match(h.canvas.getAttribute("aria-label") ?? "", /esquemático/);
  } finally {
    h.cleanup();
  }
});

test("cargar el modelo fiel estando en modo 2D vuelve al modo 3D", () => {
  const h = mount();
  try {
    h.flush();
    h.viewer.setMode("2d");
    assert.equal(h.viewer.getState().mode, "2d");
    h.viewer.setExternalModel(syntheticModel());
    const state = h.viewer.getState();
    assert.equal(state.model, "fiel");
    assert.equal(state.mode, "3d", "el modelo fiel solo se dibuja en 3D");
  } finally {
    h.cleanup();
  }
});

test("«Volver al modelo fiel» estando ya en «fiel» sale del modo 2D (GT-155/P3-05)", () => {
  const h = mount();
  try {
    h.flush();
    h.viewer.setExternalModel(syntheticModel());
    h.viewer.setMode("2d");
    assert.equal(h.viewer.getState().mode, "2d");
    assert.equal(h.viewer.getState().model, "fiel");
    assert.deepEqual(h.viewer.setModel("fiel"), { ok: true, reason: null });
    const state = h.viewer.getState();
    assert.equal(state.model, "fiel");
    assert.equal(state.mode, "3d", "setModel('fiel') con el modelo ya cargado sale del 2D");
    assert.equal(state.modeReason, "modelo_fiel");
    assert.equal(h.canvas.hidden, false, "el lienzo vuelve a mostrarse");
    assert.match(h.status(), /Modelo fiel/, "el estado describe el modelo fiel: " + h.status());
    // En 3D con el mismo modelo sigue siendo un no-op: no toca la cámara ni el modo.
    const camera = state.camera;
    assert.deepEqual(h.viewer.setModel("fiel"), { ok: true, reason: null });
    assert.equal(h.viewer.getState().mode, "3d");
    assert.deepEqual(h.viewer.getState().camera, camera);
  } finally {
    h.cleanup();
  }
});

test("«Vista general» en modo fiel vuelve a la vista 3/4 del modelo de terceros", () => {
  const h = mount();
  try {
    h.flush();
    const model = syntheticModel();
    h.viewer.setExternalModel(model);
    h.canvas.dispatch("keydown", { key: "ArrowLeft" });
    h.canvas.dispatch("keydown", { key: "ArrowUp" });
    h.flush(4);
    const moved = h.viewer.getState().camera;
    assert.ok(Math.abs(moved.yaw - 35 * DEG) > 1e-6 || Math.abs(moved.pitch - 16 * DEG) > 1e-6, "el teclado mueve la cámara");
    h.viewer.resetCamera();
    const expected = cameraForBounds(model.bounds, { yaw: 35 * DEG, pitch: 16 * DEG, margin: 1.25 });
    assert.deepEqual(h.viewer.getState().camera, expected);
  } finally {
    h.cleanup();
  }
});

test("el modelo fiel se dibuja con luz propia (PBR: hemisférica, relleno, contraluz, brillo y tono) y sin texturas externas", () => {
  const h = mount();
  try {
    h.flush();
    const shaders = h.sources.join("\n");
    const fragment = h.sources.find((s) => s.indexOf("gl_FragColor") !== -1) ?? "";
    assert.match(fragment, /uAmbient/, "el shader recibe la luz ambiente");
    assert.match(fragment, /uSky/, "término hemisférico");
    assert.match(fragment, /uFill/, "luz de relleno");
    assert.match(fragment, /uSpec/, "brillo especular");
    assert.match(fragment, /uExposure/, "exposición");
    assert.match(fragment, /uRim/, "contraluz");
    assert.match(fragment, /uPbr/, "modelo PBR con tone mapping");
    // Sin texturas externas ni mapas de material: el único sampler es el mapa de sombras interno
    // (render target RGBA8 del propio renderizador, no un asset).
    // Admite calificadores de precisión (uniform highp sampler2D …): la garantía no depende del formato.
    const samplers = Array.from(shaders.matchAll(/uniform\s+(?:(?:lowp|mediump|highp)\s+)?sampler2D\s+([A-Za-z0-9_]+)/g)).map((m) => m[1]);
    assert.deepEqual(samplers, ["uShadowMap"], "solo el mapa de sombras interno como sampler");
    assert.equal(/uAlbedo|uNormalMap|uRoughnessMap|uMetalMap|uEmissiveMap/.test(shaders), false, "sin mapas de material");
    h.viewer.setExternalModel(syntheticModel());
    h.flush();
    assert.ok(h.calls.includes("drawElements"), "el modelo externo se dibuja");
  } finally {
    h.cleanup();
  }
});

test("en modo fiel se pintan los hotspots y reciben el estado de sesión, sin marcadores técnicos", () => {
  const scene = createGt86Scene();
  const hotspots = buildHotspots(scene);
  const h = mount({ hotspots });
  try {
    h.flush();
    h.viewer.setExternalModel(syntheticModel());
    h.flush();
    const buttons = h.container.byClass("gtv3d-hotspot");
    assert.equal(buttons.length, hotspots.length, "un botón por hotspot");
    assert.equal(h.markers().length, 0, "el modelo fiel no muestra marcadores del modelo técnico");

    h.viewer.setHotspotStates({ tapon_vaciado: "active", carter: "inventado" });
    const after = h.container.byClass("gtv3d-hotspot");
    const drain = after.find((b) => b.getAttribute("data-hotspot-id") === "tapon_vaciado");
    assert.equal(drain?.getAttribute("data-gt-state"), "active");
    const pan = after.find((b) => b.getAttribute("data-hotspot-id") === "carter");
    assert.equal(pan?.getAttribute("data-gt-state"), "idle", "un estado desconocido no se pinta");

    h.viewer.selectHotspot("tapon_vaciado");
    assert.equal(h.viewer.getState().hotspotId, "tapon_vaciado");
    h.viewer.clearHotspot();
    assert.equal(h.viewer.getState().hotspotId, null);
  } finally {
    h.cleanup();
  }
});

test("los presets de cámara del modelo fiel se aplican con transición", () => {
  const h = mount();
  try {
    h.flush();
    h.viewer.setExternalModel(syntheticModel());
    h.flush();
    const presets = h.viewer.getViewPresets();
    assert.equal(presets.length, 8);
    assert.deepEqual(h.viewer.setViewPreset("bajos"), { ok: true, reason: null });
    assert.deepEqual(h.viewer.setViewPreset("no_existe"), { ok: false, reason: "sin_preset" });
    assert.deepEqual(h.viewer.setPaint("azul"), { ok: true, reason: null });
    assert.equal(h.viewer.getState().paint, "azul");
  } finally {
    h.cleanup();
  }
});

test("un clic sobre el modelo fiel nombra la malla y no cambia la selección", () => {
  const h = mount();
  try {
    h.flush();
    h.viewer.setExternalModel(syntheticModel());
    h.flush();
    const before = h.viewer.getState().selection;
    h.canvas.dispatch("pointerdown", { pointerId: 1, button: 0, clientX: 400, clientY: 250 });
    h.canvas.dispatch("pointerup", { pointerId: 1, button: 0, clientX: 400, clientY: 250 });
    assert.match(h.status(), /Malla del fichero de terceros/);
    assert.deepEqual(h.viewer.getState().selection, before, "el modelo de terceros no cambia la selección del proyecto");
  } finally {
    h.cleanup();
  }
});
