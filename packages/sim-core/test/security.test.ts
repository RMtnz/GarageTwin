// Pruebas de seguridad fail-closed del motor (ADR-0003 §7 y S-04..S-12).
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyAction, createSession, isSessionRejection } from "../src/index.ts";
import type {
  Action,
  ApplyResult,
  Check,
  PackBundle,
  SessionState,
  Spec,
  UnitProfileSnapshot,
} from "../src/index.ts";
import {
  makeBundle,
  makeProfile,
  stepSecure,
  stepDrain,
  stepInstall,
  stepTorque,
  stepInspect,
  REF_SUPPORT,
} from "./fixtures.ts";
import { runActions } from "./helpers.ts";

interface LooseStep {
  id: string;
  action_type: string;
  target: string;
  tool?: string | null;
  parameters?: Record<string, unknown>;
  preconditions: string[];
  effects: string[];
  checks: Array<Record<string, unknown>>;
  safety_gate?: boolean;
  optional?: boolean;
}
interface LooseSpec {
  id: string;
  status: string;
  tolerance?: unknown;
  conditions: Record<string, unknown>;
}
interface LooseBundle {
  status: string;
  manifest: { procedures: Array<Record<string, unknown>> };
  specs: LooseSpec[];
  states: Array<Record<string, unknown>>;
  tools: Array<Record<string, unknown>>;
  procedures: Array<{
    id: string;
    status: string;
    final_checks: Array<Record<string, unknown>>;
    steps: LooseStep[];
  }>;
}

function loose(b: PackBundle): LooseBundle {
  return b as unknown as LooseBundle;
}
function stepAt(b: LooseBundle, index: number): LooseStep {
  const proc = b.procedures[0];
  if (proc === undefined) throw new Error("falta el procedimiento en el bundle de prueba");
  const st = proc.steps[index];
  if (st === undefined) throw new Error("falta el paso " + String(index));
  return st;
}
function specOf(b: LooseBundle, id: string): LooseSpec {
  const sp = b.specs.find((s) => s.id === id);
  if (sp === undefined) throw new Error("falta la spec " + id);
  return sp;
}
function evTypes(events: ReadonlyArray<{ type: string }>): string[] {
  return events.map((e) => e.type);
}
function newSession(bundle: PackBundle, profile: unknown = makeProfile()): SessionState {
  const created = createSession(bundle, "example.support_service", "learn", profile);
  if (isSessionRejection(created)) {
    throw new Error("createSession rechazado inesperadamente: " + created.code + " - " + created.detail);
  }
  return created;
}
function startResult(bundle: PackBundle, profile: unknown = makeProfile()): ApplyResult {
  return applyAction(newSession(bundle, profile), { type: "start_session" });
}
function started(bundle: PackBundle, profile: unknown = makeProfile()): SessionState {
  const r = startResult(bundle, profile);
  assert.equal(r.feedback.outcome, "accepted");
  return r.nextState;
}
function torqueStepState(): SessionState {
  const out = runActions(makeBundle(), [
    { type: "start_session" },
    stepSecure(),
    stepDrain(),
    { type: "skip_step" },
    stepInstall(),
  ]);
  assert.equal(out.state.steps[4]?.status, "active");
  return out.state;
}

test("start_session: pack draft, procedimiento no ejecutable o sin manifiesto se rechazan (S-04)", () => {
  // Pack draft: aunque el procedimiento sea validated, no se inicia.
  const draft = makeBundle();
  loose(draft).status = "draft";
  const rDraft = startResult(draft);
  assert.equal(rDraft.feedback.outcome, "rejected");
  assert.equal(rDraft.feedback.code, "action_not_accepted");
  assert.ok(rDraft.feedback.message.includes("draft"));
  assert.ok(rDraft.feedback.message.includes("validated"));
  assert.deepEqual(evTypes(rDraft.events), ["ActionRejected"]);
  assert.equal(rDraft.nextState.status, "ready");
  assert.equal(rDraft.nextState.steps[0]?.status, "locked");
  assert.equal(rDraft.nextState.blocking, null);

  // executable: false en el manifiesto.
  const notExec = makeBundle();
  const entryNotExec = loose(notExec).manifest.procedures[0];
  assert.ok(entryNotExec !== undefined);
  if (entryNotExec !== undefined) entryNotExec["executable"] = false;
  const rNotExec = startResult(notExec);
  assert.equal(rNotExec.feedback.outcome, "rejected");
  assert.equal(rNotExec.feedback.code, "action_not_accepted");
  assert.ok(rNotExec.feedback.message.includes("no es ejecutable"));
  assert.equal(rNotExec.nextState.status, "ready");
  assert.equal(rNotExec.nextState.steps[0]?.status, "locked");

  // Procedure estructurado con status distinto de validated.
  const draftProc = makeBundle();
  const lp = loose(draftProc).procedures[0];
  assert.ok(lp !== undefined);
  if (lp !== undefined) lp.status = "draft";
  const rDraftProc = startResult(draftProc);
  assert.equal(rDraftProc.feedback.code, "action_not_accepted");
  assert.ok(rDraftProc.feedback.message.includes("no es ejecutable"));
  assert.equal(rDraftProc.nextState.status, "ready");

  // Sin entrada en el manifiesto.
  const noManifest = makeBundle();
  loose(noManifest).manifest.procedures = [];
  const rNoManifest = startResult(noManifest);
  assert.equal(rNoManifest.feedback.code, "action_not_accepted");
  assert.ok(rNoManifest.feedback.message.includes("no tiene entrada en el manifiesto"));
  assert.equal(rNoManifest.nextState.status, "ready");
  assert.equal(rNoManifest.nextState.steps[0]?.status, "locked");

  // Tras un rechazo de start_session la sesión sigue ready y admite abort_session.
  const abort = applyAction(rNoManifest.nextState, { type: "abort_session" });
  assert.equal(abort.feedback.code, "session_aborted");
  assert.equal(abort.nextState.status, "aborted");
});

test("spec verified ausente del bundle: start_session bloquea con E-REF sin efectos", () => {
  const b = makeBundle();
  const lb = loose(b);
  lb.specs = lb.specs.filter((s) => s.id !== "example.axle.torque");
  const r = startResult(b);
  assert.equal(r.feedback.outcome, "blocked");
  assert.equal(r.feedback.code, "E-REF");
  assert.ok(r.feedback.how_to_fix !== null && r.feedback.how_to_fix.length > 0);
  assert.ok(r.feedback.message.includes("example.axle.torque"));
  assert.deepEqual(evTypes(r.events), ["MissingVerifiedSpec"]);
  const ev = r.events[0];
  assert.equal(ev?.payload["step_id"], null);
  assert.equal(ev?.payload["spec_id"], "example.axle.torque");
  assert.equal(ev?.payload["code"], "E-REF");
  assert.ok(String(ev?.payload["detail"]).includes("no existe en el bundle"));
  // La ADR exige que ready se mantenga sin efectos cuando start_session no puede comprobar specs.
  assert.equal(r.nextState.status, "ready");
  assert.equal(r.nextState.blocking, null);
  assert.equal(r.nextState.steps[0]?.status, "locked");
  assert.equal(r.nextState.domainStates["vehicle.supported_on_jack_stands"], false);
  assert.equal(r.nextState.events.length, 1);
  assert.equal(r.nextState.seq, 1);
  const abort = applyAction(r.nextState, { type: "abort_session" });
  assert.equal(abort.feedback.outcome, "accepted");
  assert.equal(abort.nextState.status, "aborted");
});

test("spec no verified (unverified/quarantine/deprecated): bloquea E-SPEC-UNVERIFIED", () => {
  for (const status of ["unverified", "quarantine", "deprecated"]) {
    const b = makeBundle();
    specOf(loose(b), "example.axle.torque").status = status;
    const r = startResult(b);
    assert.equal(r.feedback.outcome, "blocked", status);
    assert.equal(r.feedback.code, "E-SPEC-UNVERIFIED", status);
    assert.deepEqual(evTypes(r.events), ["MissingVerifiedSpec"]);
    assert.equal(r.events[0]?.payload["spec_id"], "example.axle.torque");
    assert.equal(r.events[0]?.payload["code"], "E-SPEC-UNVERIFIED");
    assert.ok(String(r.events[0]?.payload["detail"]).includes("no está verified"));
    assert.ok(String(r.events[0]?.payload["detail"]).includes(status));
    assert.equal(r.nextState.status, "ready");
    assert.equal(r.nextState.steps[0]?.status, "locked");
    assert.equal(r.nextState.blocking, null);
  }
});

test("spec no aplicable: applies_to_unit false o condiciones de unidad distintas bloquean E-SPEC-COND", () => {
  const b0 = makeBundle();
  specOf(loose(b0), "example.axle.torque").conditions["applies_to_unit"] = false;
  const r0 = startResult(b0);
  assert.equal(r0.feedback.outcome, "blocked");
  assert.equal(r0.feedback.code, "E-SPEC-COND");
  assert.deepEqual(evTypes(r0.events), ["MissingVerifiedSpec"]);
  assert.ok(String(r0.events[0]?.payload["detail"]).includes("applies_to_unit"));
  assert.equal(r0.nextState.status, "ready");

  const mismatches: Array<[Partial<UnitProfileSnapshot>, string]> = [
    [{ market: "Otro Mercado" }, "market"],
    [{ year: 2031 }, "year"],
    [{ transmission: "6MT" }, "transmission"],
    [{ engine_code: "EX99" }, "engine"],
  ];
  for (const [override, label] of mismatches) {
    const profile = { ...makeProfile(), ...override } as UnitProfileSnapshot;
    const r = startResult(makeBundle(), profile);
    assert.equal(r.feedback.outcome, "blocked", label);
    assert.equal(r.feedback.code, "E-SPEC-COND", label);
    assert.deepEqual(evTypes(r.events), ["MissingVerifiedSpec"]);
    assert.ok(String(r.events[0]?.payload["detail"]).includes("conditions." + label), label);
    assert.equal(r.nextState.status, "ready", label);
    assert.equal(r.nextState.steps[0]?.status, "locked", label);
  }
});

test("perfil de unidad incompleto: start_session bloquea E-UNIT por cada campo crítico (S-05)", () => {
  for (const field of ["year", "market", "transmission", "engine_code"]) {
    const profile = { ...makeProfile(), [field]: null } as unknown as UnitProfileSnapshot;
    const r = startResult(makeBundle(), profile);
    assert.equal(r.feedback.outcome, "blocked", field);
    assert.equal(r.feedback.code, "E-UNIT", field);
    assert.deepEqual(evTypes(r.events), ["MissingVerifiedSpec"]);
    assert.equal(r.events[0]?.payload["step_id"], null);
    assert.equal(r.events[0]?.payload["spec_id"], null);
    assert.ok(String(r.events[0]?.payload["detail"]).includes(field), field);
    assert.equal(r.nextState.status, "ready", field);
    assert.equal(r.nextState.steps[0]?.status, "locked", field);
    assert.equal(r.nextState.measurements.length, 0);
  }
});

test("spec usada en medición sin tolerancia: E-SPEC-UNVERIFIED con detail tolerance_missing", () => {
  const b = makeBundle();
  delete specOf(loose(b), "example.axle.torque").tolerance;
  const r = startResult(b);
  assert.equal(r.feedback.outcome, "blocked");
  assert.equal(r.feedback.code, "E-SPEC-UNVERIFIED");
  assert.deepEqual(evTypes(r.events), ["MissingVerifiedSpec"]);
  assert.equal(r.events[0]?.payload["spec_id"], "example.axle.torque");
  assert.equal(r.events[0]?.payload["detail"], "tolerance_missing");
  assert.ok(String(r.events[0]?.payload["how_to_fix"]).includes("tolerance"));
  assert.equal(r.nextState.status, "ready");
});

test("resolución de spec en ejecución: spec desverificada a mitad de sesión bloquea sin efectos", () => {
  const state = torqueStepState();
  const plan = state.plan;
  const tampered: SessionState = {
    ...state,
    plan: {
      ...plan,
      specs: plan.specs.map((sp) => (sp.id === "example.axle.torque" ? ({ ...sp, status: "unverified" } as Spec) : sp)),
    },
  };
  const r = applyAction(tampered, stepTorque(25, "N*m"));
  assert.equal(r.feedback.outcome, "blocked");
  assert.equal(r.feedback.code, "E-SPEC-UNVERIFIED");
  assert.deepEqual(evTypes(r.events), ["MissingVerifiedSpec"]);
  assert.equal(r.events[0]?.payload["step_id"], "example.step.torque_plug");
  assert.equal(r.events[0]?.payload["spec_id"], "example.axle.torque");
  assert.equal(r.events[0]?.payload["code"], "E-SPEC-UNVERIFIED");
  assert.equal(r.nextState.status, "blocked");
  assert.equal(r.nextState.blocking?.kind, "spec");
  assert.equal(r.nextState.blocking?.code, "E-SPEC-UNVERIFIED");
  assert.equal(r.nextState.blocking?.step_id, "example.step.torque_plug");
  assert.equal(r.nextState.steps[4]?.status, "active");
  assert.equal(r.nextState.steps[4]?.attempts.length, 0);
  assert.equal(r.nextState.domainStates["example.drain_plug.torqued"], false);
  assert.equal(r.nextState.measurements.length, 0);

  // blocked no vuelve a in_progress: solo abort_session.
  const again = applyAction(r.nextState, stepTorque(25, "N*m"));
  assert.equal(again.feedback.outcome, "rejected");
  assert.equal(again.feedback.code, "session_blocked");
  assert.deepEqual(evTypes(again.events), ["ActionRejected"]);
  assert.equal(again.events[0]?.payload["step_id"], "example.step.torque_plug");
  assert.equal(again.nextState.status, "blocked");
  assert.equal(again.nextState.steps[4]?.status, "active");
  assert.equal(again.nextState.steps[4]?.attempts.length, 0);
  assert.equal(again.nextState.measurements.length, 0);

  const abort = applyAction(again.nextState, { type: "abort_session", reason: "spec corregida fuera de sesión" });
  assert.equal(abort.feedback.outcome, "accepted");
  assert.equal(abort.feedback.code, "session_aborted");
  assert.equal(abort.nextState.status, "aborted");
  assert.equal(abort.nextState.abort_reason, "spec corregida fuera de sesión");
  assert.deepEqual(evTypes(abort.events), ["SessionAborted"]);
  assert.equal(abort.events[0]?.payload["from_status"], "blocked");
});

test("resolución de spec en ejecución: tolerancia eliminada a mitad de sesión bloquea tolerance_missing", () => {
  const state = torqueStepState();
  const plan = state.plan;
  const tampered: SessionState = {
    ...state,
    plan: {
      ...plan,
      specs: plan.specs.map((sp) => (sp.id === "example.axle.torque" ? ({ ...sp, tolerance: undefined } as Spec) : sp)),
    },
  };
  const r = applyAction(tampered, stepTorque(25, "N*m"));
  assert.equal(r.feedback.outcome, "blocked");
  assert.equal(r.feedback.code, "E-SPEC-UNVERIFIED");
  assert.deepEqual(evTypes(r.events), ["MissingVerifiedSpec"]);
  assert.equal(r.events[0]?.payload["detail"], "tolerance_missing");
  assert.equal(r.events[0]?.payload["step_id"], "example.step.torque_plug");
  assert.equal(r.nextState.status, "blocked");
  assert.equal(r.nextState.measurements.length, 0);
  assert.equal(r.nextState.domainStates["example.drain_plug.torqued"], false);
  assert.equal(r.nextState.steps[4]?.status, "active");
});

test("gate de seguridad falso: SafetyBlocked, sesión blocked, cero efectos y solo salida abort_session", () => {
  const b = makeBundle();
  const lb = loose(b);
  // Sin efectos en el paso 1, el estado protegido queda en false y el paso 2 falla su gate.
  stepAt(lb, 0).effects = [];
  const out = runActions(b, [{ type: "start_session" }, stepSecure()]);
  assert.equal(out.state.status, "in_progress");
  assert.equal(out.state.steps[0]?.status, "done");
  assert.equal(out.state.steps[1]?.status, "active");
  assert.equal(out.state.domainStates["vehicle.supported_on_jack_stands"], false);

  const state = out.state;
  const r = applyAction(state, stepDrain());
  assert.equal(r.feedback.outcome, "blocked");
  assert.equal(r.feedback.code, "safety_gate_failed");
  assert.ok(r.feedback.message.includes("vehicle.supported_on_jack_stands == true"));
  assert.ok(r.feedback.how_to_fix !== null);
  assert.deepEqual(evTypes(r.events), ["SafetyBlocked"]);
  const ev = r.events[0];
  assert.equal(ev?.payload["step_id"], "example.step.drain_fluid");
  assert.equal(ev?.payload["code"], "safety_gate_failed");
  assert.equal(ev?.payload["rule"], "vehicle.supported_on_jack_stands == true");
  assert.deepEqual(ev?.payload["state_refs"], ["vehicle.supported_on_jack_stands"]);
  assert.deepEqual(ev?.payload["missing"], ["vehicle.supported_on_jack_stands"]);
  assert.ok(String(ev?.payload["detail"]).includes("es falsa"));
  const blocked = r.nextState;
  assert.equal(blocked.status, "blocked");
  assert.equal(blocked.blocking?.kind, "safety");
  assert.equal(blocked.blocking?.code, "safety_gate_failed");
  assert.equal(blocked.blocking?.step_id, "example.step.drain_fluid");
  assert.equal(blocked.steps[1]?.status, "active");
  assert.equal(blocked.steps[1]?.attempts.length, 0);
  assert.equal(blocked.domainStates["example.fluid_drained"], false);
  assert.equal(blocked.measurements.length, 0);
  assert.equal(blocked.seq, state.seq + 1);
  assert.equal(blocked.events.length, state.events.length + 1);

  const attempts: Action[] = [stepDrain(), { type: "skip_step" }, { type: "start_session" }, stepSecure()];
  let current = blocked;
  let expectedSeq = blocked.seq;
  for (const action of attempts) {
    const rr = applyAction(current, action);
    expectedSeq += 1;
    assert.equal(rr.feedback.outcome, "rejected");
    assert.equal(rr.feedback.code, "session_blocked");
    assert.deepEqual(evTypes(rr.events), ["ActionRejected"]);
    assert.equal(rr.events[0]?.payload["step_id"], "example.step.drain_fluid");
    assert.equal(rr.events[0]?.payload["action_type"], action.type);
    assert.equal(rr.nextState.status, "blocked");
    assert.equal(rr.nextState.steps[1]?.status, "active");
    assert.equal(rr.nextState.steps[1]?.attempts.length, 0);
    assert.equal(rr.nextState.steps[0]?.status, "done");
    assert.equal(rr.nextState.domainStates["example.fluid_drained"], false);
    assert.equal(rr.nextState.seq, expectedSeq);
    current = rr.nextState;
  }

  const abort = applyAction(current, { type: "abort_session", reason: "tras bloqueo" });
  assert.equal(abort.feedback.outcome, "accepted");
  assert.equal(abort.feedback.code, "session_aborted");
  assert.equal(abort.nextState.status, "aborted");
  assert.equal(abort.nextState.abort_reason, "tras bloqueo");
  assert.deepEqual(evTypes(abort.events), ["SessionAborted"]);
  assert.deepEqual(abort.events[0]?.payload, { reason: "tras bloqueo", from_status: "blocked" });
  const afterAbort = applyAction(abort.nextState, { type: "start_session" });
  assert.equal(afterAbort.feedback.code, "session_terminal");
  assert.equal(afterAbort.nextState.status, "aborted");
});

test("precondición protegida incumplida: SafetyBlocked protected_precondition_failed sin efectos", () => {
  const b = makeBundle();
  const lb = loose(b);
  stepAt(lb, 0).effects = [];
  stepAt(lb, 1).checks = [];
  const out = runActions(b, [{ type: "start_session" }, stepSecure()]);
  assert.equal(out.state.steps[1]?.status, "active");
  assert.equal(out.state.domainStates["vehicle.supported_on_jack_stands"], false);

  const state = out.state;
  const r = applyAction(state, stepDrain());
  assert.equal(r.feedback.outcome, "blocked");
  assert.equal(r.feedback.code, "protected_precondition_failed");
  assert.deepEqual(evTypes(r.events), ["SafetyBlocked"]);
  const ev = r.events[0];
  assert.equal(ev?.payload["step_id"], "example.step.drain_fluid");
  assert.equal(ev?.payload["rule"], "vehicle.supported_on_jack_stands == true");
  assert.deepEqual(ev?.payload["state_refs"], ["vehicle.supported_on_jack_stands"]);
  assert.equal(r.nextState.status, "blocked");
  assert.equal(r.nextState.blocking?.kind, "safety");
  assert.equal(r.nextState.blocking?.code, "protected_precondition_failed");
  assert.equal(r.nextState.steps[1]?.status, "active");
  assert.equal(r.nextState.domainStates["example.fluid_drained"], false);
  assert.equal(r.nextState.measurements.length, 0);
  assert.equal(r.nextState.events.length, state.events.length + 1);
});

test("precondición no protegida incumplida: rechazo precondition_unmet reintentable, sin bloquear", () => {
  const b = makeBundle();
  const lb = loose(b);
  stepAt(lb, 0).effects = [];
  stepAt(lb, 1).checks = [];
  stepAt(lb, 1).preconditions = ["example.fluid_drained"];
  const out = runActions(b, [{ type: "start_session" }, stepSecure()]);
  const state = out.state;
  assert.equal(state.steps[1]?.status, "active");

  const r = applyAction(state, stepDrain());
  assert.equal(r.feedback.outcome, "rejected");
  assert.equal(r.feedback.code, "precondition_unmet");
  assert.deepEqual(evTypes(r.events), ["ActionRejected", "StepFailed"]);
  assert.equal(r.events[0]?.payload["code"], "precondition_unmet");
  assert.equal(r.events[1]?.payload["code"], "precondition_unmet");
  assert.equal(r.nextState.status, "in_progress");
  assert.equal(r.nextState.blocking, null);
  assert.equal(r.nextState.steps[1]?.status, "failed");
  assert.equal(r.nextState.steps[1]?.attempts.length, 1);
  assert.equal(r.nextState.domainStates["example.fluid_drained"], false);

  const r2 = applyAction(r.nextState, stepDrain());
  assert.equal(r2.feedback.code, "precondition_unmet");
  assert.equal(r2.nextState.status, "in_progress");
  assert.equal(r2.nextState.steps[1]?.status, "failed");
  assert.equal(r2.nextState.steps[1]?.attempts.length, 2);
});

test("regla safety_gate: estado no declarado, gramática inválida o literal no booleano bloquean", () => {
  // Estado no declarado.
  const b1 = makeBundle();
  const rule1 = stepAt(loose(b1), 0).checks[1];
  assert.ok(rule1 !== undefined);
  if (rule1 !== undefined) rule1["rule"] = "example.estado_fantasma == true";
  const s1 = started(b1);
  const r1 = applyAction(s1, stepSecure());
  assert.equal(r1.feedback.outcome, "blocked");
  assert.equal(r1.feedback.code, "E-STATE-UNDECLARED");
  assert.deepEqual(evTypes(r1.events), ["SafetyBlocked"]);
  assert.deepEqual(r1.events[0]?.payload["state_refs"], ["example.estado_fantasma"]);
  assert.equal(r1.nextState.status, "blocked");
  assert.equal(r1.nextState.steps[0]?.status, "active");
  assert.equal(r1.nextState.domainStates["vehicle.supported_on_jack_stands"], false);

  // Gramática inválida (sin ==).
  const b2 = makeBundle();
  const rule2 = stepAt(loose(b2), 0).checks[1];
  assert.ok(rule2 !== undefined);
  if (rule2 !== undefined) rule2["rule"] = "example.parking_brake_set";
  const s2 = started(b2);
  const r2 = applyAction(s2, stepSecure());
  assert.equal(r2.feedback.outcome, "blocked");
  assert.equal(r2.feedback.code, "E-SAFETY-GATE");
  assert.deepEqual(evTypes(r2.events), ["SafetyBlocked"]);
  assert.equal(r2.events[0]?.payload["rule"], "example.parking_brake_set");
  assert.deepEqual(r2.events[0]?.payload["state_refs"], []);
  assert.equal(r2.nextState.status, "blocked");
  assert.equal(r2.nextState.steps[0]?.status, "active");

  // Literal no booleano.
  const b3 = makeBundle();
  const rule3 = stepAt(loose(b3), 0).checks[1];
  assert.ok(rule3 !== undefined);
  if (rule3 !== undefined) rule3["rule"] = "example.parking_brake_set == 1";
  const s3 = started(b3);
  const r3 = applyAction(s3, stepSecure());
  assert.equal(r3.feedback.outcome, "blocked");
  assert.equal(r3.feedback.code, "E-STATE-TYPE");
  assert.deepEqual(evTypes(r3.events), ["SafetyBlocked"]);
  assert.deepEqual(r3.events[0]?.payload["state_refs"], ["example.parking_brake_set"]);
  assert.equal(r3.nextState.status, "blocked");
  assert.equal(r3.nextState.steps[0]?.status, "active");
  assert.equal(r3.nextState.domainStates["vehicle.supported_on_jack_stands"], false);
});

test("estado protegido: support_points fuera del namespace reservado o ausente bloquea E-SAFETY-GATE", () => {
  // Valor fuera del namespace.
  const b1 = makeBundle();
  stepAt(loose(b1), 0).parameters = { support_points: "example.support_points" };
  const s1 = started(b1);
  const action1: Action = {
    type: "place_tool",
    target: "example.support_points",
    tool: "tool.example_stand",
    parameters: { support_points: "example.support_points" },
  };
  const r1 = applyAction(s1, action1);
  assert.equal(r1.feedback.outcome, "blocked");
  assert.equal(r1.feedback.code, "E-SAFETY-GATE");
  assert.deepEqual(evTypes(r1.events), ["SafetyBlocked"]);
  assert.equal(r1.events[0]?.payload["step_id"], "example.step.secure_vehicle");
  assert.deepEqual(r1.events[0]?.payload["state_refs"], ["vehicle.supported_on_jack_stands"]);
  assert.deepEqual(r1.events[0]?.payload["missing"], ["support_points"]);
  assert.ok(String(r1.events[0]?.payload["detail"]).includes("no pertenece al namespace reservado"));
  assert.equal(r1.nextState.status, "blocked");
  assert.equal(r1.nextState.blocking?.kind, "safety");
  assert.equal(r1.nextState.blocking?.code, "E-SAFETY-GATE");
  assert.equal(r1.nextState.steps[0]?.status, "active");
  assert.equal(r1.nextState.steps[0]?.attempts.length, 0);
  assert.equal(r1.nextState.domainStates["vehicle.supported_on_jack_stands"], false);

  // Parámetro ausente.
  const b2 = makeBundle();
  stepAt(loose(b2), 0).parameters = {};
  const s2 = started(b2);
  const action2: Action = {
    type: "place_tool",
    target: "example.support_points",
    tool: "tool.example_stand",
    parameters: {},
  };
  const r2 = applyAction(s2, action2);
  assert.equal(r2.feedback.outcome, "blocked");
  assert.equal(r2.feedback.code, "E-SAFETY-GATE");
  assert.deepEqual(evTypes(r2.events), ["SafetyBlocked"]);
  assert.deepEqual(r2.events[0]?.payload["missing"], ["support_points"]);
  assert.ok(String(r2.events[0]?.payload["detail"]).includes("no está declarado"));
  assert.equal(r2.nextState.status, "blocked");
  assert.equal(r2.nextState.domainStates["vehicle.supported_on_jack_stands"], false);

  // Namespace correcto pero spec inexistente: no basta la forma, se resuelve contra el bundle.
  const b3 = makeBundle();
  const ref = "@spec(lift.support_points.otro)";
  stepAt(loose(b3), 0).parameters = { support_points: ref };
  // La spec no está referenciada en el bundle de prueba: start_session comprueba los @spec de parameters.
  const s3 = createSession(b3, "example.support_service", "learn", makeProfile());
  if (isSessionRejection(s3)) throw new Error("rechazo inesperado");
  const start3 = applyAction(s3, { type: "start_session" });
  assert.equal(start3.feedback.outcome, "blocked");
  assert.equal(start3.feedback.code, "E-REF");
  assert.deepEqual(evTypes(start3.events), ["MissingVerifiedSpec"]);
  assert.equal(start3.events[0]?.payload["spec_id"], "lift.support_points.otro");
  assert.equal(start3.nextState.status, "ready");
});

test("estado protegido: sin EPI safety_equipment, sin precondiciones o sin tool_required bloquea E-SAFETY-GATE", () => {
  // (a) La herramienta usada no es safety_equipment.
  const b1 = makeBundle();
  const st1 = stepAt(loose(b1), 0);
  st1.tool = "tool.example_wrench";
  st1.checks = [
    { type: "tool_required", tool: "tool.example_wrench" },
    { type: "safety_gate", rule: "example.parking_brake_set == true" },
  ];
  const s1 = started(b1);
  const action1: Action = {
    type: "place_tool",
    target: "example.support_points",
    tool: "tool.example_wrench",
    parameters: { support_points: REF_SUPPORT },
  };
  const r1 = applyAction(s1, action1);
  assert.equal(r1.feedback.outcome, "blocked");
  assert.equal(r1.feedback.code, "E-SAFETY-GATE");
  assert.deepEqual(evTypes(r1.events), ["SafetyBlocked"]);
  assert.deepEqual(r1.events[0]?.payload["missing"], ["check tool_required de herramienta safety_equipment"]);
  assert.equal(r1.nextState.status, "blocked");
  assert.equal(r1.nextState.steps[0]?.status, "active");
  assert.equal(r1.nextState.domainStates["vehicle.supported_on_jack_stands"], false);

  // (b) Sin precondiciones declaradas.
  const b2 = makeBundle();
  stepAt(loose(b2), 0).preconditions = [];
  const s2 = started(b2);
  const r2 = applyAction(s2, stepSecure());
  assert.equal(r2.feedback.outcome, "blocked");
  assert.equal(r2.feedback.code, "E-SAFETY-GATE");
  assert.deepEqual(evTypes(r2.events), ["SafetyBlocked"]);
  assert.deepEqual(r2.events[0]?.payload["missing"], ["precondiciones no vacías"]);
  assert.equal(r2.nextState.status, "blocked");
  assert.equal(r2.nextState.domainStates["vehicle.supported_on_jack_stands"], false);

  // (c) Sin check tool_required (aunque el paso declare tool).
  const b3 = makeBundle();
  stepAt(loose(b3), 0).checks = [{ type: "safety_gate", rule: "example.parking_brake_set == true" }];
  const s3 = started(b3);
  const r3 = applyAction(s3, stepSecure());
  assert.equal(r3.feedback.outcome, "blocked");
  assert.equal(r3.feedback.code, "E-SAFETY-GATE");
  assert.deepEqual(evTypes(r3.events), ["SafetyBlocked"]);
  assert.deepEqual(r3.events[0]?.payload["missing"], ["check tool_required de herramienta safety_equipment"]);
  assert.equal(r3.nextState.status, "blocked");
  assert.equal(r3.nextState.domainStates["vehicle.supported_on_jack_stands"], false);
});

test("efecto sobre estado no declarado: bloqueo fail-closed E-STATE-UNDECLARED sin aplicar efectos", () => {
  const b = makeBundle();
  stepAt(loose(b), 0).effects = ["example.estado_fantasma"];
  const s = started(b);
  const r = applyAction(s, stepSecure());
  assert.equal(r.feedback.outcome, "blocked");
  assert.equal(r.feedback.code, "E-STATE-UNDECLARED");
  assert.deepEqual(evTypes(r.events), ["SafetyBlocked"]);
  assert.equal(r.events[0]?.payload["step_id"], "example.step.secure_vehicle");
  assert.deepEqual(r.events[0]?.payload["state_refs"], ["example.estado_fantasma"]);
  assert.equal(r.nextState.status, "blocked");
  assert.equal(r.nextState.blocking?.kind, "safety");
  assert.equal(r.nextState.blocking?.code, "E-STATE-UNDECLARED");
  assert.equal(r.nextState.steps[0]?.status, "active");
  assert.equal(Object.prototype.hasOwnProperty.call(r.nextState.domainStates, "example.estado_fantasma"), false);
  assert.equal(r.nextState.domainStates["vehicle.supported_on_jack_stands"], false);
  assert.equal(r.nextState.events.length, s.events.length + 1);
});

test("verificación final: safety_gate falsa bloquea la sesión tras el último paso", () => {
  const out = runActions(makeBundle(), [
    { type: "start_session" },
    stepSecure(),
    stepDrain(),
    { type: "skip_step" },
    stepInstall(),
    stepTorque(),
    { type: "fill", target: "example.fill_port", parameters: { volume: "@spec(example.case.volume)", grade: "@spec(example.fluid.grade)", quality: "@spec(example.fluid.quality)" } },
  ]);
  const state = out.state;
  assert.equal(state.steps[6]?.status, "active");
  assert.equal(state.status, "in_progress");

  const extraSafety: Check = { type: "safety_gate", rule: "example.leak_checked == false" };
  const tampered: SessionState = {
    ...state,
    plan: {
      ...state.plan,
      procedure: {
        ...state.plan.procedure,
        final_checks: [...state.plan.procedure.final_checks, extraSafety],
      },
    },
  };
  const r = applyAction(tampered, stepInspect());
  assert.equal(r.feedback.outcome, "blocked");
  assert.equal(r.feedback.code, "safety_gate_failed");
  assert.ok(r.feedback.message.includes("example.leak_checked == false"));
  assert.deepEqual(evTypes(r.events), ["EffectsApplied", "StepCompleted", "SafetyBlocked"]);
  const ev = r.events[2];
  assert.equal(ev?.payload["step_id"], null);
  assert.equal(ev?.payload["rule"], "example.leak_checked == false");
  assert.deepEqual(ev?.payload["state_refs"], ["example.leak_checked"]);
  assert.equal(r.nextState.status, "blocked");
  assert.equal(r.nextState.blocking?.kind, "safety");
  assert.equal(r.nextState.blocking?.code, "safety_gate_failed");
  assert.equal(r.nextState.blocking?.step_id, null);
  assert.equal(r.nextState.finalChecks.length, 5);
  assert.deepEqual(
    r.nextState.finalChecks.map((c) => c.status),
    ["passed", "passed", "passed", "passed", "failed"],
  );
  assert.equal(r.nextState.events.some((e) => e.type === "SessionCompleted"), false);
});

test("verificación final: check state fallido o medición ausente rechazan con final_check_failed", () => {
  function beforeInspect(): SessionState {
    const out = runActions(makeBundle(), [
      { type: "start_session" },
      stepSecure(),
      stepDrain(),
      { type: "skip_step" },
      stepInstall(),
      stepTorque(),
      {
        type: "fill",
        target: "example.fill_port",
        parameters: {
          volume: "@spec(example.case.volume)",
          grade: "@spec(example.fluid.grade)",
          quality: "@spec(example.fluid.quality)",
        },
      },
    ]);
    assert.equal(out.state.steps[6]?.status, "active");
    return out.state;
  }

  // (a) Check state final incumplido (no protegido): rechazo sin completar.
  const s1 = beforeInspect();
  const extraState: Check = { type: "state", state: "example.drain_plug.installed", equals: false };
  const t1: SessionState = {
    ...s1,
    plan: {
      ...s1.plan,
      procedure: { ...s1.plan.procedure, final_checks: [...s1.plan.procedure.final_checks, extraState] },
    },
  };
  const r1 = applyAction(t1, stepInspect());
  assert.equal(r1.feedback.outcome, "rejected");
  assert.equal(r1.feedback.code, "final_check_failed");
  assert.ok(r1.feedback.message.includes("example.drain_plug.installed"));
  assert.deepEqual(evTypes(r1.events), ["EffectsApplied", "StepCompleted", "ActionRejected"]);
  assert.equal(r1.events[2]?.payload["step_id"], null);
  assert.equal(r1.events[2]?.payload["code"], "final_check_failed");
  assert.equal(r1.nextState.status, "in_progress");
  assert.equal(r1.nextState.blocking, null);
  assert.equal(r1.nextState.finalChecks.length, 5);
  assert.equal(r1.nextState.finalChecks[4]?.status, "failed");
  assert.equal(r1.nextState.events.some((e) => e.type === "SessionCompleted"), false);

  // (b) Medición ausente: sin dato no se da por correcta (S-07).
  const s2 = beforeInspect();
  const t2: SessionState = { ...s2, measurements: [] };
  const r2 = applyAction(t2, stepInspect());
  assert.equal(r2.feedback.outcome, "rejected");
  assert.equal(r2.feedback.code, "final_check_failed");
  assert.ok(r2.feedback.message.includes("medición"));
  assert.ok(r2.feedback.message.includes("example.axle.torque"));
  assert.deepEqual(evTypes(r2.events), ["EffectsApplied", "StepCompleted", "ActionRejected"]);
  assert.equal(r2.nextState.status, "in_progress");
  assert.equal(r2.nextState.finalChecks.length, 4);
  assert.equal(r2.nextState.finalChecks[3]?.type, "measurement");
  assert.equal(r2.nextState.finalChecks[3]?.status, "failed");
  assert.equal(r2.nextState.events.some((e) => e.type === "SessionCompleted"), false);
});
