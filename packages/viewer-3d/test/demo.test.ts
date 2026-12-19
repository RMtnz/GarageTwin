// packages/viewer-3d/test/demo.test.ts
// Pruebas de la demo del modelo fiel (demo/demo.js) y de su servidor (tools/serve.ts).
// 1) El orden real del demo: createViewer3D puede invocar los callbacks de forma síncrona durante
//    la construcción; los elementos del DOM deben estar resueltos antes.
// 2) La raíz `/` redirige a `/demo/index.html` y los recursos relativos de la página cargan.
// No sustituye a una verificación en navegador: no hay WebGL ni render real aquí.

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync, existsSync, statSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { BUNDLE_PATH } from "../tools/build-bundle.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DEMO_JS = join(ROOT, "demo", "demo.js");
const DEMO_HTML = join(ROOT, "demo", "index.html");
const WORKSPACE = resolve(ROOT, "..", "..");
// El servidor de la demo sirve primero la ruta pública del visor y, si falta, la biblioteca privada.
const PUBLIC_MODEL_DIR = join(ROOT, "assets", "models", "mpgs");
const PRIVATE_MODEL_DIR = join(WORKSPACE, "biblioteca-privada", "GT86", "modelos-3d", "mpgs-toyota-gt86-ccby");
const MODEL_DIR = existsSync(join(PUBLIC_MODEL_DIR, "toyota_gt86_3d_model_free.glb")) ? PUBLIC_MODEL_DIR : PRIVATE_MODEL_DIR;
const MODEL_GLB = join(MODEL_DIR, "toyota_gt86_3d_model_free.glb");

type Handler = (ev: any) => void;

class FakeNode {
  tagName: string;
  children: FakeNode[] = [];
  attributes: Record<string, string> = {};
  style: Record<string, string> = {};
  textContent = "";
  hidden = false;
  disabled = false;
  parentNode: FakeNode | null = null;
  listeners: Record<string, Handler[]> = {};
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
  addEventListener(type: string, fn: Handler): void {
    (this.listeners[type] ??= []).push(fn);
  }
  dispatch(type: string, ev: Record<string, unknown> = {}): void {
    const event = { type, preventDefault() {}, stopPropagation() {}, ...ev };
    for (const fn of [...(this.listeners[type] ?? [])]) fn(event);
  }
  descendants(): FakeNode[] {
    const out: FakeNode[] = [];
    for (const child of this.children) out.push(child, ...child.descendants());
    return out;
  }
}

function idsOfIndexHtml(): string[] {
  const html = readFileSync(DEMO_HTML, "utf8");
  const ids: string[] = [];
  const pattern = /id="([^"]+)"/g;
  let match = pattern.exec(html);
  while (match !== null) {
    ids.push(match[1] as string);
    match = pattern.exec(html);
  }
  return ids;
}

type DemoRun = {
  registry: Map<string, FakeNode>;
  resolvedBeforeCreate: string[];
  created: boolean;
  scene: any;
  calls: string[];
  hotspotStates: Array<Record<string, string>>;
  options: any;
  demoWindow: any;
};

// Carga el bundle real (escena y utilidades reales) y sustituye solo createViewer3D por un doble
// que invoca los callbacks de forma síncrona, como hace el visor al arrancar.
function runDemo(opts: { search?: string; skipIds?: string[] } = {}): DemoRun {
  const registry = new Map<string, FakeNode>();
  const resolvedOrder: string[] = [];
  for (const id of idsOfIndexHtml()) {
    if ((opts.skipIds ?? []).includes(id)) continue;
    const node = new FakeNode("div");
    node.attributes["id"] = id;
    registry.set(id, node);
  }

  const sandbox: Record<string, unknown> = {};
  runInNewContext(readFileSync(BUNDLE_PATH, "utf8"), sandbox);
  const api = sandbox["GTViewer3D"] as any;
  const scene = api.createGt86Scene();
  let created = false;
  let resolvedBeforeCreate: string[] = [];
  let lastOptions: any = null;
  const calls: string[] = [];
  const hotspotStates: Array<Record<string, string>> = [];
  api.createViewer3D = (options: any) => {
    created = true;
    lastOptions = options;
    resolvedBeforeCreate = resolvedOrder.slice();
    options.onModeChange("3d", "inicial");
    options.onModelChange("tecnico");
    return {
      getViewPresets: () => [
        { id: "general", label: "General 3/4" },
        { id: "bajos", label: "Bajos y lubricación" },
      ],
      setViewPreset: (id: string) => {
        calls.push("setViewPreset:" + id);
        return { ok: true, reason: null };
      },
      setPaint: (id: string) => {
        calls.push("setPaint:" + id);
        return { ok: true, reason: null };
      },
      clearHotspot: () => {
        calls.push("clearHotspot");
      },
      setHotspotStates: (states: Record<string, string>) => {
        hotspotStates.push(states);
      },
      setExternalModel: () => ({ ok: false, reason: "prueba" }),
      setModel: () => ({ ok: true, reason: null }),
      setMode: (mode: string) => {
        calls.push("setMode:" + mode);
      },
      getState: () => ({ mode: "3d", webgl: true, model: "tecnico" }),
      destroy() {},
    };
  };

  const documentStub = {
    getElementById(id: string): FakeNode | null {
      const node = registry.get(id) ?? null;
      if (node !== null) resolvedOrder.push(id);
      return node;
    },
    createElement(tag: string): FakeNode {
      return new FakeNode(tag);
    },
  };

  const demoWindow: any = { GTViewer3D: api, location: { search: opts.search ?? "" } };
  runInNewContext(readFileSync(DEMO_JS, "utf8"), {
    document: documentStub,
    window: demoWindow,
    URLSearchParams: URLSearchParams,
    fetch: () => Promise.reject(new Error("sin servidor en la prueba")),
  });
  return { registry, resolvedBeforeCreate, created, scene, calls, hotspotStates, options: lastOptions, demoWindow };
}

test("demo: los elementos del DOM se resuelven antes de crear el visor y el primer pintado no falla", () => {
  const run = runDemo();
  assert.equal(run.created, true, "el demo llegó a crear el visor");
  const viewerBox = run.registry.get("viewer") as FakeNode;
  assert.equal(viewerBox.textContent, "", "el visor no debe mostrar un error de arranque: " + viewerBox.textContent);

  const required = [
    "viewer", "stage", "loading", "loading-text", "loading-bar", "hotspot-panel", "panel-kind", "panel-title",
    "panel-state", "panel-note", "panel-node", "panel-close", "preset-list", "paint-list", "mode-info",
    "faithful-progress", "faithful-attribution",
  ];
  for (const id of required) {
    assert.ok(run.resolvedBeforeCreate.indexOf(id) !== -1, "el elemento " + id + " debe estar resuelto antes de createViewer3D");
  }

  const presets = run.registry.get("preset-list") as FakeNode;
  assert.equal(presets.children.length, 2, "se pintan los presets de cámara");
  const paints = run.registry.get("paint-list") as FakeNode;
  assert.equal(paints.children.length, 4, "se pintan los colores de carrocería");
  assert.equal((run.registry.get("hotspot-panel") as FakeNode).hidden, true, "el panel del hotspot empieza oculto");
  assert.ok((run.registry.get("mode-info") as FakeNode).textContent.indexOf("Modo 3D") !== -1);
});

test("demo: el panel del hotspot se pinta con la pieza y se cierra", () => {
  const run = runDemo();
  const panel = run.registry.get("hotspot-panel") as FakeNode;
  run.options.onHotspotChange({
    id: "tapon_vaciado",
    label: "Tapón de vaciado",
    nodeId: "oil_drain_plug",
    state: "active",
    support: false,
    note: "Posición aproximada.",
  });
  assert.equal(panel.hidden, false, "al elegir un hotspot se muestra el panel");
  assert.equal((run.registry.get("panel-title") as FakeNode).textContent, "Tapón de vaciado");
  assert.equal((run.registry.get("panel-state") as FakeNode).textContent, "Paso activo");
  assert.match((run.registry.get("panel-node") as FakeNode).textContent, /oil_drain_plug/);

  run.options.onHotspotChange(null);
  assert.equal(panel.hidden, true, "sin hotspot el panel se oculta");
});

test("demo: el estado de sesión se reenvía al visor sin decidir nada", () => {
  const run = runDemo();
  run.demoWindow.GTViewer3D_demo.setSessionState({ active: "tapon_vaciado", done: ["carter"], blocked: ["apoyo_1"] });
  const last = run.hotspotStates[run.hotspotStates.length - 1];
  assert.deepEqual({ ...last }, { tapon_vaciado: "active", carter: "done", apoyo_1: "blocked" });
});

test("demo: los presets y el color se reenvían al visor", () => {
  const run = runDemo();
  const presets = run.registry.get("preset-list") as FakeNode;
  presets.children[1].dispatch("click");
  assert.ok(run.calls.includes("setViewPreset:bajos"));
  const paints = run.registry.get("paint-list") as FakeNode;
  paints.children[1].dispatch("click");
  assert.ok(run.calls.some((c) => c.indexOf("setPaint:") === 0));
});

test("demo: sin servidor el modelo fiel no carga, se dice por qué y se queda el modelo técnico", async () => {
  const run = runDemo();
  await new Promise((r) => setTimeout(r, 30));
  const progress = (run.registry.get("faithful-progress") as FakeNode).textContent;
  assert.match(progress, /No se pudo cargar el modelo fiel/);
  assert.match(progress, /modelo técnico/);
  assert.equal((run.registry.get("loading") as FakeNode).hidden, true, "el velo de carga se retira");
  assert.equal((run.registry.get("stage") as FakeNode).getAttribute("data-model"), "tecnico");
});

test("demo: ?fallback=1 no intenta cargar el modelo fiel y ?modo=2d pide el modo 2D", async () => {
  const fallbackRun = runDemo({ search: "?fallback=1" });
  await new Promise((r) => setTimeout(r, 30));
  assert.match((fallbackRun.registry.get("faithful-progress") as FakeNode).textContent, /Fallback/);
  assert.equal((fallbackRun.registry.get("loading") as FakeNode).hidden, true);

  const twoD = runDemo({ search: "?modo=2d" });
  assert.ok(twoD.calls.includes("setMode:2d"));
});

test("demo: si falta un elemento del DOM, el arranque falla con un mensaje claro y no con un TypeError", () => {
  const run = runDemo({ skipIds: ["preset-list"] });
  assert.equal(run.created, false, "sin los elementos necesarios no se crea el visor");
  const message = (run.registry.get("viewer") as FakeNode).textContent;
  assert.ok(message.indexOf("faltan elementos del DOM") !== -1, "mensaje accionable: " + message);
  assert.ok(message.indexOf("preset-list") !== -1, "nombra el elemento que falta: " + message);
});

// ---------------------------------------------------------------- servidor de la demo

async function startDemoServer(): Promise<{ base: string; stop: () => Promise<void> }> {
  const child = spawn(process.execPath, [join(ROOT, "tools", "serve.ts"), "0"], {
    cwd: ROOT,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  const base = await new Promise<string>((resolvePromise, reject) => {
    const timer = setTimeout(() => reject(new Error("el servidor no arrancó: " + output)), 15000);
    child.stdout.on("data", (chunk) => {
      output += String(chunk);
      const match = /URL: (http:\/\/[^\s]+)/.exec(output);
      if (match !== null) {
        clearTimeout(timer);
        resolvePromise((match[1] as string).replace(/\/$/, ""));
      }
    });
    child.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error("el servidor terminó antes de arrancar (" + String(code) + ")"));
    });
  });
  const stop = (): Promise<void> =>
    new Promise((resolvePromise) => {
      const done = (): void => resolvePromise();
      child.once("exit", done);
      child.kill("SIGTERM");
      setTimeout(() => {
        child.kill("SIGKILL");
        done();
      }, 2000);
    });
  return { base, stop };
}

test("servidor de la demo: `/` redirige a /demo/index.html y los recursos de la página cargan", async () => {
  const server = await startDemoServer();
  try {
    const root = await fetch(server.base + "/", { redirect: "manual" });
    assert.equal(root.status, 302, "la raíz redirige");
    assert.equal(root.headers.get("location"), "/demo/index.html");
    assert.equal(root.headers.get("x-frame-options"), "DENY");

    const withQuery = await fetch(server.base + "/?fallback=1", { redirect: "manual" });
    assert.equal(withQuery.status, 302);
    assert.equal(withQuery.headers.get("location"), "/demo/index.html?fallback=1", "la query se conserva");

    const followed = await fetch(server.base + "/", { redirect: "follow" });
    assert.equal(followed.status, 200, "siguiendo la redirección se llega a la página");
    const html = await followed.text();
    assert.ok(html.indexOf("id=\"viewer\"") !== -1, "la página servida es demo/index.html");

    const resources: Array<[string, string]> = [
      ["/demo/index.html", "text/html"],
      ["/demo/viewer-3d.bundle.js", "text/javascript"],
      ["/demo/demo.css", "text/css"],
      ["/demo/demo.js", "text/javascript"],
      ["/src/viewer-3d.css", "text/css"],
    ];
    for (const [path, contentType] of resources) {
      const res = await fetch(server.base + path);
      assert.equal(res.status, 200, path + " debe servirse con 200");
      assert.ok((res.headers.get("content-type") ?? "").indexOf(contentType) === 0, path + " · content-type: " + String(res.headers.get("content-type")));
      const body = await res.text();
      assert.ok(body.length > 0, path + " no debe estar vacío");
    }

    const outside = await fetch(server.base + "/package.json");
    assert.equal(outside.status, 404, "fuera de demo/ y src/ sigue devolviendo 404");
  } finally {
    await server.stop();
  }
});

test("servidor de la demo: la ruta del modelo fiel sirve el GLB y la atribución, y nada más", { skip: existsSync(MODEL_GLB) ? false : "el GLB no está en este workspace" }, async () => {
  const server = await startDemoServer();
  try {
    const head = await fetch(server.base + "/assets/models/mpgs/toyota_gt86_3d_model_free.glb", { method: "HEAD" });
    assert.equal(head.status, 200);
    assert.equal(head.headers.get("content-type"), "model/gltf-binary");
    assert.equal(head.headers.get("content-length"), String(statSync(MODEL_GLB).size));

    const attribution = await fetch(server.base + "/assets/models/mpgs/ATRIBUCION.md");
    assert.equal(attribution.status, 200);
    assert.match(attribution.headers.get("content-type") ?? "", /text\/markdown/);
    assert.match(await attribution.text(), /CC BY 4\.0/);

    for (const path of ["/assets/models/mpgs/../package.json", "/assets/models/mpgs/sub/x.glb", "/assets/models/mpgs/x.exe", "/assets/models/mpgs/"]) {
      const res = await fetch(server.base + path);
      assert.equal(res.status, 404, path + " no debe servirse");
    }
  } finally {
    await server.stop();
  }
});
