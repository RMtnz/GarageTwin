// Aproximaciones de identificación en el motor (ADR-0014 §4): proyección aditiva y no
// normativa de parts/consumables en SessionPlan y defensa E-SPEC-APPROX ante bundles
// manipulados. Fixture sintético; sin datos de vehículos reales.
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyAction, createSession, isSessionRejection, replay } from "../src/index.ts";
import type { CatalogItemProjection, PackBundle, SessionState } from "../src/index.ts";
import { cloneJson, happyPathActions, makeBundle, makeProfile } from "./fixtures.ts";
import { runActions } from "./helpers.ts";

const APPROX_ID = "example.part.reference";
const APPROXIMATION = {
  scope: "identification",
  basis: "Familia de piezas de ejemplo de la generación anterior (S-001); no hay catálogo oficial aplicable a la unidad.",
  caution: "Aproximación no verificada — no usar en taller real; confirmar con catálogo oficial antes de pedir o instalar la pieza.",
  declared_on: "2030-01-15",
  declared_by: "autoría de ejemplo",
};

// Bundle con una aproximación de identificación referenciada solo desde el catálogo.
function withCatalogApproximation(): PackBundle {
  const raw = cloneJson(makeBundle()) as unknown as Record<string, unknown>;
  const specs = raw["specs"] as Array<Record<string, unknown>>;
  specs.push({
    id: APPROX_ID,
    label: "Referencia de pieza de ejemplo (aproximación)",
    value: "EX-0001-EJEMPLO",
    unit: "P/N",
    status: "unverified",
    origin: "Ejemplo sintético (S-001 §6).",
    conditions: { year: "2012-2030", market: "Mercado Ejemplo", transmission: "6AT", engine: "EX20", applies_to_unit: false },
    source_refs: ["S-001"],
    approximation: APPROXIMATION,
  });
  const parts = raw["parts"] as Array<Record<string, unknown>>;
  const plug = parts.find((p) => p["id"] === "example.drain_plug");
  if (plug === undefined) throw new Error("fixture sin example.drain_plug");
  (plug["spec_refs"] as string[]).push(APPROX_ID);
  const consumables = raw["consumables"] as Array<Record<string, unknown>>;
  const fluid = consumables.find((c) => c["id"] === "consumable.example_fluid");
  if (fluid === undefined) throw new Error("fixture sin consumable.example_fluid");
  (fluid["spec_refs"] as string[]).push(APPROX_ID);
  return raw as unknown as PackBundle;
}

// Bundle manipulado: una spec usada como @spec de paso recibe un bloque approximation.
function withTamperedSpec(specId: string, status: string): PackBundle {
  const raw = cloneJson(makeBundle()) as unknown as Record<string, unknown>;
  const specs = raw["specs"] as Array<Record<string, unknown>>;
  const spec = specs.find((s) => s["id"] === specId);
  if (spec === undefined) throw new Error("fixture sin la spec " + specId);
  spec["status"] = status;
  spec["approximation"] = APPROXIMATION;
  return raw as unknown as PackBundle;
}

function sessionOf(bundle: PackBundle): SessionState {
  const created = createSession(bundle, "example.support_service", "learn", makeProfile());
  if (isSessionRejection(created)) throw new Error("createSession rechazado: " + created.code + " — " + created.detail);
  return created;
}

function itemOf(items: ReadonlyArray<CatalogItemProjection>, id: string): CatalogItemProjection {
  const item = items.find((i) => i.id === id);
  if (item === undefined) throw new Error("el plan no proyecta la entrada de catálogo " + id);
  return item;
}

test("SessionPlan proyecta parts y consumables con la marca de aproximación (aditivo y de solo lectura)", () => {
  const state = sessionOf(withCatalogApproximation());
  const plan = state.plan;

  assert.deepEqual(plan.parts.map((p) => p.id), ["example.drain_plug", "example.fill_port", "example.support_points", "example.vehicle"]);
  assert.deepEqual(plan.consumables.map((c) => c.id), ["consumable.example_fluid", "consumable.example_joint"]);

  const plug = itemOf(plan.parts, "example.drain_plug");
  assert.equal(plug.approximate, true);
  assert.equal(plug.replaceable, true);
  assert.deepEqual(plug.specs.map((s) => s.spec_id), ["example.axle.torque", APPROX_ID]);
  const torque = plug.specs[0];
  assert.equal(torque?.approximate, false);
  assert.equal(torque?.caution, null);
  assert.equal(torque?.status, "verified");
  const approx = plug.specs[1];
  assert.equal(approx?.approximate, true);
  assert.equal(approx?.resolved, true);
  assert.equal(approx?.caution, APPROXIMATION.caution);
  assert.equal(approx?.value, "EX-0001-EJEMPLO");
  assert.equal(approx?.unit, "P/N");
  assert.equal(approx?.status, "unverified");

  const vehicle = itemOf(plan.parts, "example.vehicle");
  assert.equal(vehicle.approximate, false);
  assert.deepEqual(vehicle.specs, []);

  const fluid = itemOf(plan.consumables, "consumable.example_fluid");
  assert.equal(fluid.approximate, true);
  assert.equal(fluid.specs.some((s) => s.approximate), true);

  // La aproximación no entra en las specs resolubles del plan: no puede respaldar ningún paso.
  assert.equal(plan.specs.some((s) => s.id === APPROX_ID), false);
});

test("sin aproximaciones el plan proyecta el catálogo completo con approximate: false", () => {
  const state = sessionOf(makeBundle());
  assert.equal(state.plan.parts.length, 4);
  assert.equal(state.plan.consumables.length, 2);
  assert.equal(state.plan.parts.every((p) => p.approximate === false), true);
  assert.equal(state.plan.consumables.every((c) => c.approximate === false), true);
});

test("una aproximación de catálogo no bloquea la sesión ni altera la validez de los pasos", () => {
  const run = runActions(withCatalogApproximation(), happyPathActions());
  assert.equal(run.state.status, "completed");
  const last = run.results[run.results.length - 1];
  assert.equal(last?.feedback.code, "session_completed");
  assert.equal(run.results.some((r) => r.feedback.outcome === "blocked"), false);
});

test("determinismo: mismo bundle con aproximación de catálogo + mismas acciones => mismo digest", () => {
  const request = {
    procedure_id: "example.support_service",
    mode: "learn" as const,
    unit_profile_snapshot: makeProfile(),
    actions: happyPathActions(),
  };
  const r1 = replay(withCatalogApproximation(), request);
  const r2 = replay(withCatalogApproximation(), request);
  assert.equal(r1.ok, true);
  assert.equal(r2.ok, true);
  assert.match(r1.digest, /^[0-9a-f]{64}$/);
  assert.equal(r1.digest, r2.digest);
  assert.equal(r1.report_markdown, r2.report_markdown);
});

test("E-SPEC-APPROX: un bundle manipulado con aproximación en una spec de paso bloquea, aunque diga verified", () => {
  const cases: ReadonlyArray<readonly [string, string]> = [
    ["example.axle.torque", "verified"],
    ["example.axle.torque", "unverified"],
    ["example.case.volume", "verified"],
    ["lift.support_points.front", "verified"],
    ["example.fluid.grade", "verified"],
  ];
  for (const [specId, status] of cases) {
    const state = sessionOf(withTamperedSpec(specId, status));
    const result = applyAction(state, { type: "start_session" });
    assert.equal(result.feedback.outcome, "blocked", specId + " / " + status);
    assert.equal(result.feedback.code, "E-SPEC-APPROX", specId + " / " + status);
    // El arranque bloqueado no inicia la sesión: sigue en ready, sin pasos activos y sin efectos.
    assert.equal(result.nextState.status, "ready", specId + " / " + status);
    assert.equal(result.nextState.steps.every((s) => s.status === "locked"), true, specId + " / " + status);
    assert.ok(result.nextState.events.some((e) => e.type === "MissingVerifiedSpec" && e.payload["code"] === "E-SPEC-APPROX"));
  }
});

test("E-SPEC-APPROX no altera la regla fail-closed: sin bloque approximation una spec no verified sigue bloqueando E-SPEC-UNVERIFIED", () => {
  const raw = cloneJson(makeBundle()) as unknown as Record<string, unknown>;
  const specs = raw["specs"] as Array<Record<string, unknown>>;
  const spec = specs.find((s) => s["id"] === "example.axle.torque");
  if (spec === undefined) throw new Error("fixture sin example.axle.torque");
  spec["status"] = "unverified";
  const state = sessionOf(raw as unknown as PackBundle);
  const result = applyAction(state, { type: "start_session" });
  assert.equal(result.feedback.outcome, "blocked");
  assert.equal(result.feedback.code, "E-SPEC-UNVERIFIED");
});
