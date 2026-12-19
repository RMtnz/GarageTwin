// packages/viewer-3d/test/boundary.test.ts
// Pruebas de frontera del visor 3D: no depende del núcleo ni de la red, no contiene reglas de dominio,
// el bundle de la demo está sincronizado y el servidor de la demo no sirve rutas fuera de su carpeta.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { runInNewContext } from "node:vm";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { BUNDLE_PATH, buildBundleSource } from "../tools/build-bundle.ts";
import { isAllowedHostHeader, resolveRequestPath } from "../tools/serve.ts";
import { createGt86Scene } from "../src/gt86-model.js";
import { FORBIDDEN_DOMAIN_KEYS, SCENE_SCHEMA, validateSceneSpec } from "../src/scene-spec.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DENYLIST_FILE = join(ROOT, "src", "scene-spec.js");
const DENYLIST_DECLS: Array<{ name: string; re: RegExp }> = [
  { name: "FORBIDDEN_DOMAIN_KEYS", re: /export const FORBIDDEN_DOMAIN_KEYS = Object\.freeze\(\[[\s\S]*?\]\);/ },
  { name: "FORBIDDEN_DOMAIN_TERMS", re: /export const FORBIDDEN_DOMAIN_TERMS = Object\.freeze\(\[[\s\S]*?\]\);/ },
];

function listFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listFiles(full));
    else out.push(full);
  }
  return out;
}

test("los módulos del visor no importan el núcleo, el compilador ni Three.js, ni usan red", () => {
  const files = listFiles(join(ROOT, "src"));
  assert.ok(files.length >= 10, "se esperaban los módulos del visor");
  const forbidden = /from\s+["'][^"']*(?:sim-core|pack-compiler|diag-engine|three|react|node:http|node:https|node:net)\b|require\(|\bfetch\(|XMLHttpRequest|WebSocket|importScripts/;
  for (const file of files) {
    const code = readFileSync(file, "utf8");
    const match = code.match(forbidden);
    assert.equal(match, null, file + " contiene una dependencia o llamada no permitida: " + (match === null ? "" : match[0]));
  }
});

test("el visor no contiene vocabulario de reglas de dominio", () => {
  const files = listFiles(join(ROOT, "src"));
  const forbidden = /applyAction|startSession|safety_gate|\bpreconditions?\b|\beffects\b|torque|par de apriete|spec_ref|@spec\(/;
  // Únicas excepciones declarativas: las listas del validador (FORBIDDEN_DOMAIN_KEYS y
  // FORBIDDEN_DOMAIN_TERMS) deben nombrar las claves y términos que rechaza. Se retiran esos
  // bloques exactos y el resto del archivo (comentarios incluidos) se comprueba igual que los demás.
  let stripped = 0;
  for (const file of files) {
    let code = readFileSync(file, "utf8");
    if (file === DENYLIST_FILE) {
      for (const decl of DENYLIST_DECLS) {
        assert.ok(decl.re.test(code), "scene-spec.js debe declarar " + decl.name);
        code = code.replace(decl.re, "");
        stripped += 1;
      }
    }
    const match = code.match(forbidden);
    assert.equal(match, null, file + " contiene vocabulario de dominio: " + (match === null ? "" : match[0]));
  }
  assert.equal(stripped, DENYLIST_DECLS.length, "solo el validador puede declarar las listas de vocabulario prohibido");
  for (const key of ["torque", "torque_spec", "capacity", "viscosity", "sequence", "precondition", "gate", "measurement", "spec_id", "source_id", "safety_source"]) {
    assert.ok(FORBIDDEN_DOMAIN_KEYS.includes(key), "FORBIDDEN_DOMAIN_KEYS debe incluir " + key);
  }
  for (const key of ["par_apriete", "capacidad", "viscosidad", "holgura", "secuencia", "precondicion", "medicion", "tolerancia"]) {
    assert.ok(FORBIDDEN_DOMAIN_KEYS.includes(key), "FORBIDDEN_DOMAIN_KEYS debe incluir " + key);
  }
  assert.equal(SCENE_SCHEMA, "garagetwin/scene-presentation@0.1");
});

test("los ficheros del visor usan LF y UTF-8 sin BOM", () => {
  const files = [
    ...listFiles(join(ROOT, "src")),
    ...listFiles(join(ROOT, "demo")),
    ...listFiles(join(ROOT, "tools")),
    ...listFiles(join(ROOT, "test")),
    join(ROOT, "README.md"),
  ];
  for (const file of files) {
    const bytes = readFileSync(file);
    assert.equal(bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf, false, file + " tiene BOM");
    assert.equal(bytes.includes(0x0d), false, file + " contiene CR (debe usar LF)");
  }
});

test("el bundle versionado coincide con el que genera tools/build-bundle.ts", () => {
  const generated = buildBundleSource();
  const committed = readFileSync(BUNDLE_PATH, "utf8");
  assert.equal(committed, generated, "ejecuta: node packages/viewer-3d/tools/build-bundle.ts");
});

test("el bundle se evalúa sin DOM ni WebGL y expone la API", () => {
  const sandbox: Record<string, unknown> = {};
  runInNewContext(readFileSync(BUNDLE_PATH, "utf8"), sandbox);
  const api = sandbox["GTViewer3D"] as any;
  assert.equal(typeof api.createViewer3D, "function");
  const scene = api.createGt86Scene();
  assert.equal(scene.zones.length, 6);
  assert.equal(scene.parts.length, createGt86Scene().parts.length);
  // Contrato de escena de presentación (F1/GT-152) disponible también desde el bundle clásico.
  assert.equal(typeof api.construirEscena, "function");
  assert.equal(typeof api.validateSceneSpec, "function");
  assert.equal(typeof api.canonicalJson, "function");
  assert.equal(typeof api.evaluarComparacion, "function");
  assert.equal(typeof api.normalizarPunto, "function");
  assert.equal(typeof api.errorEntrePuntos, "function");
  assert.equal(api.SCENE_SCHEMA, "garagetwin/scene-presentation@0.1");
  assert.equal(api.GT86_BAY_SCENE.schema, SCENE_SCHEMA);
  // Asistente «Generar vehículo» y plantilla multi-vehículo (F2/GT-153) en el bundle.
  for (const fn of ["construirPropuestaVehiculo", "checklistMarkdown", "serializarPropuesta", "sha256Hex", "hashCanonico", "anclaSlotPlantilla"]) {
    assert.equal(typeof api[fn], "function", "falta en el bundle: " + fn);
  }
  assert.equal(api.VEHICLE_PROPOSAL_SCHEMA, "garagetwin/vehicle-proposal@0.1");
  assert.equal(api.FIDELITY_CHECKLIST_SCHEMA, "garagetwin/fidelity-checklist@0.1");
  assert.equal(api.VEHICLE_PROPOSAL_LABEL, "generado asistido — ilustrativo");
  assert.equal(api.VEHICLE_TEMPLATE.id, "plantilla-vehiculo-generica");
  assert.deepEqual(Array.from(api.VEHICLE_TEMPLATE_ZONE_IDS), ["carroceria", "vano", "bajos", "ruedas"]);
  const check = validateSceneSpec(api.GT86_BAY_SCENE, { builders: Object.keys(api.BAY_SCENE_BUILDERS), maxTriangleBudget: api.BAY_TRIANGLE_BUDGET });
  assert.deepEqual(check, { ok: true, reason: null });
  const bay = api.buildBay({ known: true });
  assert.ok(bay.parts.length >= 30, "el bundle construye el vano desde la especificación GT86");
});

test("la escena procedural es determinista", () => {
  const hashOf = (): string => {
    const scene = createGt86Scene();
    const hash = createHash("sha256");
    for (const part of scene.parts) {
      hash.update(part.id);
      hash.update(Buffer.from(part.geometry.positions.buffer));
      hash.update(Buffer.from(part.geometry.normals.buffer));
    }
    return hash.digest("hex");
  };
  assert.equal(hashOf(), hashOf());
});

test("F2/GT-153: módulos puros sin criptografía nativa, plantilla neutral y herramienta sin escrituras", () => {
  const puras = ["vehicle-proposal.js", "canonical-hash.js", join("scenes", "vehicle-template.js"), "compare-session.js"];
  for (const relativo of puras) {
    const code = readFileSync(join(ROOT, "src", relativo), "utf8");
    const match = code.match(/from\s+["'][^"']*node:crypto\b|require\(|\bcreateHash\b|\bprocess\.|\bBuffer\b|Math\.random|\bnew Date\b|\bDate\.now\b/);
    assert.equal(match, null, relativo + " debe ser puro y sin criptografía nativa: " + (match === null ? "" : match[0]));
  }
  const neutrales = ["vehicle-proposal.js", "canonical-hash.js", join("scenes", "vehicle-template.js")];
  for (const relativo of neutrales) {
    const code = readFileSync(join(ROOT, "src", relativo), "utf8");
    assert.equal(/toyota|gt86|zn6|subaru|brz|zc6|fa20|rm2098/i.test(code), false, relativo + " no debe contener datos del GT86 ni del BRZ");
  }
  const tool = readFileSync(join(ROOT, "tools", "generate.ts"), "utf8");
  assert.equal(/writeFile|appendFile|createWriteStream|mkdirSync|rmSync|unlinkSync|renameSync|copyFileSync|openSync/.test(tool), false, "tools/generate.ts no debe escribir en disco");
  assert.equal(/from\s+["']node:child_process["']/.test(tool), false, "tools/generate.ts no lanza procesos");
  assert.equal(readdirSync(join(ROOT, "tools", "generate-page")).sort().join(","), "favicon.svg,generate.css,generate.js,index.html");
});

test("el servidor de la demo solo sirve demo/ y src/ y valida la cabecera Host", () => {
  const demoIndex = resolveRequestPath("/");
  assert.ok(demoIndex !== null && demoIndex.endsWith(join("demo", "index.html")));
  assert.ok(resolveRequestPath("/src/math3d.js") !== null);
  assert.ok(resolveRequestPath("/demo/demo.js") !== null);
  assert.equal(resolveRequestPath("/package.json"), null);
  assert.equal(resolveRequestPath("/tools/serve.ts"), null);
  assert.equal(resolveRequestPath("/demo/../tools/serve.ts"), null);
  assert.equal(resolveRequestPath("/demo/%2e%2e/%2e%2e/package.json"), null);
  assert.equal(resolveRequestPath("/demo/..%2f..%2fAGENTS.md"), null);
  assert.equal(resolveRequestPath("/src/%00.js"), null);
  assert.equal(isAllowedHostHeader("127.0.0.1:4174", 4174), true);
  assert.equal(isAllowedHostHeader("localhost:4174", 4174), true);
  assert.equal(isAllowedHostHeader("127.0.0.1:9999", 4174), false);
  assert.equal(isAllowedHostHeader("evil.example:4174", 4174), false);
  assert.equal(isAllowedHostHeader(undefined, 4174), false);
});
