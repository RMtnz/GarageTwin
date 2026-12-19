// Helpers de prueba del compilador: cargan el pack de ejemplo desde disco a memoria
// para poder mutarlo y comprobar errores de validación accionables.
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const FIXTURE_DIR = resolve(HERE, "fixtures", "example-pack");
export const WORKSPACE_ROOT = resolve(HERE, "..", "..", "..");
export const FIXTURE_FILES = [
  "README.md",
  "assets/example-support.svg",
  "assets/licenses.yaml",
  "consumables/example.yaml",
  "diagnostics/example-case.md",
  "diagnostics/example-case.yaml",
  "pack.yaml",
  "parts/example.yaml",
  "procedures/example-support.yaml",
  "sources.yaml",
  "specs/example-pending.yaml",
  "states.yaml",
  "tools/example.yaml",
  "vehicle.yaml",
];

export function loadFixtureFiles(): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (dir: string, prefix: string): void => {
    const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const entry of entries) {
      const rel = prefix === "" ? entry.name : prefix + "/" + entry.name;
      if (entry.isDirectory()) walk(join(dir, entry.name), rel);
      else if (entry.isFile()) out[rel] = readFileSync(join(dir, entry.name), "utf8");
    }
  };
  walk(FIXTURE_DIR, "");
  return out;
}

export function replaceOnce(
  files: Record<string, string>,
  path: string,
  search: string,
  replacement: string,
): Record<string, string> {
  const text = files[path];
  if (text === undefined) throw new Error("archivo de fixture ausente: " + path);
  const idx = text.indexOf(search);
  if (idx === -1) throw new Error("texto no encontrado en " + path + ": " + JSON.stringify(search));
  if (text.indexOf(search, idx + search.length) !== -1) {
    throw new Error("texto no único en " + path + ": " + JSON.stringify(search));
  }
  return { ...files, [path]: text.slice(0, idx) + replacement + text.slice(idx + search.length) };
}

export function replaceAllText(
  files: Record<string, string>,
  path: string,
  search: string,
  replacement: string,
): Record<string, string> {
  const text = files[path];
  if (text === undefined) throw new Error("archivo de fixture ausente: " + path);
  if (!text.includes(search)) throw new Error("texto no encontrado en " + path + ": " + JSON.stringify(search));
  return { ...files, [path]: text.split(search).join(replacement) };
}

export function withoutFile(files: Record<string, string>, path: string): Record<string, string> {
  if (!(path in files)) throw new Error("archivo de fixture ausente: " + path);
  const next: Record<string, string> = { ...files };
  delete next[path];
  return next;
}

export function withFile(files: Record<string, string>, path: string, content: string): Record<string, string> {
  return { ...files, [path]: content };
}
