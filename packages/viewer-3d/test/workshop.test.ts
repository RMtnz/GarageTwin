// packages/viewer-3d/test/workshop.test.ts
// Pruebas de la escena de taller (GT-130/131/132): módulo puro (src/workshop.js) y API del
// controlador (src/viewer.js) con un DOM mínimo y un contexto WebGL simulado.
// NO sustituyen a una verificación en navegador: no compilan shaders ni dibujan píxeles.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  TOOL_SHAPES,
  WORKSHOP_LIFT_HEIGHT,
  WORKSHOP_SILL_Y,
  WORKSHOP_TRIANGLE_BUDGET,
  buildWorkshopEnvironment,
  describeWorkshopState,
  resolveWorkshopState,
  toolKind,
} from "../src/workshop.js";
import { createGt86Scene } from "../src/gt86-model.js";

const TOOLS = [
  { id: "t.gato", label: "Gato hidráulico de taller", kind: "gato" },
  { id: "t.soportes", label: "Soportes de gato con protecciones de goma", kind: "soportes" },
  { id: "t.calzos", label: "Calzos de rueda", kind: "calzos" },
  { id: "t.dinamometrica", label: "Llave dinamométrica", kind: "llave_dinamometrica" },
  { id: "t.especial", label: "Llave especial SST", kind: "llave_especial" },
  { id: "t.llave", label: "Llave de mano", kind: "llave" },
  { id: "t.bandeja", label: "Bandeja de recogida", kind: "bandeja" },
  { id: "t.embudo", label: "Embudo limpio", kind: "embudo" },
  { id: "t.trapo", label: "Trapo limpio", kind: "trapo" },
  { id: "t.guantes", label: "Guantes protectores", kind: "guantes" },
  { id: "t.ropa", label: "Ropa protectora", kind: "ropa" },
];

function hashOf(env: { parts: Array<{ id: string; geometry: { positions: Float32Array; normals: Float32Array } }> }): string {
  const hash = createHash("sha256");
  for (const part of env.parts) {
    hash.update(part.id);
    hash.update(Buffer.from(part.geometry.positions.buffer));
    hash.update(Buffer.from(part.geometry.normals.buffer));
  }
  return hash.digest("hex");
}

function partById(env: any, id: string): any {
  const part = env.parts.find((p: any) => p.id === id);
  assert.ok(part !== undefined, "existe la pieza " + id);
  return part;
}

// ------------------------------------------------------------------ módulo puro

test("sin estado de sesión la escena de taller queda estática y segura (fail-closed)", () => {
  for (const input of [undefined, null, {}, { supported: "sí" }, { supported: 1 }, { supported: null }]) {
    const state = resolveWorkshopState(input as any);
    assert.equal(state.known, false, "sin booleano explícito el estado no se conoce");
    assert.equal(state.raised, false, "el coche no se eleva");
    assert.equal(state.liftY, 0, "el elevador queda abajo");
  }
  const env = buildWorkshopEnvironment({});
  assert.equal(env.raised, false);
  assert.equal(env.liftY, 0);
  assert.equal(env.armTopY, 0.1, "los brazos del elevador quedan a ras de suelo");
  assert.match(describeWorkshopState(env.state), /sin estado de sesión/);
});

test("con estado de sesión el coche se muestra elevado y los soportes van bajo los puntos de apoyo", () => {
  const env = buildWorkshopEnvironment({ supported: true, tools: TOOLS });
  assert.equal(env.raised, true);
  assert.equal(env.liftY, WORKSHOP_LIFT_HEIGHT);
  const stands = partById(env, "soportes_seguridad");
  const box = stands.geometry.aabb;
  // Los cuatro soportes están bajo los faldones: dentro del ancho del coche y entre los ejes.
  assert.ok(box.min[2] < 0 && box.max[2] > 0, "hay soportes a los dos lados");
  assert.ok(box.max[0] < 1.2 && box.min[0] > -1.2, "entre los ejes");
  assert.ok(Math.abs(box.max[1] - (WORKSHOP_SILL_Y + WORKSHOP_LIFT_HEIGHT)) < 1e-6, "la cima del soporte llega al faldón elevado");
  // El elevador NO sostiene el coche: sus brazos quedan por debajo de los soportes.
  assert.ok(env.armTopY < env.standTopY, "los brazos del elevador quedan por debajo del apoyo de los soportes");
});

test("con el coche en el suelo los soportes se apartan y aparecen los calzos", () => {
  const ground = buildWorkshopEnvironment({ supported: false, tools: TOOLS });
  const stands = partById(ground, "soportes_seguridad");
  assert.ok(stands.geometry.aabb.min[2] < -1.5, "los soportes se muestran apartados, fuera del coche");
  const chocks = partById(ground, "calzos_rueda");
  assert.ok(chocks.geometry.aabb.max[1] < 0.2, "los calzos están a ras de suelo");
  // Con el vehículo elevado ninguna rueda queda apoyada: no se dibujan calzos en el aire.
  const raised = buildWorkshopEnvironment({ supported: true, tools: TOOLS });
  assert.equal(raised.parts.some((p: any) => p.id === "calzos_rueda"), false);
});

test("el entorno es determinista y depende solo del estado recibido", () => {
  const a = buildWorkshopEnvironment({ supported: true, tools: TOOLS, activeToolId: "t.dinamometrica" });
  const b = buildWorkshopEnvironment({ supported: true, tools: TOOLS, activeToolId: "t.dinamometrica" });
  assert.equal(hashOf(a), hashOf(b));
  const c = buildWorkshopEnvironment({ supported: false, tools: TOOLS, activeToolId: "t.dinamometrica" });
  assert.notEqual(hashOf(a), hashOf(c), "el estado cambia la geometría");
});

test("las herramientas del carro salen de la lista recibida y solo se resalta la del paso activo", () => {
  const env = buildWorkshopEnvironment({ supported: false, tools: TOOLS, activeToolId: "t.dinamometrica" });
  // El gato, los soportes, los calzos y la bandeja no van sobre el carro.
  assert.deepEqual(env.drawnToolIds, ["t.dinamometrica", "t.especial", "t.llave", "t.embudo", "t.trapo", "t.guantes", "t.ropa"]);
  const highlighted = env.parts.filter((p: any) => p.tintAmount > 0).map((p: any) => p.id);
  assert.deepEqual(highlighted, ["herramienta_t.dinamometrica"]);
  // Una herramienta activa que no está en la lista no resalta nada.
  const none = buildWorkshopEnvironment({ supported: false, tools: TOOLS, activeToolId: "t.inexistente" });
  assert.equal(none.parts.some((p: any) => p.tintAmount > 0), false);
  // Sin lista de herramientas el carro sigue presente, vacío de herramientas.
  const empty = buildWorkshopEnvironment({ supported: false });
  assert.equal(empty.drawnToolIds.length, 0);
  assert.ok(empty.parts.some((p: any) => p.id === "carro_herramientas"));
});

test("la forma de una herramienta se puede indicar o se deduce del nombre, sin vocabulario del pack", () => {
  assert.equal(toolKind({ kind: "llave_dinamometrica", label: "lo que sea" }), "llave_dinamometrica");
  assert.equal(toolKind({ label: "Llave dinamométrica" }), "llave_dinamometrica");
  assert.equal(toolKind({ label: "Guantes protectores" }), "guantes");
  assert.equal(toolKind({ label: "Ropa protectora" }), "ropa");
  assert.equal(toolKind({ label: "Calzos de rueda" }), "calzos");
  assert.equal(toolKind({ label: "Herramienta rara" }), "generica");
  assert.equal(toolKind(null), "generica");
  assert.ok(TOOL_SHAPES.includes("generica"));
  // Ninguna forma contiene vocabulario técnico del pack.
  for (const shape of TOOL_SHAPES) assert.match(shape, /^[a-z_]+$/);
});

test("presupuesto del entorno: geometría detallada, válida y dentro de WORKSHOP_TRIANGLE_BUDGET", () => {
  assert.ok(WORKSHOP_TRIANGLE_BUDGET <= 120000, "presupuesto de entorno acotado: " + WORKSHOP_TRIANGLE_BUDGET);
  assert.ok(WORKSHOP_TRIANGLE_BUDGET >= 60000, "presupuesto suficiente para modelado detallado: " + WORKSHOP_TRIANGLE_BUDGET);
  const raised = buildWorkshopEnvironment({ supported: true, tools: TOOLS });
  const ground = buildWorkshopEnvironment({ supported: false, tools: TOOLS });
  for (const env of [raised, ground]) {
    let triangles = 0;
    for (const part of env.parts) {
      const g = part.geometry;
      assert.ok(g.triangleCount > 0, part.id + " tiene triángulos");
      for (const value of g.positions) assert.ok(Number.isFinite(value), part.id + " tiene coordenadas finitas");
      for (const value of g.normals) assert.ok(Number.isFinite(value), part.id + " tiene normales finitas");
      assert.ok(g.colors !== undefined && g.mats !== undefined, part.id + " lleva material por vértice (PBR)");
      const verts = g.positions.length / 3;
      assert.equal(g.colors!.length, verts * 3, part.id + " colores por vértice");
      assert.equal(g.mats!.length, verts * 4, part.id + " materiales por vértice");
      assert.equal(g.ao!.length, verts, part.id + " AO por vértice");
      for (let v = 0; v < verts; v++) {
        const m = g.mats![v * 4], r = g.mats![v * 4 + 1], s = g.mats![v * 4 + 2], a = g.mats![v * 4 + 3];
        assert.ok(m >= 0 && m <= 1 && r >= 0 && r <= 1, part.id + " metallic/roughness en rango");
        assert.ok(s >= 0 && s <= 7 && Math.abs(s - Math.round(s)) < 1e-6, part.id + " superficie válida: " + s);
        assert.ok(a >= 0.3 && a <= 1, part.id + " AO acotada: " + a);
        assert.equal(a, g.ao![v], part.id + " AO coherente con mats.w");
      }
      triangles += g.triangleCount;
    }
    assert.ok(triangles >= 30000, "el entorno es de detalle alto (no low poly): " + triangles);
    assert.ok(triangles < WORKSHOP_TRIANGLE_BUDGET, "entorno dentro del presupuesto: " + triangles + " < " + WORKSHOP_TRIANGLE_BUDGET);
    assert.ok(WORKSHOP_TRIANGLE_BUDGET - triangles >= 50000, "margen del presupuesto del entorno: " + (WORKSHOP_TRIANGLE_BUDGET - triangles));
  }
  // Piezas nuevas del modelado del entorno presentes en ambos estados.
  for (const id of [
    "taller_suelo", "taller_marcas", "taller_desague", "taller_desague_barras", "taller_paredes", "taller_zocalo",
    "taller_ventanas", "taller_cartel", "taller_luminarias", "taller_luminarias_difusor", "taller_estructura",
    "taller_almacen", "elevador_columnas", "elevador_detalles", "elevador_carros", "elevador_brazos", "elevador_apoyos",
    "soportes_seguridad", "soportes_goma", "gato_taller", "gato_taller_acero", "carro_herramientas", "carro_cajones",
    "carro_tiradores", "bandeja_aceite", "bandeja_aceite_contenido",
  ]) {
    assert.ok(raised.parts.some((p: any) => p.id === id), "existe " + id);
  }
  // Las paredes, el zócalo y los cristales usan culling a una cara para no tapar la cámara.
  for (const id of ["taller_paredes", "taller_zocalo", "taller_ventanas", "taller_cartel"]) {
    assert.equal(partById(raised, id).cull, true, id + " con culling a una cara");
  }
});

test("materiales del entorno: superficies PBR variadas, emisivos y sombreado del suelo", () => {
  const env = buildWorkshopEnvironment({ supported: true, tools: TOOLS });
  const surfaces = new Set<number>();
  let maxMetallic = 0;
  let minRoughness = 1;
  for (const part of env.parts) {
    const g = part.geometry;
    for (let v = 0; v < g.positions.length / 3; v++) {
      surfaces.add(Math.round(g.mats![v * 4 + 2]));
      maxMetallic = Math.max(maxMetallic, g.mats![v * 4]);
      minRoughness = Math.min(minRoughness, g.mats![v * 4 + 1]);
    }
  }
  for (const s of [2, 3, 4, 5, 6]) assert.ok(surfaces.has(s), "superficie PBR usada en el taller: " + s);
  assert.ok(maxMetallic > 0.9, "hay cromo/acero pulido en el taller: " + maxMetallic);
  assert.ok(minRoughness < 0.2, "hay superficies muy lisas (cromo, aceite): " + minRoughness);
  // Emisivos coherentes: ventanas y difusor de luminarias; el resto no emite (salvo herramienta activa).
  for (const id of ["taller_ventanas", "taller_luminarias_difusor"]) {
    const e = partById(env, id).emissive;
    assert.ok(e[0] + e[1] + e[2] > 0.5, id + " emite luz suave: " + e.join(","));
  }
  assert.deepEqual(partById(env, "taller_luminarias").emissive, [0, 0, 0], "la carcasa no emite");
  // Suelo: variación procedural de albedo/rugosidad, manchas y sombra de contacto bajo el coche.
  const floor = partById(env, "taller_suelo").geometry;
  let underCar = 0, underN = 0, far = 0, farN = 0;
  let minRough = 1, maxRough = 0, minLum = 1e9, maxLum = 0;
  for (let v = 0; v < floor.positions.length / 3; v++) {
    const x = floor.positions[v * 3], y = floor.positions[v * 3 + 1], z = floor.positions[v * 3 + 2];
    const r = floor.colors![v * 3], g = floor.colors![v * 3 + 1], b = floor.colors![v * 3 + 2];
    const rough = floor.mats![v * 4 + 1];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (r > 0.2) { minLum = Math.min(minLum, lum); maxLum = Math.max(maxLum, lum); }
    minRough = Math.min(minRough, rough);
    maxRough = Math.max(maxRough, rough);
    if (y > -0.005 && Math.abs(x) < 1.0 && Math.abs(z) < 0.4) { underCar += lum; underN++; }
    if (y > -0.005 && (Math.abs(x) > 4.5 || Math.abs(z) > 3.6)) { far += lum; farN++; }
  }
  assert.ok(underN > 10 && farN > 10, "muestras del suelo dentro y fuera del coche");
  assert.ok(underCar / underN < (far / farN) * 0.75, "sombra de contacto bajo el coche: " + (underCar / underN).toFixed(3) + " vs " + (far / farN).toFixed(3));
  assert.ok(maxLum / Math.max(minLum, 1e-6) > 1.25, "variación procedural de albedo del hormigón: " + minLum.toFixed(3) + "–" + maxLum.toFixed(3));
  assert.ok(maxRough - minRough > 0.1, "variación de rugosidad del suelo: " + minRough.toFixed(2) + "–" + maxRough.toFixed(2));
  assert.ok(minRough < 0.75, "manchas de aceite más brillantes que el hormigón: " + minRough.toFixed(2));
  // Gomas y pintura del equipamiento (varios acabados por pieza).
  const surfOf = (id: string): Set<number> => {
    const g = partById(env, id).geometry;
    const set = new Set<number>();
    for (let v = 0; v < g.positions.length / 3; v++) set.add(Math.round(g.mats![v * 4 + 2]));
    return set;
  };
  assert.ok(surfOf("elevador_apoyos").has(3) && surfOf("elevador_apoyos").has(4), "apoyos: goma + plato de acero");
  assert.ok(surfOf("gato_taller").has(5) && surfOf("gato_taller").has(3), "gato: pintura + empuñadura de goma");
  assert.ok(surfOf("carro_herramientas").has(5) && surfOf("carro_tiradores").has(4), "carro pintado + tiradores de aluminio cepillado");
});

test("el carro del elevador sube y baja con el estado, sin bajar del suelo y fail-closed", () => {
  const ground = buildWorkshopEnvironment({ supported: false });
  const raised = buildWorkshopEnvironment({ supported: true });
  const unknown = buildWorkshopEnvironment({});
  assert.equal(unknown.carriageY, ground.carriageY, "sin estado el elevador queda como en el suelo (fail-closed)");
  const delta = raised.carriageY - ground.carriageY;
  assert.ok(Math.abs(delta - (WORKSHOP_SILL_Y + WORKSHOP_LIFT_HEIGHT - 0.03 - 0.1)) < 1e-9, "el carro sube lo mismo que los brazos: " + delta);
  for (const id of ["elevador_carros", "elevador_brazos", "elevador_apoyos"]) {
    const gb = partById(ground, id).geometry.aabb;
    const rb = partById(raised, id).geometry.aabb;
    assert.ok(gb.min[1] >= -1e-6, id + " no baja del suelo con el elevador recogido: " + gb.min[1]);
    assert.ok(rb.min[1] > gb.min[1] + 0.4, id + " sube con el vehículo elevado");
    assert.ok(Math.abs(rb.min[1] - gb.min[1] - delta) < 1e-6, id + " se desplaza la altura del carro");
    assert.ok(partById(raised, id).liftFollow === true, id + " marcada para seguir la animación de elevación");
  }
  // Los brazos siguen quedando por debajo del apoyo de los soportes.
  assert.ok(raised.armTopY < raised.standTopY, "el elevador no sustituye a los soportes");
  // El carro va montado en la columna: misma x que el poste y a ambos lados del coche.
  const box = partById(raised, "elevador_carros").geometry.aabb;
  assert.ok(box.min[2] < -1.4 && box.max[2] > 1.4, "carros en las dos columnas");
});

test("las 11 formas de herramienta caben en el carro y la activa se resalta (tinte y emisivo)", () => {
  const kinds = ["llave_dinamometrica", "llave_especial", "llave", "embudo", "trapo", "guantes", "ropa", "llave", "embudo", "trapo", "guantes"];
  const eleven = kinds.map((kind, i) => ({ id: "h" + i, label: "Herramienta " + i, kind }));
  const env = buildWorkshopEnvironment({ supported: true, tools: eleven, activeToolId: "h5" });
  assert.equal(env.drawnToolIds.length, 11, "se dibujan hasta 11 herramientas en el carro");
  assert.equal(env.skippedToolIds.length, 0, "no se descarta ninguna");
  const toolParts = env.parts.filter((p: any) => p.id.startsWith("herramienta_"));
  assert.equal(toolParts.length, 11);
  for (const p of toolParts) {
    const box = p.geometry.aabb;
    assert.ok(box.min[0] > -2.26 && box.max[0] < -1.24, p.id + " dentro del ancho de la tapa");
    assert.ok(box.min[2] > 2.5 && box.max[2] < 3.0, p.id + " dentro del fondo de la tapa");
    assert.ok(box.min[1] > 0.99 && box.max[1] < 1.2, p.id + " apoyada sobre la alfombrilla");
    assert.ok(p.geometry.triangleCount >= 120, p.id + " con forma detallada (no una caja): " + p.geometry.triangleCount);
    if (["h0", "h1", "h2", "h7"].includes(p.id)) assert.ok(p.geometry.triangleCount >= 400, p.id + " herramienta metálica detallada: " + p.geometry.triangleCount);
  }
  const active = toolParts.find((p: any) => p.id === "herramienta_h5");
  assert.ok(active.tintAmount >= 0.6, "la activa recibe el tinte cálido");
  assert.ok(active.emissive[0] + active.emissive[1] + active.emissive[2] > 0.05, "la activa emite un brillo suave");
  for (const p of toolParts) {
    if (p.id === "herramienta_h5") continue;
    assert.equal(p.tintAmount, 0, p.id + " sin resaltar");
    assert.deepEqual(p.emissive, [0, 0, 0], p.id + " sin emisivo");
  }
});

test("sin azar ni reloj en los módulos del taller (determinismo)", () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "src");
  for (const file of ["workshop.js", "workshop-parts.js", "workshop-room.js", "workshop-equipment.js"]) {
    const code = readFileSync(join(root, file), "utf8");
    assert.equal(/Math\.random|Date\.now|new Date\(/.test(code), false, file + " no usa azar ni reloj");
  }
});

// ------------------------------------------------------------------ API del controlador

type Handler = (ev: any) => void;

class FakeNode {
  tagName: string;
  children: FakeNode[] = [];
  attributes: Record<string, string> = {};
  style: Record<string, string> = {};
  textContent = "";
  hidden = false;
  className = "";
  innerHTML = "";
  clientWidth = 800;
  clientHeight = 500;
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

function fakeGl(): { gl: unknown; uniforms: number[][] } {
  const uniforms: number[][] = [];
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
        if (prop === "getExtension") return (name: string) => (name === "OES_element_index_uint" ? {} : null);
        if (/^[A-Z0-9_]+$/.test(prop)) return 1;
        if (prop === "uniform3f") return (...args: number[]) => uniforms.push(args.slice(1));
        return () => {};
      },
    },
  );
  return { gl, uniforms };
}

const queue: Array<(now: number) => void> = [];
let now = 1000;

function mount(options: { webgl?: boolean; animate?: boolean } = {}) {
  queue.length = 0;
  now = 1000;
  const g = globalThis as any;
  const fake = fakeGl();
  g.document = {
    createElement: (tag: string) => {
      const node = new FakeNode(tag);
      if (tag === "canvas") node.contextFactory = () => (options.webgl === false ? null : fake.gl);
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
  const viewer = createViewer({ container, scene, animate: options.animate === true });
  const canvas = container.descendants().find((n) => n.tagName === "canvas") as FakeNode;
  return {
    viewer,
    container,
    canvas,
    uniforms: fake.uniforms,
    status: () => container.byClass("gtv3d-status")[0].textContent,
    label: () => canvas.getAttribute("aria-label") ?? "",
    flush(frames = 1): void {
      for (let i = 0; i < frames; i++) {
        const cb = queue.shift();
        if (cb === undefined) break;
        now += 16;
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

test("la escena de taller se activa y se desactiva sin tocar el modelo, los presets ni el fallback", () => {
  const h = mount();
  try {
    h.flush();
    assert.equal(h.viewer.getSceneMode(), "estudio", "arranca en el modo de siempre");
    assert.deepEqual(h.viewer.setSceneMode("taller"), { ok: true, reason: null });
    assert.equal(h.viewer.getSceneMode(), "taller");
    assert.equal(h.viewer.getState().model, "tecnico", "el modo de escena no cambia de modelo");
    assert.equal(h.viewer.getViewPresets().length, 8, "los presets de cámara siguen disponibles");
    assert.match(h.label(), /Escena de taller ilustrativa/);
    assert.match(h.status(), /Escena de taller/);
    assert.deepEqual(h.viewer.setSceneMode("otro"), { ok: false, reason: "modo_desconocido" });
    assert.equal(h.viewer.getSceneMode(), "taller", "un modo desconocido no cambia nada");
    assert.deepEqual(h.viewer.setSceneMode("estudio"), { ok: true, reason: null });
    assert.equal(h.viewer.getWorkshopState().parts, 0, "en estudio no hay entorno de taller");
    assert.equal(h.label().includes("Escena de taller"), false);
  } finally {
    h.cleanup();
  }
});

test("el estado de la escena llega por API y el visor solo lo pinta", () => {
  const h = mount();
  try {
    h.flush();
    h.viewer.setSceneMode("taller");
    // Sin estado: estático y seguro.
    assert.equal(h.viewer.getWorkshopState().raised, false);
    assert.equal(h.viewer.getWorkshopState().known, false);
    assert.match(h.status(), /sin estado de sesión/);

    h.viewer.setWorkshopState({ supported: true, activeToolId: "t.dinamometrica", tools: TOOLS });
    const raised = h.viewer.getWorkshopState();
    assert.equal(raised.known, true);
    assert.equal(raised.raised, true);
    assert.equal(raised.liftY, WORKSHOP_LIFT_HEIGHT);
    assert.equal(raised.activeToolId, "t.dinamometrica");
    assert.ok(raised.parts > 20, "el entorno se construye con sus piezas");
    assert.ok(raised.drawnToolIds.includes("t.dinamometrica"));
    assert.match(h.status(), /apoyado sobre soportes/);

    h.viewer.setWorkshopState({ supported: false, tools: TOOLS });
    assert.equal(h.viewer.getWorkshopState().raised, false);
    assert.equal(h.viewer.getWorkshopState().liftY, 0);

    // Un valor que no es booleano no eleva nada.
    h.viewer.setWorkshopState({ supported: "true", tools: TOOLS });
    assert.equal(h.viewer.getWorkshopState().raised, false);
    assert.equal(h.viewer.getWorkshopState().known, false);

    // El estado se puede quitar y la escena vuelve a la posición segura.
    h.viewer.setWorkshopState(null);
    assert.equal(h.viewer.getWorkshopState().raised, false);
    assert.equal(h.viewer.getWorkshopState().known, false);
  } finally {
    h.cleanup();
  }
});

test("con el coche elevado el desplazamiento dibujado es la altura de la escena", () => {
  const h = mount();
  try {
    h.flush();
    h.viewer.setSceneMode("taller");
    h.viewer.setWorkshopState({ supported: true, tools: TOOLS });
    h.flush();
    const offsets = h.uniforms.filter((u) => u.length === 3 && Math.abs(u[1] - WORKSHOP_LIFT_HEIGHT) < 1e-6);
    assert.ok(offsets.length > 0, "alguna pieza se dibuja desplazada la altura de la elevación");
    // El encuadre acompaña al coche: la cámara sube lo mismo.
    const before = h.viewer.getState().camera.target[1];
    h.viewer.setWorkshopState({ supported: false, tools: TOOLS });
    const after = h.viewer.getState().camera.target[1];
    assert.ok(Math.abs(before - after - WORKSHOP_LIFT_HEIGHT) < 1e-6, "el encuadre baja lo mismo que el coche");
  } finally {
    h.cleanup();
  }
});

test("sin WebGL la escena de taller no rompe el fallback 2D", () => {
  const h = mount({ webgl: false });
  try {
    h.flush();
    assert.equal(h.viewer.getState().mode, "2d");
    assert.deepEqual(h.viewer.setSceneMode("taller"), { ok: true, reason: null });
    h.viewer.setWorkshopState({ supported: true, tools: TOOLS });
    h.flush();
    assert.equal(h.viewer.getState().mode, "2d", "sigue en modo 2D esquemático");
    assert.equal(h.viewer.getWorkshopState().raised, true, "el estado se conserva, aunque no se dibuje en 3D");
  } finally {
    h.cleanup();
  }
});

test("la elevación del coche se anima de forma ilustrativa y respeta el movimiento reducido", () => {
  const h = mount({ animate: true });
  try {
    h.flush();
    h.viewer.setSceneMode("taller");
    h.viewer.setWorkshopState({ supported: false, tools: TOOLS });
    h.flush(2);
    assert.equal(h.viewer.getWorkshopState().liftDisplay, 0);
    h.viewer.setWorkshopState({ supported: true, tools: TOOLS });
    let st = h.viewer.getWorkshopState();
    assert.equal(st.liftAnimating, true, "arranca la animación ilustrativa de subida");
    assert.equal(st.liftDisplay, 0, "aún en el suelo en el primer instante");
    h.flush(12);
    st = h.viewer.getWorkshopState();
    assert.ok(st.liftDisplay > 0 && st.liftDisplay < WORKSHOP_LIFT_HEIGHT, "a media subida: " + st.liftDisplay);
    assert.ok(h.uniforms.some((u) => u.length === 3 && u[1] > 0 && u[1] < WORKSHOP_LIFT_HEIGHT), "carros/brazos se dibujan a media altura");
    h.flush(80);
    st = h.viewer.getWorkshopState();
    assert.equal(st.liftAnimating, false, "termina la animación");
    assert.ok(Math.abs(st.liftDisplay - WORKSHOP_LIFT_HEIGHT) < 1e-9, "altura final = la del estado");
    // Bajar también se anima.
    h.viewer.setWorkshopState({ supported: false, tools: TOOLS });
    assert.equal(h.viewer.getWorkshopState().liftAnimating, true, "arranca la bajada");
    h.flush(80);
    assert.ok(Math.abs(h.viewer.getWorkshopState().liftDisplay) < 1e-9, "vuelve al suelo");
  } finally {
    h.cleanup();
  }
  // Movimiento reducido (animate: false): sin animación, cambio directo.
  const r = mount({ animate: false });
  try {
    r.flush();
    r.viewer.setSceneMode("taller");
    r.viewer.setWorkshopState({ supported: false, tools: TOOLS });
    r.viewer.setWorkshopState({ supported: true, tools: TOOLS });
    const st = r.viewer.getWorkshopState();
    assert.equal(st.liftAnimating, false, "sin animación con movimiento reducido");
    assert.ok(Math.abs(st.liftDisplay - WORKSHOP_LIFT_HEIGHT) < 1e-9, "sube de golpe a la altura del estado");
  } finally {
    r.cleanup();
  }
});

