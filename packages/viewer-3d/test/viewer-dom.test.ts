// packages/viewer-3d/test/viewer-dom.test.ts
// Prueba de humo del controlador del visor (src/viewer.js) con un DOM mínimo y un contexto WebGL simulado.
// NO sustituye a una verificación en navegador: no compila shaders ni dibuja píxeles. Comprueba el camino
// de selección, el overlay de marcadores, el modo 2D, el teclado, el puntero y la degradación.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createGt86Scene } from "../src/gt86-model.js";
import { cameraViewProj, projectToScreen } from "../src/math3d.js";
import { markerById, poseOffset } from "../src/scene.js";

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
    this.listeners[type] = (this.listeners[type] ?? []).filter((f) => f !== fn);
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
    for (const child of this.children) {
      out.push(child, ...child.descendants());
    }
    return out;
  }
  byClass(name: string): FakeNode[] {
    return this.descendants().filter((n) => n.className.split(" ").includes(name));
  }
}

function fakeGl(): { gl: unknown; calls: string[] } {
  const calls: string[] = [];
  const gl = new Proxy(
    {},
    {
      get(_target, prop) {
        if (typeof prop !== "string") return undefined;
        if (prop === "isContextLost") return () => false;
        if (prop === "getShaderParameter" || prop === "getProgramParameter") return () => true;
        if (prop === "getShaderInfoLog" || prop === "getProgramInfoLog") return () => "";
        if (prop === "getUniformLocation") return () => ({});
        if (prop === "createShader" || prop === "createProgram" || prop === "createBuffer") return () => ({});
        if (/^[A-Z0-9_]+$/.test(prop)) return 1; // constantes de WebGL
        return () => {
          calls.push(prop);
        };
      },
    },
  );
  return { gl, calls };
}

type Harness = {
  viewer: any;
  container: FakeNode;
  canvas: FakeNode;
  calls: string[];
  events: Array<{ selection: any; description: string }>;
  modes: Array<{ mode: string; reason: string }>;
  flush(frames?: number, stepMs?: number): void;
  cleanup(): void;
};

const queue: Array<(now: number) => void> = [];
let now = 1000;

function mount(options: { webgl?: boolean } = {}): Harness {
  queue.length = 0;
  now = 1000;
  const events: Array<{ selection: any; description: string }> = [];
  const modes: Array<{ mode: string; reason: string }> = [];
  const g = globalThis as any;
  g.document = {
    createElement: (tag: string) => {
      const node = new FakeNode(tag);
      if (tag === "canvas") node.contextFactory = () => (options.webgl === false ? null : gl);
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

  const fake = fakeGl();
  const gl = fake.gl;
  const container = new FakeNode("div");
  const scene = createGt86Scene();
  const { createViewer3D } = requireViewer();
  const viewer = createViewer3D({
    container,
    scene,
    animate: false,
    onSelectionChange: (selection: any, description: string) => events.push({ selection, description }),
    onModeChange: (mode: string, reason: string) => modes.push({ mode, reason }),
  });
  const canvas = container.descendants().find((n) => n.tagName === "canvas") as FakeNode;
  assert.ok(canvas !== undefined, "el visor debe crear un lienzo");
  return {
    viewer,
    container,
    canvas,
    calls: fake.calls,
    events,
    modes,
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

// El módulo se importa una vez; solo toca el DOM dentro de createViewer3D.
let viewerModule: any = null;
function requireViewer(): any {
  return viewerModule;
}
const imported = await import("../src/viewer.js");
viewerModule = imported;

function overlayButtons(h: Harness, className: string): FakeNode[] {
  return h.container.byClass(className);
}

test("arranque en 3D: lienzo accesible, marcadores de la vista inicial y dibujo", () => {
  const h = mount();
  try {
    h.flush();
    const state = h.viewer.getState();
    assert.equal(state.mode, "3d");
    assert.equal(state.webgl, true);
    assert.equal(state.selection.zoneId, "bajos_lubricacion");
    assert.equal(state.selection.viewId, "abajo");
    assert.equal(h.canvas.getAttribute("tabindex"), "0");
    assert.equal(h.canvas.hidden, false);
    const markers = overlayButtons(h, "gtv3d-marker");
    assert.equal(markers.length, 6, "la vista 'Desde abajo' muestra cárter, tapón y cuatro apoyos");
    for (const m of markers) {
      assert.match(m.getAttribute("aria-label") ?? "", /ilustrativo/);
      assert.equal(m.getAttribute("aria-pressed"), "false");
      assert.equal(m.hidden, false);
    }
    const status = h.container.byClass("gtv3d-status")[0];
    assert.match(status.textContent, /Bajos y lubricación/);
    assert.match(status.textContent, /elevado/);
    assert.ok(h.calls.includes("drawArrays"), "el renderizador dibuja las piezas");
    assert.ok(h.calls.includes("uniformMatrix4fv"));
    assert.equal(h.events.length, 1);
    assert.equal(h.modes[0].mode, "3d");
  } finally {
    h.cleanup();
  }
});

test("seleccionar zona y marcador reconstruye el overlay y cambia la vista", () => {
  const h = mount();
  try {
    h.flush();
    h.viewer.selectZone("hueco_motor");
    h.flush();
    assert.equal(overlayButtons(h, "gtv3d-marker").length, 0, "el hueco motor no tiene marcadores en esta fase");
    assert.match(h.container.byClass("gtv3d-status")[0].textContent, /Hueco motor/);

    h.viewer.selectMarker("tapa_llenado");
    h.flush();
    const state = h.viewer.getState();
    assert.equal(state.selection.zoneId, "bajos_lubricacion");
    assert.equal(state.selection.viewId, "arriba");
    assert.equal(state.selection.markerId, "tapa_llenado");
    const markers = overlayButtons(h, "gtv3d-marker");
    assert.deepEqual(markers.map((m) => m.getAttribute("data-marker-id")).sort(), ["filtro_aceite", "tapa_llenado", "union_filtro"]);
    const selected = markers.find((m) => m.getAttribute("data-marker-id") === "tapa_llenado");
    assert.equal(selected?.getAttribute("aria-pressed"), "true");
    assert.match(h.container.byClass("gtv3d-status")[0].textContent, /Tapa de llenado/);

    h.viewer.selectMarker("no_existe");
    assert.equal(h.viewer.getState().selection.markerId, "tapa_llenado", "un marcador inexistente no cambia la selección");
    h.viewer.clearMarker();
    assert.equal(h.viewer.getState().selection.markerId, null);
  } finally {
    h.cleanup();
  }
});

test("teclado: flechas orbitan, + y - hacen zoom, 1 a 6 eligen zona y Esc quita el marcador", () => {
  const h = mount();
  try {
    h.flush();
    const before = h.viewer.getState().camera;
    h.canvas.dispatch("keydown", { key: "ArrowRight" });
    assert.ok(h.viewer.getState().camera.yaw > before.yaw, "la flecha derecha orbita");
    h.canvas.dispatch("keydown", { key: "ArrowUp" });
    assert.ok(h.viewer.getState().camera.pitch > before.pitch);
    h.canvas.dispatch("keydown", { key: "+" });
    const zoomedIn = h.viewer.getState().camera.distance;
    assert.ok(zoomedIn < before.distance, "+ acerca la cámara");
    h.canvas.dispatch("keydown", { key: "-" });
    assert.ok(h.viewer.getState().camera.distance > zoomedIn, "- aleja la cámara");
    h.canvas.dispatch("keydown", { key: "ArrowLeft", shiftKey: true });
    assert.notDeepEqual(h.viewer.getState().camera.target, before.target, "Shift + flecha desplaza");

    h.canvas.dispatch("keydown", { key: "3" });
    assert.equal(h.viewer.getState().selection.zoneId, "hueco_motor");
    h.viewer.selectMarker("tapon_vaciado");
    h.canvas.dispatch("keydown", { key: "Escape" });
    assert.equal(h.viewer.getState().selection.markerId, null);
    h.canvas.dispatch("keydown", { key: "9" });
    assert.equal(h.viewer.getState().selection.zoneId, "bajos_lubricacion", "una tecla sin zona no cambia nada");
  } finally {
    h.cleanup();
  }
});

test("puntero: arrastrar orbita y un clic sobre un marcador lo selecciona", () => {
  const h = mount();
  try {
    h.flush();
    const yaw0 = h.viewer.getState().camera.yaw;
    h.canvas.dispatch("pointerdown", { pointerId: 1, button: 0, clientX: 400, clientY: 250 });
    h.canvas.dispatch("pointermove", { pointerId: 1, clientX: 460, clientY: 250 });
    h.canvas.dispatch("pointerup", { pointerId: 1, button: 0, clientX: 460, clientY: 250 });
    assert.notEqual(h.viewer.getState().camera.yaw, yaw0, "arrastrar orbita la cámara");

    h.viewer.resetCamera();
    h.viewer.selectZone("bajos_lubricacion");
    h.viewer.focusSelection(); // cámara de la vista "Desde abajo"
    h.flush();
    const camera = h.viewer.getState().camera;
    const marker = markerById(h.viewer.scene, "tapon_vaciado");
    assert.ok(marker !== null);
    const world = [marker.position[0], marker.position[1] + poseOffset(h.viewer.scene, "elevado")[1], marker.position[2]];
    const s = projectToScreen(cameraViewProj(camera, 800 / 500), world, { width: 800, height: 500 });
    h.canvas.dispatch("pointerdown", { pointerId: 2, button: 0, clientX: s.x, clientY: s.y });
    h.canvas.dispatch("pointerup", { pointerId: 2, button: 0, clientX: s.x, clientY: s.y });
    assert.equal(h.viewer.getState().selection.markerId, "tapon_vaciado", "el clic alcanza la pieza del marcador");
  } finally {
    h.cleanup();
  }
});

test("modo 2D: esquema SVG, zonas como botones y lienzo oculto", () => {
  const h = mount();
  try {
    h.flush();
    h.viewer.setMode("2d");
    h.flush();
    assert.equal(h.viewer.getState().mode, "2d");
    assert.equal(h.canvas.hidden, true);
    const schematic = h.container.byClass("gtv3d-schematic")[0];
    assert.equal(schematic.hidden, false);
    assert.ok(schematic.innerHTML.startsWith("<svg "));
    assert.equal(overlayButtons(h, "gtv3d-zone-hotspot").length, 6, "en 2D las seis zonas son botones");
    assert.equal(overlayButtons(h, "gtv3d-marker").length, 9, "en 2D se muestran todos los marcadores de la zona");
    assert.match(h.container.byClass("gtv3d-status")[0].textContent, /Modo 2D/);

    const hotspot = overlayButtons(h, "gtv3d-zone-hotspot").find((b) => b.getAttribute("data-zone-id") === "interior");
    hotspot?.dispatch("click");
    assert.equal(h.viewer.getState().selection.zoneId, "interior");
    assert.equal(h.viewer.getState().mode, "2d", "elegir zona en 2D no cambia de modo");

    h.viewer.setMode("3d");
    h.flush();
    assert.equal(h.viewer.getState().mode, "3d");
    assert.equal(h.canvas.hidden, false);
  } finally {
    h.cleanup();
  }
});

test("sin WebGL el visor arranca en 2D con aviso", () => {
  const h = mount({ webgl: false });
  try {
    h.flush();
    const state = h.viewer.getState();
    assert.equal(state.mode, "2d");
    assert.equal(state.webgl, false);
    assert.equal(state.modeReason, "webgl");
    assert.match(h.container.byClass("gtv3d-status")[0].textContent, /WebGL no está disponible/);
    h.viewer.setMode("3d");
    assert.equal(h.viewer.getState().mode, "2d", "sin WebGL no se puede volver a 3D");
  } finally {
    h.cleanup();
  }
});

test("rendimiento bajo: degrada a 2D automáticamente y se puede volver a 3D", () => {
  const h = mount();
  try {
    h.flush();
    h.viewer.setSimulateSlow(true);
    h.flush(30, 120);
    const degraded = h.viewer.getState();
    assert.equal(degraded.mode, "2d");
    assert.equal(degraded.modeReason, "rendimiento");
    assert.equal(degraded.perf.degraded, true);
    assert.ok(degraded.perf.averageMs > degraded.perf.thresholdMs);
    assert.match(h.container.byClass("gtv3d-status")[0].textContent, /Rendimiento por debajo del umbral/);

    h.viewer.setSimulateSlow(false);
    h.viewer.setMode("3d");
    h.flush();
    const restored = h.viewer.getState();
    assert.equal(restored.mode, "3d");
    assert.equal(restored.perf.degraded, false);
  } finally {
    h.cleanup();
  }
});

test("destroy vacía el contenedor y deja el visor inerte", () => {
  const h = mount();
  h.flush();
  h.viewer.destroy();
  assert.equal(h.container.children.length, 0);
  const before = h.viewer.getState().selection;
  h.viewer.selectZone("interior");
  assert.deepEqual(h.viewer.getState().selection, before, "tras destroy no se procesan más selecciones");
  delete (globalThis as any).document;
  delete (globalThis as any).window;
  delete (globalThis as any).requestAnimationFrame;
  delete (globalThis as any).cancelAnimationFrame;
});
