// Pruebas de validación negativa del compilador: cada regla emite errores accionables.
import { test } from "node:test";
import assert from "node:assert/strict";
import { compilePackFromFiles } from "../src/index.ts";
import type { CompileResult, ValidationIssue } from "../src/index.ts";
import { loadFixtureFiles, replaceOnce, replaceAllText, withoutFile, withFile } from "./helpers.ts";

function compile(files: Record<string, string>, options: { visual3dActive?: boolean } = {}): CompileResult {
  return compilePackFromFiles(files, options);
}
function errorsOf(result: CompileResult): ValidationIssue[] {
  return result.issues.filter((i) => i.severity === "error");
}
function warningsOf(result: CompileResult): ValidationIssue[] {
  return result.issues.filter((i) => i.severity === "warning");
}
function describeErrors(result: CompileResult): string {
  return JSON.stringify(errorsOf(result).map((i) => i.code + " @ " + i.file + i.path + ": " + i.message));
}
function expectError(result: CompileResult, code: string, includes?: string): ValidationIssue {
  const found = errorsOf(result).find(
    (i) => i.code === code && (includes === undefined || i.message.includes(includes)),
  );
  assert.ok(
    found !== undefined,
    "se esperaba error " + code + (includes !== undefined ? " con '" + includes + "'" : "") + "; observados: " + describeErrors(result),
  );
  assert.equal(result.ok, false);
  assert.equal(result.bundle, null);
  assert.deepEqual(result.files, {});
  return found as ValidationIssue;
}

test("el fixture base compila sin errores ni avisos (sanity de las mutaciones)", () => {
  const result = compile(loadFixtureFiles());
  assert.equal(result.ok, true);
  assert.deepEqual(result.issues, []);
});

test("E-REF y E-SOURCE: fuente inexistente, spec verified sin fuentes y fuente no aplicable", () => {
  const unknownSource = replaceOnce(loadFixtureFiles(), "vehicle.yaml", "source_refs: [S-002]", "source_refs: [S-999]");
  const r1 = compile(unknownSource);
  const e1 = expectError(r1, "E-REF", "referencia una fuente no registrada: 'S-999'");
  assert.equal(e1.file, "vehicle.yaml");
  assert.ok(e1.path.includes("source_refs"));

  const noSource = replaceOnce(loadFixtureFiles(), "vehicle.yaml", "source_refs: [S-002]", "source_refs: []");
  const r2 = compile(noSource);
  const e2 = expectError(r2, "E-SOURCE", "spec verified sin source_refs");
  assert.equal(e2.file, "vehicle.yaml");
  assert.ok(e2.path.includes("source_refs"));

  const notApplicable = replaceAllText(loadFixtureFiles(), "sources.yaml", "applies_to_unit: true", "applies_to_unit: false");
  const r3 = compile(notApplicable);
  const e3 = expectError(r3, "E-SOURCE", "no tiene applies_to_unit: true");
  assert.equal(e3.file, "sources.yaml");
  assert.ok(e3.path.includes("applies_to_unit"));
});

test("E-UNIT: unidad fuera de registro, tolerancia min > max y tolerance.unit de dimensión incompatible", () => {
  const unknownUnit = replaceOnce(loadFixtureFiles(), "vehicle.yaml", "unit: L\n", "unit: galones\n");
  const r1 = compile(unknownUnit);
  const e1 = expectError(r1, "E-UNIT");
  assert.equal(e1.file, "vehicle.yaml");
  assert.ok(e1.path.includes("unit"));

  const badRange = replaceOnce(loadFixtureFiles(), "vehicle.yaml", "      min: 4.4\n      max: 4.6\n", "      min: 4.7\n      max: 4.6\n");
  const r2 = compile(badRange);
  const e2 = expectError(r2, "E-UNIT", "min > max");
  assert.ok(e2.message.includes("4.7 > 4.6"));
  assert.equal(e2.file, "vehicle.yaml");

  const badTolUnit = replaceOnce(
    loadFixtureFiles(),
    "vehicle.yaml",
    "      min: 4.4\n      max: 4.6\n",
    "      min: 4.4\n      max: 4.6\n      unit: N*m\n",
  );
  const r3 = compile(badTolUnit);
  const e3 = expectError(r3, "E-UNIT", "dimensión torque incompatible");
  assert.equal(e3.file, "vehicle.yaml");
  assert.ok(e3.message.includes("tolerance.unit"));
});

test("E-DUP: IDs duplicados de spec y de paso", () => {
  const duplicateSpec = withFile(
    loadFixtureFiles(),
    "specs/example-dup.yaml",
    [
      "id: example.axle.torque",
      "label: \"Par duplicado de ejemplo\"",
      "value: 25",
      "unit: \"N*m\"",
      "tolerance:",
      "  kind: symmetric",
      "  value: 2.5",
      "status: verified",
      "origin: \"Duplicado sintético de ejemplo (S-001 §6)\"",
      "conditions:",
      "  year: \"2030\"",
      "  market: \"Mercado Ejemplo\"",
      "  transmission: \"6AT\"",
      "  engine: \"EX20\"",
      "  applies_to_unit: true",
      "source_refs: [S-001]",
      "",
    ].join("\n"),
  );
  const r1 = compile(duplicateSpec);
  const e1 = expectError(r1, "E-DUP", "ID de spec duplicado: 'example.axle.torque'");
  assert.equal(e1.file, "specs/example-dup.yaml");

  const duplicateStep = replaceOnce(
    loadFixtureFiles(),
    "procedures/example-support.yaml",
    "  - id: example.step.inspect_leak\n",
    "  - id: example.step.secure_vehicle\n",
  );
  const r2 = compile(duplicateStep);
  const e2 = expectError(r2, "E-DUP", "ID de paso duplicado: 'example.step.secure_vehicle'");
  assert.equal(e2.file, "procedures/example-support.yaml");
});

test("E-SPEC-UNVERIFIED y E-SPEC-COND: usos en procedimiento ejecutable", () => {
  const unverifiedUsed = replaceOnce(
    loadFixtureFiles(),
    "procedures/example-support.yaml",
    "threads: 4",
    "threads: \"@spec(example.part.pending)\"",
  );
  const r1 = compile(unverifiedUsed);
  const e1 = expectError(r1, "E-SPEC-UNVERIFIED", "no está verified (status: unverified)");
  assert.equal(e1.file, "procedures/example-support.yaml");
  assert.ok(e1.message.includes("example.part.pending"));

  const literalTorque = replaceOnce(
    loadFixtureFiles(),
    "procedures/example-support.yaml",
    "torque: \"@spec(example.axle.torque)\"",
    "torque: 25",
  );
  const r2 = compile(literalTorque);
  const e2 = expectError(r2, "E-SPEC-UNVERIFIED", "valor literal en parameters.torque no permitido");
  assert.ok(e2.message.includes("example.step.torque_plug"));

  const missingTolerance = replaceOnce(
    loadFixtureFiles(),
    "vehicle.yaml",
    "    tolerance:\n      kind: symmetric\n      value: 2.5\n",
    "",
  );
  const r3 = compile(missingTolerance);
  const e3 = expectError(r3, "E-SPEC-UNVERIFIED", "no declara tolerance explícita");
  assert.equal(e3.file, "procedures/example-support.yaml");
  assert.ok(e3.message.includes("example.axle.torque"));

  const notApplicableProfile = replaceOnce(
    loadFixtureFiles(),
    "vehicle.yaml",
    "  market: \"Mercado Ejemplo\"\n  trim: null",
    "  market: \"Otro Mercado\"\n  trim: null",
  );
  const r4 = compile(notApplicableProfile);
  const e4 = expectError(r4, "E-SPEC-COND", "no es aplicable a la unidad de referencia");
  assert.equal(e4.file, "procedures/example-support.yaml");
});

test("perfil de unidad de referencia incompleto: aviso E-UNIT de perfil y error E-UNIT en usos ejecutables", () => {
  const noEngine = replaceOnce(loadFixtureFiles(), "vehicle.yaml", "  engine_code: EX20\n", "  engine_code: null\n");
  const r = compile(noEngine);
  const e = expectError(r, "E-UNIT", "no es aplicable a la unidad de referencia");
  assert.equal(e.file, "procedures/example-support.yaml");
  const warnings = warningsOf(r);
  const profileWarning = warnings.find((w) => w.code === "E-UNIT" && w.message.includes("perfil de unidad de referencia incompleto"));
  assert.ok(profileWarning !== undefined, "se esperaba aviso E-UNIT de perfil: " + JSON.stringify(warnings.map((w) => w.code + ": " + w.message)));
  assert.equal(profileWarning?.file, "vehicle.yaml");
  assert.ok(profileWarning?.path.includes("engine_code"));
  assert.ok(profileWarning?.message.includes("'engine_code'"));
});

test("E-MANIFEST: título divergente y procedimiento executable sin Procedure estructurado", () => {
  const titleMismatch = replaceOnce(
    loadFixtureFiles(),
    "procedures/example-support.yaml",
    "title: \"Servicio de ejemplo con soporte elevado\"",
    "title: \"Servicio de ejemplo con otro título\"",
  );
  const r1 = compile(titleMismatch);
  const e1 = expectError(r1, "E-MANIFEST", "no coincide con pack.yaml");
  assert.equal(e1.file, "procedures/example-support.yaml");
  assert.ok(e1.path.includes("title"));

  const manifestOnly = replaceOnce(
    loadFixtureFiles(),
    "pack.yaml",
    "  - id: example.support_service",
    "  - id: example.support_manifest_only",
  );
  const r2 = compile(manifestOnly);
  const e2 = expectError(r2, "E-MANIFEST", "sin Procedure estructurado");
  assert.equal(e2.file, "pack.yaml");
  assert.ok(e2.message.includes("example.support_manifest_only"));
  expectError(r2, "E-MANIFEST", "sin entrada correspondiente en pack.yaml");
});

test("E-SAFETY-GATE: support_points fuera de namespace, safety_gate sin check, drain sin soporte y EPI ausente", () => {
  const badSupport = replaceOnce(
    loadFixtureFiles(),
    "procedures/example-support.yaml",
    "support_points: \"@spec(lift.support_points.front)\"",
    "support_points: \"@spec(example.axle.torque)\"",
  );
  const r1 = compile(badSupport);
  expectError(r1, "E-SAFETY-GATE");

  const gateWithoutCheck = replaceOnce(
    loadFixtureFiles(),
    "procedures/example-support.yaml",
    "    safety_gate: false\n    optional: true",
    "    safety_gate: true\n    optional: true",
  );
  const r2 = compile(gateWithoutCheck);
  const e2 = expectError(r2, "E-SAFETY-GATE", "safety_gate: true sin ningún check safety_gate ni tool_required");
  assert.ok(e2.message.includes("example.step.lubricate_gasket"));

  const drainWithoutSupport = replaceOnce(
    loadFixtureFiles(),
    "procedures/example-support.yaml",
    "    preconditions:\n      - vehicle.supported_on_jack_stands\n    effects:\n      - example.fluid_drained",
    "    preconditions:\n      - example.fluid_drained\n    effects:\n      - example.fluid_drained",
  );
  const r3 = compile(drainWithoutSupport);
  const e3 = expectError(r3, "E-SAFETY-GATE", "paso bajo el vehículo sin la precondición de soporte 'vehicle.supported_on_jack_stands'");
  assert.ok(e3.message.includes("example.step.drain_fluid"));

  const noPpe = replaceOnce(loadFixtureFiles(), "tools/example.yaml", "safety_equipment: true", "safety_equipment: false");
  const r4 = compile(noPpe);
  const e4 = expectError(r4, "E-SAFETY-GATE", "sin EPI");
  assert.equal(e4.file, "procedures/example-support.yaml");

  const unprotected = replaceOnce(loadFixtureFiles(), "states.yaml", "    protected: true\n", "    protected: false\n");
  const r5 = compile(unprotected);
  const e5 = expectError(r5, "E-STATE-TYPE", "vehicle.supported_on_jack_stands debe declararse con type: boolean, initial: false y protected: true");
  assert.equal(e5.file, "states.yaml");
});

test("E-STATE-TYPE y E-STATE-UNDECLARED: estado inicial no booleano y estado no declarado", () => {
  const badInitial = replaceOnce(
    loadFixtureFiles(),
    "states.yaml",
    "  - id: example.parking_brake_set\n    type: boolean\n    initial: true\n",
    "  - id: example.parking_brake_set\n    type: boolean\n    initial: \"si\"\n",
  );
  const r1 = compile(badInitial);
  const e1 = expectError(r1, "E-STATE-TYPE");
  assert.equal(e1.file, "states.yaml");

  const undeclared = replaceOnce(
    loadFixtureFiles(),
    "procedures/example-support.yaml",
    "    preconditions:\n      - example.parking_brake_set\n    effects:\n      - vehicle.supported_on_jack_stands",
    "    preconditions:\n      - example.estado_fantasma\n    effects:\n      - vehicle.supported_on_jack_stands",
  );
  const r2 = compile(undeclared);
  const e2 = expectError(r2, "E-STATE-UNDECLARED", "estado no declarado en states.yaml: 'example.estado_fantasma'");
  assert.equal(e2.file, "procedures/example-support.yaml");
  assert.ok(e2.hint !== undefined && e2.hint.length > 0);
});

test("E-REF: herramienta inexistente en lista del procedimiento y en check tool_required", () => {
  const ghostTool = replaceOnce(
    loadFixtureFiles(),
    "procedures/example-support.yaml",
    "  - tool.example_torque_wrench\nparts:",
    "  - tool.example_torque_wrench\n  - tool.example_ghost\nparts:",
  );
  const r1 = compile(ghostTool);
  const e1 = expectError(r1, "E-REF", "referencia una herramienta inexistente: 'tool.example_ghost'");
  assert.equal(e1.file, "procedures/example-support.yaml");

  const ghostCheckTool = replaceOnce(
    loadFixtureFiles(),
    "procedures/example-support.yaml",
    "      - type: tool_required\n        tool: tool.example_stand",
    "      - type: tool_required\n        tool: tool.example_inexistente",
  );
  const r2 = compile(ghostCheckTool);
  expectError(r2, "E-REF", "check tool_required referencia una herramienta no declarada: 'tool.example_inexistente'");
});

test("E-VISUAL-2D y E-LICENSE: node_id inexistente, asset ausente, licencia ausente y hash incorrecto", () => {
  const badNode = replaceOnce(
    loadFixtureFiles(),
    "assets/example-support.svg",
    "id=\"example_drain_plug\"",
    "id=\"example_drain_plug_viejo\"",
  );
  const r1 = compile(badNode);
  const e1 = expectError(r1, "E-VISUAL-2D", "node_id 'example_drain_plug' no existe en 'assets/example-support.svg'");
  assert.equal(e1.file, "parts/example.yaml");
  assert.ok(
    errorsOf(r1).some(
      (i) => i.code === "E-VISUAL-2D" && i.file === "procedures/example-support.yaml" && i.message.includes("node_id 'example_drain_plug' no existe"),
    ),
    "se esperaba también E-VISUAL-2D en procedures/example-support.yaml: " + describeErrors(r1),
  );

  const missingAsset = withoutFile(loadFixtureFiles(), "assets/example-support.svg");
  const r2 = compile(missingAsset);
  const e2 = expectError(r2, "E-VISUAL-2D", "asset 2D inexistente 'assets/example-support.svg'");
  assert.ok(e2.hint !== undefined && e2.hint.includes("assets/"));

  const missingLicense = withoutFile(loadFixtureFiles(), "assets/licenses.yaml");
  const r3 = compile(missingLicense);
  const e3 = expectError(r3, "E-LICENSE", "asset sin licencia registrada: 'assets/example-support.svg'");
  assert.equal(e3.file, "assets/licenses.yaml");

  const badHash = replaceOnce(
    loadFixtureFiles(),
    "assets/licenses.yaml",
    "    notes: \"Activo sintético de ejemplo; no representa ningún vehículo real.\"",
    "    sha256: \"" + "0".repeat(64) + "\"\n    notes: \"Activo sintético de ejemplo; no representa ningún vehículo real.\"",
  );
  const r4 = compile(badHash);
  const e4 = expectError(r4, "E-LICENSE", "no coincide con el archivo");
  assert.equal(e4.file, "assets/licenses.yaml");
  assert.ok(e4.path.includes("assets"));
});

test("E-PRIVACY: token con forma de VIN y private_vin_ref no permitido", () => {
  const vinInSources = replaceOnce(
    loadFixtureFiles(),
    "sources.yaml",
    "title: \"Guía de servicio de ejemplo (EX-100)\"",
    "title: \"Guía de servicio de ejemplo (EX-100) TESTVN00000000000\"",
  );
  const r1 = compile(vinInSources);
  const e1 = expectError(r1, "E-PRIVACY", "posible VIN");
  assert.equal(e1.file, "sources.yaml");
  assert.equal(typeof e1.line, "number");

  const privateRef = replaceOnce(loadFixtureFiles(), "vehicle.yaml", "  private_vin_ref: null\n", "  private_vin_ref: \"TESTVN00000000000\"\n");
  const r2 = compile(privateRef);
  expectError(r2, "E-PRIVACY");
  const mapped = errorsOf(r2).find((i) => i.code === "E-PRIVACY" && i.file === "vehicle.yaml" && i.path.includes("private_vin_ref"));
  assert.ok(mapped !== undefined, "se esperaba E-PRIVACY en private_vin_ref: " + describeErrors(r2));
});

test("E-SCHEMA: YAML inválido se reporta como error accionable con línea", () => {
  const duplicateKey = replaceOnce(loadFixtureFiles(), "pack.yaml", "id: example-demo\n", "id: example-demo\nid: otro\n");
  const r = compile(duplicateKey);
  const e = expectError(r, "E-SCHEMA", "YAML no válido");
  assert.equal(e.file, "pack.yaml");
  assert.equal(e.line, 3);
  assert.ok(e.message.includes("clave duplicada 'id'"));
});

test("3D opcional: aviso en modo 2D, error con validación 3D estricta y activo si visual_3d_optional es false", () => {
  const visualBinding2d = [
    "    visual_bindings:",
    "      schematic_2d:",
    "        asset: \"assets/example-support.svg\"",
    "        node_id: \"example_support_points\"",
    "",
  ].join("\n");
  const visualBindingWith3d = [
    "    visual_bindings:",
    "      schematic_2d:",
    "        asset: \"assets/example-support.svg\"",
    "        node_id: \"example_support_points\"",
    "      model_3d:",
    "        asset: \"assets/example.glb\"",
    "        node_id: \"demo_node\"",
    "",
  ].join("\n");
  function withModel3d(files: Record<string, string>): Record<string, string> {
    return replaceOnce(files, "procedures/example-support.yaml", visualBinding2d, visualBindingWith3d);
  }
  const licenseAnchor = "    notes: \"Activo sintético de ejemplo; no representa ningún vehículo real.\"";
  const licenseWithGlb = [
    licenseAnchor,
    "  - asset: \"assets/example.glb\"",
    "    origin: \"Modelo 3D de ejemplo para pruebas del compilador\"",
    "    author: \"Equipo de ejemplo\"",
    "    license: \"CC0-1.0 (ejemplo)\"",
    "    notes: \"Activo 3D sintético de ejemplo.\"",
  ].join("\n");

  // (a) Binding 3D con asset ausente en modo 2D: aviso, no error.
  const r2d = compile(withModel3d(loadFixtureFiles()));
  assert.equal(r2d.ok, true);
  assert.deepEqual(errorsOf(r2d), []);
  const w = warningsOf(r2d);
  assert.equal(w.length, 1);
  assert.equal(w[0]?.code, "E-VISUAL-3D");
  assert.ok(w[0]?.message.includes("binding 3D declarado"));
  assert.ok(w[0]?.message.includes("modo 2D"));
  assert.equal(r2d.report.visual3d_active, false);
  assert.equal(r2d.report.counts.assets, 2);
  assert.equal(r2d.bundle !== null, true);

  // (b) Con validación 3D activa el asset ausente es error.
  const r3d = compile(withModel3d(loadFixtureFiles()), { visual3dActive: true });
  assert.equal(r3d.report.visual3d_active, true);
  const e3d = expectError(r3d, "E-VISUAL-3D", "asset 3D inexistente 'assets/example.glb'");
  assert.equal(e3d.file, "procedures/example-support.yaml");

  // (c) Glb presente y con licencia: 2D avisa y compila; 3D activo compila limpio.
  const withGlb = withFile(withModel3d(loadFixtureFiles()), "assets/example.glb", "glTF demo_node clip_demo");
  const licensed = replaceOnce(withGlb, "assets/licenses.yaml", licenseAnchor, licenseWithGlb);
  const ok2d = compile(licensed);
  assert.equal(ok2d.ok, true);
  assert.deepEqual(errorsOf(ok2d), []);
  assert.deepEqual(warningsOf(ok2d).map((i) => i.code), ["E-VISUAL-3D"]);
  const assets2d = JSON.parse(ok2d.files["assets.manifest.json"] ?? "null") as { assets: Array<Record<string, unknown>> };
  assert.equal(assets2d.assets.length, 2);
  const glbEntry = assets2d.assets.find((a) => a["asset"] === "assets/example.glb");
  assert.ok(glbEntry !== undefined);
  assert.equal(glbEntry?.["exists"], true);
  assert.equal((glbEntry?.["license"] as Record<string, unknown>)["registered"], true);

  const ok3d = compile(licensed, { visual3dActive: true });
  assert.equal(ok3d.ok, true);
  assert.deepEqual(ok3d.issues, []);
  assert.equal(ok3d.report.visual3d_active, true);
  assert.equal(ok3d.report.counts.assets, 2);

  // (d) visual_3d_optional: false activa la validación 3D aunque no se pase la opción.
  const strictPolicy = replaceOnce(licensed, "pack.yaml", "    visual_3d_optional: true", "    visual_3d_optional: false");
  const okPolicy = compile(strictPolicy);
  assert.equal(okPolicy.ok, true);
  assert.deepEqual(okPolicy.issues, []);
  assert.equal(okPolicy.report.visual3d_active, true);

  const strictMissingGlb = replaceOnce(
    withModel3d(loadFixtureFiles()),
    "pack.yaml",
    "    visual_3d_optional: true",
    "    visual_3d_optional: false",
  );
  const badPolicy = compile(strictMissingGlb);
  assert.equal(badPolicy.ok, false);
  assert.equal(badPolicy.report.visual3d_active, true);
  expectError(badPolicy, "E-VISUAL-3D", "asset 3D inexistente");
});
