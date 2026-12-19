// Neutralidad de vehículo y pureza del núcleo (ADR-0008 §4 regla 4; ADR-0001 §7).
// Los paquetes de dominio (sim-core, pack-compiler, diag-engine) no pueden contener
// términos, marcas, códigos de chasis, IDs de spec ni valores de vehículos reales.
// Los paquetes de presentación (viewer-2d/viewer-3d, propiedad de workshop-ux-3d)
// documentan el pack de trabajo y no forman parte de esta comprobación de núcleo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PACKAGES_DIR = join(ROOT, "packages");
const CORE_PACKAGES = ["sim-core", "pack-compiler", "diag-engine"];
const TEXT_EXTENSIONS = [".ts", ".js", ".mjs", ".cjs", ".json", ".md", ".yaml", ".yml", ".svg", ".txt", ".html", ".css"];
const FORBIDDEN = [
  "BRZ",
  "GT86",
  "Toyota",
  "Subaru",
  "FA20",
  "ZC6",
  "ZN6",
  "TX6A",
  "4U-GSE",
  "RM2760U",
  "OM18092S",
  "G4470BE",
  "S-010",
  "S-011",
  "S-012",
  "S-013",
];
const FORBIDDEN_RE = new RegExp("(?<![A-Za-z0-9])(" + FORBIDDEN.join("|") + ")(?![A-Za-z0-9])", "i");

function listFiles(dir: string): string[] {
  const out: string[] = [];
  const walk = (d: string): void => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      if (entry.name === "node_modules") continue;
      const full = join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) out.push(full);
    }
  };
  walk(dir);
  return out.sort();
}
function isTextFile(file: string): boolean {
  const lower = file.toLowerCase();
  return TEXT_EXTENSIONS.some((ext) => lower.endsWith(ext));
}
function scanText(rel: string, text: string): string[] {
  const hits: string[] = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const m = FORBIDDEN_RE.exec(lines[i] ?? "");
    if (m !== null) hits.push(rel + ":" + String(i + 1) + " -> '" + m[0] + "'");
  }
  return hits;
}

test("neutralidad: los paquetes del núcleo no contienen términos de vehículos reales", () => {
  const scanned: string[] = [];
  const hits: string[] = [];
  for (const name of CORE_PACKAGES) {
    const dir = join(PACKAGES_DIR, name);
    if (!existsSync(dir)) continue;
    for (const file of listFiles(dir)) {
      if (!isTextFile(file)) continue;
      const rel = relative(ROOT, file).replace(/\\/g, "/");
      scanned.push(rel);
      hits.push(...scanText(rel, readFileSync(file, "utf8")));
    }
  }
  for (const required of [
    "packages/sim-core/src/engine.ts",
    "packages/sim-core/src/report.ts",
    "packages/sim-core/test/fixtures.ts",
    "packages/pack-compiler/src/semantics.ts",
    "packages/pack-compiler/src/schema-v01.ts",
    "packages/pack-compiler/test/fixtures/example-pack/pack.yaml",
    "packages/pack-compiler/README.md",
    "packages/sim-core/README.md",
  ]) {
    assert.ok(scanned.includes(required), "no se escaneó el archivo esperado: " + required);
  }
  assert.deepEqual(hits, [], "términos prohibidos encontrados en el núcleo: " + hits.join(" | "));
});

test("pureza de sim-core: sin imports externos, sin Node, sin UI, sin reloj ni aleatoriedad", () => {
  const dir = join(PACKAGES_DIR, "sim-core", "src");
  const files = listFiles(dir).filter((f) => f.endsWith(".ts"));
  assert.ok(files.length >= 8, "se esperaban los módulos fuente de sim-core");
  const offenders: string[] = [];
  for (const file of files) {
    const rel = relative(ROOT, file).replace(/\\/g, "/");
    const text = readFileSync(file, "utf8");
    const importRe = /\bfrom\s+["']([^"']+)["']/g;
    let m: RegExpExecArray | null;
    while ((m = importRe.exec(text)) !== null) {
      const spec = m[1] ?? "";
      if (!spec.startsWith("./") && !spec.startsWith("../")) {
        offenders.push(rel + ": import no relativo '" + spec + "'");
      }
      if (spec.startsWith("node:") || spec === "react" || spec === "three" || spec.startsWith("@tauri-apps")) {
        offenders.push(rel + ": import prohibido '" + spec + "'");
      }
    }
    // Solo patrones de reloj/aleatoriedad sin argumentos; 'new Date(Date.UTC(...))' para
    // validar format: date es determinista y se permite. 'node:' solo cuenta como import.
    const bannedRes: Array<[string, RegExp]> = [
      ["Math.random", /\bMath\.random\b/],
      ["Date.now", /\bDate\.now\b/],
      ["new Date()", /new\s+Date\s*\(\s*\)/],
      ["Date()", /\bDate\s*\(\s*\)/],
      ["performance.now", /\bperformance\.now\b/],
      ["require()", /\brequire\s*\(/],
      ["import()", /\bimport\s*\(/],
    ];
    for (const pair of bannedRes) {
      if (pair[1].test(text)) offenders.push(rel + ": contiene '" + pair[0] + "'");
    }
  }
  assert.deepEqual(offenders, []);
});

test("pureza de pack-compiler: la lógica no toca disco ni red; solo node-input y cli importan Node", () => {
  const dir = join(PACKAGES_DIR, "pack-compiler", "src");
  const files = listFiles(dir).filter((f) => f.endsWith(".ts"));
  assert.ok(files.length >= 15, "se esperaban los módulos fuente de pack-compiler");
  const diskAllowed = new Set(["node-input.ts", "cli.ts"]);
  const networkModules = ["node:http", "node:https", "node:net", "node:dns", "node:child_process", "node:tls", "node:dgram"];
  const offenders: string[] = [];
  for (const file of files) {
    const base = basename(file);
    const rel = relative(ROOT, file).replace(/\\/g, "/");
    const text = readFileSync(file, "utf8");
    const importRe = /\bfrom\s+["']([^"']+)["']/g;
    let m: RegExpExecArray | null;
    while ((m = importRe.exec(text)) !== null) {
      const spec = m[1] ?? "";
      const external = !spec.startsWith("./") && !spec.startsWith("../");
      if (external && !spec.startsWith("node:")) offenders.push(rel + ": import de paquete externo '" + spec + "'");
      if (spec.startsWith("node:") && !diskAllowed.has(base)) {
        offenders.push(rel + ": import de Node '" + spec + "' fuera de node-input.ts/cli.ts");
      }
      if (networkModules.includes(spec)) offenders.push(rel + ": import de red/procesos '" + spec + "'");
    }
    if (/\brequire\s*\(/.test(text)) offenders.push(rel + ": usa require()");
    if (/\bfetch\s*\(/.test(text)) offenders.push(rel + ": usa fetch()");
    // 'new Date(Date.UTC(y, m, d))' con argumentos es determinista (validación de format: date).
    const bannedRes: Array<[string, RegExp]> = [
      ["Math.random", /\bMath\.random\b/],
      ["Date.now", /\bDate\.now\b/],
      ["new Date()", /new\s+Date\s*\(\s*\)/],
      ["Date()", /\bDate\s*\(\s*\)/],
      ["performance.now", /\bperformance\.now\b/],
    ];
    for (const pair of bannedRes) {
      if (pair[1].test(text)) offenders.push(rel + ": contiene '" + pair[0] + "'");
    }
  }
  assert.deepEqual(offenders, []);
});

test("sin dependencias externas: package.json de raíz y de los paquetes del núcleo", () => {
  const manifests = [join(ROOT, "package.json")];
  for (const name of CORE_PACKAGES) {
    const candidate = join(PACKAGES_DIR, name, "package.json");
    if (existsSync(candidate)) manifests.push(candidate);
  }
  assert.ok(manifests.length >= 3, "faltan package.json de los paquetes");
  for (const manifest of manifests) {
    const rel = relative(ROOT, manifest).replace(/\\/g, "/");
    const pkg = JSON.parse(readFileSync(manifest, "utf8")) as Record<string, unknown>;
    assert.equal(pkg["dependencies"], undefined, rel + " no debe declarar dependencies");
    assert.equal(pkg["devDependencies"], undefined, rel + " no debe declarar devDependencies");
    assert.equal(pkg["optionalDependencies"], undefined, rel + " no debe declarar optionalDependencies");
    assert.equal(pkg["peerDependencies"], undefined, rel + " no debe declarar peerDependencies");
  }
});
