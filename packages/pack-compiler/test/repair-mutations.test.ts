// Mutaciones de los packs SINTÉTICOS del compilador (fixtures example-pack, namespace example.*).
// Cada caso parte del fixture válido, aplica una única mutación en memoria y comprueba que el
// compilador o el núcleo fallan cerrado con el error esperado y accionable. No se toca ningún pack real.
import { test } from "node:test";
import assert from "node:assert/strict";
import { compilePackFromFiles } from "../src/index.ts";
import type { CompileResult, ValidationIssue } from "../src/index.ts";
import { loadFixtureFiles, replaceOnce } from "./helpers.ts";
import { applyAction, canonicalJson, createSession, isSessionRejection } from "../../sim-core/src/index.ts";
import type { Action, PackBundle, SessionState, Step } from "../../sim-core/src/index.ts";

const PROCEDURE = "example.support_service";
const PROCEDURE_FILE = "procedures/example-support.yaml";

function errorsOf(result: CompileResult): ValidationIssue[] {
  return result.issues.filter((i) => i.severity === "error");
}
function describeErrors(result: CompileResult): string {
  return JSON.stringify(errorsOf(result).map((i) => i.code + " @ " + i.file + i.path + ": " + i.message));
}
function expectFailure(result: CompileResult, code: string): { errors: ValidationIssue[]; found: ValidationIssue } {
  assert.equal(result.ok, false, "el compilador debe rechazar la mutación");
  assert.equal(result.bundle, null, "sin bundle cuando la validación falla");
  assert.deepEqual(result.files, {}, "sin artefactos cuando la validación falla");
  const errors = errorsOf(result);
  const found = errors.find((i) => i.code === code);
  assert.ok(found !== undefined, "se esperaba error " + code + "; observados: " + describeErrors(result));
  return { errors, found: found as ValidationIssue };
}
function hasError(result: CompileResult, code: string, includes: string[]): boolean {
  return errorsOf(result).some((i) => i.code === code && includes.every((text) => i.message.includes(text)));
}
function actionFor(step: Step): Action {
  return { type: step.action_type, target: step.target, tool: typeof step.tool === "string" && step.tool.length > 0 ? step.tool : null, parameters: { ...(step.parameters ?? {}) } };
}
function startedEngineRun(bundle: PackBundle): { state: SessionState; steps: Step[] } {
  const steps = bundle.procedures[0]?.steps ?? [];
  const created = createSession(bundle, PROCEDURE, "learn", bundle.unit_profile);
  if (isSessionRejection(created)) throw new Error("createSession rechazado: " + created.code + " — " + created.detail);
  const started = applyAction(created, { type: "start_session" });
  assert.equal(started.feedback.outcome, "accepted", "start_session del fixture compilado: " + started.feedback.message);
  return { state: started.nextState, steps };
}
// Ejecuta los pasos previos al paso indicado; "skip_step" omite los pasos opcionales.
function advanceTo(bundle: PackBundle, targetId: string): { state: SessionState; steps: Step[]; targetIndex: number } {
  const run = startedEngineRun(bundle);
  const steps = run.steps;
  const targetIndex = steps.findIndex((s) => s.id === targetId);
  assert.notEqual(targetIndex, -1, "el fixture debe declarar el paso " + targetId);
  let state = run.state;
  for (let i = 0; i < targetIndex; i++) {
    const step = steps[i] as Step;
    const r = applyAction(state, step.optional === true ? { type: "skip_step" } : actionFor(step));
    assert.equal(r.feedback.outcome, "accepted", "paso previo " + step.id + ": " + r.feedback.message);
    state = r.nextState;
  }
  assert.equal(state.steps[targetIndex]?.status, "active");
  return { state, steps, targetIndex };
}

test("E-REF: spec referenciada inexistente en parameters y spec eliminada del catálogo (parámetro, medición y final_checks)", () => {
  // (a) Referencia @spec a una spec que no existe en el catálogo del fixture.
  const missingRef = replaceOnce(
    loadFixtureFiles(),
    PROCEDURE_FILE,
    '      torque: "@spec(example.axle.torque)"',
    '      torque: "@spec(example.no.existe)"',
  );
  const r1 = compilePackFromFiles(missingRef);
  const f1 = expectFailure(r1, "E-REF");
  assert.equal(f1.found.file, PROCEDURE_FILE);
  assert.ok(f1.found.message.includes("example.step.torque_plug"));
  assert.ok(f1.found.message.includes("parameters.torque"));
  assert.ok(f1.found.message.includes("spec inexistente 'example.no.existe'"));
  assert.ok(f1.found.path.includes("torque") || f1.found.path.includes("steps"));
  assert.equal(errorsOf(r1).length, 1, "solo el parámetro queda afectado: " + describeErrors(r1));

  // (b) Spec eliminada del catálogo: falla en catálogo, parámetro del paso, check de medición y final_checks.
  const withoutSpec = replaceOnce(
    loadFixtureFiles(),
    "vehicle.yaml",
    [
      "  - id: example.axle.torque",
      '    label: "Par de apriete de ejemplo del tapón de vaciado"',
      "    value: 25",
      '    unit: "N*m"',
      "    tolerance:",
      "      kind: symmetric",
      "      value: 2.5",
      "    status: verified",
      '    origin: "Ejemplo sintético (S-001 §2)"',
      "    conditions:",
      '      year: "2030"',
      '      market: "Mercado Ejemplo"',
      '      transmission: "6AT"',
      '      engine: "EX20"',
      "      applies_to_unit: true",
      "    source_refs: [S-001]",
      "",
    ].join("\n"),
    "",
  );
  const r2 = compilePackFromFiles(withoutSpec);
  const f2 = expectFailure(r2, "E-REF");
  assert.ok(f2.found.file === "parts/example.yaml" || f2.found.file === PROCEDURE_FILE, "archivo del E-REF: " + f2.found.file);
  assert.equal(errorsOf(r2).some((i) => i.code === "E-REF" && i.file === PROCEDURE_FILE), true, describeErrors(r2));
  assert.equal(
    errorsOf(r2).some((i) => i.code === "E-REF" && i.file === "parts/example.yaml" && i.message.includes("pieza 'example.drain_plug'") && i.message.includes("referencia una spec inexistente: 'example.axle.torque'")),
    true,
    describeErrors(r2),
  );
  assert.equal(hasError(r2, "E-REF", ["example.step.torque_plug", "parameters.torque", "spec inexistente 'example.axle.torque'"]), true, describeErrors(r2));
  assert.equal(hasError(r2, "E-REF", ["example.step.torque_plug", "check measurement", "spec inexistente 'example.axle.torque'"]), true, describeErrors(r2));
  assert.equal(hasError(r2, "E-REF", ["final_checks", "check measurement", "spec inexistente 'example.axle.torque'"]), true, describeErrors(r2));
  assert.equal(errorsOf(r2).every((i) => i.code === "E-REF"), true, describeErrors(r2));
});

test("E-SPEC-UNVERIFIED: spec existente degradada a unverified falla en parameters, check de medición y final_checks", () => {
  const unverified = replaceOnce(
    loadFixtureFiles(),
    "vehicle.yaml",
    "      kind: symmetric\n      value: 2.5\n    status: verified",
    "      kind: symmetric\n      value: 2.5\n    status: unverified",
  );
  const result = compilePackFromFiles(unverified);
  const failure = expectFailure(result, "E-SPEC-UNVERIFIED");
  assert.equal(failure.found.file, PROCEDURE_FILE);
  assert.ok(failure.found.message.includes("example.axle.torque"));
  assert.ok(failure.found.message.includes("no está verified (status: unverified)"));
  assert.equal(errorsOf(result).length, 3, "parámetro + check del paso + final_checks: " + describeErrors(result));
  assert.equal(hasError(result, "E-SPEC-UNVERIFIED", ["example.step.torque_plug", "parameters.torque"]), true, describeErrors(result));
  assert.equal(hasError(result, "E-SPEC-UNVERIFIED", ["example.step.torque_plug", "check measurement"]), true, describeErrors(result));
  assert.equal(hasError(result, "E-SPEC-UNVERIFIED", ["final_checks", "check measurement"]), true, describeErrors(result));
});

test("E-STATE-UNDECLARED: un efecto sobre un estado inexistente se rechaza con archivo, paso y estado fantasma", () => {
  const ghost = replaceOnce(
    loadFixtureFiles(),
    PROCEDURE_FILE,
    "    effects:\n      - example.fluid_drained\n",
    "    effects:\n      - example.estado_fantasma\n",
  );
  const result = compilePackFromFiles(ghost);
  const failure = expectFailure(result, "E-STATE-UNDECLARED");
  assert.equal(failure.found.file, PROCEDURE_FILE);
  assert.ok(failure.found.message.includes("estado no declarado en states.yaml: 'example.estado_fantasma'"));
  assert.ok(failure.found.message.includes("example.step.drain_fluid"));
  assert.ok(failure.found.message.includes("(effects)"));
  assert.ok(failure.found.hint !== undefined && failure.found.hint.length > 0);
});

test("E-SAFETY-GATE: paso posterior a la colocación de soportes sin la precondición de soporte", () => {
  const noSupportPrecondition = replaceOnce(
    loadFixtureFiles(),
    PROCEDURE_FILE,
    "    preconditions:\n      - vehicle.supported_on_jack_stands\n      - example.drain_plug.installed\n    effects:\n      - example.drain_plug.torqued",
    "    preconditions: []\n    effects:\n      - example.drain_plug.torqued",
  );
  const result = compilePackFromFiles(noSupportPrecondition);
  const failure = expectFailure(result, "E-SAFETY-GATE");
  assert.equal(failure.found.file, PROCEDURE_FILE);
  assert.ok(failure.found.message.includes("example.step.torque_plug"));
  assert.ok(failure.found.message.includes("posterior a la colocación de soportes sin la precondición 'vehicle.supported_on_jack_stands'"));
});

test("E-SAFETY-GATE: el paso que activa el estado protegido sin check tool_required de EPI se rechaza", () => {
  const noPpeCheck = replaceOnce(
    loadFixtureFiles(),
    PROCEDURE_FILE,
    [
      "      - type: tool_required",
      "        tool: tool.example_stand",
      "      - type: safety_gate",
      '        rule: "example.parking_brake_set == true"',
      "    hints:",
      '      - "Usa siempre',
    ].join("\n"),
    [
      "      - type: safety_gate",
      '        rule: "example.parking_brake_set == true"',
      "    hints:",
      '      - "Usa siempre',
    ].join("\n"),
  );
  const result = compilePackFromFiles(noPpeCheck);
  const failure = expectFailure(result, "E-SAFETY-GATE");
  assert.equal(failure.found.file, PROCEDURE_FILE);
  assert.ok(failure.found.message.includes("example.step.secure_vehicle"));
  assert.ok(failure.found.message.includes("vehicle.supported_on_jack_stands"));
  assert.ok(failure.found.message.includes("sin check tool_required"));
});

test("limitación declarada + fail-closed del núcleo: paso sin herramienta declarada (el compilador lo admite; el motor rechaza introducir una herramienta no declarada)", () => {
  // El fixture de ejemplo no exige tool en pasos sin EPI: quitar la declaración tool del paso de par
  // compila sin errores. El núcleo sigue fallando cerrado: la acción que introduce una herramienta
  // que el paso no declara se rechaza con tool_mismatch y sin efectos; la acción derivada del paso
  // (sin herramienta) completa con medición válida.
  const noTool = replaceOnce(
    loadFixtureFiles(),
    PROCEDURE_FILE,
    "    action_type: torque\n    target: example.drain_plug\n    tool: tool.example_torque_wrench\n    parameters:",
    "    action_type: torque\n    target: example.drain_plug\n    parameters:",
  );
  const compiled = compilePackFromFiles(noTool);
  assert.equal(compiled.ok, true, "el compilador no exige tool en este paso: " + describeErrors(compiled));
  assert.deepEqual(errorsOf(compiled), []);
  assert.ok(compiled.bundle !== null);
  if (compiled.bundle === null) throw new Error("sin bundle");
  const bundle = compiled.bundle as unknown as PackBundle;

  const { state, steps, targetIndex } = advanceTo(bundle, "example.step.torque_plug");
  const torqueStep = steps[targetIndex] as Step;
  assert.equal(torqueStep.tool ?? null, null, "la copia sin tool no declara herramienta en el paso");
  assert.equal((torqueStep.checks ?? []).some((c) => c.type === "tool_required"), false, "el fixture tampoco declara check tool_required en este paso");
  const spec = bundle.specs.find((s) => s.id === "example.axle.torque");
  assert.ok(spec !== undefined && typeof spec.value === "number", "la spec de par del fixture debe ser numérica");
  if (spec === undefined || typeof spec.value !== "number") throw new Error("spec de par ausente");

  const before = canonicalJson(state);
  const withTool: Action = {
    ...actionFor(torqueStep),
    tool: "tool.example_torque_wrench",
    measurement: { value: spec.value, unit: spec.unit },
  };
  const rejected = applyAction(state, withTool);
  assert.equal(rejected.feedback.outcome, "rejected");
  assert.equal(rejected.feedback.code, "tool_mismatch");
  assert.deepEqual(rejected.events.map((e) => e.type), ["ActionRejected", "StepFailed"]);
  assert.equal(rejected.nextState.steps[targetIndex]?.status, "failed");
  assert.equal(rejected.nextState.domainStates["example.drain_plug.torqued"], false);
  assert.equal(rejected.nextState.measurements.length, 0);
  assert.equal(rejected.events.some((e) => e.type === "EffectsApplied"), false);
  assert.equal(canonicalJson(state), before, "el estado previo no se muta");

  const accepted = applyAction(rejected.nextState, { ...actionFor(torqueStep), measurement: { value: spec.value, unit: spec.unit } });
  assert.equal(accepted.feedback.outcome, "accepted", accepted.feedback.message);
  assert.equal(accepted.nextState.steps[targetIndex]?.status, "done");
  assert.equal(accepted.nextState.measurements[0]?.status, "within_tolerance");
  assert.equal(accepted.nextState.domainStates["example.drain_plug.torqued"], true);
});

test("limitación declarada + fail-closed del núcleo: valor nominal fuera de su propia tolerancia (el compilador lo admite; el motor rechaza medir el nominal y acepta solo dentro de rango)", () => {
  // El compilador valida la forma de la tolerancia pero no que el valor nominal caiga dentro de ella.
  // El núcleo compara siempre la MEDICIÓN contra la tolerancia: medir el valor nominal queda fuera de
  // rango (out_of_tolerance) y no aplica efectos; una lectura en el límite superior sí se acepta.
  const rangeTolerance = replaceOnce(
    loadFixtureFiles(),
    "vehicle.yaml",
    '    value: 25\n    unit: "N*m"\n    tolerance:\n      kind: symmetric\n      value: 2.5',
    '    value: 25\n    unit: "N*m"\n    tolerance:\n      kind: range\n      min: 24\n      max: 24.5',
  );
  const nominalOut = replaceOnce(rangeTolerance, "vehicle.yaml", 'value: 25\n    unit: "N*m"', 'value: 25.75\n    unit: "N*m"');
  const compiled = compilePackFromFiles(nominalOut);
  assert.equal(compiled.ok, true, "el compilador no rechaza el nominal fuera de tolerancia: " + describeErrors(compiled));
  assert.deepEqual(errorsOf(compiled), []);
  assert.ok(compiled.bundle !== null);
  if (compiled.bundle === null) throw new Error("sin bundle");
  const bundle = compiled.bundle as unknown as PackBundle;

  const spec = bundle.specs.find((s) => s.id === "example.axle.torque");
  assert.ok(spec !== undefined);
  if (spec === undefined) throw new Error("spec de par ausente");
  assert.equal(spec.value, 25.75);
  assert.deepEqual(spec.tolerance, { kind: "range", min: 24, max: 24.5 });
  const tolerance = spec.tolerance;
  assert.ok(tolerance !== undefined && tolerance.kind === "range");
  if (tolerance === undefined || tolerance.kind !== "range") throw new Error("tolerancia de rango ausente");

  const { state, steps, targetIndex } = advanceTo(bundle, "example.step.torque_plug");
  const torqueStep = steps[targetIndex] as Step;
  const before = canonicalJson(state);
  const nominal = applyAction(state, { ...actionFor(torqueStep), measurement: { value: spec.value, unit: spec.unit } });
  assert.equal(nominal.feedback.outcome, "rejected");
  assert.equal(nominal.feedback.code, "out_of_tolerance");
  assert.deepEqual(nominal.events.map((e) => e.type), ["MeasurementRecorded", "ActionRejected", "StepFailed"]);
  const record = nominal.nextState.measurements[0];
  assert.equal(record?.status, "out_of_tolerance");
  assert.equal(record?.value_original, 25.75);
  assert.equal(record?.value_normalized, 25.75);
  assert.equal(record?.unit_normalized, "N*m");
  assert.deepEqual(record?.tolerance, { kind: "range", min: 24, max: 24.5, unit: "N*m" });
  assert.equal(nominal.nextState.steps[targetIndex]?.status, "failed");
  assert.equal(nominal.nextState.domainStates["example.drain_plug.torqued"], false);
  assert.equal(nominal.nextState.status, "in_progress");
  assert.equal(nominal.events.some((e) => e.type === "EffectsApplied"), false);
  assert.equal(canonicalJson(state), before, "el estado previo no se muta");

  // Límite superior inclusivo: se acepta y completa el paso.
  const inside = applyAction(nominal.nextState, { ...actionFor(torqueStep), measurement: { value: tolerance.max, unit: spec.unit } });
  assert.equal(inside.feedback.outcome, "accepted", inside.feedback.message);
  assert.equal(inside.nextState.steps[targetIndex]?.status, "done");
  assert.equal(inside.nextState.measurements.length, 2);
  assert.equal(inside.nextState.measurements[1]?.status, "within_tolerance");
  assert.equal(inside.nextState.measurements[1]?.value_original, tolerance.max);
  assert.equal(inside.nextState.domainStates["example.drain_plug.torqued"], true);

  // Justo por debajo del límite inferior: fuera de tolerancia sin aplicar efectos.
  const below = applyAction(state, { ...actionFor(torqueStep), measurement: { value: tolerance.min - 0.001, unit: spec.unit } });
  assert.equal(below.feedback.outcome, "rejected");
  assert.equal(below.feedback.code, "out_of_tolerance");
  assert.equal(below.nextState.measurements[0]?.status, "out_of_tolerance");
  assert.equal(below.nextState.domainStates["example.drain_plug.torqued"], false);
});
