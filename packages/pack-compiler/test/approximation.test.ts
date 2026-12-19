// Aproximaciones de identificación (ADR-0014): bloque opcional en Spec, reglas
// E-APPROX-FIELDS y E-APPROX-CONTEXT y sección approximations del informe de compilación.
// Fixtures sintéticos v0.1 y v0.2; sin datos de vehículos reales.
import { test } from "node:test";
import assert from "node:assert/strict";
import { compilePackFromFiles } from "../src/index.ts";
import type { CompileResult, ValidationIssue } from "../src/index.ts";
import { loadFixtureFiles, replaceAllText, replaceOnce } from "./helpers.ts";
import { loadFixtureV02Files } from "./helpers-v02.ts";

const APPROX_ID = "example.part.reference";

const VALID_APPROX_SPEC = `  - id: example.part.reference
    label: "Referencia de pieza de ejemplo (aproximación)"
    value: "EX-0001-EJEMPLO"
    unit: "P/N"
    status: unverified
    origin: "Ejemplo sintético (S-001 §6): familia de piezas de la generación anterior."
    conditions:
      year: "2012-2030"
      market: "Mercado Ejemplo"
      transmission: "6AT"
      engine: "EX20"
      applies_to_unit: false
    source_refs: [S-001]
    approximation:
      scope: identification
      basis: "Familia de piezas de ejemplo de la generación anterior (S-001); no hay catálogo oficial aplicable a la unidad."
      caution: "Aproximación no verificada — no usar en taller real; confirmar con catálogo oficial antes de pedir o instalar la pieza."
      declared_on: "2030-01-15"
      declared_by: "autoría de ejemplo"
`;

const SUPPORT_POINTS_APPROX_SPEC = VALID_APPROX_SPEC
  .replace("id: example.part.reference", "id: lift.support_points.rear")
  .replace('label: "Referencia de pieza de ejemplo (aproximación)"', 'label: "Puntos de apoyo traseros de ejemplo (aproximación prohibida)"')
  .replace('value: "EX-0001-EJEMPLO"', 'value: "Punto de apoyo trasero de ejemplo sin verificar"')
  .replace('unit: "P/N"', 'unit: "condición de seguridad"');

function errorsOf(result: CompileResult): ValidationIssue[] {
  return result.issues.filter((i) => i.severity === "error");
}
function describeErrors(result: CompileResult): string {
  return JSON.stringify(result.issues.map((i) => i.severity + " " + i.code + " @ " + i.file + i.path + ": " + i.message));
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

function withSpec(files: Record<string, string>, block: string): Record<string, string> {
  return replaceOnce(files, "vehicle.yaml", "maintenance_context:", block + "\nmaintenance_context:");
}
function withPartRef(files: Record<string, string>): Record<string, string> {
  return replaceOnce(
    files,
    "parts/example.yaml",
    "spec_refs: [example.axle.torque]",
    "spec_refs: [example.axle.torque, " + APPROX_ID + "]",
  );
}
function withConsumableRef(files: Record<string, string>): Record<string, string> {
  return replaceOnce(
    files,
    "consumables/example.yaml",
    "spec_refs: [example.fluid.grade, example.fluid.quality]",
    "spec_refs: [example.fluid.grade, example.fluid.quality, " + APPROX_ID + "]",
  );
}

interface Variant {
  readonly name: string;
  readonly block: string;
  // Campo del bloque o de la spec que el error debe señalar (ruta del issue).
  readonly field: string;
}

const INVALID_VARIANTS: ReadonlyArray<Variant> = [
  {
    name: "falta caution",
    block: VALID_APPROX_SPEC.split("\n").filter((l) => !l.trimStart().startsWith("caution:")).join("\n") + "\n",
    field: "caution",
  },
  {
    name: "basis vacío",
    block: VALID_APPROX_SPEC.replace(
      '      basis: "Familia de piezas de ejemplo de la generación anterior (S-001); no hay catálogo oficial aplicable a la unidad."',
      '      basis: ""',
    ),
    field: "basis",
  },
  {
    name: "declared_on no ISO",
    block: VALID_APPROX_SPEC.replace('declared_on: "2030-01-15"', 'declared_on: "15-01-2030"'),
    field: "declared_on",
  },
  {
    name: "scope distinto de identification",
    block: VALID_APPROX_SPEC.replace("scope: identification", "scope: safety"),
    field: "scope",
  },
  {
    name: "status distinto de unverified",
    block: VALID_APPROX_SPEC.replace("    status: unverified", "    status: verified"),
    field: "status",
  },
  {
    name: "tolerance declarada",
    block: VALID_APPROX_SPEC.replace('    unit: "P/N"', '    unit: "P/N"\n    tolerance:\n      kind: symmetric\n      value: 1'),
    field: "tolerance",
  },
  {
    name: "unidad no textual",
    block: VALID_APPROX_SPEC.replace('    unit: "P/N"', '    unit: "N*m"'),
    field: "unit",
  },
  {
    name: "valor numérico",
    block: VALID_APPROX_SPEC.replace('    value: "EX-0001-EJEMPLO"', "    value: 25"),
    field: "value",
  },
  {
    name: "source_refs vacío",
    block: VALID_APPROX_SPEC.replace("    source_refs: [S-001]", "    source_refs: []"),
    field: "source_refs",
  },
];

const CONTEXT_CASES: ReadonlyArray<{ readonly name: string; readonly mutate: (files: Record<string, string>) => Record<string, string>; readonly includes: string }> = [
  {
    name: "parameters.torque",
    mutate: (files) =>
      replaceOnce(
        files,
        "procedures/example-support.yaml",
        '      torque: "@spec(example.axle.torque)"',
        '      torque: "@spec(' + APPROX_ID + ')"',
      ),
    includes: "parámetro de paso",
  },
  {
    name: "check measurement de paso",
    mutate: (files) =>
      replaceOnce(
        files,
        "procedures/example-support.yaml",
        '      - type: measurement\n        spec: "@spec(example.axle.torque)"',
        '      - type: measurement\n        spec: "@spec(' + APPROX_ID + ')"',
      ),
    includes: "check measurement",
  },
  {
    name: "final_checks",
    mutate: (files) =>
      replaceOnce(
        files,
        "procedures/example-support.yaml",
        '  - type: measurement\n    spec: "@spec(example.axle.torque)"',
        '  - type: measurement\n    spec: "@spec(' + APPROX_ID + ')"',
      ),
    includes: "final_checks",
  },
  {
    name: "namespace lift.support_points.*",
    mutate: (files) => withSpec(files, SUPPORT_POINTS_APPROX_SPEC),
    includes: "lift.support_points.*",
  },
];

for (const contract of [
  { label: "v0.1", load: loadFixtureFiles },
  { label: "v0.2", load: loadFixtureV02Files },
] as const) {
  test(contract.label + ": una aproximación válida referenciada desde el catálogo compila sin incidencias y se audita en el informe", () => {
    const files = withConsumableRef(withPartRef(withSpec(contract.load(), VALID_APPROX_SPEC)));
    const result = compilePackFromFiles(files);
    assert.equal(result.ok, true, "no se esperaban errores: " + describeErrors(result));
    assert.deepEqual(result.issues, []);
    assert.equal(result.issues.some((i) => i.code.startsWith("E-APPROX")), false);

    const bundleSpec = result.bundle?.specs.find((s) => s.id === APPROX_ID);
    assert.ok(bundleSpec !== undefined, "la spec de aproximación debe viajar al bundle");
    assert.equal(bundleSpec?.status, "unverified");
    assert.equal(bundleSpec?.approximation?.scope, "identification");
    assert.equal(bundleSpec?.approximation?.declared_on, "2030-01-15");

    const report = result.report;
    assert.equal(report.approximations.length, 1);
    const entry = report.approximations[0];
    assert.equal(entry?.id, APPROX_ID);
    assert.equal(entry?.scope, "identification");
    assert.equal(entry?.declared_on, "2030-01-15");
    assert.equal(entry?.declared_by, "autoría de ejemplo");
    assert.deepEqual(entry?.source_refs, ["S-001"]);
    assert.deepEqual(entry?.referenced_by, ["consumables[consumable.example_fluid]", "parts[example.drain_plug]"]);

    const reportFile = JSON.parse(result.files["compile.report.json"] ?? "null") as Record<string, unknown>;
    assert.equal((reportFile["approximations"] as unknown[]).length, 1);
  });

  test(contract.label + ": sin aproximaciones el informe declara la sección vacía (compatibilidad aditiva)", () => {
    const result = compilePackFromFiles(contract.load());
    assert.equal(result.ok, true, describeErrors(result));
    assert.deepEqual(result.report.approximations, []);
  });

  test(contract.label + ": E-APPROX-FIELDS en cada campo obligatorio o incoherente del bloque", () => {
    for (const variant of INVALID_VARIANTS) {
      const files = withSpec(contract.load(), variant.block);
      const result = compilePackFromFiles(files);
      assert.equal(result.ok, false, "la variante '" + variant.name + "' debe rechazarse: " + describeErrors(result));
      assert.equal(result.bundle, null, variant.name);
      const issues = errorsOf(result).filter((i) => i.code === "E-APPROX-FIELDS");
      assert.ok(issues.length > 0, "se esperaba E-APPROX-FIELDS en '" + variant.name + "'; observados: " + describeErrors(result));
      assert.ok(
        issues.some((i) => i.file === "vehicle.yaml" && i.path.endsWith("/" + variant.field)),
        "el error de '" + variant.name + "' debe señalar el campo '" + variant.field + "': " + JSON.stringify(issues.map((i) => i.path)),
      );
    }
  });

  test(contract.label + ": E-APPROX-CONTEXT prohíbe la aproximación en @spec de paso, mediciones, final_checks y lift.support_points.*", () => {
    for (const contextCase of CONTEXT_CASES) {
      const files = contextCase.mutate(withSpec(contract.load(), VALID_APPROX_SPEC));
      const result = compilePackFromFiles(files);
      const issue = expectError(result, "E-APPROX-CONTEXT", contextCase.includes);
      assert.ok(issue.hint !== undefined && issue.hint.length > 0, "el error debe ser accionable: " + contextCase.name);
    }
  });

  test(contract.label + ": la aproximación sigue sin poder respaldar una spec verificada de seguridad (E-SPEC-UNVERIFIED se mantiene)", () => {
    const files = withPartRef(withSpec(contract.load(), VALID_APPROX_SPEC));
    const result = compilePackFromFiles(files);
    assert.equal(result.ok, true, describeErrors(result));
    // El catálogo no exige verified; un @spec de paso sí, y la aproximación no lo satisface.
    const tampered = replaceAllText(
      files,
      "procedures/example-support.yaml",
      '      volume: "@spec(example.case.volume)"',
      '      volume: "@spec(' + APPROX_ID + ')"',
    );
    const rejected = compilePackFromFiles(tampered);
    expectError(rejected, "E-APPROX-CONTEXT");
    expectError(rejected, "E-SPEC-UNVERIFIED");
  });
}
