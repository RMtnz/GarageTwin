// packages/viewer-3d/test/bay-viewer.test.ts
// Pruebas del controlador del visor para el vano motor y el capó practicable, con DOM mínimo y
// WebGL simulado: setBayState / setHoodOpen / focusView, picking de piezas, capó y puntos de
// apoyo (onPick) y clic en hotspots (onHotspotClick). No dibuja píxeles: no sustituye al navegador.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createGt86Scene } from "../src/gt86-model.js";
import { buildGlbModel, parseGlb, placeGlbModel } from "../src/glb.js";
import { simpleGlb } from "./glb-fixture.ts";
import { buildHotspots } from "../src/hotspots.js";
import { cameraFit, cameraViewProj, projectToScreen } from "../src/math3d.js";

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
    return Object.prototype.hasOwnProperty.call(this.attributes, key) ? (this.attributes[key] as string) : null;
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

function fakeGl(): { gl: unknown; calls: string[]; sources: string[] } {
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
        if (prop === "getExtension") return (name: string) => (name === "OES_element_index_uint" ? {} : null);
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

function carModel(): any {
  const built = buildGlbModel(parseGlb(simpleGlb()));
  assert.equal(built.ok, true);
  placeGlbModel(built, { length: 4.24, centerX: 0, centerZ: 0, groundY: 0 });
  const model: any = built;
  model.bounds = { min: [-2.12, 0, -0.9], max: [2.12, 1.35, 0.9] };
  // Metadatos de capó practicable (los que deja detachHood en el GLB real).
  model.hood = { triangles: 100, pivot: [0.68, 0.87], region: { x0: 0.65, x1: 1.9, halfWidth: 0.795, yMin: 0.615 } };
  return model;
}

const imported = await import("../src/viewer.js");
const createViewer = (imported as any).createViewer3D;

function mount(options: { animate?: boolean } = {}) {
  queue.length = 0;
  now = 1000;
  const picks: any[] = [];
  const hotspotClicks: any[] = [];
  const g = globalThis as any;
  const fake = fakeGl();
  g.document = {
    createElement: (tag: string) => {
      const node = new FakeNode(tag);
      if (tag === "canvas") node.contextFactory = () => fake.gl;
      return node;
    },
  };
  g.window = { devicePixelRatio: 1, matchMedia: () => ({ matches: false }), addEventListener() {}, removeEventListener() {} };
  g.requestAnimationFrame = (cb: (t: number) => void) => {
    queue.push(cb);
    return queue.length;
  };
  g.cancelAnimationFrame = () => {};
  const container = new FakeNode("div");
  const scene = createGt86Scene();
  const hotspots = buildHotspots(scene);
  const viewer = createViewer({
    container,
    scene,
    hotspots,
    animate: options.animate === true,
    onPick: (info: any) => picks.push(info),
    onHotspotClick: (spot: any) => hotspotClicks.push(spot.id),
  });
  const canvas = container.descendants().find((n) => n.tagName === "canvas") as FakeNode;
  return {
    viewer,
    container,
    canvas,
    picks,
    hotspotClicks,
    sources: fake.sources,
    flush(frames = 2, stepMs = 16): void {
      for (let i = 0; i < frames; i++) {
        const cb = queue.shift();
        if (cb === undefined) break;
        now += stepMs;
        cb(now);
      }
    },
    clickWorld(world: number[]): void {
      const st = viewer.getState();
      const aspect = 800 / 500;
      const viewProj = cameraViewProj(cameraFit(st.camera, aspect), aspect);
      const p = projectToScreen(viewProj, world, { width: 800, height: 500 });
      assert.ok(p.x >= 0 && p.x <= 800 && p.y >= 0 && p.y <= 500 && p.visible === true, "el punto se proyecta dentro de la pantalla: " + JSON.stringify(p));
      canvas.dispatch("pointerdown", { pointerId: 1, clientX: p.x, clientY: p.y, button: 0, shiftKey: false });
      canvas.dispatch("pointerup", { pointerId: 1, clientX: p.x, clientY: p.y, button: 0 });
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

test("vano en el visor: setBayState añade las piezas al entorno de taller y null las quita", () => {
  const h = mount();
  try {
    h.viewer.setSceneMode("taller");
    h.viewer.setWorkshopState({ supported: false, activeToolId: null, tools: [] });
    const baseParts = h.viewer.getWorkshopState().parts;
    const none = h.viewer.getBayState();
    assert.equal(none.enabled, false, "sin setBayState el visor no pinta vano (no afecta a otros flujos)");

    const res = h.viewer.setBayState({ known: true, activePart: "tapa_llenado", capRemoved: true });
    assert.deepEqual(res, { ok: true, reason: null });
    const withBay = h.viewer.getBayState();
    assert.equal(withBay.enabled, true);
    assert.ok(withBay.parts >= 10, "se construyen las piezas del vano: " + withBay.parts);
    assert.ok(h.viewer.getState().bay.parts >= 10, "el vano se construye y se pasa al renderizador junto al entorno");
    assert.ok(withBay.pickable.includes("tapa_llenado") && withBay.pickable.includes("tapon_vaciado") && withBay.pickable.includes("motor"));
    assert.equal(withBay.activePart, "tapa_llenado");

    // Mismo estado dos veces: no se reconstruye (misma clave).
    h.viewer.setBayState({ known: true, activePart: "tapa_llenado", capRemoved: true });
    assert.equal(h.viewer.getBayState().parts, withBay.parts);

    const envBefore = h.viewer.getWorkshopState().parts;
    assert.equal(envBefore, baseParts, "el recuento del entorno de taller no cambia (el vano va aparte)");
    h.viewer.setBayState(null);
    assert.equal(h.viewer.getBayState().enabled, false);
    assert.equal(h.viewer.getBayState().parts, 0, "al quitar el vano no quedan piezas");
    assert.equal(h.viewer.getState().bay.enabled, false);
  } finally {
    h.cleanup();
  }
});

test("capó practicable: setHoodOpen abre y cierra con bisagra, y el shader lleva el giro", () => {
  const h = mount();
  try {
    h.viewer.setSceneMode("taller");
    assert.equal(h.viewer.setHoodOpen(true).ok, true);
    const st = h.viewer.getBayState();
    assert.equal(st.hoodOpen, true);
    assert.ok(Math.abs(st.hoodAngle - (55 * Math.PI) / 180) < 1e-9, "ángulo de apertura ilustrativo: " + String(st.hoodAngle));
    h.flush(2);
    assert.ok(h.sources.some((s) => s.includes("uHoodAngle") && s.includes("uHoodPivot")), "el shader aplica el giro del capó alrededor de la bisagra");
    h.viewer.setHoodOpen(false);
    assert.equal(h.viewer.getBayState().hoodOpen, false);
    assert.equal(h.viewer.getBayState().hoodAngle, 0, "cerrado: ángulo 0 (el coche se ve como siempre)");
    // focusView cambia la cámara en el modelo fiel.
    h.viewer.setExternalModel(carModel());
    const before = JSON.stringify(h.viewer.getState().camera);
    const res = h.viewer.focusView({ target: [1.2, 0.72, -0.34], yaw: 58, pitch: 38, distance: 2.6 });
    assert.deepEqual(res, { ok: true, reason: null });
    const after = h.viewer.getState().camera;
    assert.notEqual(JSON.stringify(after), before, "la cámara se mueve al objetivo del paso");
    assert.ok(Math.abs(after.target[0] - 1.2) < 1e-6 && Math.abs(after.distance - 2.6) < 1e-6);
    assert.deepEqual(h.viewer.getBayPartPosition("tapa_llenado"), [1.29, 0.745, -0.41]);
    assert.equal(h.viewer.getBayPartPosition("inventada"), null);
  } finally {
    h.cleanup();
  }
});

test("clics en la escena fiel: pieza del vano → onPick(part), capó cerrado → onPick(hood), hotspot de apoyo → onHotspotClick", () => {
  const h = mount();
  try {
    h.viewer.setSceneMode("taller");
    h.viewer.setWorkshopState({ supported: false, activeToolId: null, tools: [] });
    h.viewer.setBayState({ known: true, activePart: "tapa_llenado" });
    const placed = h.viewer.setExternalModel(carModel());
    assert.deepEqual(placed, { ok: true, reason: null });
    h.flush(2);

    // 1) Capó cerrado: un clic en la zona del capó devuelve kind "hood" (no atraviesa la carrocería).
    h.picks.length = 0;
    h.clickWorld([1.3, 0.9, 0.1]);
    assert.equal(h.picks.length, 1, "un clic genera un aviso de selección");
    assert.equal(h.picks[0].kind, "hood", "con el capó cerrado se pulsa el capó: " + JSON.stringify(h.picks[0]));

    // 2) Con el capó abierto y el encuadre Motor (el del modo juego), el clic entra en el vano y
    //    devuelve la tapa de llenado, que está en la bancada izquierda (foto de la unidad, GT-151).
    h.viewer.setHoodOpen(true);
    assert.deepEqual(h.viewer.focusView({ preset: "juego_motor" }), { ok: true, reason: null });
    h.flush(45, 16);
    h.picks.length = 0;
    h.clickWorld([1.29, 0.73, -0.41]);
    assert.equal(h.picks.length, 1);
    assert.equal(h.picks[0].kind, "part");
    assert.equal(h.picks[0].partId, "tapa_llenado", "clic sobre la tapa de llenado: " + JSON.stringify(h.picks[0]));

    // 3) Punto de apoyo: se pulsa su hotspot (botón real en el overlay) y se avisa con onHotspotClick.
    const overlay = h.container.byClass("gtv3d-overlay")[0];
    const supportButtons = overlay.descendants().filter((n) => n.className.includes("gtv3d-hotspot") && (n.getAttribute("aria-label") ?? "").includes("punto de apoyo"));
    assert.ok(supportButtons.length >= 4, "hay cuatro hotspots de punto de apoyo: " + String(supportButtons.length));
    supportButtons[0].dispatch("click", { stopPropagation() {} });
    assert.ok(h.hotspotClicks.length === 1 && h.hotspotClicks[0].startsWith("apoyo_"), "clic en hotspot de apoyo: " + JSON.stringify(h.hotspotClicks));
  } finally {
    h.cleanup();
  }
});

test("modo juego: focusView con preset de juego, hotspot compacto con filtro y sin selección persistente", () => {
  const h = mount();
  try {
    h.viewer.setSceneMode("taller");
    h.viewer.setWorkshopState({ supported: false, activeToolId: null, tools: [] });
    h.viewer.setBayState({ known: true, activePart: "tapa_llenado" });
    assert.deepEqual(h.viewer.setExternalModel(carModel()), { ok: true, reason: null });
    // Presets de juego por focusView (mismos que usa la app con { preset: "juego_<id>" }).
    assert.deepEqual(h.viewer.focusView({ preset: "juego_motor" }), { ok: true, reason: null });
    const motor = h.viewer.getState().camera;
    assert.ok(Math.abs(motor.yaw - (26 * Math.PI) / 180) < 1e-9 && motor.pitch > 0.6 && motor.distance <= 3.25, "preset Motor: " + JSON.stringify(motor));
    assert.deepEqual(h.viewer.focusView({ preset: "juego_bajos" }), { ok: true, reason: null });
    const bajos = h.viewer.getState().camera;
    assert.ok(bajos.pitch < 0, "preset Bajos es un contrapicado: " + String(bajos.pitch));
    assert.deepEqual(h.viewer.focusView({ preset: "juego_general" }), { ok: true, reason: null });
    const general = h.viewer.getState().camera;
    assert.ok(general.distance > motor.distance && general.pitch > 0, "preset General encuadra el coche entero");

    // El vano se dibuja solo cuando se ve: capó abierto o cámara bajo el suelo.
    assert.deepEqual(h.viewer.focusView({ preset: "juego_motor" }), { ok: true, reason: null });
    h.viewer.setHoodOpen(false);
    h.flush(2);
    assert.equal(h.viewer.getBayState().drawn, false, "capó cerrado y cámara arriba: el vano no se dibuja (no asoma por la carrocería)");
    h.viewer.setHoodOpen(true);
    h.flush(2);
    assert.equal(h.viewer.getBayState().drawn, true, "capó abierto: el vano se dibuja");
    assert.equal(h.viewer.getBayState().hoodOpen, true);
    h.viewer.setHoodOpen(false);
    h.flush(2);
    assert.equal(h.viewer.getBayState().drawn, false, "al cerrar el capó deja de dibujarse");
    assert.deepEqual(h.viewer.focusView({ preset: "juego_bajos" }), { ok: true, reason: null });
    h.flush(2);
    assert.equal(h.viewer.getBayState().drawn, true, "vista de bajos con el capó cerrado: el vano se dibuja para ver el cárter");

    // Modo compacto + filtro: solo se pinta el hotspot del paso activo y su etiqueta.
    assert.equal(h.viewer.setCompactHotspots(true).ok, true);
    assert.equal(h.viewer.isCompactHotspots(), true);
    assert.deepEqual(h.viewer.setHotspotFilter(["tapa_llenado"]), { ok: true, reason: null });
    assert.deepEqual(h.viewer.getHotspotFilter(), ["tapa_llenado"]);
    h.viewer.setHotspotStates({ tapa_llenado: "active" });
    h.flush(2);
    const overlay = h.container.byClass("gtv3d-overlay")[0];
    const hotspotButtons = () => overlay.descendants().filter((n) => n.tagName === "button" && n.className.split(" ").includes("gtv3d-hotspot"));
    let buttons = hotspotButtons();
    assert.equal(buttons.length, 1, "solo se pinta el hotspot filtrado");
    assert.equal(buttons[0].getAttribute("data-hotspot-id"), "tapa_llenado");
    assert.ok(buttons[0].className.includes("gtv3d-hotspot-compact"), "clase de hotspot compacto");
    const chipOf = (b: FakeNode) => b.children.find((c) => c.className.includes("gtv3d-hotspot-chip"));
    assert.equal(chipOf(buttons[0])?.hidden, false, "la etiqueta del objetivo único se ve");
    h.hotspotClicks.length = 0;
    buttons[0].dispatch("click", { stopPropagation() {} });
    assert.deepEqual(h.hotspotClicks, ["tapa_llenado"], "el clic avisa con onHotspotClick");
    assert.equal(h.viewer.getState().hotspotId, null, "en modo compacto el clic no deja selección persistente");

    // Cuatro apoyos activos: el filtro los muestra, pero sin etiquetas por defecto (no se amontonan).
    const supports = h.viewer.getHotspots().filter((spot: any) => spot.support === true).map((spot: any) => spot.id);
    assert.equal(supports.length, 4);
    assert.equal(h.viewer.setHotspotFilter(supports).ok, true);
    const states: Record<string, string> = { tapa_llenado: "idle" };
    for (const id of supports) states[id] = "active";
    h.viewer.setHotspotStates(states);
    h.flush(2);
    buttons = hotspotButtons();
    assert.equal(buttons.length, 4, "se pintan los cuatro puntos de apoyo");
    for (const b of buttons) assert.equal(chipOf(b)?.hidden, true, "sin etiquetas simultáneas en los apoyos");
    buttons[0].dispatch("pointerenter", {});
    assert.equal(chipOf(buttons[0])?.hidden, false, "con el puntero encima sí se ve la etiqueta");
    buttons[0].dispatch("pointerleave", {});
    assert.equal(chipOf(buttons[0])?.hidden, true, "al salir vuelve a ocultarse");

    // La vista clásica (no compacta) conserva la selección persistente y el enfoque al pulsar.
    assert.equal(h.viewer.setCompactHotspots(false).ok, true);
    assert.equal(h.viewer.setHotspotFilter(null).ok, true);
    h.viewer.setHotspotStates({});
    h.flush(2);
    buttons = hotspotButtons();
    assert.ok(buttons.length >= 10, "sin filtro se pintan todos los hotspots");
    assert.equal(buttons.some((b) => b.className.includes("gtv3d-hotspot-compact")), false);
    h.hotspotClicks.length = 0;
    buttons[buttons.length - 1].dispatch("click", { stopPropagation() {} });
    assert.equal(h.hotspotClicks.length, 1);
    assert.notEqual(h.viewer.getState().hotspotId, null, "en modo normal el clic selecciona el hotspot");
  } finally {
    h.cleanup();
  }
});


test("modo juego (GT-138): herramienta en mano sobre la pieza y gesto ilustrativo con movimiento reducido", () => {
  // Movimiento reducido (animate: false): la herramienta se pinta, pero el gesto no se anima.
  const reduced = mount();
  try {
    reduced.viewer.setSceneMode("taller");
    reduced.viewer.setWorkshopState({ supported: false, activeToolId: null, tools: [] });
    reduced.viewer.setExternalModel(carModel());
    reduced.viewer.setBayState({
      known: true,
      activePart: "tapon_vaciado",
      plugInstalled: true,
      tool: { kind: "llave_dinamometrica", part: "tapon_vaciado" },
    });
    const st = reduced.viewer.getBayState();
    assert.deepEqual(st.tool, { kind: "llave_dinamometrica", part: "tapon_vaciado" });
    assert.ok(st.handToolIds.includes("bay_herramienta_llave_dinamometrica"), "herramienta en mano dibujada: " + JSON.stringify(st.handToolIds));
    assert.equal(st.reducedMotion, true);
    reduced.viewer.setBayState({
      known: true,
      activePart: "tapon_vaciado",
      plugInstalled: true,
      tool: { kind: "llave_dinamometrica", part: "tapon_vaciado" },
      use: { part: "tapon_vaciado", gesture: "girar", toolKind: "llave_dinamometrica", seq: 1 },
    });
    const after = reduced.viewer.getBayState();
    assert.equal(after.animating, false, "con movimiento reducido no se anima");
    assert.equal(after.gesture, null);
    assert.ok(after.handToolIds.includes("bay_herramienta_llave_dinamometrica"), "la herramienta elegida sigue visible en reposo");
  } finally {
    reduced.cleanup();
  }

  // Con animación: el gesto arranca con la secuencia nueva, dura lo previsto y vuelve al reposo.
  const h = mount({ animate: true });
  try {
    h.viewer.setSceneMode("taller");
    h.viewer.setWorkshopState({ supported: false, activeToolId: null, tools: [] });
    h.viewer.setExternalModel(carModel());
    h.viewer.setHoodOpen(true);
    const idleState = {
      known: true,
      activePart: "union_filtro",
      filterRemoved: true,
      tool: { kind: "llave", part: "union_filtro" },
    };
    h.viewer.setBayState(idleState);
    const idle = h.viewer.getBayState();
    assert.equal(idle.animating, false);
    assert.ok(idle.handToolIds.includes("bay_herramienta_llave"));
    const partsIdle = idle.parts;

    h.viewer.setBayState({ ...idleState, use: { part: "union_filtro", gesture: "girar", toolKind: "llave", seq: 1 } });
    const started = h.viewer.getBayState();
    assert.equal(started.animating, true, "el gesto arranca con la secuencia nueva");
    assert.equal(started.gesture, "girar");
    assert.equal(started.gestureTool, "llave");
    assert.equal(started.handToolIds.length, 1, "no se duplica la herramienta en mano");
    h.flush(5, 16);
    assert.equal(h.viewer.getBayState().animating, true, "sigue animando a mitad del gesto");
    h.flush(80, 16);
    const done = h.viewer.getBayState();
    assert.equal(done.animating, false, "el gesto termina solo (no bloquea la UI)");
    assert.equal(done.gesture, null);
    assert.equal(done.parts, partsIdle, "al terminar vuelve el vano en reposo");
    // Mismo estado otra vez (misma secuencia): no se repite el gesto.
    h.viewer.setBayState({ ...idleState, use: { part: "union_filtro", gesture: "girar", toolKind: "llave", seq: 1 } });
    assert.equal(h.viewer.getBayState().animating, false, "la misma secuencia no repite el gesto");
    // Secuencia nueva: se dispara otra vez; quitar el vano (null) lo cancela.
    h.viewer.setBayState({ ...idleState, use: { part: "union_filtro", gesture: "girar", toolKind: "llave", seq: 2 } });
    assert.equal(h.viewer.getBayState().animating, true);
    h.viewer.setBayState(null);
    assert.equal(h.viewer.getBayState().animating, false);
    assert.equal(h.viewer.getBayState().parts, 0);
    // El shader lleva el movimiento por pieza (eje, pivote, ángulo y traslación).
    assert.ok(
      h.sources.some((s) => s.includes("uPartAngle") && s.includes("uPartPivot") && s.includes("uPartAxis") && s.includes("uPartMove")),
      "uniforms de movimiento por pieza en el shader",
    );
  } finally {
    h.cleanup();
  }
});


test("apoyos y encuadre (GT-140): en la vista Perfil solo se pintan los puntos de apoyo del lado visible y no flotan sobre la chapa", () => {
  const h = mount();
  try {
    h.viewer.setSceneMode("taller");
    h.viewer.setWorkshopState({ supported: false, activeToolId: null, tools: [] });
    assert.deepEqual(h.viewer.setExternalModel(carModel()), { ok: true, reason: null });
    h.viewer.setCompactHotspots(true);
    const supports = h.viewer.getHotspots().filter((spot: any) => spot.support === true).map((spot: any) => spot.id);
    assert.equal(supports.length, 4);
    assert.deepEqual(h.viewer.setHotspotFilter(supports), { ok: true, reason: null });
    const states: Record<string, string> = {};
    for (const id of supports) states[id] = "active";
    h.viewer.setHotspotStates(states);
    // Cámara Perfil: mira desde el lado derecho (+z). Los apoyos del lado izquierdo quedan tapados
    // por la carrocería y se ocultan; los del derecho se ven.
    assert.deepEqual(h.viewer.focusView({ preset: "juego_perfil" }), { ok: true, reason: null });
    h.flush(45, 16);
    const overlay = h.container.byClass("gtv3d-overlay")[0];
    const visible = () => overlay
      .descendants()
      .filter((n) => n.className.split(" ").includes("gtv3d-hotspot") && n.hidden !== true)
      .map((n) => n.getAttribute("data-hotspot-id"));
    assert.deepEqual(visible().sort(), ["apoyo_del_der", "apoyo_tras_der"], "solo los dos apoyos del faldón derecho: " + JSON.stringify(visible()));
    // Vista general (mismo lado): igual. Vista desde el lado contrario (Bajos, yaw 52 => +z) no cambia;
    // se comprueba la regla directamente con la cámara girada al lado izquierdo.
    assert.deepEqual(h.viewer.focusView({ target: [0.2, 0.6, 0], yaw: -104, pitch: 15, distance: 5 }), { ok: true, reason: null });
    h.flush(45, 16);
    assert.deepEqual(visible().sort(), ["apoyo_del_izq", "apoyo_tras_izq"], "desde el lado izquierdo, los apoyos izquierdos: " + JSON.stringify(visible()));
  } finally {
    h.cleanup();
  }
});

test("herramienta visible en el paso 7 y 11 (GT-140): el estado real que envía la app monta la llave sobre la pieza y no la tapa el cárter", () => {
  const h = mount();
  try {
    h.viewer.setSceneMode("taller");
    h.viewer.setWorkshopState({ supported: true, activeToolId: null, tools: [] });
    assert.deepEqual(h.viewer.setExternalModel(carModel()), { ok: true, reason: null });
    // Estado tal como lo envía bayInputFromSession() en el paso 7 (apriete del tapón, coche elevado).
    const step7 = {
      known: true,
      activePart: "tapon_vaciado",
      tool: { kind: "llave_dinamometrica", part: "tapon_vaciado" },
      use: { part: "tapon_vaciado", gesture: "colocar", toolKind: null, seq: 4 },
      capRemoved: true,
      gasketNew: true,
      plugInstalled: true,
      oilDrained: true,
      trayOut: true,
    };
    h.viewer.setBayState(step7);
    h.flush(2);
    const bay = h.viewer.getBayState();
    assert.deepEqual(bay.tool, { kind: "llave_dinamometrica", part: "tapon_vaciado" });
    assert.deepEqual(bay.handToolIds, ["bay_herramienta_llave_dinamometrica"], "llave dinamométrica montada en el vano");
    // Aunque el último gesto recibido sea "colocar" (sin toolKind), la herramienta elegida se monta.
    h.viewer.setBayState({ ...step7, use: { part: "tapon_vaciado", gesture: "girar", toolKind: "llave_dinamometrica", seq: 5 } });
    h.flush(80, 16);
    assert.deepEqual(h.viewer.getBayState().handToolIds, ["bay_herramienta_llave_dinamometrica"], "tras el giro sigue montada en reposo");
    // Paso 11: llave dinamométrica sobre la unión del filtro (filtro extraído).
    h.viewer.setBayState({
      known: true,
      activePart: "union_filtro",
      tool: { kind: "llave_dinamometrica", part: "union_filtro" },
      filterRemoved: true,
    });
    assert.deepEqual(h.viewer.getBayState().handToolIds, ["bay_herramienta_llave_dinamometrica"]);
    // Paso 9: llave de mano sobre la unión; paso 8: SST sobre el filtro.
    h.viewer.setBayState({ known: true, activePart: "union_filtro", tool: { kind: "llave", part: "union_filtro" }, filterRemoved: true });
    assert.deepEqual(h.viewer.getBayState().handToolIds, ["bay_herramienta_llave"]);
    h.viewer.setBayState({ known: true, activePart: "filtro_aceite", tool: { kind: "llave_especial", part: "filtro_aceite" } });
    assert.deepEqual(h.viewer.getBayState().handToolIds, ["bay_herramienta_llave_especial"]);
  } finally {
    h.cleanup();
  }
});

test("modo exhibición (celebración al completar): giro lento de cámara, se detiene al interactuar, en 2D y con movimiento reducido no se activa", () => {
  const h = mount({ animate: true });
  try {
    h.viewer.setSceneMode("taller");
    h.flush(3);
    const before = h.viewer.getState().camera.yaw;
    const res = h.viewer.setShowcase(true);
    assert.equal(res.ok, true);
    assert.equal(res.enabled, true, "se activa en 3D con animación permitida");
    assert.equal(h.viewer.getState().showcase, true);
    h.flush(6, 50); // ~300 ms de giro
    const after = h.viewer.getState().camera.yaw;
    assert.ok(after > before + 0.01, "la cámara gira despacio alrededor del coche: " + before.toFixed(3) + " -> " + after.toFixed(3));

    // Interacción con el puntero: se detiene y no vuelve a girar sola.
    h.canvas.dispatch("pointerdown", { pointerId: 1, clientX: 120, clientY: 120, button: 0, shiftKey: false });
    assert.equal(h.viewer.getState().showcase, false, "el puntero detiene el modo exhibición");
    h.canvas.dispatch("pointerup", { pointerId: 1, clientX: 120, clientY: 120, button: 0 });
    h.flush(4, 50);
    const stopped = h.viewer.getState().camera.yaw;
    h.flush(4, 50);
    assert.equal(h.viewer.getState().camera.yaw, stopped, "detenido no gira más");

    // Rueda y teclado también lo detienen.
    assert.equal(h.viewer.setShowcase(true).enabled, true);
    h.canvas.dispatch("wheel", { deltaY: 12 });
    assert.equal(h.viewer.getState().showcase, false, "la rueda detiene el modo exhibición");
    assert.equal(h.viewer.setShowcase(true).enabled, true);
    h.canvas.dispatch("keydown", { key: "ArrowLeft", shiftKey: false, altKey: false, ctrlKey: false, metaKey: false });
    assert.equal(h.viewer.getState().showcase, false, "el teclado detiene el modo exhibición");

    // setShowcase(false) y una transición de cámara también lo paran.
    h.viewer.setShowcase(true);
    assert.equal(h.viewer.setShowcase(false).enabled, false);
    assert.equal(h.viewer.getState().showcase, false);
    h.viewer.setShowcase(true);
    h.viewer.resetCamera();
    assert.equal(h.viewer.getState().showcase, false, "un cambio de cámara pedido por la interfaz lo detiene");

    // En modo 2D no se activa.
    h.viewer.setMode("2d");
    const in2d = h.viewer.setShowcase(true);
    assert.equal(in2d.enabled, false);
    assert.equal(in2d.reason, "modo_2d");
    assert.equal(h.viewer.getState().showcase, false);
  } finally {
    h.cleanup();
  }

  // Movimiento reducido (animate: false): el modo exhibición no se activa.
  const r = mount({ animate: false });
  try {
    r.flush(2);
    const yawBefore = r.viewer.getState().camera.yaw;
    const res = r.viewer.setShowcase(true);
    assert.equal(res.enabled, false, "con movimiento reducido no se activa");
    assert.equal(res.reason, "reduced_motion");
    assert.equal(r.viewer.getState().showcase, false);
    r.flush(6, 50);
    assert.equal(r.viewer.getState().camera.yaw, yawBefore, "la cámara no se mueve sola con movimiento reducido");
  } finally {
    r.cleanup();
  }
});

test("restos del paso anterior: un gesto de otra pieza no se reproduce al cambiar de paso activo", () => {
  const h = mount({ animate: true });
  try {
    h.viewer.setSceneMode("taller");
    h.viewer.setWorkshopState({ supported: false, activeToolId: null, tools: [] });
    const use = { part: "tapon_vaciado", gesture: "girar", toolKind: "llave_dinamometrica", seq: 7 };
    h.viewer.setBayState({ known: true, activePart: "tapon_vaciado", tool: { kind: "llave_dinamometrica", part: "tapon_vaciado" }, use });
    assert.equal(h.viewer.getBayState().animating, true, "el gesto de la acción aceptada arranca");
    // Cambia el paso a otra pieza con la MISMA secuencia de gesto (resto del paso anterior):
    // se cancela y no sigue sobre la pieza nueva.
    h.viewer.setBayState({ known: true, activePart: "filtro_aceite", tool: { kind: "llave_especial", part: "filtro_aceite" }, use });
    const st = h.viewer.getBayState();
    assert.equal(st.animating, false, "el gesto del paso anterior se cancela al cambiar de pieza");
    assert.equal(st.gesture, null);
    assert.deepEqual(st.tool, { kind: "llave_especial", part: "filtro_aceite" }, "en reposo manda la herramienta del paso activo");
    // Un gesto nuevo (otra secuencia) de la pieza nueva sí se reproduce.
    h.viewer.setBayState({ known: true, activePart: "filtro_aceite", tool: { kind: "llave_especial", part: "filtro_aceite" }, use: { ...use, part: "filtro_aceite", gesture: "girar", seq: 8 } });
    assert.equal(h.viewer.getBayState().animating, true, "un gesto nuevo sí se anima");
    // Un gesto nuevo de OTRA pieza (que no es la activa del paso) no se reproduce.
    h.viewer.setBayState({ known: true, activePart: "filtro_aceite", tool: null, use: { part: "tapon_vaciado", gesture: "girar", toolKind: "llave_dinamometrica", seq: 9 } });
    assert.equal(h.viewer.getBayState().animating, false, "un gesto de otra pieza no arranca en el paso activo");
    // Al completar (sin uso y sin pieza activa) no queda gesto ni herramienta en mano.
    h.viewer.setBayState({ known: true, activePart: null, tool: null, use: null });
    const done = h.viewer.getBayState();
    assert.equal(done.animating, false);
    assert.equal(done.tool, null);
    assert.equal(done.activePart, null);
    assert.deepEqual(done.handToolIds, [], "sin herramienta en mano al completar");
  } finally {
    h.cleanup();
  }
});
