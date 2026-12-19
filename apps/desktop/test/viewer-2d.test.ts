// apps/desktop/test/viewer-2d.test.ts
// Camino real del visor 2D (P3-07): carga el módulo real packages/viewer-2d/src/viewer-2d.js
// y el SVG real del pack (assets/lubrication-2d.svg) sobre un DOM mínimo propio, sin navegador
// ni dependencias.
//
// Qué cubre: los 9 nodos data-gt-node del asset, la marca data-illustrative="true" del apoyo
// genérico, el mapeo applyVisualState -> data-gt-state / data-gt-dim / data-gt-focus, la lista
// de nodos y los rechazos del módulo (SVG vacío, no-SVG, script, sin nodos).
// Qué NO cubre: el dibujo real en navegador, el CSS del SVG, el foco real y la maquetación.
// El DOM mínimo es un stub fiel en lo que el módulo usa (DOMParser, importNode, atributos,
// querySelector(All), replaceChildren); no es un navegador.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const VIEWER_MODULE = join(ROOT, "packages", "viewer-2d", "src", "viewer-2d.js");
const SVG_PATH = join(ROOT, "vehicle-packs", "subaru-brz-zc6-2020", "assets", "lubrication-2d.svg");

// ------------------------------------------------------------------ DOM mínimo

interface MiniChild {
  nodeType: number;
  parentNode: MiniElement | null;
}

class MiniText implements MiniChild {
  nodeType = 3;
  parentNode: MiniElement | null = null;
  data: string;
  constructor(data: string) {
    this.data = data;
  }
}

class MiniElement implements MiniChild {
  nodeType = 1;
  localName: string;
  namespaceURI: string | null;
  attributes = new Map<string, string>();
  children: MiniChild[] = [];
  parentNode: MiniElement | null = null;

  constructor(localName: string, namespaceURI: string | null) {
    this.localName = localName;
    this.namespaceURI = namespaceURI;
  }

  getAttribute(name: string): string | null {
    return this.attributes.has(name) ? (this.attributes.get(name) as string) : null;
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, String(value));
  }

  removeAttribute(name: string): void {
    this.attributes.delete(name);
  }

  appendChild(node: MiniChild): MiniChild {
    node.parentNode = this;
    this.children.push(node);
    return node;
  }

  replaceChildren(...nodes: MiniChild[]): void {
    this.children = [];
    for (const node of nodes) this.appendChild(node);
  }

  // Soporta "tag" y ".clase" (lo que usa el módulo del visor).
  matches(selector: string): boolean {
    if (selector.charAt(0) === ".") {
      const cls = this.getAttribute("class") ?? "";
      return cls.split(/\s+/).indexOf(selector.slice(1)) !== -1;
    }
    return this.localName === selector;
  }

  querySelectorAll(selector: string): MiniElement[] {
    const out: MiniElement[] = [];
    const walk = (node: MiniElement): void => {
      for (const child of node.children) {
        if (child instanceof MiniElement) {
          if (child.matches(selector)) out.push(child);
          walk(child);
        }
      }
    };
    walk(this);
    return out;
  }

  querySelector(selector: string): MiniElement | null {
    const all = this.querySelectorAll(selector);
    return all.length === 0 ? null : (all[0] as MiniElement);
  }

  cloneNode(deep: boolean): MiniElement {
    const copy = new MiniElement(this.localName, this.namespaceURI);
    for (const [key, value] of this.attributes) copy.attributes.set(key, value);
    if (deep) {
      for (const child of this.children) {
        copy.appendChild(child instanceof MiniElement ? child.cloneNode(true) : new MiniText((child as MiniText).data));
      }
    }
    return copy;
  }
}

class MiniDocument {
  documentElement: MiniElement | null;
  constructor(root: MiniElement | null) {
    this.documentElement = root;
  }
  querySelector(selector: string): MiniElement | null {
    return this.documentElement === null ? null : this.documentElement.querySelector(selector);
  }
  querySelectorAll(selector: string): MiniElement[] {
    return this.documentElement === null ? [] : this.documentElement.querySelectorAll(selector);
  }
}

function decodeEntities(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

const ATTR_RE = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

// Analizador XML mínimo: suficiente para el asset del pack (declaración, comentarios,
// elementos con atributos, texto y cierre automático). Ante un documento mal formado
// devuelve un documento con un elemento <parsererror>, como hace un navegador.
function parseXml(text: string): MiniDocument {
  let index = 0;
  const stack: MiniElement[] = [];
  let root: MiniElement | null = null;
  let error: string | null = null;

  const fail = (message: string): void => {
    if (error === null) error = message;
  };

  while (index < text.length && error === null) {
    const next = text.indexOf("<", index);
    if (next === -1) {
      const rest = text.slice(index);
      if (rest.trim() !== "" && stack.length > 0) stack[stack.length - 1]?.appendChild(new MiniText(decodeEntities(rest)));
      break;
    }
    if (next > index) {
      const raw = text.slice(index, next);
      if (stack.length > 0) stack[stack.length - 1]?.appendChild(new MiniText(decodeEntities(raw)));
    }
    if (text.startsWith("<!--", next)) {
      const end = text.indexOf("-->", next + 4);
      if (end === -1) { fail("comentario sin cerrar"); break; }
      index = end + 3;
      continue;
    }
    if (text.startsWith("<?", next)) {
      const end = text.indexOf("?>", next + 2);
      if (end === -1) { fail("declaración sin cerrar"); break; }
      index = end + 2;
      continue;
    }
    if (text.startsWith("<!", next)) {
      const end = text.indexOf(">", next + 2);
      if (end === -1) { fail("doctype sin cerrar"); break; }
      index = end + 1;
      continue;
    }
    if (text.startsWith("</", next)) {
      const end = text.indexOf(">", next + 2);
      if (end === -1) { fail("cierre sin terminar"); break; }
      const name = text.slice(next + 2, end).trim();
      const open = stack.pop();
      if (open === undefined || open.localName !== name) fail("cierre inesperado: " + name);
      index = end + 1;
      continue;
    }
    const end = text.indexOf(">", next + 1);
    if (end === -1) { fail("etiqueta sin cerrar"); break; }
    const rawTag = text.slice(next + 1, end);
    const selfClosing = rawTag.endsWith("/");
    const body = selfClosing ? rawTag.slice(0, -1) : rawTag;
    const nameMatch = /^([^\s/>]+)/.exec(body);
    if (nameMatch === null) { fail("nombre de etiqueta vacío"); break; }
    const name = nameMatch[1] as string;
    const parent = stack.length > 0 ? (stack[stack.length - 1] as MiniElement) : null;
    const element = new MiniElement(name, parent === null ? null : parent.namespaceURI);
    ATTR_RE.lastIndex = 0;
    let attr: RegExpExecArray | null = ATTR_RE.exec(body);
    while (attr !== null) {
      const value = attr[2] !== undefined ? attr[2] : (attr[3] ?? "");
      element.setAttribute(attr[1] as string, decodeEntities(value));
      attr = ATTR_RE.exec(body);
    }
    const xmlns = element.getAttribute("xmlns");
    if (xmlns !== null) element.namespaceURI = xmlns;
    if (parent === null) {
      if (root === null) root = element;
      else fail("más de un elemento raíz");
    } else {
      parent.appendChild(element);
    }
    if (!selfClosing) stack.push(element);
    index = end + 1;
  }

  if (error === null && stack.length > 0) error = "elementos sin cerrar";
  if (error !== null) {
    const errorElement = new MiniElement("parsererror", null);
    errorElement.appendChild(new MiniText(error));
    return new MiniDocument(errorElement);
  }
  return new MiniDocument(root);
}

class MiniDOMParser {
  parseFromString(text: string, _type: string): MiniDocument {
    return parseXml(text);
  }
}

const documentShim = {
  importNode: (node: MiniElement, deep: boolean): MiniElement => node.cloneNode(deep),
};

// ------------------------------------------------------------------ pruebas

const SVG = readFileSync(SVG_PATH, "utf8");

async function loadViewerModule(): Promise<any> {
  (globalThis as any).HTMLElement = MiniElement;
  (globalThis as any).DOMParser = MiniDOMParser;
  (globalThis as any).document = documentShim;
  return await import("file://" + VIEWER_MODULE.replace(/\\/g, "/"));
}

const EXPECTED_NODES = [
  "oil_circuit_overview",
  "lift_support_generic_illustrative",
  "oil_filler_cap",
  "oil_level_dipstick",
  "oil_filter_union",
  "oil_filter",
  "oil_pan",
  "oil_drain_plug_gasket",
  "oil_drain_plug",
];

test("visor 2D real: carga el SVG real del pack, expone los 9 nodos y marca el apoyo ilustrativo", async () => {
  const mod = await loadViewerModule();
  const container = new MiniElement("div", null);
  const viewer = mod.createViewer(container);
  const loaded = mod.loadSchematic(viewer, SVG);

  assert.equal(loaded.ok, true, "el SVG real debe cargarse: " + String(loaded.error));
  assert.equal(loaded.nodes.length, 9, "el asset declara 9 nodos enlazables");
  assert.deepEqual(loaded.nodes.map((n: any) => n.id).sort(), EXPECTED_NODES.slice().sort());
  assert.equal(viewer.loaded, true);
  assert.equal(viewer.asset, "lubrication-2d");
  assert.equal(container.children.length, 1, "el SVG se inserta inline en el contenedor");
  assert.equal(viewer.svg.getAttribute("data-gt-asset"), "lubrication-2d");

  const illustrative = loaded.nodes.filter((n: any) => n.illustrative);
  assert.equal(illustrative.length, 1);
  assert.equal(illustrative[0].id, "lift_support_generic_illustrative");
  const element = viewer.nodes.get("lift_support_generic_illustrative");
  assert.equal(element.getAttribute("data-illustrative"), "true");

  const nodes = mod.getSchematicNodes(viewer);
  assert.equal(nodes.length, 9);
  assert.equal(nodes.filter((n: any) => n.illustrative).length, 1);
});

test("visor 2D real: applyVisualState mapea el modelo de presentación a data-gt-state/dim/focus", async () => {
  const mod = await loadViewerModule();
  const container = new MiniElement("div", null);
  const viewer = mod.createViewer(container);
  assert.equal(mod.loadSchematic(viewer, SVG).ok, true);

  const applied = mod.applyVisualState(viewer, {
    states: { oil_drain_plug: "active", oil_filter: "done", oil_pan: "locked", oil_filler_cap: "no-es-un-estado" },
    dim: { oil_pan: true },
    focusNodeId: "oil_drain_plug",
  });
  assert.equal(applied, true);
  assert.equal(viewer.svg.getAttribute("data-gt-viewer"), "ready");

  const node = (id: string): any => viewer.nodes.get(id);
  assert.equal(node("oil_drain_plug").getAttribute("data-gt-state"), "active");
  assert.equal(node("oil_drain_plug").getAttribute("data-gt-focus"), "true");
  assert.equal(node("oil_filter").getAttribute("data-gt-state"), "done");
  assert.equal(node("oil_pan").getAttribute("data-gt-state"), "locked");
  assert.equal(node("oil_pan").getAttribute("data-gt-dim"), "true");
  // Un estado desconocido cae a "idle" (el visor no interpreta reglas).
  assert.equal(node("oil_filler_cap").getAttribute("data-gt-state"), "idle");
  // Los nodos sin estado en el modelo quedan en idle y sin foco ni atenuación.
  assert.equal(node("oil_level_dipstick").getAttribute("data-gt-state"), "idle");
  assert.equal(node("oil_level_dipstick").getAttribute("data-gt-focus"), null);
  assert.equal(node("oil_level_dipstick").getAttribute("data-gt-dim"), null);
  // La marca ilustrativa se conserva tras aplicar el modelo.
  assert.equal(node("lift_support_generic_illustrative").getAttribute("data-illustrative"), "true");

  // Cambiar el foco y quitar la atenuación limpia los atributos anteriores.
  mod.applyVisualState(viewer, { states: { oil_pan: "skipped" }, dim: {}, focusNodeId: "oil_filter" });
  assert.equal(node("oil_drain_plug").getAttribute("data-gt-focus"), null);
  assert.equal(node("oil_filter").getAttribute("data-gt-focus"), "true");
  assert.equal(node("oil_pan").getAttribute("data-gt-dim"), null);
  assert.equal(node("oil_pan").getAttribute("data-gt-state"), "skipped");

  mod.clearViewer(viewer);
  assert.equal(viewer.loaded, false);
  assert.equal(mod.getSchematicNodes(viewer).length, 0);
  assert.equal(mod.applyVisualState(viewer, { states: {} }), false, "sin SVG cargado no aplica nada");
});

test("visor 2D real: el módulo rechaza SVG vacío, no-SVG, con script o sin nodos", async () => {
  const mod = await loadViewerModule();
  const container = new MiniElement("div", null);

  const empty = mod.loadSchematic(mod.createViewer(container), "   ");
  assert.equal(empty.ok, false);

  const notSvg = mod.loadSchematic(mod.createViewer(container), "<html><body><p>hola</p></body></html>");
  assert.equal(notSvg.ok, false);

  const withScript = mod.loadSchematic(
    mod.createViewer(container),
    '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><g class="gt-node" data-gt-node="x"/></svg>',
  );
  assert.equal(withScript.ok, false);

  const withoutNodes = mod.loadSchematic(mod.createViewer(container), '<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>');
  assert.equal(withoutNodes.ok, false);

  const malformed = mod.loadSchematic(mod.createViewer(container), '<svg xmlns="http://www.w3.org/2000/svg"><g class="gt-node" data-gt-node="x"></svg>');
  assert.equal(malformed.ok, false);

  assert.throws(() => mod.createViewer({} as any));
});
