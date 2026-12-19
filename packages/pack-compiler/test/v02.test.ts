// Pruebas del contrato v0.2 (ADR-0012): efectos con valor, acción lower_vehicle,
// fases del estado protegido y gate ejecutable «vehículo en el suelo».
import { test } from "node:test";
import assert from "node:assert/strict";
import { canonicalJson, compilePack, compilePackFromFiles, sha256Hex } from "../src/index.ts";
import type { CompileResult, ValidationIssue } from "../src/index.ts";
import { createNodeAdapter } from "../src/node-input.ts";
import { loadFixtureFiles, replaceOnce } from "./helpers.ts";
import { FIXTURE_V02_DIR, FIXTURE_V02_FILES, loadFixtureV02Files } from "./helpers-v02.ts";
import { applyAction, createSession, isSessionRejection, replay } from "../../sim-core/src/index.ts";

function cleanV02(): Record<string, string> {
  return loadFixtureV02Files();
}
function compile(files: Record<string, string>): CompileResult {
  return compilePackFromFiles(files);
}
function errorsOf(result: CompileResult): ValidationIssue[] {
  return result.issues.filter((i) => i.severity === "error");
}
function describeErrors(result: CompileResult): string {
  return JSON.stringify(errorsOf(result).map((i) => i.code + " @ " + i.file + i.path + ": " + i.message));
}
function expectError(result: CompileResult, code: string, includes?: string): ValidationIssue {
  const found = errorsOf(result).find((i) => i.code === code && (includes === undefined || i.message.includes(includes)));
  assert.ok(
    found !== undefined,
    "se esperaba error " + code + (includes !== undefined ? " con '" + includes + "'" : "") + "; observados: " + describeErrors(result),
  );
  assert.equal(result.ok, false);
  assert.equal(result.bundle, null);
  return found as ValidationIssue;
}
function expectClean(result: CompileResult): void {
  assert.equal(result.ok, true, "no se esperaban errores: " + describeErrors(result));
  assert.deepEqual(result.issues, []);
}
// Mismo pack v0.2 con el pack y el procedimiento en draft y no ejecutables (corrección P1-01, opción A).
function draftV02(): Record<string, string> {
  let files = cleanV02();
  files = replaceOnce(files, "pack.yaml", "version: 0.1.0\nstatus: validated\n", "version: 0.1.0\nstatus: draft\n");
  files = replaceOnce(
    files,
    "pack.yaml",
    "    status: validated\n    executable: true\n    risk: high\n    document: \"procedures/example-support.yaml\"",
    "    status: draft\n    executable: false\n    risk: high\n    document: \"procedures/example-support.yaml\"",
  );
  files = replaceOnce(files, "procedures/example-support.yaml", "risk: high\nstatus: validated\n", "risk: high\nstatus: draft\n");
  return files;
}

test("fixture v0.2 compila limpio, declara schema_version 0.2 y conserva derivados en 0.1", () => {
  const files = cleanV02();
  assert.deepEqual(Object.keys(files).sort(), FIXTURE_V02_FILES.slice().sort());
  const result = compile(files);
  expectClean(result);
  assert.equal(result.report.schema_version, "0.2");
  assert.equal(result.bundle?.schema_version, "0.2");
  assert.equal(result.bundle?.manifest.schema, "garage-twin/vehicle-pack@0.2");
  assert.equal(result.bundle?.vehicle.schema, "garage-twin/vehicle@0.2");
  assert.deepEqual(result.report.counts, {
    sources: 2,
    specs: 6,
    states: 7,
    parts: 5,
    tools: 3,
    consumables: 2,
    procedures: 1,
    diagnostics: 1,
    assets: 1,
    steps: 9,
  });
  const proc = result.bundle?.procedures[0];
  assert.ok(proc !== undefined);
  if (proc === undefined) throw new Error("se esperaba procedimiento");
  assert.deepEqual(proc.steps.map((s) => s.id), [
    "example.step.secure_vehicle",
    "example.step.drain_fluid",
    "example.step.lubricate_gasket",
    "example.step.install_plug",
    "example.step.torque_plug",
    "example.step.fill_fluid",
    "example.step.lower_vehicle",
    "example.step.start_engine",
    "example.step.inspect_leak",
  ]);
  assert.deepEqual(proc.steps[0]?.effects, [{ state: "vehicle.supported_on_jack_stands", value: true }]);
  const lower = proc.steps[6];
  assert.equal(lower?.action_type, "lower_vehicle");
  assert.equal(lower?.tool, "tool.example_stand");
  assert.deepEqual(lower?.parameters, { support_points: "@spec(lift.support_points.front)" });
  assert.deepEqual(lower?.preconditions, ["vehicle.supported_on_jack_stands", "example.parking_brake_set"]);
  assert.deepEqual(lower?.effects, [{ state: "vehicle.supported_on_jack_stands", value: false }]);
  const start = proc.steps[7];
  assert.equal(start?.action_type, "start_engine");
  assert.equal(start?.target, "example.engine");
  assert.deepEqual(start?.preconditions, ["example.drain_plug.torqued", "example.fluid_filled"]);
  assert.deepEqual(start?.effects, []);
  assert.deepEqual(start?.checks, [
    { type: "safety_gate", rule: "vehicle.supported_on_jack_stands == false" },
    { type: "safety_gate", rule: "example.parking_brake_set == true" },
  ]);
  assert.deepEqual(proc.steps[8]?.preconditions, ["example.drain_plug.torqued", "example.fluid_filled"]);
  assert.deepEqual(proc.steps[8]?.checks, [{ type: "safety_gate", rule: "vehicle.supported_on_jack_stands == false" }]);
  assert.deepEqual(proc.final_checks, [
    { type: "state", state: "example.leak_checked", equals: true },
    { type: "state", state: "example.fluid_filled", equals: true },
    { type: "safety_gate", rule: "vehicle.supported_on_jack_stands == false" },
    { type: "measurement", spec: "@spec(example.axle.torque)" },
  ]);
  assert.deepEqual(result.bundle?.parts.map((p) => p.id), [
    "example.drain_plug",
    "example.engine",
    "example.fill_port",
    "example.support_points",
    "example.vehicle",
  ]);

  // El hash sigue siendo recalculable con la serialización canónica sin pack_hash.
  const record = result.bundle as unknown as Record<string, unknown>;
  const withoutHash: Record<string, unknown> = {};
  for (const key of Object.keys(record)) {
    if (key !== "pack_hash") withoutHash[key] = record[key];
  }
  assert.equal(sha256Hex(canonicalJson(withoutHash)), result.bundle?.pack_hash);
  assert.match(result.bundle?.pack_hash ?? "", /^[0-9a-f]{64}$/);
  assert.equal(result.files["pack.hash"], (result.bundle?.pack_hash ?? "") + "\n");

  const report = JSON.parse(result.files["compile.report.json"] ?? "null") as Record<string, unknown>;
  assert.equal(report["schema_version"], "0.2");
  const bundleJson = JSON.parse(result.files["pack.bundle.json"] ?? "null") as Record<string, unknown>;
  assert.equal(bundleJson["schema_version"], "0.2");
  const assets = JSON.parse(result.files["assets.manifest.json"] ?? "null") as Record<string, unknown>;
  assert.equal(assets["schema_version"], "0.1");
  const index = JSON.parse(result.files["search.index.json"] ?? "null") as {
    schema_version: string;
    entries: Array<{ kind: string; id: string; parent_id: string | null; title: string; text: string }>;
  };
  assert.equal(index.schema_version, "0.1");
  assert.equal(index.entries.length, 19);
  const stepEntries = index.entries.filter((e) => e.kind === "step");
  assert.equal(stepEntries.length, 9);
  assert.equal(stepEntries.some((e) => e.id === "example.step.lower_vehicle"), true);
  assert.equal(stepEntries.some((e) => e.id === "example.step.start_engine"), true);
  assert.equal(stepEntries.every((e) => e.parent_id === "example.support_service"), true);

  // Memoria y disco producen el mismo bundle y artefactos; dos compilaciones son idénticas.
  const disk = compilePack(createNodeAdapter(FIXTURE_V02_DIR));
  expectClean(disk);
  assert.deepEqual(disk.bundle, result.bundle);
  assert.deepEqual(disk.files, result.files);
  const again = compile(cleanV02());
  assert.deepEqual(again.files, result.files);
});

test("v0.2: efecto con valor en estado no protegido compila; en v0.1 el mismo efecto es E-STATE-TYPE", () => {
  const objectEffect = replaceOnce(
    cleanV02(),
    "procedures/example-support.yaml",
    "    effects:\n      - example.fluid_drained\n",
    "    effects:\n      - state: example.fluid_drained\n        value: true\n",
  );
  const r1 = compile(objectEffect);
  expectClean(r1);
  const bundle = r1.bundle;
  assert.ok(bundle !== null);
  assert.deepEqual(bundle?.procedures[0]?.steps[1]?.effects, [{ state: "example.fluid_drained", value: true }]);

  // v0.1 no admite efectos con valor: el esquema v0.1 los rechaza con E-STATE-TYPE.
  const v01WithObject = replaceOnce(
    loadFixtureFiles(),
    "procedures/example-support.yaml",
    "    effects:\n      - example.fluid_drained\n",
    "    effects:\n      - state: example.fluid_drained\n        value: true\n",
  );
  const r2 = compile(v01WithObject);
  const e2 = expectError(r2, "E-STATE-TYPE");
  assert.equal(e2.file, "procedures/example-support.yaml");

  // v0.2: value no booleano es error estructural E-STATE-TYPE.
  const badValue = replaceOnce(
    objectEffect,
    "procedures/example-support.yaml",
    "      - state: example.fluid_drained\n        value: true\n",
    "      - state: example.fluid_drained\n        value: si\n",
  );
  expectError(compile(badValue), "E-STATE-TYPE");

  // v0.2: estado duplicado en effects del mismo paso es E-DUP.
  const duplicate = replaceOnce(
    cleanV02(),
    "procedures/example-support.yaml",
    "    effects:\n      - example.fluid_drained\n",
    "    effects:\n      - example.fluid_drained\n      - state: example.fluid_drained\n        value: true\n",
  );
  const r4 = compile(duplicate);
  const e4 = expectError(r4, "E-DUP", "estado duplicado en effects ('example.fluid_drained')");
  assert.equal(e4.file, "procedures/example-support.yaml");
  assert.ok(e4.hint !== undefined && e4.hint.length > 0);
});

test("etiquetas de contrato: un pack no se reinterpreta cambiando solo el manifiesto", () => {
  // v0.2 con vehicle.yaml etiquetado @0.1: E-SCHEMA accionable en schema.
  const mixedV02 = replaceOnce(
    cleanV02(),
    "vehicle.yaml",
    "schema: garage-twin/vehicle@0.2",
    "schema: garage-twin/vehicle@0.1",
  );
  const r1 = compile(mixedV02);
  const e1 = expectError(r1, "E-SCHEMA", "el pack usa el contrato 0.2");
  assert.equal(e1.file, "vehicle.yaml");
  assert.equal(e1.path, "#/schema");

  // v0.1 con pack.yaml etiquetado @0.2: los documentos @0.1 dejan de ser válidos.
  const mixedV01 = replaceOnce(
    loadFixtureFiles(),
    "pack.yaml",
    "schema: garage-twin/vehicle-pack@0.1",
    "schema: garage-twin/vehicle-pack@0.2",
  );
  const r2 = compile(mixedV01);
  expectError(r2, "E-SCHEMA", "el pack usa el contrato 0.2");
  const filesWithSchemaError = new Set(errorsOf(r2).filter((i) => i.code === "E-SCHEMA").map((i) => i.file));
  assert.deepEqual(Array.from(filesWithSchemaError).sort(), ["sources.yaml", "states.yaml", "vehicle.yaml"]);

  // v0.2 con states.yaml @0.1: E-SCHEMA en states.yaml.
  const mixedStates = replaceOnce(cleanV02(), "states.yaml", "schema: garage-twin/states@0.2", "schema: garage-twin/states@0.1");
  const e3 = expectError(compile(mixedStates), "E-SCHEMA", "el pack usa el contrato 0.2");
  assert.equal(e3.file, "states.yaml");
});

test("E-SAFETY-GATE v0.2: la desactivación exige lower_vehicle, EPI, support_points y precondición (también en draft)", () => {
  // (a) acción distinta de lower_vehicle.
  const wrongAction = replaceOnce(
    cleanV02(),
    "procedures/example-support.yaml",
    "    action_type: lower_vehicle\n",
    "    action_type: inspect\n",
  );
  const eA = expectError(compile(wrongAction), "E-SAFETY-GATE", "exige action_type: lower_vehicle (bajada/retirada de soportes); se encontró 'inspect'");
  assert.equal(eA.file, "procedures/example-support.yaml");
  assert.ok(eA.hint !== undefined && eA.hint.includes("lower_vehicle"));

  // (b) corrección P1-01 (ADR-0012 §4.1, opción A): un procedimiento validated pero no executable
  // (y, en general, draft/no ejecutable) puede declarar la activación y la desactivación protegidas;
  // el compilador valida todos los requisitos de seguridad y validated+executable: true se exige en
  // la ejecución en sim-core (defensa en profundidad y rechazo de sesión draft) y en la promoción.
  const notExecutable = replaceOnce(
    cleanV02(),
    "pack.yaml",
    "    executable: true\n    risk: high\n    document: \"procedures/example-support.yaml\"",
    "    executable: false\n    risk: high\n    document: \"procedures/example-support.yaml\"",
  );
  const rB = compile(notExecutable);
  expectClean(rB);
  assert.equal(rB.bundle?.procedures[0]?.status, "validated");
  assert.equal(rB.bundle?.manifest.procedures[0]?.executable, false);

  // (c) sin check tool_required de herramienta con safety_equipment: true.
  const noSafetyTool = replaceOnce(
    cleanV02(),
    "procedures/example-support.yaml",
    "    effects:\n      - state: vehicle.supported_on_jack_stands\n        value: false\n    checks:\n      - type: tool_required\n        tool: tool.example_stand\n      - type: safety_gate\n        rule: \"example.parking_brake_set == true\"\n",
    "    effects:\n      - state: vehicle.supported_on_jack_stands\n        value: false\n    checks:\n      - type: safety_gate\n        rule: \"example.parking_brake_set == true\"\n",
  );
  expectError(compile(noSafetyTool), "E-SAFETY-GATE", "desactivación del estado protegido (vehicle.supported_on_jack_stands) sin check tool_required de una herramienta con safety_equipment: true");

  // (d) sin parameters.support_points en el namespace reservado.
  const noSupport = replaceOnce(
    cleanV02(),
    "procedures/example-support.yaml",
    "    tool: tool.example_stand\n    parameters:\n      support_points: \"@spec(lift.support_points.front)\"\n    preconditions:\n      - vehicle.supported_on_jack_stands\n",
    "    tool: tool.example_stand\n    parameters: {}\n    preconditions:\n      - vehicle.supported_on_jack_stands\n",
  );
  expectError(compile(noSupport), "E-SAFETY-GATE", "desactivación del estado protegido (vehicle.supported_on_jack_stands) sin parameters.support_points en el namespace reservado lift.support_points.*");

  // (e) support_points distinto del de la activación vigente.
  const mismatchSupport = replaceOnce(
    cleanV02(),
    "procedures/example-support.yaml",
    "    tool: tool.example_stand\n    parameters:\n      support_points: \"@spec(lift.support_points.front)\"\n    preconditions:\n      - vehicle.supported_on_jack_stands\n",
    "    tool: tool.example_stand\n    parameters:\n      support_points: \"@spec(lift.support_points.rear)\"\n    preconditions:\n      - vehicle.supported_on_jack_stands\n",
  );
  const rE = compile(mismatchSupport);
  expectError(rE, "E-SAFETY-GATE", "debe coincidir con el de la activación vigente ('@spec(lift.support_points.front)')");
  expectError(rE, "E-REF", "spec inexistente 'lift.support_points.rear'");

  // (f) sin la precondición del propio estado protegido.
  const noPre = replaceOnce(
    cleanV02(),
    "procedures/example-support.yaml",
    "    preconditions:\n      - vehicle.supported_on_jack_stands\n      - example.parking_brake_set\n    effects:\n      - state: vehicle.supported_on_jack_stands\n        value: false\n",
    "    preconditions:\n      - example.parking_brake_set\n    effects:\n      - state: vehicle.supported_on_jack_stands\n        value: false\n",
  );
  expectError(compile(noPre), "E-SAFETY-GATE", "la desactivación del estado protegido 'vehicle.supported_on_jack_stands' exige la precondición 'vehicle.supported_on_jack_stands'");
});

test("E-SAFETY-GATE v0.2: modelo de fases (activación, trabajo con soporte, bajada y gate posterior)", () => {
  // (a) paso con el estado protegido activo sin la precondición.
  const missingPre = replaceOnce(
    cleanV02(),
    "procedures/example-support.yaml",
    "    preconditions:\n      - vehicle.supported_on_jack_stands\n      - example.drain_plug.torqued\n    effects:\n      - example.fluid_filled\n",
    "    preconditions:\n      - example.drain_plug.torqued\n    effects:\n      - example.fluid_filled\n",
  );
  expectError(compile(missingPre), "E-SAFETY-GATE", "mientras el estado protegido 'vehicle.supported_on_jack_stands' está activo falta la precondición 'vehicle.supported_on_jack_stands'");

  // (b) precondición del estado protegido antes de activarlo.
  const preWhileInactive = replaceOnce(
    cleanV02(),
    "procedures/example-support.yaml",
    "    preconditions:\n      - example.parking_brake_set\n    effects:\n      - state: vehicle.supported_on_jack_stands\n        value: true\n",
    "    preconditions:\n      - example.parking_brake_set\n      - vehicle.supported_on_jack_stands\n    effects:\n      - state: vehicle.supported_on_jack_stands\n        value: true\n",
  );
  expectError(compile(preWhileInactive), "E-SAFETY-GATE", "la precondición del estado protegido 'vehicle.supported_on_jack_stands' solo puede exigirse mientras está activo");

  // (c) gate negativo mientras el estado protegido está activo.
  const negativeWhileActive = replaceOnce(
    cleanV02(),
    "procedures/example-support.yaml",
    "    checks:\n      - type: safety_gate\n        rule: \"vehicle.supported_on_jack_stands == true\"\n    hints:\n      - \"Trabaja siempre con el vehículo apoyado sobre soportes de gato de ejemplo.\"\n",
    "    checks:\n      - type: safety_gate\n        rule: \"vehicle.supported_on_jack_stands == false\"\n    hints:\n      - \"Trabaja siempre con el vehículo apoyado sobre soportes de gato de ejemplo.\"\n",
  );
  expectError(compile(negativeWhileActive), "E-SAFETY-GATE", "gate que exige 'vehicle.supported_on_jack_stands == false' mientras el estado protegido está activo (contradictorio)");

  // (d) paso posterior a la bajada sin gate negativo efectivo.
  const postWithoutGate = replaceOnce(
    cleanV02(),
    "procedures/example-support.yaml",
    "    preconditions:\n      - example.drain_plug.torqued\n      - example.fluid_filled\n    effects:\n      - example.leak_checked\n    checks:\n      - type: safety_gate\n        rule: \"vehicle.supported_on_jack_stands == false\"\n",
    "    preconditions:\n      - example.drain_plug.torqued\n      - example.fluid_filled\n    effects:\n      - example.leak_checked\n    checks:\n      - type: safety_gate\n        rule: \"example.parking_brake_set == true\"\n",
  );
  expectError(compile(postWithoutGate), "E-SAFETY-GATE", "paso posterior a la bajada/retirada (estado protegido 'vehicle.supported_on_jack_stands' inactivo) sin gate ejecutable que exija 'vehicle.supported_on_jack_stands == false'");

  // (e) desactivar cuando no está activo (segunda desactivación).
  const doubleDeactivate = replaceOnce(
    cleanV02(),
    "procedures/example-support.yaml",
    "    effects:\n      - example.leak_checked\n    checks:\n",
    "    effects:\n      - example.leak_checked\n      - state: vehicle.supported_on_jack_stands\n        value: false\n    checks:\n",
  );
  expectError(compile(doubleDeactivate), "E-SAFETY-GATE", "desactiva el estado protegido 'vehicle.supported_on_jack_stands' cuando no está activo");

  // (f) reactivar cuando ya está activo (sin bajada previa).
  const doubleActivate = replaceOnce(
    cleanV02(),
    "procedures/example-support.yaml",
    "    preconditions:\n      - vehicle.supported_on_jack_stands\n      - example.parking_brake_set\n    effects:\n      - state: vehicle.supported_on_jack_stands\n        value: false\n",
    "    preconditions:\n      - vehicle.supported_on_jack_stands\n      - example.parking_brake_set\n    effects:\n      - state: vehicle.supported_on_jack_stands\n        value: true\n",
  );
  expectError(compile(doubleActivate), "E-SAFETY-GATE", "activa el estado protegido 'vehicle.supported_on_jack_stands' cuando ya está activo; falta la bajada/retirada que lo desactive antes de reactivarlo");
});

test("E-SAFETY-GATE v0.2: start_engine exige gate «vehículo en el suelo» y prohíbe el estado protegido", () => {
  // (a) sin gate negativo.
  const noGate = replaceOnce(
    cleanV02(),
    "procedures/example-support.yaml",
    "    checks:\n      - type: safety_gate\n        rule: \"vehicle.supported_on_jack_stands == false\"\n      - type: safety_gate\n        rule: \"example.parking_brake_set == true\"\n    hints:\n      - \"Nunca arranques el motor con el vehículo sobre soportes de gato.\"\n",
    "    checks:\n      - type: safety_gate\n        rule: \"example.parking_brake_set == true\"\n    hints:\n      - \"Nunca arranques el motor con el vehículo sobre soportes de gato.\"\n",
  );
  const eA = expectError(compile(noGate), "E-SAFETY-GATE", "paso start_engine 'example.step.start_engine': falta el gate ejecutable «vehículo en el suelo» que exija 'vehicle.supported_on_jack_stands == false'");
  assert.ok(eA.file === "procedures/example-support.yaml");

  // (b) gate positivo en un arranque.
  const positiveGate = replaceOnce(
    cleanV02(),
    "procedures/example-support.yaml",
    "    checks:\n      - type: safety_gate\n        rule: \"vehicle.supported_on_jack_stands == false\"\n      - type: safety_gate\n        rule: \"example.parking_brake_set == true\"\n",
    "    checks:\n      - type: safety_gate\n        rule: \"vehicle.supported_on_jack_stands == true\"\n      - type: safety_gate\n        rule: \"example.parking_brake_set == true\"\n",
  );
  expectError(compile(positiveGate), "E-SAFETY-GATE", "prohibido exigir 'vehicle.supported_on_jack_stands == true' en un arranque");

  // (c) precondición del estado protegido en un arranque.
  const protectedPre = replaceOnce(
    cleanV02(),
    "procedures/example-support.yaml",
    "    preconditions:\n      - example.drain_plug.torqued\n      - example.fluid_filled\n    effects: []\n",
    "    preconditions:\n      - example.drain_plug.torqued\n      - example.fluid_filled\n      - vehicle.supported_on_jack_stands\n    effects: []\n",
  );
  expectError(compile(protectedPre), "E-SAFETY-GATE", "no puede exigir la precondición del estado protegido 'vehicle.supported_on_jack_stands' (prohibido arrancar con el vehículo sobre soportes de gato)");

  // (d) estado protegido no declarado: el gate de arranque no puede existir.
  const undeclared = replaceOnce(
    cleanV02(),
    "states.yaml",
    "  - id: vehicle.supported_on_jack_stands\n    type: boolean\n    initial: false\n    protected: true\n    description: \"Estado protegido de ejemplo: el vehículo está apoyado sobre soportes de gato en los puntos de apoyo verificados.\"\n    source_refs: [S-002]\n",
    "",
  );
  const rD = compile(undeclared);
  expectError(rD, "E-SAFETY-GATE", "falta el gate ejecutable «vehículo en el suelo» sobre 'vehicle.supported_on_jack_stands' (estado no declarado en states.yaml)");
  expectError(rD, "E-STATE-UNDECLARED", "vehicle.supported_on_jack_stands");
});

test("v0.2 permite terminar con el vehículo apoyado (sin bajada), aunque start_engine seguiría exigiendo el suelo", () => {
  let files = cleanV02();
  const text = files["procedures/example-support.yaml"] ?? "";
  const lowerStart = text.indexOf("  - id: example.step.lower_vehicle\n");
  const inspectStart = text.indexOf("  - id: example.step.inspect_leak\n");
  assert.ok(lowerStart !== -1 && inspectStart !== -1 && lowerStart < inspectStart);
  let trimmed = text.slice(0, lowerStart) + text.slice(inspectStart);
  trimmed = replaceOnce(
    { "procedures/example-support.yaml": trimmed },
    "procedures/example-support.yaml",
    "    preconditions:\n      - example.drain_plug.torqued\n      - example.fluid_filled\n    effects:\n      - example.leak_checked\n    checks:\n      - type: safety_gate\n        rule: \"vehicle.supported_on_jack_stands == false\"\n",
    "    preconditions:\n      - vehicle.supported_on_jack_stands\n      - example.drain_plug.torqued\n      - example.fluid_filled\n    effects:\n      - example.leak_checked\n    checks:\n      - type: safety_gate\n        rule: \"vehicle.supported_on_jack_stands == true\"\n",
  )["procedures/example-support.yaml"];
  assert.ok(trimmed !== undefined);
  trimmed = replaceOnce(
    { "procedures/example-support.yaml": trimmed },
    "procedures/example-support.yaml",
    "  - type: safety_gate\n    rule: \"vehicle.supported_on_jack_stands == false\"\n  - type: measurement",
    "  - type: safety_gate\n    rule: \"vehicle.supported_on_jack_stands == true\"\n  - type: measurement",
  )["procedures/example-support.yaml"];
  files = { ...files, "procedures/example-support.yaml": trimmed ?? "" };
  const result = compile(files);
  expectClean(result);
  assert.equal(result.report.counts.steps, 7);
  const index = JSON.parse(result.files["search.index.json"] ?? "null") as { entries: unknown[] };
  assert.equal(index.entries.length, 17);
});

test("extremo a extremo v0.2: bundle compilado + replay determinista con lower_vehicle y start_engine", () => {
  const result = compile(cleanV02());
  expectClean(result);
  const bundle = result.bundle;
  assert.ok(bundle !== null);
  if (bundle === null) throw new Error("se esperaba bundle v0.2");
  const profile = {
    status: "complete",
    year: 2030,
    first_registration: null,
    market: "Mercado Ejemplo",
    trim: null,
    transmission: "6AT",
    engine_code: "EX20",
    mileage_km: null,
    modifications: [],
    tire_size: null,
    wheel_size: null,
    owner_manual_edition: null,
    maintenance_history_available: null,
    obd_adapter: null,
    notes: "Unidad de ejemplo para replay v0.2.",
  };
  const refSupport = "@spec(lift.support_points.front)";
  const refTorque = "@spec(example.axle.torque)";
  const refVolume = "@spec(example.case.volume)";
  const refGrade = "@spec(example.fluid.grade)";
  const refQuality = "@spec(example.fluid.quality)";
  const actions = [
    { type: "start_session" },
    { type: "place_tool", target: "example.support_points", tool: "tool.example_stand", parameters: { support_points: refSupport } },
    { type: "drain", target: "example.drain_plug", tool: "tool.example_wrench", parameters: { volume: refVolume } },
    { type: "lubricate", target: "example.drain_plug", parameters: { grade: refGrade } },
    { type: "install", target: "example.drain_plug", tool: "tool.example_wrench", parameters: { threads: 4 } },
    {
      type: "torque",
      target: "example.drain_plug",
      tool: "tool.example_torque_wrench",
      parameters: { torque: refTorque },
      measurement: { value: 25, unit: "N*m" },
    },
    {
      type: "fill",
      target: "example.fill_port",
      parameters: { volume: refVolume, grade: refGrade, quality: refQuality },
    },
    { type: "lower_vehicle", target: "example.support_points", tool: "tool.example_stand", parameters: { support_points: refSupport } },
    { type: "start_engine", target: "example.engine", parameters: {} },
    { type: "inspect", target: "example.drain_plug", parameters: {} },
  ];
  const request = {
    procedure_id: "example.support_service",
    mode: "learn" as const,
    unit_profile_snapshot: profile,
    actions,
  };
  const r1 = replay(bundle, request);
  const r2 = replay(compile(cleanV02()).bundle as unknown as typeof bundle, request);
  assert.deepEqual(r1, r2);
  assert.equal(r1.ok, true);
  assert.equal(r1.rejection, null);
  assert.equal(r1.pack.schema_version, "0.2");
  assert.match(r1.digest, /^[0-9a-f]{64}$/);
  const final = r1.final_state;
  assert.ok(final !== null);
  if (final === null) throw new Error("se esperaba estado final");
  assert.equal(final.status, "completed");
  assert.equal(final.session.schema_version, "0.2");
  assert.equal(final.domainStates["vehicle.supported_on_jack_stands"], false);
  assert.equal(final.domainStates["example.leak_checked"], true);
  assert.equal(final.measurements.length, 1);
  assert.equal(final.measurements[0]?.status, "within_tolerance");
  assert.deepEqual(final.finalChecks.map((c) => c.status), ["passed", "passed", "passed", "passed"]);
  assert.equal(final.finalChecks[2]?.detail, "vehicle.supported_on_jack_stands == false es verdadera");
  assert.equal(r1.feedback_log.length, 10);
  const last = r1.feedback_log[9];
  assert.equal(last?.feedback.outcome, "accepted");
  assert.equal(last?.feedback.code, "session_completed");
  assert.deepEqual(last?.progress, {
    status: "completed",
    total_steps: 9,
    done: 9,
    skipped: 0,
    required_remaining: 0,
    current_step_id: null,
  });
  const lowerStepIndex = actions.findIndex((a) => a.type === "lower_vehicle");
  const lowerEvents = r1.feedback_log[lowerStepIndex]?.events ?? [];
  assert.deepEqual(lowerEvents.map((e) => e.type), ["EffectsApplied", "StepCompleted", "StepActivated"]);
  assert.deepEqual(lowerEvents[0]?.payload, {
    step_id: "example.step.lower_vehicle",
    changes: [{ state_id: "vehicle.supported_on_jack_stands", from: true, to: false }],
  });
  const startIndex = actions.findIndex((a) => a.type === "start_engine");
  const startEvents = r1.feedback_log[startIndex]?.events ?? [];
  assert.equal(startEvents.some((e) => e.type === "StepCompleted"), true);
  assert.equal(r1.events.some((e) => e.type === "SessionCompleted"), true);
  assert.ok(r1.report_markdown !== null && r1.report_markdown.includes("Aviso persistente de ejemplo"));

  // La sesión directa (sin replay) produce el mismo estado final determinista.
  const created = createSession(bundle, "example.support_service", "learn", profile);
  assert.equal(isSessionRejection(created), false);
  if (isSessionRejection(created)) throw new Error("sesión rechazada: " + created.code);
  let state = created;
  for (const action of actions) state = applyAction(state, action).nextState;
  assert.equal(state.status, "completed");
  assert.equal(state.domainStates["vehicle.supported_on_jack_stands"], false);
});

test("v0.2 en draft: activación, lower_vehicle y modelo de fases compilan con 0 errores y 0 avisos (corrección P1-01)", () => {
  const result = compile(draftV02());
  expectClean(result);
  assert.equal(result.report.schema_version, "0.2");
  assert.equal(result.bundle?.schema_version, "0.2");
  assert.equal(result.bundle?.status, "draft");
  const proc = result.bundle?.procedures[0];
  assert.ok(proc !== undefined);
  if (proc === undefined) throw new Error("se esperaba procedimiento");
  assert.equal(proc.status, "draft");
  assert.equal(result.bundle?.manifest.procedures[0]?.executable, false);
  assert.equal(result.report.counts.steps, 9);
  assert.deepEqual(proc.steps[0]?.effects, [{ state: "vehicle.supported_on_jack_stands", value: true }]);
  assert.equal(proc.steps[6]?.action_type, "lower_vehicle");
  assert.deepEqual(proc.steps[6]?.effects, [{ state: "vehicle.supported_on_jack_stands", value: false }]);
  assert.deepEqual(proc.final_checks[2], { type: "safety_gate", rule: "vehicle.supported_on_jack_stands == false" });
  // Dos compilaciones del pack draft son idénticas.
  assert.deepEqual(compile(draftV02()).files, result.files);
});

test("v0.2 en draft: el bundle compilado no puede iniciar sesión en sim-core (S-04, defensa en profundidad)", () => {
  const result = compile(draftV02());
  expectClean(result);
  const bundle = result.bundle;
  assert.ok(bundle !== null);
  if (bundle === null) throw new Error("se esperaba bundle v0.2 draft");
  const profile = {
    status: "complete",
    year: 2030,
    first_registration: null,
    market: "Mercado Ejemplo",
    trim: null,
    transmission: "6AT",
    engine_code: "EX20",
    mileage_km: null,
    modifications: [],
    tire_size: null,
    wheel_size: null,
    owner_manual_edition: null,
    maintenance_history_available: null,
    obd_adapter: null,
    notes: "Unidad de ejemplo para el bundle v0.2 en draft.",
  };
  const created = createSession(bundle, "example.support_service", "learn", profile);
  assert.equal(isSessionRejection(created), false);
  if (isSessionRejection(created)) throw new Error("sesión rechazada: " + created.code);
  const started = applyAction(created, { type: "start_session" });
  assert.equal(started.feedback.outcome, "rejected");
  assert.equal(started.feedback.code, "action_not_accepted");
  assert.deepEqual(started.events.map((e) => e.type), ["ActionRejected"]);
  assert.equal(started.nextState.status, "ready");
  assert.equal(started.nextState.steps[0]?.status, "locked");
  assert.equal(started.nextState.domainStates["vehicle.supported_on_jack_stands"], false);
  // El replay del intento de inicio tampoco avanza la sesión.
  const replayed = replay(bundle, {
    procedure_id: "example.support_service",
    mode: "learn",
    unit_profile_snapshot: profile,
    actions: [{ type: "start_session" }],
  });
  assert.equal(replayed.ok, true);
  assert.equal(replayed.final_state?.status, "ready");
  assert.equal(replayed.final_state?.domainStates["vehicle.supported_on_jack_stands"], false);
});

test("v0.2 en draft: los incumplimientos de seguridad siguen siendo errores (E-SAFETY-GATE/E-DUP/E-STATE-TYPE/E-STATE-UNDECLARED/E-SCHEMA)", () => {
  const base = draftV02();
  expectClean(compile(base));

  // (a) E-SAFETY-GATE: desactivación sin check tool_required de herramienta de seguridad.
  const noSafetyTool = replaceOnce(
    base,
    "procedures/example-support.yaml",
    "    effects:\n      - state: vehicle.supported_on_jack_stands\n        value: false\n    checks:\n      - type: tool_required\n        tool: tool.example_stand\n      - type: safety_gate\n        rule: \"example.parking_brake_set == true\"\n",
    "    effects:\n      - state: vehicle.supported_on_jack_stands\n        value: false\n    checks:\n      - type: safety_gate\n        rule: \"example.parking_brake_set == true\"\n",
  );
  expectError(compile(noSafetyTool), "E-SAFETY-GATE", "desactivación del estado protegido (vehicle.supported_on_jack_stands) sin check tool_required de una herramienta con safety_equipment: true");

  // (b) E-SAFETY-GATE: start_engine sin gate «vehículo en el suelo» en draft.
  const noStartGate = replaceOnce(
    base,
    "procedures/example-support.yaml",
    "    checks:\n      - type: safety_gate\n        rule: \"vehicle.supported_on_jack_stands == false\"\n      - type: safety_gate\n        rule: \"example.parking_brake_set == true\"\n",
    "    checks:\n      - type: safety_gate\n        rule: \"example.parking_brake_set == true\"\n",
  );
  expectError(compile(noStartGate), "E-SAFETY-GATE", "falta el gate ejecutable «vehículo en el suelo»");

  // (c) E-SAFETY-GATE: paso posterior a la bajada sin gate negativo efectivo en draft.
  const postWithoutGate = replaceOnce(
    base,
    "procedures/example-support.yaml",
    "    effects:\n      - example.leak_checked\n    checks:\n      - type: safety_gate\n        rule: \"vehicle.supported_on_jack_stands == false\"\n",
    "    effects:\n      - example.leak_checked\n    checks:\n      - type: safety_gate\n        rule: \"example.parking_brake_set == true\"\n",
  );
  expectError(compile(postWithoutGate), "E-SAFETY-GATE", "paso posterior a la bajada/retirada");

  // (d) E-SAFETY-GATE: activación sin support_points en el namespace reservado en draft.
  const noSupport = replaceOnce(
    base,
    "procedures/example-support.yaml",
    "    tool: tool.example_stand\n    parameters:\n      support_points: \"@spec(lift.support_points.front)\"\n    preconditions:\n      - example.parking_brake_set\n    effects:\n      - state: vehicle.supported_on_jack_stands\n        value: true\n",
    "    tool: tool.example_stand\n    parameters: {}\n    preconditions:\n      - example.parking_brake_set\n    effects:\n      - state: vehicle.supported_on_jack_stands\n        value: true\n",
  );
  expectError(compile(noSupport), "E-SAFETY-GATE", "efecto sobre estado protegido (vehicle.supported_on_jack_stands) sin parameters.support_points en el namespace reservado lift.support_points.*");

  // (e) E-DUP: estado duplicado en effects del mismo paso.
  const duplicate = replaceOnce(
    base,
    "procedures/example-support.yaml",
    "    effects:\n      - example.fluid_drained\n",
    "    effects:\n      - example.fluid_drained\n      - state: example.fluid_drained\n        value: true\n",
  );
  expectError(compile(duplicate), "E-DUP", "estado duplicado en effects ('example.fluid_drained')");

  // (f) E-STATE-TYPE: efecto objeto con propiedad extra (forma inválida).
  const extraProp = replaceOnce(
    base,
    "procedures/example-support.yaml",
    "    effects:\n      - state: vehicle.supported_on_jack_stands\n        value: true\n",
    "    effects:\n      - state: vehicle.supported_on_jack_stands\n        value: true\n        extra: 1\n",
  );
  const eF = expectError(compile(extraProp), "E-STATE-TYPE");
  assert.equal(eF.file, "procedures/example-support.yaml");

  // (g) E-STATE-UNDECLARED: regla safety_gate sobre un estado no declarado.
  const undeclared = replaceOnce(
    base,
    "procedures/example-support.yaml",
    "      - type: safety_gate\n        rule: \"example.parking_brake_set == true\"\n    hints:\n      - \"Nunca arranques el motor con el vehículo sobre soportes de gato.\"\n",
    "      - type: safety_gate\n        rule: \"example.ghost_state == true\"\n    hints:\n      - \"Nunca arranques el motor con el vehículo sobre soportes de gato.\"\n",
  );
  expectError(compile(undeclared), "E-STATE-UNDECLARED", "example.ghost_state");

  // (h) E-SCHEMA: etiqueta de contrato divergente en states.yaml.
  const mixedTag = replaceOnce(base, "states.yaml", "schema: garage-twin/states@0.2", "schema: garage-twin/states@0.1");
  const eH = expectError(compile(mixedTag), "E-SCHEMA", "el pack usa el contrato 0.2");
  assert.equal(eH.file, "states.yaml");
});
