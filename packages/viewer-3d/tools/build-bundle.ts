// packages/viewer-3d/tools/build-bundle.ts
// Genera demo/viewer-3d.bundle.js: un script clásico (sin módulos ES) con todos los módulos de src/,
// para que la demo funcione también abriendo index.html directamente (file://), donde el navegador
// bloquea los módulos ES. Sin dependencias.
// Uso: node packages/viewer-3d/tools/build-bundle.ts
// Una prueba comprueba que el bundle generado coincide con el fichero versionado.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const SRC_DIR = join(HERE, "..", "src");
export const ENTRY = "index.js";
export const BUNDLE_PATH = join(HERE, "..", "demo", "viewer-3d.bundle.js");

const IMPORT_RE = /import\s*\{([\s\S]*?)\}\s*from\s*["'](\.\.?\/[^"']+)["'];?/g;
const EXPORT_DECL_RE = /^export\s+(?=(?:async\s+)?function\b|const\b|let\b|var\b|class\b)/gm;
const EXPORT_LIST_RE = /^export\s*\{([^}]*)\};?[ \t]*$/gm;

type Module = { file: string; code: string; deps: string[]; exports: Array<[string, string]> };

function splitNames(names: string): string[] {
  return names
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

// Id de módulo relativo a src/ (con /): resuelve "./x.js" y también "../x.js" desde subcarpetas.
function resolveModuleId(fromFile: string, specifier: string): string {
  const id = posix.normalize(posix.join(posix.dirname(fromFile), specifier));
  if (id === ".." || id.startsWith("../") || posix.isAbsolute(id) || specifier.startsWith("/")) {
    throw new Error("el import " + specifier + " de " + fromFile + " sale de src/");
  }
  return id;
}

function parseModule(file: string, source: string): Module {
  const deps: string[] = [];
  const exports: Array<[string, string]> = [];
  let body = source.replace(IMPORT_RE, (_match: string, names: string, dep: string) => {
    const depId = resolveModuleId(file, dep);
    deps.push(depId);
    const list = splitNames(names)
      .map((n) => {
        const parts = n.split(/\s+as\s+/);
        return parts.length === 2 ? parts[0].trim() + ": " + parts[1].trim() : n;
      })
      .join(", ");
    return "const { " + list + " } = __gtv3d_modules[" + JSON.stringify(depId) + "];";
  });
  for (const m of body.matchAll(/^export\s+(?:async\s+)?function\s+([A-Za-z0-9_$]+)/gm)) exports.push([m[1], m[1]]);
  for (const m of body.matchAll(/^export\s+(?:const|let|var)\s+([A-Za-z0-9_$]+)/gm)) exports.push([m[1], m[1]]);
  body = body.replace(EXPORT_LIST_RE, (_match: string, names: string) => {
    for (const n of splitNames(names)) {
      const parts = n.split(/\s+as\s+/);
      exports.push([parts[0].trim(), (parts[1] ?? parts[0]).trim()]);
    }
    return "";
  });
  body = body.replace(EXPORT_DECL_RE, "");
  if (/^\s*(?:import|export)\s/m.test(body)) {
    throw new Error("el transformador de bundle no soporta una sentencia import/export en " + file);
  }
  return { file, code: body, deps, exports };
}

function indent(code: string, spaces: number): string {
  const pad = " ".repeat(spaces);
  return code
    .split("\n")
    .map((line) => (line.length === 0 ? line : pad + line))
    .join("\n");
}

export function buildBundleSource(srcDir: string = SRC_DIR): string {
  const modules = new Map<string, Module>();
  const order: Module[] = [];
  const visiting = new Set<string>();

  const visit = (file: string): void => {
    if (modules.has(file)) return;
    if (visiting.has(file)) throw new Error("ciclo de imports en " + file);
    visiting.add(file);
    const mod = parseModule(file, readFileSync(join(srcDir, file), "utf8"));
    for (const dep of mod.deps) visit(dep);
    visiting.delete(file);
    modules.set(file, mod);
    order.push(mod);
  };
  visit(ENTRY);

  const out: string[] = [];
  out.push("/* Generado por packages/viewer-3d/tools/build-bundle.ts — no editar a mano. */");
  out.push("(function (global) {");
  out.push('  "use strict";');
  out.push("  var __gtv3d_modules = Object.create(null);");
  for (const mod of order) {
    out.push("  __gtv3d_modules[" + JSON.stringify(mod.file) + "] = (function () {");
    out.push(indent(mod.code, 4));
    const names = mod.exports.map(([local, exported]) => (exported === local ? local : exported + ": " + local)).join(", ");
    out.push("    return { " + names + " };");
    out.push("  })();");
  }
  out.push("  global.GTViewer3D = __gtv3d_modules[" + JSON.stringify(ENTRY) + "];");
  out.push('})(typeof window !== "undefined" ? window : globalThis);');
  return out.join("\n") + "\n";
}

const invokedDirectly =
  typeof process !== "undefined" &&
  typeof process.argv[1] === "string" &&
  resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase();

if (invokedDirectly) {
  const source = buildBundleSource();
  writeFileSync(BUNDLE_PATH, source, "utf8");
  process.stdout.write("Bundle escrito: " + BUNDLE_PATH + " (" + String(source.length) + " bytes)\n");
}
