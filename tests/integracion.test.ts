// Prueba de integración extremo a extremo: el compilador produce un bundle y sus
// artefactos, y el núcleo determinista los ejecuta con replay y verificación fail-closed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { compilePack } from "../packages/pack-compiler/src/index.ts";
import { createNodeAdapter } from "../packages/pack-compiler/src/node-input.ts";
import { replay, renderReport } from "../packages/sim-core/src/index.ts";
import type { PackBundle } from "../packages/sim-core/src/index.ts";
import { happyPathActions } from "../packages/sim-core/test/fixtures.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURE_DIR = join(ROOT, "packages", "pack-compiler", "test", "fixtures", "example-pack");

function compiledArtifact(): { raw: string; bundle: PackBundle; packHash: string } {
  const result = compilePack(createNodeAdapter(FIXTURE_DIR));
  assert.equal(result.ok, true, "el fixture debe compilar: " + JSON.stringify(result.report.errors));
  assert.ok(result.bundle !== null);
  const raw = result.files["pack.bundle.json"];
  assert.ok(raw !== undefined);
  if (raw === undefined || result.bundle === null) throw new Error("sin artefacto pack.bundle.json");
  const parsed = JSON.parse(raw) as PackBundle;
  assert.equal(parsed.pack_hash, result.bundle.pack_hash);
  return { raw, bundle: parsed, packHash: result.bundle.pack_hash };
}

test("integración: bundle compilado -> sesión completa -> replay determinista e informe con aviso", () => {
  const { raw, bundle, packHash } = compiledArtifact();
  const request = {
    procedure_id: "example.support_service",
    mode: "learn" as const,
    unit_profile_snapshot: bundle.unit_profile,
    actions: happyPathActions(),
  };
  const r1 = replay(bundle, request);
  const r2 = replay(JSON.parse(raw) as PackBundle, request);
  assert.deepEqual(r1, r2);
  assert.equal(r1.ok, true);
  assert.equal(r1.rejection, null);
  assert.deepEqual(r1.pack, {
    pack_id: "example-demo",
    pack_version: "0.1.0",
    pack_hash: packHash,
    schema_version: "0.1",
  });

  const final = r1.final_state;
  assert.ok(final !== null);
  if (final === null) throw new Error("se esperaba estado final");
  assert.equal(final.status, "completed");
  assert.equal(final.session.pack_id, "example-demo");
  assert.equal(final.session.pack_version, "0.1.0");
  assert.equal(final.session.pack_hash, packHash);
  assert.equal(final.session.schema_version, "0.1");
  assert.equal(final.events.length, 24);
  assert.equal(final.measurements.length, 1);
  assert.equal(final.measurements[0]?.spec_id, "example.axle.torque");
  assert.equal(final.measurements[0]?.status, "within_tolerance");
  assert.equal(final.measurements[0]?.value_normalized, 25);
  assert.equal(final.finalChecks.every((c) => c.status === "passed"), true);

  // El snapshot de sesión nunca expone referencias privadas del perfil compilado.
  assert.equal(JSON.stringify(final).includes("private_vin_ref"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(final.unit_profile_snapshot, "private_vin_ref"), false);

  // El aviso persistente extraído del README del pack por el compilador llega al informe.
  assert.ok(r1.report_markdown !== null);
  assert.equal(r1.report_markdown, renderReport(final).markdown);
  assert.ok(r1.report_markdown.includes("> **Aviso persistente del pack** (README.md):"));
  assert.ok(r1.report_markdown.includes("> " + (bundle.persistent_notice.text ?? "")));
  assert.ok(r1.report_markdown.includes("## Checklist de taller"));
  assert.ok(r1.report_markdown.includes("pack_hash: " + packHash));
});

test("integración: paso opcional omitido y aborto desde el bundle compilado", () => {
  const { bundle } = compiledArtifact();
  const full = replay(bundle, {
    procedure_id: "example.support_service",
    mode: "learn",
    unit_profile_snapshot: bundle.unit_profile,
    actions: happyPathActions(),
  });
  const skip = replay(bundle, {
    procedure_id: "example.support_service",
    mode: "learn",
    unit_profile_snapshot: bundle.unit_profile,
    actions: happyPathActions({ skipOptional: true }),
  });
  assert.equal(skip.ok, true);
  assert.notEqual(skip.digest, full.digest);
  assert.equal(skip.final_state?.status, "completed");
  assert.equal(skip.final_state?.steps[2]?.status, "skipped");
  assert.ok(skip.report_markdown !== null && skip.report_markdown.includes("- [ ] example.step.lubricate_gasket"));

  const aborted = replay(bundle, {
    procedure_id: "example.support_service",
    mode: "learn",
    unit_profile_snapshot: bundle.unit_profile,
    actions: [{ type: "start_session" }, { type: "abort_session", reason: "prueba integrada" }],
  });
  assert.equal(aborted.ok, true);
  assert.equal(aborted.final_state?.status, "aborted");
  assert.equal(aborted.final_state?.abort_reason, "prueba integrada");
  assert.deepEqual(aborted.events.map((e) => e.type), ["SessionStarted", "StepActivated", "SessionAborted"]);

  const authorMode = replay(bundle, {
    procedure_id: "example.support_service",
    mode: "author" as unknown as "learn",
    unit_profile_snapshot: bundle.unit_profile,
    actions: [],
  });
  assert.equal(authorMode.ok, false);
  assert.equal(authorMode.rejection?.code, "mode_not_supported");
});

test("integración: el motor bloquea fail-closed si el artefacto compilado se altera (spec desverificada o sin tolerancia)", () => {
  const { raw } = compiledArtifact();

  // (a) Spec usada por el procedimiento marcada como no verificada en el artefacto.
  const unverified = JSON.parse(raw) as PackBundle;
  for (const spec of unverified.specs as unknown as Array<Record<string, unknown>>) {
    if (spec["id"] === "example.axle.torque") spec["status"] = "unverified";
  }
  const r1 = replay(unverified, {
    procedure_id: "example.support_service",
    mode: "learn",
    unit_profile_snapshot: unverified.unit_profile,
    actions: [{ type: "start_session" }],
  });
  assert.equal(r1.ok, true);
  assert.equal(r1.feedback_log.length, 1);
  assert.equal(r1.feedback_log[0]?.feedback.outcome, "blocked");
  assert.equal(r1.feedback_log[0]?.feedback.code, "E-SPEC-UNVERIFIED");
  assert.deepEqual(r1.feedback_log[0]?.events.map((e) => e.type), ["MissingVerifiedSpec"]);
  assert.equal(r1.final_state?.status, "ready");
  assert.equal(r1.final_state?.measurements.length, 0);
  assert.ok(r1.report_markdown !== null && r1.report_markdown.includes("Estado de sesión: ready"));

  // (b) Tolerancia eliminada en el artefacto: la medición no se evalúa sin dato (S-07).
  const noTolerance = JSON.parse(raw) as PackBundle;
  for (const spec of noTolerance.specs as unknown as Array<Record<string, unknown>>) {
    if (spec["id"] === "example.axle.torque") delete spec["tolerance"];
  }
  const r2 = replay(noTolerance, {
    procedure_id: "example.support_service",
    mode: "learn",
    unit_profile_snapshot: noTolerance.unit_profile,
    actions: [{ type: "start_session" }],
  });
  assert.equal(r2.ok, true);
  assert.equal(r2.feedback_log[0]?.feedback.outcome, "blocked");
  assert.equal(r2.feedback_log[0]?.feedback.code, "E-SPEC-UNVERIFIED");
  assert.equal(r2.feedback_log[0]?.events[0]?.payload["detail"], "tolerance_missing");
  assert.equal(r2.final_state?.status, "ready");
});

test("integración: perfil con datos privados adjuntos se sanea antes de entrar en la sesión", () => {
  const { bundle } = compiledArtifact();
  const profile = {
    ...(bundle.unit_profile as Record<string, unknown>),
    private_vin_ref: "local:privado-1",
    vin: "TESTVN00000000000",
  };
  const r = replay(bundle, {
    procedure_id: "example.support_service",
    mode: "learn",
    unit_profile_snapshot: profile,
    actions: [{ type: "start_session" }],
  });
  assert.equal(r.ok, true);
  const serialized = JSON.stringify(r.final_state);
  assert.equal(serialized.includes("private_vin_ref"), false);
  assert.equal(serialized.includes("TESTVN00000000000"), false);
  assert.equal(serialized.includes("local:privado-1"), false);
  assert.equal(r.final_state?.unit_profile_snapshot.year, 2030);
  assert.equal(r.final_state?.status, "in_progress");
});
