// packages/viewer-3d/test/scene-presentation.test.ts
// Pruebas de F1/GT-152 (parte 1): contrato garagetwin/scene-presentation@0.1, validador puro,
// constructor de escena con builders registrados, especificación GT86 con hashes agregados de
// presentación y geometría fijados en GT-166 (histórico GT-164/GT-162), fallback fail-closed, presupuesto, puntos de comparación
// (presentación informativa, sin fotos) y determinismo (incluido un segundo proceso Node).

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  BAY_LICENSE,
  BAY_NOTICE,
  BAY_PART_POSITIONS,
  BAY_PICK_IDS,
  BAY_SCENE_BUILDERS,
  BAY_TRIANGLE_BUDGET,
  buildBay,
  construirVanoConEscena,
  construirVanoConRespaldo,
  resolveBayState,
} from "../src/bay.js";
import { GT86_BAY_SCENE } from "../src/scenes/gt86-bay.js";
import {
  FORBIDDEN_DOMAIN_KEYS,
  FORBIDDEN_DOMAIN_TERMS,
  SCENE_AXES,
  SCENE_PART_FLAGS,
  SCENE_SCHEMA,
  SCENE_TRIANGLE_BUDGET_MAX,
  canonicalJson,
  validateSceneSpec,
} from "../src/scene-spec.js";
import { construirEscena } from "../src/scene-builder.js";
import { COMPARISON_NOTE, errorEntrePuntos, evaluarComparacion, normalizarPunto } from "../src/compare-points.js";
import { GAME_CAMERA_PRESETS } from "../src/game-camera.js";
import { BAY_TOOL_KINDS, BAY_TOOL_PARTS } from "../src/bay-tools.js";
import { DEG } from "../src/math3d.js";
import { addBox, buildGeometry, createBuilder } from "../src/geometry.js";
import { buildBundleSource } from "../tools/build-bundle.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURE = JSON.parse(readFileSync(join(ROOT, "test", "fixtures", "scene-presentation-synthetic.json"), "utf8"));
const SYNTH_BUILDERS = ["caja", "cilindro"];
const GT86_BUILDERS = Object.keys(BAY_SCENE_BUILDERS);

function cloneFixture(): any {
  return JSON.parse(JSON.stringify(FIXTURE));
}

function syntheticPart(partSpec: any, size: number[]): any {
  const b = createBuilder();
  addBox(b, [0, 0.5, 0], size);
  return {
    id: partSpec.id,
    label: "sin aplicar",
    geometry: buildGeometry(b),
    color: [0, 0, 0],
    metallic: 0,
    roughness: 0,
    surface: 0,
    hideBelowGround: false,
    lifted: true,
    pickId: null,
  };
}

const SYNTHETIC_BUILDERS: Record<string, any> = {
  caja: (_state: any, partSpec: any) => syntheticPart(partSpec, [1, 1, 1]),
  cilindro: (state: any, partSpec: any) => ({
    part: syntheticPart(partSpec, [0.5, 0.5, 0.5]),
    variant: state !== null && state !== undefined && state.alto === true ? "alto" : null,
  }),
};

function expectInvalid(spec: any, pattern: RegExp, options: any = { builders: SYNTH_BUILDERS }): void {
  const result = validateSceneSpec(spec, options);
  assert.equal(result.ok, false, "debía rechazarse");
  assert.match(result.reason, pattern);
}

// Hash de presentación/geometría usado para fijar los hashes agregados de GT-164 (histórico GT-162): incluye campos
// de presentación de la pieza y todos los buffers de geometría (posiciones, normales, colores,
// mats, AO), caja y número de triángulos.
function hashParts(parts: any[], geomOnly = false): string {
  const h = createHash("sha256");
  for (const p of parts) {
    if (!geomOnly) {
      h.update(JSON.stringify([p.id, p.label, p.pickId, p.color, p.metallic, p.roughness, p.surface, p.hideBelowGround, p.lifted, p.emissive, p.alpha, p.cull, p.bay, p.tint, p.tintAmount, p.toolIds, p.anim !== undefined]));
    }
    h.update(Buffer.from(p.geometry.positions.buffer));
    h.update(Buffer.from(p.geometry.normals.buffer));
    if (p.geometry.colors) h.update(Buffer.from(p.geometry.colors.buffer));
    if (p.geometry.mats) h.update(Buffer.from(p.geometry.mats.buffer));
    if (p.geometry.ao) h.update(Buffer.from(p.geometry.ao.buffer));
    h.update(JSON.stringify(p.geometry.aabb) + ":" + p.geometry.triangleCount);
  }
  return h.digest("hex");
}

// Matriz de 87 estados visuales sobre la que se fijan los hashes agregados de GT-164 (histórico GT-162).
function stateMatrix(): any[] {
  const states: any[] = [];
  states.push({ known: true }, null, {}, { known: true, activePart: "inventada" });
  for (const p of BAY_PICK_IDS) states.push({ known: true, activePart: p });
  for (const kind of BAY_TOOL_KINDS) for (const part of BAY_TOOL_PARTS[kind]) states.push({ known: true, tool: { kind, part } });
  for (const g of ["girar", "extraer", "colocar", "limpiar", "lubricar", "llenar", "vaciar", "inspeccionar"]) {
    states.push({ known: true, use: { part: "filtro_aceite", gesture: g, toolKind: "llave_especial", seq: 1 } });
    states.push({ known: true, use: { part: "tapon_vaciado", gesture: g, toolKind: "llave_dinamometrica", seq: 2 } });
    states.push({ known: true, use: { part: "tapa_llenado", gesture: g, toolKind: g === "llenar" ? "embudo" : g === "vaciar" ? "bandeja" : null, seq: 3 } });
  }
  const base = { known: true };
  for (const [rem, nw, tight] of [[false, false, false], [false, false, true], [false, true, false], [false, true, true], [true, false, false], [true, true, false], [true, true, true]]) {
    states.push({ ...base, filterRemoved: rem, filterNew: nw, filterTightened: tight });
  }
  for (const removed of [false, true]) for (const tight of [false, true]) states.push({ ...base, unionRemoved: removed, unionTightened: tight });
  for (const gasket of [false, true]) for (const plug of [false, true]) for (const tight of [false, true]) states.push({ ...base, gasketNew: gasket, plugInstalled: plug, plugTightened: tight });
  for (const capRemoved of [false, true]) for (const dipstickPulled of [false, true]) for (const filled of [false, true]) for (const engineRunning of [false, true]) {
    states.push({ ...base, capRemoved, dipstickPulled, filled, engineRunning });
  }
  states.push({ ...base, draining: true, trayOut: true }, { ...base, oilDrained: true, trayOut: true }, { ...base, filling: true }, { ...base, oilBottle: true }, { ...base, filterBox: true }, { ...base, gasketTray: true }, { ...base, rag: true });
  states.push({ ...base, lifted: true, liftY: 1.5 }, { ...base, lifted: true, liftY: 1.2, draining: true, trayOut: true, oilDrained: true, filterRemoved: true, filterNew: true, filterBox: true, oilBottle: true });
  states.push({ known: true, capRemoved: true, dipstickPulled: true, filterRemoved: true, filterNew: true, filterTightened: true, unionRemoved: false, unionTightened: true, gasketNew: true, plugInstalled: true, oilDrained: true, filled: true, filling: true, engineRunning: true, trayOut: true, oilBottle: true, filterBox: true, gasketTray: true, rag: true, tool: { kind: "llave_dinamometrica", part: "union_filtro" }, lifted: true, liftY: 1.5 });
  states.push({ known: true, filterRemoved: true, filterNew: false, unionRemoved: true, plugInstalled: false, draining: true, trayOut: true, gasketNew: false, tool: { kind: "trapo", part: "carter" } });
  return states;
}

test("scene-spec: el fixture sintético y la escena GT86 validan (esquema, ejes, zonas, piezas, anclas, presets)", () => {
  assert.equal(SCENE_SCHEMA, "garagetwin/scene-presentation@0.1");
  assert.equal(SCENE_AXES, "x-front,y-up,z-right");
  assert.equal(SCENE_TRIANGLE_BUDGET_MAX, 180000);
  assert.deepEqual([...SCENE_PART_FLAGS], ["hide_below_ground", "no_lift"]);

  const fixtureCheck = validateSceneSpec(FIXTURE, { builders: SYNTH_BUILDERS });
  assert.deepEqual(fixtureCheck, { ok: true, reason: null });
  assert.equal(FIXTURE.zones.length, 2);
  assert.equal(FIXTURE.parts.length, 2);
  assert.equal(Object.keys(FIXTURE.anchors).length, 1);
  assert.equal(FIXTURE.presets.length, 1);
  const fixtureText = JSON.stringify(FIXTURE);
  assert.equal(/data:image|https?:\/\//i.test(fixtureText), false, "el fixture no contiene fotos ni URLs");

  const gt86Check = validateSceneSpec(GT86_BAY_SCENE, { builders: GT86_BUILDERS, maxTriangleBudget: BAY_TRIANGLE_BUDGET });
  assert.deepEqual(gt86Check, { ok: true, reason: null });
  assert.equal(GT86_BAY_SCENE.schema, SCENE_SCHEMA);
  assert.equal(GT86_BAY_SCENE.axes, SCENE_AXES);
  assert.equal(GT86_BAY_SCENE.triangle_budget, BAY_TRIANGLE_BUDGET);
  assert.equal(GT86_BAY_SCENE.vehicle.id, "toyota-gt86-zn6");
  assert.equal(/toyota|gt86|subaru|brz/i.test(FIXTURE.vehicle.id), false, "el fixture no imita un vehículo real");
});

test("scene-spec: rechazo fail-closed por cada regla (esquema, obligatorios, duplicados, números, builder, ejes, presupuesto, etiquetas)", () => {
  expectInvalid(null, /spec_no_objeto/);
  expectInvalid([], /spec_no_objeto/);
  expectInvalid(FIXTURE, /builders_no_declarados/, {});
  expectInvalid(FIXTURE, /builders_no_declarados/, { builders: "caja" });

  let s = cloneFixture();
  s.schema = "garagetwin/scene-presentation@9.9";
  expectInvalid(s, /esquema_desconocido:/);
  s = cloneFixture();
  s.axes = "x-up";
  expectInvalid(s, /ejes_desconocidos:/);
  s = cloneFixture();
  delete s.license;
  expectInvalid(s, /campo_obligatorio:license/);
  s = cloneFixture();
  delete s.presets;
  expectInvalid(s, /campo_obligatorio:presets/);
  s = cloneFixture();
  s.extra = 1;
  expectInvalid(s, /campo_desconocido:extra/);
  s = cloneFixture();
  s.vehicle = { id: "x" };
  expectInvalid(s, /vehiculo_invalido/);
  s = cloneFixture();
  s.license = "";
  expectInvalid(s, /licencia_invalida/);
  s = cloneFixture();
  s.vehicle.extra = true;
  expectInvalid(s, /campo_desconocido:vehicle\.extra/);

  s = cloneFixture();
  s.notice = "Geometría verificada y fiel.";
  expectInvalid(s, /etiqueta_prohibida/);
  s = cloneFixture();
  s.notice = "Escena de prueba sin etiqueta.";
  expectInvalid(s, /etiqueta_no_ilustrativa/);

  s = cloneFixture();
  s.triangle_budget = 0;
  expectInvalid(s, /presupuesto_invalido/);
  s = cloneFixture();
  s.triangle_budget = 1.5;
  expectInvalid(s, /presupuesto_invalido/);
  s = cloneFixture();
  s.triangle_budget = 180001;
  expectInvalid(s, /presupuesto_excedido:180001:180000/);
  expectInvalid(FIXTURE, /presupuesto_excedido:100:50/, { builders: SYNTH_BUILDERS, maxTriangleBudget: 50 });
  expectInvalid(FIXTURE, /presupuesto_maximo_invalido/, { builders: SYNTH_BUILDERS, maxTriangleBudget: 0 });

  s = cloneFixture();
  s.zones[1].id = "zona_a";
  expectInvalid(s, /id_duplicado:zones:zona_a/);
  s = cloneFixture();
  delete s.zones;
  expectInvalid(s, /campo_obligatorio:zones/);
  s = cloneFixture();
  s.zones = [];
  expectInvalid(s, /zonas_invalidas/);
  s = cloneFixture();
  s.zones[0].extra = 1;
  expectInvalid(s, /campo_desconocido:zones\[0\]\.extra/);
  s = cloneFixture();
  s.zones[0].lifted = "sí";
  expectInvalid(s, /zona_invalida:zones\[0\]\.lifted/);

  s = cloneFixture();
  s.anchors.centro = [0, Number.NaN, 0];
  expectInvalid(s, /ancla_no_finita:centro/);
  s = cloneFixture();
  s.anchors.centro = [0, Number.POSITIVE_INFINITY, 0];
  expectInvalid(s, /ancla_no_finita:centro/);
  s = cloneFixture();
  s.anchors.centro = [0, "0.5", 0];
  expectInvalid(s, /ancla_no_finita:centro/);
  s = cloneFixture();
  s.anchors.centro = [0, 0.5];
  expectInvalid(s, /ancla_invalida:centro/);
  s = cloneFixture();
  s.anchors = [];
  expectInvalid(s, /anclas_invalidas/);

  s = cloneFixture();
  s.presets[0].id = "otro";
  s.presets.push({ ...cloneFixture().presets[0] });
  expectInvalid(s, /clave_duplicada:presets:a/);
  s = cloneFixture();
  s.presets.push({ ...cloneFixture().presets[0], key: "b" });
  expectInvalid(s, /id_duplicado:presets:vista_a/);
  s = cloneFixture();
  s.presets[0].target = [0, Number.NaN, 0];
  expectInvalid(s, /numero_no_finito:presets\[0\]\.target\[1\]/);
  s = cloneFixture();
  s.presets[0].yaw = Number.POSITIVE_INFINITY;
  expectInvalid(s, /numero_no_finito:presets\[0\]\.yaw/);
  s = cloneFixture();
  s.presets[0].distance = 0;
  expectInvalid(s, /preset_invalido:presets\[0\]\.distance/);
  s = cloneFixture();
  s.presets[0].zoom = -1;
  expectInvalid(s, /preset_invalido:presets\[0\]\.zoom/);
  s = cloneFixture();
  delete s.presets[0].label;
  expectInvalid(s, /preset_incompleto:presets\[0\]\.label/);
  s = cloneFixture();
  s.presets = [];
  expectInvalid(s, /presets_invalidos/);

  s = cloneFixture();
  s.parts[1].id = "caja_base";
  expectInvalid(s, /id_duplicado:parts:caja_base/);
  s = cloneFixture();
  s.parts = [];
  expectInvalid(s, /piezas_invalidas/);
  s = cloneFixture();
  delete s.parts[0].anchor;
  expectInvalid(s, /pieza_incompleta:parts\[0\]\.anchor/);
  s = cloneFixture();
  s.parts[0].anchor = "no_existe";
  expectInvalid(s, /ancla_desconocida:no_existe/);
  s = cloneFixture();
  s.parts[0].anchor = 3;
  expectInvalid(s, /ancla_invalida:caja_base/);
  s = cloneFixture();
  s.parts[0].zone = "zona_x";
  expectInvalid(s, /zona_desconocida:zona_x/);
  s = cloneFixture();
  s.parts[0].builder = "noExiste";
  expectInvalid(s, /builder_desconocido:caja_base:noExiste/);
  s = cloneFixture();
  s.parts[0].pick_id = 7;
  expectInvalid(s, /pick_id_invalido:caja_base/);
  s = cloneFixture();
  s.parts[0].extra = true;
  expectInvalid(s, /campo_desconocido:parts\[0\]\.extra/);
  s = cloneFixture();
  s.parts[0].label = "";
  expectInvalid(s, /pieza_invalida:parts\[0\]\.label/);

  s = cloneFixture();
  s.parts[0].material.color = [1.2, 0, 0];
  expectInvalid(s, /fuera_rango:parts\[0\]\.material\.color\[0\]/);
  s = cloneFixture();
  s.parts[0].material.color = [0, Number.NaN, 0];
  expectInvalid(s, /numero_no_finito:parts\[0\]\.material\.color\[1\]/);
  s = cloneFixture();
  s.parts[0].material.metallic = -0.1;
  expectInvalid(s, /fuera_rango:parts\[0\]\.material\.metallic/);
  s = cloneFixture();
  s.parts[0].material.surface = 1.5;
  expectInvalid(s, /material_invalido:parts\[0\]\.material\.surface/);
  s = cloneFixture();
  delete s.parts[0].material.surface;
  expectInvalid(s, /material_incompleto:parts\[0\]\.material\.surface/);
  s = cloneFixture();
  s.parts[0].material.name = "";
  expectInvalid(s, /material_invalido:parts\[0\]\.material\.name/);

  s = cloneFixture();
  s.parts[1].flags = ["no_existe"];
  expectInvalid(s, /flag_desconocida:no_existe/);
  s = cloneFixture();
  s.parts[1].flags = ["no_lift", "no_lift"];
  expectInvalid(s, /flag_duplicada:no_lift/);
  s = cloneFixture();
  s.parts[1].states.alto.label = "";
  expectInvalid(s, /estado_invalido:parts\[1\]\.states\.alto\.label/);
  s = cloneFixture();
  s.parts[1].states.alto.extra = 1;
  expectInvalid(s, /campo_desconocido:parts\[1\]\.states\.alto\.extra/);
  s = cloneFixture();
  s.parts[1].states.alto.material.color = [2, 0, 0];
  expectInvalid(s, /fuera_rango:parts\[1\]\.states\.alto\.material\.color\[0\]/);

  s = cloneFixture();
  s.comparison.points[0].render = [1.2, 0.3];
  expectInvalid(s, /fuera_rango:comparison\.points\[0\]\.render\[0\]/);
  s = cloneFixture();
  s.comparison.points[1].id = "p1";
  expectInvalid(s, /id_duplicado:comparison:p1/);
  s = cloneFixture();
  s.comparison.points[0].photo = [0.2];
  expectInvalid(s, /punto_invalido:comparison\.points\[0\]\.photo/);
  s = cloneFixture();
  s.comparison.extra = 1;
  expectInvalid(s, /campo_desconocido:comparison\.extra/);
  s = cloneFixture();
  s.comparison = "no";
  expectInvalid(s, /comparacion_invalida/);

  const cyclic = cloneFixture();
  cyclic.self = cyclic;
  expectInvalid(cyclic, /spec_ciclico:?/);
});

test("scene-spec: rechaza claves de dominio en cualquier nivel (lista normalizada)", () => {
  const required = ["torque", "torque_spec", "capacity", "viscosity", "sequence", "precondition", "gate", "measurement", "spec_id", "source_id", "safety_source"];
  for (const key of required) assert.ok(FORBIDDEN_DOMAIN_KEYS.includes(key), "falta " + key + " en la lista de claves prohibidas");

  const cases: Array<[string, (s: any) => void]> = [
    ["torque", (s) => { s.torque = 25; }],
    ["torque_spec", (s) => { s.parts[0].material.torque_spec = "x"; }],
    ["capacity", (s) => { s.comparison.capacity = 4.2; }],
    ["viscosity", (s) => { s.presets[0].viscosity = 0.5; }],
    ["sequence", (s) => { s.parts[0].sequence = [1, 2]; }],
    ["precondition", (s) => { s.parts[1].states.alto.precondition = true; }],
    ["gate", (s) => { s.vehicle.gate = "ok"; }],
    ["measurement", (s) => { s.anchors.measurement = [0, 0, 0]; }],
    ["spec_id", (s) => { s.parts[0].spec_id = "x"; }],
    ["source_id", (s) => { s.parts[0].material.source_id = "S-1"; }],
    ["safety_source", (s) => { s.sources = []; }],
    ["camelCase", (s) => { s.parts[0].torqueSpec = 1; }],
    ["mayúsculas", (s) => { s.presets[0].CAPACITY = 1; }],
    ["anidado en comparison", (s) => { s.comparison.points[0].gate = true; }],
  ];
  for (const [label, mutate] of cases) {
    const s = cloneFixture();
    mutate(s);
    const result = validateSceneSpec(s, { builders: SYNTH_BUILDERS });
    assert.equal(result.ok, false, label + " debía rechazarse");
    assert.match(result.reason, /^clave_dominio_prohibida:/, label + ": " + result.reason);
  }
  // La escena GT86 y el fixture no contienen ninguna clave prohibida.
  for (const spec of [FIXTURE, GT86_BAY_SCENE]) {
    const text = canonicalJson(spec);
    for (const key of ["torque", "capacity", "viscosity", "precondition", "spec_id", "measurement", "safety_source"]) {
      assert.equal(text.includes('"' + key + '"'), false, "clave prohibida en el JSON canónico: " + key);
    }
  }
});

test("scene-spec: canonicalJson ordena claves de forma recursiva y es determinista", () => {
  const a = { b: 1, a: { d: [3, { z: 1, y: 2 }], c: true } };
  const b = { a: { c: true, d: [3, { y: 2, z: 1 }] }, b: 1 };
  assert.equal(canonicalJson(a), '{"a":{"c":true,"d":[3,{"y":2,"z":1}]},"b":1}');
  assert.equal(canonicalJson(a), canonicalJson(b));
  assert.equal(canonicalJson([2, 1]), "[2,1]", "las listas conservan su orden");
  assert.throws(() => canonicalJson({ x: Number.NaN }));
  assert.throws(() => canonicalJson({ x: Number.POSITIVE_INFINITY }));
  assert.throws(() => canonicalJson({ x: () => 1 }));
  const roundTrip = JSON.parse(JSON.stringify(GT86_BAY_SCENE));
  assert.equal(canonicalJson(GT86_BAY_SCENE), canonicalJson(roundTrip));
  assert.equal(canonicalJson(FIXTURE), canonicalJson(JSON.parse(JSON.stringify(FIXTURE))));
});

test("construirEscena: construye el fixture sintético (orden, materiales, flags, variantes y builders)", () => {
  const estadoEntrada = resolveBayState({ known: true });
  const result = construirEscena(FIXTURE, estadoEntrada, { builders: SYNTHETIC_BUILDERS });
  assert.equal(result.ok, true);
  assert.equal(result.reason, null);
  assert.deepEqual(result.parts.map((p: any) => p.id), ["caja_base", "cilindro_apoyo"]);
  const [base, apoyo] = result.parts;
  assert.equal(base.label, "Caja base (ilustrativa)");
  assert.equal(base.pickId, "caja");
  assert.deepEqual(base.color, [0.5, 0.5, 0.5]);
  assert.equal(base.metallic, 0.1);
  assert.equal(base.roughness, 0.7);
  assert.equal(base.surface, 0);
  assert.equal(base.hideBelowGround, false);
  assert.equal(base.lifted, true);
  assert.equal(base.geometry.triangleCount, 12);
  assert.equal(apoyo.label, "Cilindro de apoyo (ilustrativo)");
  assert.equal(apoyo.pickId, null);
  assert.equal(apoyo.hideBelowGround, true);
  assert.equal(apoyo.lifted, false);
  assert.deepEqual(apoyo.color, [0.2, 0.3, 0.4]);
  assert.equal(apoyo.surface, 1);
  assert.equal(result.state, estadoEntrada, "el estado se devuelve tal cual (no se decide aquí)");
  assert.deepEqual(result.state, estadoEntrada);

  const alto = construirEscena(FIXTURE, { alto: true }, { builders: SYNTHETIC_BUILDERS });
  assert.equal(alto.ok, true);
  assert.equal(alto.parts[1].label, "Cilindro de apoyo alto (ilustrativo)");
  assert.deepEqual(alto.parts[1].color, [0.2, 0.3, 0.4]);

  // Pieza condicional (builder devuelve null): se omite sin romper la escena.
  const conOpcional = cloneFixture();
  conOpcional.parts.push({
    id: "opcional",
    label: "Opcional (ilustrativa)",
    zone: "zona_a",
    anchor: null,
    builder: "opcional",
    material: { name: "x", color: [0, 0, 0], metallic: 0, roughness: 1, surface: 0 },
  });
  const buildersOpc = { ...SYNTHETIC_BUILDERS, opcional: () => null };
  const conOpcionalResult = construirEscena(conOpcional, {}, { builders: buildersOpc });
  assert.equal(conOpcionalResult.ok, true);
  assert.deepEqual(conOpcionalResult.parts.map((p: any) => p.id), ["caja_base", "cilindro_apoyo"]);

  // Fallos fail-closed: nunca una escena parcial.
  const badSpec = construirEscena({ ...cloneFixture(), schema: "malo" }, {}, { builders: SYNTHETIC_BUILDERS });
  assert.equal(badSpec.ok, false);
  assert.match(badSpec.reason, /esquema_desconocido/);
  assert.deepEqual(badSpec.parts, []);
  assert.equal(construirEscena(FIXTURE, {}, {}).reason, "builders_no_declarados");
  assert.equal(construirEscena(FIXTURE, {}, { builders: { caja: "no" } }).reason, "builder_no_funcion:caja");
  const lanza = construirEscena(FIXTURE, {}, { builders: { ...SYNTHETIC_BUILDERS, caja: () => { throw new Error("boom"); } } });
  assert.equal(lanza.ok, false);
  assert.match(lanza.reason, /^builder_fallo:caja:boom$/);
  assert.deepEqual(lanza.parts, []);
  const idMalo = construirEscena(FIXTURE, {}, { builders: { ...SYNTHETIC_BUILDERS, caja: (_s: any, p: any) => ({ ...syntheticPart(p, [1, 1, 1]), id: "otra" }) } });
  assert.equal(idMalo.ok, false);
  assert.match(idMalo.reason, /^pieza_no_coincide:caja_base:otra$/);
  const varianteMala = construirEscena(FIXTURE, {}, { builders: { ...SYNTHETIC_BUILDERS, cilindro: (_s: any, p: any) => ({ part: syntheticPart(p, [1, 1, 1]), variant: "desconocida" }) } });
  assert.equal(varianteMala.ok, false);
  assert.match(varianteMala.reason, /^variante_desconocida:cilindro_apoyo:desconocida$/);
  assert.deepEqual(varianteMala.parts, []);
  const resultadoMalo = construirEscena(FIXTURE, {}, { builders: { ...SYNTHETIC_BUILDERS, caja: () => ({ id: "caja_base" }) } });
  assert.equal(resultadoMalo.ok, false);
  assert.match(resultadoMalo.reason, /^builder_resultado_invalido:caja$/);
  const presupuesto = construirEscena({ ...cloneFixture(), triangle_budget: 10 }, {}, { builders: SYNTHETIC_BUILDERS });
  assert.equal(presupuesto.ok, false);
  assert.match(presupuesto.reason, /^presupuesto_excedido:24:10$/);
  assert.deepEqual(presupuesto.parts, []);
});

test("determinismo: dos construcciones idénticas y mismo hash en dos procesos Node", () => {
  const a = construirEscena(FIXTURE, { alto: true }, { builders: SYNTHETIC_BUILDERS });
  const b = construirEscena(FIXTURE, { alto: true }, { builders: SYNTHETIC_BUILDERS });
  assert.equal(hashParts(a.parts), hashParts(b.parts));
  assert.deepEqual(a, b);

  const h1 = hashParts(buildBay({ known: true }).parts);
  const h2 = hashParts(buildBay({ known: true }).parts);
  assert.equal(h1, h2);
  const bayUrl = pathToFileURL(join(ROOT, "src", "bay.js")).href;
  const childCode = [
    'import { createHash } from "node:crypto";',
    'import { buildBay } from ' + JSON.stringify(bayUrl) + ';',
    'const h = createHash("sha256");',
    'for (const p of buildBay({ known: true }).parts) {',
    '  h.update(JSON.stringify([p.id, p.label, p.pickId, p.color, p.metallic, p.roughness, p.surface, p.hideBelowGround, p.lifted, p.emissive, p.alpha, p.cull, p.bay, p.tint, p.tintAmount, p.toolIds, p.anim !== undefined]));',
    '  h.update(Buffer.from(p.geometry.positions.buffer));',
    '  h.update(Buffer.from(p.geometry.normals.buffer));',
    '  if (p.geometry.colors) h.update(Buffer.from(p.geometry.colors.buffer));',
    '  if (p.geometry.mats) h.update(Buffer.from(p.geometry.mats.buffer));',
    '  if (p.geometry.ao) h.update(Buffer.from(p.geometry.ao.buffer));',
    '  h.update(JSON.stringify(p.geometry.aabb) + ":" + p.geometry.triangleCount);',
    '}',
    'process.stdout.write(h.digest("hex"));',
  ].join("\n");
  const child = spawnSync(process.execPath, ["--input-type=module", "-e", childCode], { encoding: "utf8", timeout: 60000 });
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stdout.trim(), h1, "el hash debe coincidir entre procesos");
});

test("GT86: anclas, presets, pick ids, aviso, licencia y presupuesto intactos", () => {
  assert.deepEqual(GT86_BAY_SCENE.anchors, BAY_PART_POSITIONS);
  for (const key of Object.keys(BAY_PART_POSITIONS)) {
    assert.deepEqual(GT86_BAY_SCENE.anchors[key], BAY_PART_POSITIONS[key], "ancla exacta " + key);
  }
  assert.deepEqual(Object.keys(GT86_BAY_SCENE.anchors), Object.keys(BAY_PART_POSITIONS));

  const expectedPresets = [
    Object.freeze({ id: "juego_general", key: "general", label: "General", target: [0, 0.62, 0], yaw: 76 * DEG, pitch: 15 * DEG, distance: null, zoom: 1.45, shiftX: 0.31, shiftY: 0.07 }),
    Object.freeze({ id: "juego_motor", key: "motor", label: "Motor", target: [1.22, 0.58, 0.0], yaw: 26 * DEG, pitch: 43 * DEG, distance: 2.8, shiftX: 0.44, shiftY: 0.14 }),
    Object.freeze({ id: "juego_bajos", key: "bajos", label: "Bajos", target: [1.14, 0.2, 0.03], yaw: 52 * DEG, pitch: -18 * DEG, distance: 2.05, shiftX: 0.34, shiftY: 0.08 }),
    Object.freeze({ id: "juego_perfil", key: "perfil", label: "Perfil", target: [0.2, 0.6, 0], yaw: 76 * DEG, pitch: 15 * DEG, distance: 5.0, shiftX: 0.30, shiftY: 0.08 }),
    Object.freeze({ id: "juego_marcha", key: "marcha", label: "Motor en marcha", target: [0.45, 0.62, 0], yaw: 76 * DEG, pitch: 14 * DEG, distance: 4.8, shiftX: 0.335, shiftY: 0.08 }),
  ];
  assert.deepEqual(GAME_CAMERA_PRESETS, expectedPresets);
  assert.equal(GT86_BAY_SCENE.presets.length, 5);
  for (let i = 0; i < expectedPresets.length; i++) {
    const p = GT86_BAY_SCENE.presets[i];
    const e = expectedPresets[i];
    for (const key of ["id", "key", "label", "yaw", "pitch", "distance", "zoom", "shiftX", "shiftY"]) {
      assert.equal(p[key], e[key], "preset " + e.id + "." + key);
    }
    assert.deepEqual(p.target, e.target, "preset " + e.id + ".target");
  }

  assert.deepEqual([...BAY_PICK_IDS], ["tapa_llenado", "varilla_nivel", "filtro_aceite", "union_filtro", "carter", "tapon_vaciado", "motor"]);
  const specPickIds = [...new Set(GT86_BAY_SCENE.parts.map((p: any) => p.pick_id).filter((v: any) => v !== undefined && v !== null))].sort();
  assert.deepEqual(specPickIds, [...BAY_PICK_IDS].sort(), "la spec declara exactamente los pick ids públicos");
  for (const id of BAY_PICK_IDS) assert.ok(GT86_BAY_SCENE.parts.some((p: any) => p.pick_id === id), "pick id en la spec: " + id);

  assert.equal(GT86_BAY_SCENE.notice, BAY_NOTICE);
  assert.equal(GT86_BAY_SCENE.license, BAY_LICENSE);
  assert.match(GT86_BAY_SCENE.notice, /ilustrativ/i);
  assert.equal(/\bverificad[oa]s?\b|\bfiel(es)?\b/i.test(GT86_BAY_SCENE.notice), false, "el aviso no puede decir verificado ni fiel");
  assert.equal(/\bverificad[oa]s?\b|\bfiel(es)?\b/i.test(GT86_BAY_SCENE.license), false, "la licencia no puede decir verificado ni fiel");
  assert.equal(GT86_BAY_SCENE.triangle_budget, 180000);
  assert.equal(BAY_TRIANGLE_BUDGET, 180000);

  const zoneIds = new Set(GT86_BAY_SCENE.zones.map((z: any) => z.id));
  for (const z of GT86_BAY_SCENE.zones) assert.ok(GT86_BAY_SCENE.parts.some((p: any) => p.zone === z.id), "zona usada: " + z.id);
  for (const part of GT86_BAY_SCENE.parts) assert.ok(zoneIds.has(part.zone), "zona declarada: " + part.zone);
  for (const anchor of Object.keys(GT86_BAY_SCENE.anchors)) {
    assert.ok(GT86_BAY_SCENE.parts.some((p: any) => p.anchor === anchor), "ancla referenciada por alguna pieza: " + anchor);
  }
  const ids = new Set(GT86_BAY_SCENE.parts.map((p: any) => p.id));
  assert.equal(ids.size, GT86_BAY_SCENE.parts.length, "ids de pieza únicos");
  for (const part of GT86_BAY_SCENE.parts) assert.ok(Object.prototype.hasOwnProperty.call(BAY_SCENE_BUILDERS, part.builder), "builder registrado: " + part.builder);
});

test("GT86: hashes agregados fijados en GT-166/GT-167 (histórico GT-164) en 87 estados, presupuesto y respaldo fail-closed", () => {
  const states = stateMatrix();
  assert.equal(states.length, 87);
  // GT-166 (accesorios) y GT-167 (fidelidad de las 10 piezas restantes del motor/vano): hashes
  // actualizados; GT86_SCENE_HASH_BASE de la especificación no cambia porque gt86-bay.js no se toca.
  const AGGREGATE_PRESENTATION_HASH = "adf378a90dc0e2a839985f6c0eeee0903e83566761f03a084a78687480def248";
  const AGGREGATE_GEOMETRY_HASH = "f9cc1db96bb65388361960b8f7386153ec9c5a4fe733be3680ccec51ddd6ac63";
  const aggPres = createHash("sha256");
  const aggGeom = createHash("sha256");
  let maxTris = 0;
  let maxParts = 0;
  for (const st of states) {
    const scene = construirVanoConEscena(GT86_BAY_SCENE, st);
    assert.equal(scene.ok, true, "escena válida para " + JSON.stringify(st) + ": " + String(scene.reason));
    const built = buildBay(st);
    assert.equal(built.parts.length, scene.parts.length);
    assert.deepEqual(built.state, scene.state);
    aggPres.update(hashParts(built.parts));
    aggGeom.update(hashParts(built.parts, true));
    let tris = 0;
    for (const p of built.parts) tris += p.geometry.triangleCount;
    if (tris > maxTris) maxTris = tris;
    if (built.parts.length > maxParts) maxParts = built.parts.length;
  }
  assert.equal(aggPres.digest("hex"), AGGREGATE_PRESENTATION_HASH, "hash agregado de presentación fijado en GT-166 (87 estados)");
  assert.equal(aggGeom.digest("hex"), AGGREGATE_GEOMETRY_HASH, "hash agregado de geometría fijado en GT-166 (posiciones, normales, colores, mats, AO, caja y triángulos)");
  assert.ok(maxTris <= BAY_TRIANGLE_BUDGET, "presupuesto: " + maxTris + " <= " + BAY_TRIANGLE_BUDGET);
  assert.equal(maxParts, 51);

  // Estado con el máximo de piezas visibles simultáneas (todas las condicionales encendidas y una herramienta).
  const allVisible = { known: true, capRemoved: true, dipstickPulled: true, filterRemoved: true, filterNew: true, filterTightened: true, unionRemoved: false, unionTightened: true, gasketNew: true, plugInstalled: true, plugTightened: true, filled: true, filling: true, draining: true, trayOut: true, oilDrained: true, engineRunning: true, oilBottle: true, filterBox: true, gasketTray: true, rag: true, tool: { kind: "llave_dinamometrica", part: "union_filtro" } };
  const allOut = construirVanoConEscena(GT86_BAY_SCENE, allVisible);
  assert.equal(allOut.ok, true);
  let allTris = 0;
  for (const p of allOut.parts) allTris += p.geometry.triangleCount;
  assert.ok(allTris <= BAY_TRIANGLE_BUDGET, "peor caso visible: " + allTris + " <= " + BAY_TRIANGLE_BUDGET);
  assert.ok(allTris > 60000, "el vano completo conserva su detalle: " + allTris);
  assert.ok(allOut.parts.length >= 50, "piezas visibles: " + allOut.parts.length);

  // Fallback: especificación inválida → vano legado completo, nunca a medias, con motivo.
  const badSpec = { schema: "garagetwin/scene-presentation@9.9" };
  const sample = [states[0], states[64], states[77], states[82], states[84], states[86], allVisible];
  for (const st of sample) {
    const escena = construirVanoConEscena(badSpec, st);
    assert.equal(escena.ok, false);
    assert.match(escena.reason, /esquema_desconocido/);
    assert.deepEqual(escena.parts, [], "sin escena parcial");
    const respaldo = construirVanoConRespaldo(badSpec, st);
    assert.equal(respaldo.ok, false);
    assert.match(respaldo.reason, /esquema_desconocido/);
    assert.equal(hashParts(respaldo.parts), hashParts(buildBay(st).parts), "el respaldo es el vano actual completo");
    assert.equal(respaldo.parts.length, buildBay(st).parts.length);
  }
  // Spec GT86 alterada con clave de dominio o builder inexistente: rechazo y fallback.
  const mutate = (fn: (s: any) => void): any => { const copy = JSON.parse(JSON.stringify(GT86_BAY_SCENE)); fn(copy); return copy; };
  const dominio = construirVanoConRespaldo(mutate((s) => { s.torque = 1; }), { known: true });
  assert.equal(dominio.ok, false);
  assert.match(dominio.reason, /^clave_dominio_prohibida:torque$/);
  assert.equal(hashParts(dominio.parts), hashParts(buildBay({ known: true }).parts));
  const builderMalo = construirVanoConRespaldo(mutate((s) => { s.parts[0].builder = "noExiste"; }), { known: true });
  assert.equal(builderMalo.ok, false);
  assert.match(builderMalo.reason, /^builder_desconocido:bay_vano:noExiste$/);
  assert.equal(hashParts(builderMalo.parts), hashParts(buildBay({ known: true }).parts));
  const presupuesto = construirVanoConRespaldo(mutate((s) => { s.triangle_budget = 10; }), { known: true });
  assert.equal(presupuesto.ok, false);
  assert.match(presupuesto.reason, /^presupuesto_excedido:/);
  assert.equal(hashParts(presupuesto.parts), hashParts(buildBay({ known: true }).parts));
});


test("GT-164: ventilador del radiador (bay_ventilador) presente, detrás del radiador, sin marcas y dentro del vano", () => {
  const specPart: any = GT86_BAY_SCENE.parts.find((p: any) => p.id === "bay_ventilador");
  assert.ok(specPart !== undefined, "la spec declara la pieza bay_ventilador");
  assert.equal(specPart.zone, "vano");
  assert.equal(specPart.builder, "radiatorFan");
  assert.equal(specPart.anchor, null);
  assert.equal(specPart.pick_id, undefined, "pieza de presentación sin pick_id");
  assert.deepEqual([...specPart.flags], ["hide_below_ground"]);
  assert.equal(specPart.label, "Ventilador del radiador (ilustrativo)");
  assert.equal(Object.prototype.hasOwnProperty.call(BAY_SCENE_BUILDERS, "radiatorFan"), true, "builder radiatorFan registrado");
  const bay = buildBay({ known: true });
  const ids = bay.parts.map((p: any) => p.id);
  assert.ok(ids.includes("bay_ventilador"), "la pieza se construye");
  assert.ok(ids.indexOf("bay_ventilador") === ids.indexOf("bay_radiador") + 1, "se construye justo después del radiador");
  const fan = bay.parts.find((p: any) => p.id === "bay_ventilador");
  const aabb = (id: string) => bay.parts.find((p: any) => p.id === id).geometry.aabb;
  assert.equal(fan.pickId, null);
  assert.equal(fan.hideBelowGround, true, "se oculta con la cámara bajo el suelo como el radiador");
  assert.ok(fan.geometry.triangleCount >= 1500 && fan.geometry.triangleCount <= 4000, "geometría de detalle contenida: " + fan.geometry.triangleCount);
  const box = fan.geometry.aabb;
  const radiator = aabb("bay_radiador");
  // Detrás del radiador (su cara trasera mínima es x = 1,645) y del soporte frontal (x ≥ 1,775).
  assert.ok(box.max[0] <= radiator.min[0] + 1e-9, "detrás del radiador: fan max x " + box.max[0] + ", radiador min x " + radiator.min[0]);
  assert.ok(box.max[0] < aabb("bay_soporte_frontal").min[0], "detrás del soporte frontal");
  // Hacia el motor, por delante de la tapa de distribución y por encima del filtro y del resonador.
  assert.ok(box.min[0] > aabb("bay_motor_frente").max[0], "por delante de la tapa de distribución");
  assert.ok(box.min[1] > aabb("bay_filtro_aceite").max[1], "por encima del filtro de aceite: " + box.min[1] + " > " + aabb("bay_filtro_aceite").max[1]);
  assert.ok(box.min[1] > aabb("bay_resonador").max[1], "por encima del resonador: " + box.min[1] + " > " + aabb("bay_resonador").max[1]);
  // Dentro de los límites actuales del vano (hueco radiador-motor y semianchura del radiador).
  assert.ok(box.min[0] > 1.5 && box.max[0] < 1.645, "en el hueco entre el motor y el radiador: x " + box.min[0] + ".." + box.max[0]);
  assert.ok(box.min[1] > 0.31 && box.max[1] < 0.72, "y dentro del vano: " + box.min[1] + ".." + box.max[1]);
  assert.ok(box.min[2] > -0.47 && box.max[2] < 0.47, "z dentro de la semianchura del radiador: " + box.min[2] + ".." + box.max[2]);
  const pos = fan.geometry.positions;
  for (let o = 0; o + 2 < pos.length; o += 3) {
    assert.ok(pos[o] >= 0.66 && pos[o] <= 1.85, "x en el vano");
    assert.ok(pos[o + 1] >= 0.31 && pos[o + 1] <= 0.87, "y en el vano");
    assert.ok(Math.abs(pos[o + 2]) <= 0.47, "z en la semianchura");
  }
  // Sin marcas ni textos de terceros en la pieza, su material o su etiqueta.
  const texto = [specPart.label, specPart.material.name, fan.label].join(" ").toLowerCase();
  for (const marca of ["toyota", "subaru", "brz", "gt86", "denso", "bosch", "spal", "mitsuba"]) {
    assert.equal(texto.includes(marca), false, "sin marca en el ventilador: " + marca);
  }
});

test("GT-165: las 10 piezas del vano antes compartidas tienen builder propio y desaparece el builder genérico accessories", () => {
  const expected: Array<[string, string]> = [
    ["bay_caja_aire", "airbox"],
    ["bay_resonador", "resonator"],
    ["bay_bateria", "battery"],
    ["bay_bateria_borne", "batteryTerminal"],
    ["bay_caja_fusibles", "fuseBox"],
    ["bay_torretas", "strutTowers"],
    ["bay_deposito", "coolantReservoir"],
    ["bay_mangueras", "radiatorHoses"],
    ["bay_abrazaderas", "hoseClamps"],
    ["bay_motor_accesorios", "alternator"],
  ];
  assert.equal(Object.prototype.hasOwnProperty.call(BAY_SCENE_BUILDERS, "accessories"), false, "sin builder compartido accessories");
  assert.equal(GT86_BAY_SCENE.parts.some((p: any) => p.builder === "accessories"), false, "ninguna pieza usa accessories");
  assert.equal(new Set(expected.map(([, builder]) => builder)).size, 10, "10 builders distintos");
  for (const [id, builder] of expected) {
    const partSpec: any = GT86_BAY_SCENE.parts.find((p: any) => p.id === id);
    assert.ok(partSpec !== undefined, "pieza declarada: " + id);
    assert.equal(partSpec.builder, builder, "builder de " + id);
    assert.equal(Object.prototype.hasOwnProperty.call(BAY_SCENE_BUILDERS, builder), true, "builder registrado: " + builder);
    assert.equal(typeof (BAY_SCENE_BUILDERS as any)[builder], "function", "builder función: " + builder);
    const built = (BAY_SCENE_BUILDERS as any)[builder]({ known: true }, partSpec, { memo: new Map(), spec: GT86_BAY_SCENE, state: { known: true } });
    assert.ok(built !== null && built !== undefined, "el builder produce la pieza: " + builder);
    assert.equal(built.id, id, "id producido por " + builder);
  }
  // Cada builder nuevo atiende exactamente una pieza; registro y spec siguen con 57 entradas.
  for (const [, builder] of expected) {
    assert.equal(GT86_BAY_SCENE.parts.filter((p: any) => p.builder === builder).length, 1, "un builder por pieza: " + builder);
  }
  assert.equal(Object.keys(BAY_SCENE_BUILDERS).length, 57);
  assert.equal(GT86_BAY_SCENE.parts.length, 57);
});

test("GT-166: pasada de fidelidad de las 10 piezas del vano (geometría, materiales, despejes y sin marcas)", () => {
  const bay = buildBay({ known: true });
  const part = (id: string) => bay.parts.find((p: any) => p.id === id);
  const box = (id: string) => part(id).geometry.aabb;
  // Detalle de presentación conservado o ampliado en las 10 piezas (sin bajar a low poly).
  const floors: Array<[string, number]> = [
    ["bay_caja_aire", 1900], ["bay_resonador", 2400], ["bay_bateria", 2200], ["bay_bateria_borne", 1500],
    ["bay_caja_fusibles", 1000], ["bay_torretas", 6500], ["bay_deposito", 2300], ["bay_mangueras", 3200],
    ["bay_abrazaderas", 4500], ["bay_motor_accesorios", 2700],
  ];
  for (const [id, min] of floors) {
    const p = part(id);
    assert.ok(p !== undefined, "pieza presente: " + id);
    assert.ok(p.geometry.triangleCount >= min, id + " con detalle de presentación: " + p.geometry.triangleCount + " >= " + min);
  }
  // Materiales por sub-zona (plástico, metal, goma, etiqueta impresa, zinc...) en las piezas clave.
  const materialCount = (id: string): number => {
    const g = part(id).geometry;
    assert.ok(g.mats !== undefined, id + " con materiales por vértice");
    const seen = new Set<string>();
    for (let v = 0; v < g.positions.length / 3; v++) {
      seen.add([g.mats[v * 4], g.mats[v * 4 + 1], g.mats[v * 4 + 2], g.mats[v * 4 + 3]].map((x: number) => x.toFixed(2)).join(","));
    }
    return seen.size;
  };
  assert.ok(materialCount("bay_bateria") >= 8, "batería con caja, tapa, etiqueta, tinta, amarillo y goma");
  assert.ok(materialCount("bay_abrazaderas") >= 4, "abrazaderas con banda de zinc, carcasa, tornillo y ranura");
  assert.ok(materialCount("bay_motor_accesorios") >= 8, "alternador con aluminio claro, faja oscura, plástico y ranuras");
  assert.ok(materialCount("bay_deposito") >= 10, "depósito con vaso, tapones, marcas y soportes");
  // Despejes y envolventes clave: nada invade el núcleo del radiador (x >= 1,659) ni el ventilador.
  assert.ok(box("bay_resonador").max[0] <= 1.658 + 1e-6, "resonador sin invadir el núcleo del radiador: " + box("bay_resonador").max[0]);
  assert.ok(box("bay_motor_accesorios").max[0] <= 1.653 + 1e-6, "alternador por delante del núcleo del radiador: " + box("bay_motor_accesorios").max[0]);
  assert.ok(box("bay_motor_accesorios").max[1] < 0.76, "alternador por debajo del borde del vano: " + box("bay_motor_accesorios").max[1]);
  assert.ok(box("bay_caja_aire").max[2] <= -0.319 + 1e-6, "caja de aire sin invadir el ventilador (z <= -0,319)");
  assert.ok(box("bay_bateria").max[0] <= 0.95 + 1e-6, "batería dentro de su hueco trasero derecho");
  // Corrección P2-01: la cuna del resonador queda por encima del piso (techo con tornillos en y 0,323;
  // cuna en y 0,325–0,341) y la caja de aire conserva su huella (clip exterior delantero en x 1,55,
  // libre de la junta lateral).
  const pisoTop = box("bay_piso").max[1];
  assert.ok(box("bay_resonador").min[1] >= 0.325 - 1e-6, "cuna del resonador elevada sobre el piso: " + box("bay_resonador").min[1]);
  assert.ok(box("bay_resonador").min[1] > pisoTop + 1e-3, "cuna del resonador sin hundirse en el piso (" + box("bay_resonador").min[1] + " > " + pisoTop + ")");
  assert.ok(Math.abs(box("bay_caja_aire").max[0] - 1.615) <= 1e-3 && Math.abs(box("bay_caja_aire").min[2] + 0.5622685) <= 1e-3, "caja de aire conserva su huella tras recolocar el clip exterior");
  const tor = box("bay_torretas");
  assert.ok(tor.min[0] >= 0.88 - 1e-6 && tor.max[0] <= 1.08 + 1e-6 && Math.abs(tor.min[2] + 0.725) <= 1e-3 && Math.abs(tor.max[2] - 0.725) <= 1e-3 && tor.max[1] <= 0.74 + 1e-6, "torretas dentro de su huella y bajo la barra: " + JSON.stringify(tor));
  // Sin marcas ni textos de terceros en etiquetas, materiales o piezas.
  const textos: string[] = [];
  for (const p of GT86_BAY_SCENE.parts) textos.push(String(p.label), String(p.material?.name ?? ""));
  for (const p of bay.parts) textos.push(String(p.label));
  const texto = textos.join(" ").toLowerCase();
  for (const marca of ["toyota", "subaru", "brz", "gt86", "denso", "bosch", "panasonic", "yuasa", "exide", "varta"]) {
    assert.equal(texto.includes(marca), false, "sin marca en el vano: " + marca);
  }
  // Las 10 piezas siguen declaradas con sus builders propios (sin piezas nuevas ni retiradas).
  assert.equal(GT86_BAY_SCENE.parts.length, 57);
  assert.equal(Object.keys(BAY_SCENE_BUILDERS).length, 57);
  // Presupuesto con margen en el estado cargado de prueba (sin bajar del mínimo de detalle).
  const loaded = buildBay({
    known: true, plugInstalled: true, gasketNew: true, trayOut: true, draining: true, filling: true,
    filterRemoved: true, filterNew: true, dipstickPulled: true,
    tool: { kind: "llave_dinamometrica", part: "tapon_vaciado" },
    use: { part: "tapon_vaciado", gesture: "girar", toolKind: "llave_dinamometrica", seq: 1 },
  });
  const loadedTris = loaded.parts.reduce((n: number, p: any) => n + p.geometry.triangleCount, 0);
  assert.ok(loadedTris <= BAY_TRIANGLE_BUDGET - 50000, "margen de presupuesto ≥ 50 000 tras GT-166: " + loadedTris);
});


test("GT-167: fidelidad de las 10 piezas del motor/vano (detalle, materiales, despejes, correa intacta y presupuesto)", () => {
  const bay = buildBay({ known: true });
  const part = (id: string) => bay.parts.find((p: any) => p.id === id);
  const box = (id: string) => part(id).geometry.aabb;
  const materialCount = (id: string): number => {
    const g = part(id).geometry;
    assert.ok(g.mats !== undefined, id + " con materiales por vértice");
    const seen = new Set<string>();
    for (let v = 0; v < g.positions.length / 3; v++) {
      seen.add([g.mats[v * 4], g.mats[v * 4 + 1], g.mats[v * 4 + 2], g.mats[v * 4 + 3]].map((x: number) => x.toFixed(2)).join(","));
    }
    return seen.size;
  };
  // Suelo de detalle por pieza: todas suben respecto a GT-166 sin bajar a low poly. La correa se
  // queda en el tubo base de 720 triángulos: la banda poly-V (sección de 25 puntos) reteselaba la
  // zona de contacto y subía los pares de triángulo con poleas, piso, mangueras y resonador.
  const floors: Array<[string, number]> = [
    ["bay_radiador", 2600], ["bay_soporte_frontal", 1600], ["bay_barra_torretas", 3800],
    ["bay_deposito_frenos", 2200], ["bay_motor", 5200], ["bay_motor_tapas", 5200],
    ["bay_motor_frente", 4800], ["bay_motor_poleas", 5400], ["bay_motor_escape", 3400],
  ];
  for (const [id, min] of floors) {
    const p = part(id);
    assert.ok(p !== undefined, "pieza presente: " + id);
    assert.ok(p.geometry.triangleCount >= min, id + " con detalle GT-167: " + p.geometry.triangleCount + " >= " + min);
  }
  assert.equal(part("bay_motor_correa").geometry.triangleCount, 720, "correa sin reteselar (tubo base)");
  assert.equal(materialCount("bay_motor_correa"), 1, "correa con un solo material");
  // Mezcla de materiales por sub-zona: panal y tapones del radiador; chapa, agujeros y tornillería
  // del soporte; puente y collares de la barra; vaso, etiqueta, tinta, zinc y plástico del depósito;
  // aluminios y latón del motor; plástico y acero de tapas y tapa de distribución; acero oscuro,
  // medio y taladros en poleas; aceros, latón y fundición en el escape.
  assert.ok(materialCount("bay_radiador") >= 6, "radiador con panal y tapones de latón");
  assert.ok(materialCount("bay_soporte_frontal") >= 4, "soporte con agujeros oscuros y tornillería");
  assert.ok(materialCount("bay_barra_torretas") >= 4, "barra con puente y collares metálicos");
  assert.ok(materialCount("bay_deposito_frenos") >= 12, "depósito con etiqueta, tinta, zinc y dos plásticos");
  assert.ok(materialCount("bay_motor") >= 8, "motor con aluminios, latón y acero");
  assert.ok(materialCount("bay_motor_tapas") >= 10, "tapas con plástico, zócalo oscuro y tornillos");
  assert.ok(materialCount("bay_motor_frente") >= 6, "tapa de distribución con aluminio y acero");
  assert.ok(materialCount("bay_motor_poleas") >= 8, "poleas con cubo oscuro, corona media y taladros");
  assert.ok(materialCount("bay_motor_escape") >= 15, "escape con chapa, aceros, latón y fundición");
  // Envolventes y despejes (en metros de presentación): ningún detalle sale de la huella de su
  // pieza ni invade el núcleo del radiador, el piso, el cowl ni la zona de la polea del cigüeñal.
  const rad = box("bay_radiador");
  assert.ok(rad.max[0] <= 1.7265, "tapones del radiador sin pasar de x 1,726: " + rad.max[0]);
  assert.ok(Math.abs(rad.min[2]) <= 0.4526 && Math.abs(rad.max[2]) <= 0.4526, "radiador dentro de |z| <= 0,4526");
  assert.ok(rad.min[1] >= 0.3 - 1e-4, "radiador por encima del piso");
  const front = box("bay_soporte_frontal");
  assert.ok(front.min[1] > 0.58 && front.max[1] <= 0.6661, "soporte en la franja del morro (y 0,58–0,666): " + JSON.stringify(front));
  assert.ok(front.min[0] >= 1.7699 && front.max[0] <= 1.8301, "soporte dentro de su caja en x");
  const bar = box("bay_barra_torretas");
  assert.ok(bar.max[1] <= 0.8311 && bar.max[0] <= 1.0126, "barra con puente y collares sin salir de su envolvente: " + JSON.stringify(bar));
  // El depósito incluye la manguera hacia el motor (x hasta 0,925); la botella y su detalle nuevo
  // se miden aparte (vértices por encima de y 0,56 y a la izquierda de z -0,35).
  const brkGeo = part("bay_deposito_frenos").geometry;
  let bottleMaxX = 0, bottleMaxY = 0, bottleMinY = Infinity;
  for (let v = 0; v < brkGeo.positions.length / 3; v++) {
    const x = brkGeo.positions[v * 3], y = brkGeo.positions[v * 3 + 1], z = brkGeo.positions[v * 3 + 2];
    if (y <= 0.56 || z >= -0.35) continue;
    if (x > bottleMaxX) bottleMaxX = x;
    if (y > bottleMaxY) bottleMaxY = y;
    if (y < bottleMinY) bottleMinY = y;
  }
  assert.ok(bottleMaxX <= 0.8531 && bottleMaxY <= 0.7486 && bottleMinY >= 0.3119, "depósito (botella, cordón, etiqueta y banda del tapón) dentro de su huella: x " + bottleMaxX + " y " + bottleMinY + "–" + bottleMaxY);
  const eng = box("bay_motor");
  assert.ok(eng.min[0] >= 0.7599 && eng.max[1] <= 0.6207 && Math.abs(eng.max[2]) <= 0.7357, "motor con tornillos traseros y nervios dentro de su envolvente: " + JSON.stringify(eng));
  const cov = box("bay_motor_tapas");
  assert.ok(cov.min[0] >= 0.8799 && cov.max[1] <= 0.7098 && Math.abs(cov.max[2]) <= 0.4701, "tapas con nervios y orejetas dentro de su envolvente: " + JSON.stringify(cov));
  const fr = box("bay_motor_frente");
  assert.ok(fr.max[0] <= 1.4926 && fr.max[1] <= 0.6356, "tapa de distribución sin acercarse a la polea (x <= 1,4926): " + JSON.stringify(fr));
  const pul = box("bay_motor_poleas");
  assert.ok(pul.max[0] <= 1.5221 && pul.max[2] <= 0.35, "poleas con marcas de cubo dentro de su caja: " + JSON.stringify(pul));
  const exh = box("bay_motor_escape");
  assert.ok(Math.abs(exh.max[2]) <= 0.5235 && Math.abs(exh.min[2]) <= 0.5235 && exh.max[1] <= 0.5251 && exh.min[1] >= 0.2807, "escape con pantallas y collares sin salir de su envolvente: " + JSON.stringify(exh));
  // Contrato de escena intacto: 57 piezas, 57 builders, etiquetas ilustrativas en las 10 piezas y
  // sin marcas ni textos de terceros en la especificación.
  assert.equal(GT86_BAY_SCENE.parts.length, 57);
  assert.equal(Object.keys(BAY_SCENE_BUILDERS).length, 57);
  for (const id of ["bay_radiador", "bay_soporte_frontal", "bay_barra_torretas", "bay_deposito_frenos", "bay_motor", "bay_motor_tapas", "bay_motor_frente", "bay_motor_poleas", "bay_motor_correa", "bay_motor_escape"]) {
    const p: any = part(id);
    assert.ok(p !== undefined && /ilustrativ/i.test(p.label), "pieza ilustrativa: " + id);
  }
  const specText = JSON.stringify({
    notice: GT86_BAY_SCENE.notice,
    license: GT86_BAY_SCENE.license,
    labels: GT86_BAY_SCENE.parts.map((p: any) => [p.label, p.material?.name ?? ""]),
  }).toLowerCase();
  assert.equal(/data:image|https?:\/\//i.test(specText), false, "aviso, licencia y etiquetas sin fotos ni URLs");
  for (const marca of ["subaru", "brz", "denso", "bosch", "panasonic", "yuasa", "exide", "varta"]) {
    assert.equal(specText.includes(marca), false, "sin marca en aviso, licencia, etiquetas o materiales: " + marca);
  }
  // Presupuesto con margen ≥ 70 000 en los estados cargados y con todas las piezas visibles.
  const allVisible = {
    known: true, capRemoved: true, dipstickPulled: true, filterRemoved: true, filterNew: true, filterTightened: true,
    unionRemoved: false, unionTightened: true, gasketNew: true, plugInstalled: true, plugTightened: true, filled: true,
    filling: true, draining: true, trayOut: true, oilDrained: true, engineRunning: true, oilBottle: true, filterBox: true,
    gasketTray: true, rag: true, tool: { kind: "llave_dinamometrica", part: "union_filtro" },
  };
  const loaded = {
    known: true, plugInstalled: true, gasketNew: true, trayOut: true, draining: true, filling: true,
    filterRemoved: true, filterNew: true, dipstickPulled: true,
    tool: { kind: "llave_dinamometrica", part: "tapon_vaciado" },
    use: { part: "tapon_vaciado", gesture: "girar", toolKind: "llave_dinamometrica", seq: 1 },
  };
  for (const [name, st] of [["inicial", { known: true }], ["todas visibles", allVisible], ["cargado", loaded]]) {
    const out = buildBay(st);
    let tris = 0;
    for (const p of out.parts) tris += p.geometry.triangleCount;
    assert.ok(tris >= 90000, name + " conserva el detalle del vano: " + tris);
    assert.ok(tris <= BAY_TRIANGLE_BUDGET - 70000, name + " con margen de presupuesto >= 70 000: " + tris);
  }
});

test("compare-points: normalización [0,1]², error euclídeo y evaluación determinista de puntos de control", () => {
  assert.match(COMPARISON_NOTE, /informativo/i);
  assert.deepEqual(normalizarPunto([640, 360], { width: 1280, height: 720 }), [0.5, 0.5]);
  assert.deepEqual(normalizarPunto([0, 1]), [0, 1]);
  assert.deepEqual(normalizarPunto([1280, 720], { width: 1280, height: 720 }), [1, 1]);
  assert.equal(normalizarPunto([1.01, 0]), null);
  assert.equal(normalizarPunto([-0.01, 0]), null);
  assert.equal(normalizarPunto([Number.NaN, 0]), null);
  assert.equal(normalizarPunto("x"), null);
  assert.equal(normalizarPunto([0.5, 0.5], { width: 0, height: 720 }), null);
  assert.equal(normalizarPunto([0.5, 0.5], { width: 1280, height: -1 }), null);

  const err = errorEntrePuntos([0, 0], [0.03, 0.04]);
  assert.ok(Math.abs(err - 0.05) < 1e-12, "3-4-5 normalizado: " + String(err));
  assert.equal(errorEntrePuntos([0.03, 0.04], [0, 0]), err, "simétrico");
  assert.equal(errorEntrePuntos([0.2, 0.3], [0.2, 0.3]), 0);
  assert.equal(errorEntrePuntos([2, 0], [0, 0]), null);
  assert.equal(errorEntrePuntos([0, 0], null), null);

  const evalFixture = evaluarComparacion(FIXTURE.comparison);
  assert.equal(evalFixture.ok, true);
  assert.equal(evalFixture.reason, null);
  assert.equal(evalFixture.count, 2);
  assert.deepEqual(evalFixture.points.map((p: any) => p.id), ["p1", "p2"]);
  assert.ok(Math.abs(evalFixture.points[0].error - 0.02) < 1e-12);
  assert.ok(Math.abs(evalFixture.points[1].error - 0.015) < 1e-12);
  assert.ok(Math.abs(evalFixture.meanError - 0.0175) < 1e-12);
  assert.ok(Math.abs(evalFixture.maxError - 0.02) < 1e-12);
  assert.equal(evalFixture.worstId, "p1");
  assert.equal(evalFixture.points[0].label, "Punto sintético A");
  assert.deepEqual(evaluarComparacion(FIXTURE.comparison), evalFixture, "evaluación determinista");
  assert.deepEqual(evaluarComparacion(FIXTURE.comparison.points), evalFixture, "acepta lista o { points }");

  const vacio = evaluarComparacion([]);
  assert.deepEqual(vacio, { ok: true, reason: null, count: 0, points: [], meanError: null, maxError: null, worstId: null });
  assert.deepEqual(evaluarComparacion(null).reason, "puntos_no_declarados");
  assert.deepEqual(evaluarComparacion({}).reason, "puntos_no_declarados");

  const empate = evaluarComparacion([
    { id: "b", render: [0.1, 0.1], photo: [0.1, 0.1] },
    { id: "a", render: [0.1, 0.1], photo: [0.1, 0.1] },
  ]);
  assert.equal(empate.ok, true);
  assert.equal(empate.worstId, "b", "empate: gana el primero en orden de entrada");
  assert.equal(empate.maxError, 0);

  const duplicado = evaluarComparacion([{ id: "p", render: [0, 0], photo: [0, 0] }, { id: "p", render: [0, 0], photo: [0, 0] }]);
  assert.equal(duplicado.ok, false);
  assert.match(duplicado.reason, /^id_duplicado:p$/);
  assert.deepEqual(duplicado.points, []);
  const fuera = evaluarComparacion([{ id: "p", render: [1.5, 0], photo: [0, 0] }]);
  assert.equal(fuera.ok, false);
  assert.match(fuera.reason, /^punto_render_invalido:p$/);
  const sinId = evaluarComparacion([{ render: [0, 0], photo: [0, 0] }]);
  assert.equal(sinId.ok, false);
  assert.match(sinId.reason, /^punto_sin_id:0$/);
  const fotoMala = evaluarComparacion([{ id: "p", render: [0, 0], photo: [0, -1] }]);
  assert.equal(fotoMala.ok, false);
  assert.match(fotoMala.reason, /^punto_foto_invalido:p$/);
});

test("scene-spec: la guarda «verificado»/«fiel» cubre licencia, vehículo, zonas, piezas, estados, presets, notas y puntos sin rechazar GT86", () => {
  const cases: Array<[string, RegExp, (s: any) => void]> = [
    ["license verificada", /^etiqueta_prohibida:license$/, (s) => { s.license = "Geometría verificada y fiel."; }],
    ["license fiel", /^etiqueta_prohibida:license$/, (s) => { s.license = "Obra fiel al original."; }],
    ["vehicle.label", /^etiqueta_prohibida:vehicle\.label$/, (s) => { s.vehicle.label = "Vehículo verificado"; }],
    ["zones[0].label", /^etiqueta_prohibida:zones\[0\]\.label$/, (s) => { s.zones[0].label = "Zona fiel"; }],
    ["parts[0].label", /^etiqueta_prohibida:parts\[0\]\.label$/, (s) => { s.parts[0].label = "Caja verificada"; }],
    ["states.alto.label", /^etiqueta_prohibida:parts\[1\]\.states\.alto\.label$/, (s) => { s.parts[1].states.alto.label = "Cilindro fiel"; }],
    ["presets[0].label", /^etiqueta_prohibida:presets\[0\]\.label$/, (s) => { s.presets[0].label = "Vista verificada"; }],
    ["comparison.note", /^etiqueta_prohibida:comparison\.note$/, (s) => { s.comparison.note = "Nota fiel"; }],
    ["comparison.points[0].label", /^etiqueta_prohibida:comparison\.points\[0\]\.label$/, (s) => { s.comparison.points[0].label = "Punto verificado"; }],
  ];
  for (const [label, pattern, mutate] of cases) {
    const s = cloneFixture();
    mutate(s);
    expectInvalid(s, pattern);
    const check = validateSceneSpec(s, { builders: SYNTH_BUILDERS });
    assert.match(check.reason, pattern, label + ": " + String(check.reason));
  }
  // La spec GT86 vigente tiene textos de licencia/aviso/etiquetas legítimos y sigue validando.
  assert.deepEqual(validateSceneSpec(GT86_BAY_SCENE, { builders: GT86_BUILDERS, maxTriangleBudget: BAY_TRIANGLE_BUDGET }), { ok: true, reason: null });
  const gt86Texts: string[] = [
    GT86_BAY_SCENE.vehicle.label,
    GT86_BAY_SCENE.license,
    GT86_BAY_SCENE.notice,
    ...GT86_BAY_SCENE.zones.map((z: any) => z.label),
    ...GT86_BAY_SCENE.parts.map((p: any) => p.label),
    ...GT86_BAY_SCENE.parts.flatMap((p: any) => Object.values(p.states ?? {}).map((o: any) => o.label).filter((v: any) => typeof v === "string")),
    ...GT86_BAY_SCENE.presets.map((p: any) => p.label),
  ];
  for (const text of gt86Texts) {
    assert.equal(/\bverificad[oa]s?\b|\bfiel(es)?\b/i.test(text), false, "texto GT86 con verificado/fiel: " + text);
  }
});

test("scene-spec: claves y textos de dominio en español se rechazan sin falsos positivos sobre la spec GT86", () => {
  assert.equal(FORBIDDEN_DOMAIN_KEYS.length, 27, "15 claves inglesas + 12 españolas");
  assert.ok(FORBIDDEN_DOMAIN_TERMS.length >= 10);
  for (const key of ["par_apriete", "apriete", "capacidad", "viscosidad", "holgura", "tolerancia", "secuencia", "precondicion", "medicion", "id_spec", "fuente", "hash_pack"]) {
    assert.ok(FORBIDDEN_DOMAIN_KEYS.includes(key), "falta " + key);
  }
  // Claves en español a cualquier profundidad, incluidas variantes con espacio, camelCase o tilde.
  for (const key of ["par_apriete", "par de apriete", "parApriete", "capacidad", "viscosidad", "holgura", "tolerancia", "secuencia", "precondición", "medicion", "id_spec", "fuente", "hash_pack"]) {
    const s = cloneFixture();
    s.anchors[key] = [0, 0, 0];
    const res = validateSceneSpec(s, { builders: SYNTH_BUILDERS });
    assert.equal(res.ok, false, "clave española aceptada: " + key);
    assert.match(res.reason, /^clave_dominio_prohibida:anchors\./, key + ": " + res.reason);
  }

  const textCases: Array<[string, RegExp, (s: any) => void]> = [
    ["par de apriete con unidad", /^termino_dominio_prohibido:parts\[0\]\.label$/, (s) => { s.parts[0].label = "Par de apriete 40 Nm"; }],
    ["par de apriete", /^termino_dominio_prohibido:parts\[0\]\.label$/, (s) => { s.parts[0].label = "Par de apriete"; }],
    ["apriete", /^termino_dominio_prohibido:parts\[0\]\.label$/, (s) => { s.parts[0].label = "Apriete final"; }],
    ["par nominal", /^termino_dominio_prohibido:parts\[0\]\.label$/, (s) => { s.parts[0].label = "Par nominal 42"; }],
    ["N·m", /^termino_dominio_prohibido:parts\[0\]\.label$/, (s) => { s.parts[0].label = "Valor 42 N·m"; }],
    ["40Nm", /^termino_dominio_prohibido:parts\[0\]\.label$/, (s) => { s.parts[0].label = "Valor 40Nm"; }],
    ["torque en inglés", /^termino_dominio_prohibido:parts\[0\]\.label$/, (s) => { s.parts[0].label = "Torque 40"; }],
    ["capacidad", /^termino_dominio_prohibido:parts\[0\]\.label$/, (s) => { s.parts[0].label = "Capacidad 4,2 L"; }],
    ["viscosidad", /^termino_dominio_prohibido:parts\[0\]\.label$/, (s) => { s.parts[0].label = "Viscosidad 0W-20"; }],
    ["holgura", /^termino_dominio_prohibido:parts\[0\]\.label$/, (s) => { s.parts[0].label = "Holgura 0,2 mm"; }],
    ["tolerancia", /^termino_dominio_prohibido:parts\[0\]\.label$/, (s) => { s.parts[0].label = "Tolerancia ±0,1"; }],
    ["secuencia", /^termino_dominio_prohibido:parts\[0\]\.label$/, (s) => { s.parts[0].label = "Secuencia de montaje"; }],
    ["precondición", /^termino_dominio_prohibido:parts\[0\]\.label$/, (s) => { s.parts[0].label = "Precondición de seguridad"; }],
    ["medición", /^termino_dominio_prohibido:parts\[0\]\.label$/, (s) => { s.parts[0].label = "Medición de nivel"; }],
    ["número de pieza", /^termino_dominio_prohibido:parts\[0\]\.label$/, (s) => { s.parts[0].label = "Número de pieza 04152"; }],
    ["source_id", /^termino_dominio_prohibido:parts\[0\]\.label$/, (s) => { s.parts[0].label = "source_id S-1"; }],
    ["licencia", /^termino_dominio_prohibido:license$/, (s) => { s.license = "Incluye datos de capacidad y viscosidad."; }],
    ["aviso", /^termino_dominio_prohibido:notice$/, (s) => { s.notice = "Escena ilustrativa con par de apriete 40 Nm."; }],
    ["zona", /^termino_dominio_prohibido:zones\[0\]\.label$/, (s) => { s.zones[0].label = "Zona con holgura"; }],
    ["preset", /^termino_dominio_prohibido:presets\[0\]\.label$/, (s) => { s.presets[0].label = "Vista con tolerancia"; }],
    ["estado", /^termino_dominio_prohibido:parts\[1\]\.states\.alto\.label$/, (s) => { s.parts[1].states.alto.label = "Cilindro con secuencia"; }],
    ["nota de comparación", /^termino_dominio_prohibido:comparison\.note$/, (s) => { s.comparison.note = "Nota con medición"; }],
    ["punto de control", /^termino_dominio_prohibido:comparison\.points\[0\]\.label$/, (s) => { s.comparison.points[0].label = "Punto con capacidad"; }],
  ];
  for (const [label, pattern, mutate] of textCases) {
    const s = cloneFixture();
    mutate(s);
    const res = validateSceneSpec(s, { builders: SYNTH_BUILDERS });
    assert.equal(res.ok, false, label + " debía rechazarse");
    assert.match(res.reason, pattern, label + ": " + res.reason);
  }

  // Textos legítimos (incluidos los de la spec GT86) no disparan el filtro.
  const legitimos = [
    "Marca visual de unión apretada (ilustrativa)",
    "Tornillo apretado (ilustrativo)",
    "Fieltro acústico (ilustrativo)",
    "Par de faros (ilustrativo)",
    "Conjunto de admisión (ilustrativo)",
    "Llave dinamométrica (ilustrativa)",
    "Marca visual de filtro apretado",
  ];
  for (const texto of legitimos) {
    const s = cloneFixture();
    s.parts[0].label = texto;
    assert.deepEqual(validateSceneSpec(s, { builders: SYNTH_BUILDERS }), { ok: true, reason: null }, "falso positivo con: " + texto);
  }
  assert.ok(GT86_BAY_SCENE.parts.some((p: any) => /apretada/.test(p.label)), "la spec GT86 conserva su etiqueta «apretada»");
  assert.deepEqual(validateSceneSpec(GT86_BAY_SCENE, { builders: GT86_BUILDERS, maxTriangleBudget: BAY_TRIANGLE_BUDGET }), { ok: true, reason: null });
});

test("canonicalJson: rechaza arrays dispersos (fail-closed) y conserva la salida canónica de estructuras válidas", () => {
  const sparse = [1, , 3];
  assert.throws(() => canonicalJson(sparse), /array disperso en índice 1/);
  assert.throws(() => canonicalJson(new Array(3)), /array disperso en índice 0/);
  assert.throws(() => canonicalJson({ a: [1, , 3] }), /array disperso en índice 1/);
  assert.throws(() => canonicalJson([[1], , [3]]), /array disperso en índice 1/);
  assert.equal(canonicalJson([1, undefined, 3]), "[1,null,3]", "undefined explícito se serializa como null igual que JSON.stringify");
  assert.equal(canonicalJson([1, 2, 3]), "[1,2,3]");
  assert.equal(canonicalJson([{ b: 2, a: 1 }]), '[{"a":1,"b":2}]');
  assert.equal(canonicalJson(GT86_BAY_SCENE), canonicalJson(JSON.parse(JSON.stringify(GT86_BAY_SCENE))));
  assert.equal(canonicalJson(FIXTURE), canonicalJson(JSON.parse(JSON.stringify(FIXTURE))));
});

test("constructor: zones[].lifted y zones[].hideBelowGround se consumen de forma determinista y coherente con aplicarElevacion", () => {
  // Sintético: zone_a.lifted=false deja fija su pieza; no_lift de la pieza siempre gana.
  let spec = cloneFixture();
  spec.zones[0].lifted = false;
  let res = construirEscena(spec, {}, { builders: SYNTHETIC_BUILDERS });
  assert.equal(res.ok, true);
  assert.equal(res.parts[0].id, "caja_base");
  assert.equal(res.parts[0].lifted, false, "pieza de zona con lifted=false no es elevable");
  assert.equal(res.parts[0].hideBelowGround, false, "sin hideBelowGround ni flag no se oculta");

  spec = cloneFixture();
  spec.zones[0].lifted = true;
  spec.zones[1].lifted = true;
  res = construirEscena(spec, {}, { builders: SYNTHETIC_BUILDERS });
  assert.equal(res.ok, true);
  assert.equal(res.parts[0].lifted, true, "lifted=true explícito mantiene la elevación por defecto");
  assert.equal(res.parts[1].lifted, false, "no_lift de la pieza gana sobre lifted de la zona");

  spec = cloneFixture();
  spec.zones[0].hideBelowGround = true;
  res = construirEscena(spec, {}, { builders: SYNTHETIC_BUILDERS });
  assert.equal(res.ok, true);
  assert.equal(res.parts[0].hideBelowGround, true, "hideBelowGround de la zona oculta sus piezas");
  assert.equal(res.parts[1].hideBelowGround, true, "la pieza con flag hide_below_ground sigue oculta");

  spec = cloneFixture();
  spec.zones[1].hideBelowGround = false;
  res = construirEscena(spec, {}, { builders: SYNTHETIC_BUILDERS });
  assert.equal(res.parts[1].hideBelowGround, true, "hideBelowGround=false no limpia el flag hide_below_ground de la pieza");

  // GT86 mutado (copia): zona lubricacion fija en elevación y zona vano oculta bajo suelo.
  const mutate = (fn: (s: any) => void): any => { const copy = JSON.parse(JSON.stringify(GT86_BAY_SCENE)); fn(copy); return copy; };
  const byId = (out: any): Map<string, any> => new Map(out.parts.map((p: any) => [p.id, p]));
  const un = byId(construirVanoConEscena(GT86_BAY_SCENE, { known: true }));
  const li = byId(construirVanoConEscena(GT86_BAY_SCENE, { known: true, lifted: true, liftY: 1.5 }));
  const fija = "bay_filtro_tapa";
  const fijaPartSpec = GT86_BAY_SCENE.parts.find((p: any) => p.id === fija);
  assert.equal(fijaPartSpec.zone, "lubricacion");
  assert.equal(un.get(fija).lifted, true);
  assert.ok(Math.abs(li.get(fija).geometry.aabb.min[1] - un.get(fija).geometry.aabb.min[1] - 1.5) < 1e-5, "sin mutar, la pieza sube 1,5 m");

  const fijaSpec = mutate((s) => { s.zones.find((z: any) => z.id === "lubricacion").lifted = false; });
  const fijaOut = construirVanoConEscena(fijaSpec, { known: true, lifted: true, liftY: 1.5 });
  assert.equal(fijaOut.ok, true, String(fijaOut.reason));
  const fm = byId(fijaOut);
  assert.equal(fm.get(fija).lifted, false);
  assert.ok(Math.abs(fm.get(fija).geometry.aabb.min[1] - un.get(fija).geometry.aabb.min[1]) < 1e-5, "zona lifted=false no se eleva con liftY");
  assert.equal(fm.get("bay_motor").lifted, true);
  assert.ok(Math.abs(fm.get("bay_motor").geometry.aabb.min[1] - un.get("bay_motor").geometry.aabb.min[1] - 1.5) < 1e-4, "las demás zonas sí se elevan");

  const ocultaSpec = mutate((s) => { s.zones.find((z: any) => z.id === "vano").hideBelowGround = true; });
  const ocultaOut = construirVanoConEscena(ocultaSpec, { known: true });
  assert.equal(ocultaOut.ok, true, String(ocultaOut.reason));
  const om = byId(ocultaOut);
  assert.equal(om.get("bay_motor").hideBelowGround, true, "pieza de zona con hideBelowGround=true se oculta bajo suelo");
  assert.equal(om.get("bay_vano").hideBelowGround, true);
  assert.equal(om.get("bay_filtro_tapa").hideBelowGround, false, "otra zona no cambia");
  // La elevación de presentación es determinista: repetir la construcción da las mismas cajas.
  const rep = byId(construirVanoConEscena(fijaSpec, { known: true, lifted: true, liftY: 1.5 }));
  assert.deepEqual(rep.get(fija).geometry.aabb, fm.get(fija).geometry.aabb);
});

test("bay.js: construirVanoConRespaldo reutiliza una única llamada a construirEscena y mantiene el respaldo", () => {
  const source = readFileSync(join(ROOT, "src", "bay.js"), "utf8");
  const calls = source.split("\n").filter((line) => {
    const t = line.trim();
    return !t.startsWith("//") && !t.startsWith("import ") && /construirEscena\s*\(/.test(t);
  });
  assert.equal(calls.length, 1, "debe haber una sola llamada a construirEscena en bay.js: " + calls.join(" | "));
  const interno = source.indexOf("function construirVanoInterno");
  const conEscena = source.indexOf("export function construirVanoConEscena");
  const conRespaldo = source.indexOf("export function construirVanoConRespaldo");
  assert.ok(interno >= 0 && conEscena > interno && conRespaldo > conEscena);
  const cuerpoRespaldo = source.slice(conRespaldo, conRespaldo + 700);
  assert.ok(cuerpoRespaldo.includes("construirVanoInterno(spec, estado)"), "el respaldo reutiliza la llamada única");
  assert.equal(/construirEscena\s*\(/.test(cuerpoRespaldo), false, "el respaldo no duplica construirEscena");
  assert.ok(cuerpoRespaldo.includes("buildBayLegado(estado)"), "el respaldo cae al vano legado con el mismo estado");
  // Comportamiento observable: ruta válida y respaldo fail-closed con motivo.
  const valida = construirVanoConEscena(GT86_BAY_SCENE, { known: true });
  assert.equal(valida.ok, true);
  const respaldo = construirVanoConRespaldo({ schema: "garagetwin/scene-presentation@9.9" }, { known: true });
  assert.equal(respaldo.ok, false);
  assert.match(respaldo.reason, /^esquema_desconocido/);
  assert.equal(hashParts(respaldo.parts), hashParts(buildBay({ known: true }).parts));
});

test("compare-points: label ausente usa id; label vacío o solo espacios se rechaza fail-closed", () => {
  const sinLabel = evaluarComparacion([{ id: "p1", render: [0.5, 0.5], photo: [0.5, 0.5] }]);
  assert.equal(sinLabel.ok, true);
  assert.equal(sinLabel.points[0].label, "p1");
  for (const label of ["", "   ", "\t\n "]) {
    const r = evaluarComparacion([{ id: "p1", label, render: [0.5, 0.5], photo: [0.5, 0.5] }]);
    assert.equal(r.ok, false, "label aceptado: " + JSON.stringify(label));
    assert.equal(r.reason, "etiqueta_invalida:p1");
    assert.deepEqual(r.points, []);
    assert.equal(r.count, 0);
  }
  const noCadena = evaluarComparacion([{ id: "p1", label: 7, render: [0, 0], photo: [0, 0] }]);
  assert.equal(noCadena.ok, false);
  assert.equal(noCadena.reason, "etiqueta_invalida:p1");
  const valido = evaluarComparacion([{ id: "p1", label: "Punto A", render: [0, 0], photo: [0, 0] }]);
  assert.equal(valido.ok, true);
  assert.equal(valido.points[0].label, "Punto A");
});

test("bundle: incluye los módulos nuevos (incluidos scenes/ y compare-points) y la API de escena", () => {
  const source = buildBundleSource();
  for (const marker of ['"scenes/gt86-bay.js"', '"scene-spec.js"', '"scene-builder.js"', '"compare-points.js"']) {
    assert.ok(source.includes(marker), "el bundle debe incluir " + marker);
  }
  assert.ok(source.includes("GT86_BAY_SCENE"), "GT86_BAY_SCENE en el bundle");
  assert.ok(source.includes("construirEscena"), "construirEscena en el bundle");
  assert.ok(source.includes("evaluarComparacion"), "evaluarComparacion en el bundle");
});
