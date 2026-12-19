// Pruebas del motor determinista: sesión, camino feliz, pasos, mediciones y unidades.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyAction,
  createSession,
  isSessionRejection,
  computeProgress,
  sanitizeUnitProfileSnapshot,
  canonicalJson,
} from "../src/index.ts";
import type {
  Action,
  ApplyResult,
  PackBundle,
  SessionMode,
  SessionState,
  UnitProfileSnapshot,
} from "../src/index.ts";
import {
  makeBundle,
  makeProfile,
  happyPathActions,
  stepSecure,
  stepDrain,
  stepLubricate,
  stepInstall,
  stepTorque,
  stepFill,
  stepInspect,
  REF_SUPPORT,
  REF_GRADE,
  REF_TORQUE,
} from "./fixtures.ts";
import { runActions } from "./helpers.ts";

function newSession(bundle: PackBundle = makeBundle(), profile: unknown = makeProfile()): SessionState {
  const created = createSession(bundle, "example.support_service", "learn", profile);
  if (isSessionRejection(created)) {
    throw new Error("createSession rechazado inesperadamente: " + created.code + " - " + created.detail);
  }
  return created;
}

function started(bundle: PackBundle = makeBundle(), profile: unknown = makeProfile()): SessionState {
  const s = newSession(bundle, profile);
  const r = applyAction(s, { type: "start_session" });
  assert.equal(r.feedback.outcome, "accepted");
  assert.equal(r.feedback.code, "session_started");
  assert.equal(r.nextState.status, "in_progress");
  return r.nextState;
}

function evTypes(events: ReadonlyArray<{ type: string }>): string[] {
  return events.map((e) => e.type);
}

function atTorqueStep(bundle: PackBundle = makeBundle(), profile: UnitProfileSnapshot = makeProfile()): SessionState {
  const out = runActions(
    bundle,
    [{ type: "start_session" }, stepSecure(), stepDrain(), stepLubricate(), stepInstall()],
    profile,
  );
  assert.equal(out.state.status, "in_progress");
  assert.equal(out.state.steps[4]?.status, "active");
  return out.state;
}

const HAPPY_EVENTS = [
  "SessionStarted",
  "StepActivated",
  "EffectsApplied",
  "StepCompleted",
  "StepActivated",
  "EffectsApplied",
  "StepCompleted",
  "StepActivated",
  "EffectsApplied",
  "StepCompleted",
  "StepActivated",
  "EffectsApplied",
  "StepCompleted",
  "StepActivated",
  "MeasurementRecorded",
  "EffectsApplied",
  "StepCompleted",
  "StepActivated",
  "EffectsApplied",
  "StepCompleted",
  "StepActivated",
  "EffectsApplied",
  "StepCompleted",
  "SessionCompleted",
];

test("createSession: sesión ready, pasos bloqueados, estados iniciales y plan congelado", () => {
  const bundle = makeBundle();
  const state = newSession(bundle);
  assert.equal(state.session.procedure_id, "example.support_service");
  assert.equal(state.session.pack_id, "example-demo");
  assert.equal(state.session.pack_version, "0.1.0");
  assert.equal(state.session.pack_hash, bundle.pack_hash);
  assert.equal(state.session.schema_version, "0.1");
  assert.equal(state.session.mode, "learn");
  assert.equal(state.status, "ready");
  assert.equal(state.seq, 0);
  assert.deepEqual(state.events, []);
  assert.equal(state.steps.length, 7);
  for (const st of state.steps) {
    assert.equal(st.status, "locked");
    assert.deepEqual(st.attempts, []);
  }
  assert.equal(state.domainStates["example.parking_brake_set"], true);
  assert.equal(state.domainStates["vehicle.supported_on_jack_stands"], false);
  assert.equal(state.domainStates["example.fluid_drained"], false);
  assert.equal(state.domainStates["lift.support_points.front"], false);

  assert.deepEqual(
    state.plan.specs.map((s) => s.id),
    [
      "example.axle.torque",
      "example.case.volume",
      "example.fluid.grade",
      "example.fluid.quality",
      "lift.support_points.front",
    ],
  );
  assert.deepEqual(
    state.plan.tools.map((t) => t.id),
    ["tool.example_stand", "tool.example_torque_wrench", "tool.example_wrench"],
  );
  assert.deepEqual(
    state.plan.states.map((s) => s.id),
    [
      "example.drain_plug.installed",
      "example.drain_plug.torqued",
      "example.fluid_drained",
      "example.fluid_filled",
      "example.leak_checked",
      "example.parking_brake_set",
      "lift.support_points.front",
      "vehicle.supported_on_jack_stands",
    ],
  );
  assert.equal(state.plan.manifest_entry?.id, "example.support_service");
  assert.equal(state.plan.manifest_entry?.executable, true);
  assert.equal(state.plan.pack_status, "validated");
  assert.equal(state.plan.visual_3d_optional, true);
  assert.equal(state.plan.persistent_notice.declared, true);

  assert.equal(Object.isFrozen(state), true);
  assert.equal(Object.isFrozen(state.steps), true);
  assert.equal(Object.isFrozen(state.steps[0]), true);
  assert.equal(Object.isFrozen(state.domainStates), true);
  assert.equal(Object.isFrozen(state.plan.procedure), true);
  assert.equal(Object.isFrozen(state.plan.procedure.steps[0]), true);

  // El estado no comparte referencias mutables con el bundle de entrada.
  const planSpec = state.plan.specs.find((s) => s.id === "example.axle.torque");
  assert.equal(planSpec?.value, 25);
  (bundle.specs[0] as unknown as Record<string, unknown>)["value"] = 999;
  assert.equal(planSpec?.value, 25);
  const firstStep = bundle.procedures[0]?.steps[0];
  assert.ok(firstStep !== undefined);
  (firstStep as unknown as Record<string, unknown>)["title"] = "CAMBIADO";
  assert.equal(state.plan.procedure.steps[0]?.title, "Apoyar el vehículo en los soportes de gato");

  // Progreso inicial: el paso opcional no cuenta como obligatorio pendiente.
  assert.deepEqual(computeProgress(state), {
    status: "ready",
    total_steps: 7,
    done: 0,
    skipped: 0,
    required_remaining: 6,
    current_step_id: null,
  });
});

test("createSession: rechazos de creación accionables", () => {
  const bundle = makeBundle();
  const badMode = createSession(bundle, "example.support_service", "author" as unknown as SessionMode, makeProfile());
  assert.equal(isSessionRejection(badMode), true);
  if (!isSessionRejection(badMode)) throw new Error("se esperaba rechazo");
  assert.equal(badMode.accepted, false);
  assert.equal(badMode.code, "mode_not_supported");
  assert.match(badMode.detail, /author/);
  assert.ok(badMode.how_to_fix.length > 0);

  const notFound = createSession(bundle, "example.no_existe", "learn", makeProfile());
  assert.equal(isSessionRejection(notFound), true);
  if (!isSessionRejection(notFound)) throw new Error("se esperaba rechazo");
  assert.equal(notFound.code, "procedure_not_found");
  assert.ok(notFound.detail.includes("example.no_existe"));

  const badBundle = { ...makeBundle(), procedures: null } as unknown as PackBundle;
  const invalid = createSession(badBundle, "example.support_service", "learn", makeProfile());
  assert.equal(isSessionRejection(invalid), true);
  if (!isSessionRejection(invalid)) throw new Error("se esperaba rechazo");
  assert.equal(invalid.code, "bundle_invalid");

  const emptyProcBundle = makeBundle();
  (emptyProcBundle.procedures[0] as unknown as Record<string, unknown>)["steps"] = [];
  const noSteps = createSession(emptyProcBundle, "example.support_service", "learn", makeProfile());
  assert.equal(isSessionRejection(noSteps), true);
  if (!isSessionRejection(noSteps)) throw new Error("se esperaba rechazo");
  assert.equal(noSteps.code, "bundle_invalid");
});

test("snapshot de perfil: descarta datos privados y campos desconocidos", () => {
  const rawProfile = {
    ...makeProfile(),
    private_vin_ref: "local:privado-1",
    vin: "TESTVN00000000000",
    matricula: "X-0000-XX",
  };
  const state = newSession(makeBundle(), rawProfile);
  const snap = state.unit_profile_snapshot;
  assert.equal(Object.prototype.hasOwnProperty.call(snap, "private_vin_ref"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(snap, "vin"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(snap, "matricula"), false);
  const serialized = JSON.stringify(state);
  assert.equal(serialized.includes("private_vin_ref"), false);
  assert.equal(serialized.includes("TESTVN00000000000"), false);
  assert.equal(serialized.includes("X-0000-XX"), false);
  assert.equal(snap.year, 2030);
  assert.equal(snap.market, "Mercado Ejemplo");
  assert.equal(snap.transmission, "6AT");
  assert.equal(snap.engine_code, "EX20");
  assert.deepEqual(snap.modifications, []);
  // El objeto de entrada no se muta.
  assert.equal(rawProfile.private_vin_ref, "local:privado-1");

  const empty = sanitizeUnitProfileSnapshot(undefined);
  assert.equal(empty.status, null);
  assert.equal(empty.year, null);
  assert.equal(empty.market, null);
  assert.equal(empty.engine_code, null);
  assert.deepEqual(empty.modifications, []);
  assert.equal(empty.notes, null);
  assert.equal(empty.maintenance_history_available, null);

  const noisy = sanitizeUnitProfileSnapshot({
    status: "raro",
    year: "2030",
    modifications: [1, "ok", null],
    maintenance_history_available: "si",
    mileage_km: Number.NaN,
  });
  assert.equal(noisy.status, null);
  assert.equal(noisy.year, null);
  assert.deepEqual(noisy.modifications, ["ok"]);
  assert.equal(noisy.maintenance_history_available, null);
  assert.equal(noisy.mileage_km, null);
});

test("ready: solo start_session o abort_session; el rechazo no produce efectos", () => {
  const state = newSession();
  const before = canonicalJson(state);

  const r1 = applyAction(state, stepSecure());
  assert.deepEqual(r1.feedback.outcome, "rejected");
  assert.equal(r1.feedback.code, "action_not_accepted");
  assert.ok(r1.feedback.message.includes("ready"));
  assert.ok(r1.feedback.how_to_fix !== null && r1.feedback.how_to_fix.includes("start_session"));
  assert.deepEqual(evTypes(r1.events), ["ActionRejected"]);
  assert.deepEqual(r1.events[0]?.payload["step_id"], null);
  assert.equal(r1.events[0]?.payload["action_type"], "place_tool");
  assert.equal(r1.events[0]?.payload["code"], "action_not_accepted");
  assert.equal(r1.nextState.status, "ready");
  assert.equal(r1.nextState.steps[0]?.status, "locked");
  assert.equal(r1.nextState.seq, 1);
  assert.equal(r1.nextState.events.length, 1);
  assert.equal(r1.progress.status, "ready");
  assert.equal(canonicalJson(state), before);

  for (const action of [{ type: "skip_step" }, { type: "torque" }, { type: "accion_desconocida" }] as Action[]) {
    const r = applyAction(state, action);
    assert.equal(r.feedback.outcome, "rejected");
    assert.equal(r.feedback.code, "action_not_accepted");
    assert.deepEqual(evTypes(r.events), ["ActionRejected"]);
    assert.equal(r.nextState.status, "ready");
    assert.equal(r.nextState.steps[0]?.status, "locked");
  }
});

test("camino feliz completo: eventos, medición, verificación final y estado terminal", () => {
  const actions = happyPathActions();
  const out = runActions(makeBundle(), actions);
  const state = out.state;

  assert.equal(out.results.length, 8);
  assert.equal(out.results[0]?.feedback.code, "session_started");
  for (const r of out.results.slice(1, 7)) {
    assert.equal(r.feedback.outcome, "accepted");
    assert.equal(r.feedback.code, "step_activated");
  }
  const lastResult = out.results[7];
  assert.ok(lastResult !== undefined);
  assert.equal(lastResult.feedback.outcome, "accepted");
  assert.equal(lastResult.feedback.code, "session_completed");
  assert.equal(lastResult.feedback.how_to_fix, null);
  assert.ok(lastResult.feedback.message.includes("Procedimiento completado"));
  assert.equal(lastResult.feedback.message.startsWith("Paso 'example.step.inspect_leak' completado. "), true);

  // Progreso tras iniciar y durante el recorrido.
  assert.deepEqual(out.results[0]?.progress, {
    status: "in_progress",
    total_steps: 7,
    done: 0,
    skipped: 0,
    required_remaining: 6,
    current_step_id: "example.step.secure_vehicle",
  });

  assert.equal(state.status, "completed");
  assert.deepEqual(evTypes(state.events), HAPPY_EVENTS);
  assert.equal(state.events.length, 24);
  assert.equal(state.seq, 24);
  for (let i = 0; i < state.events.length; i++) {
    assert.equal(state.events[i]?.seq, i + 1);
  }

  const startedEvent = state.events[0];
  assert.equal(startedEvent?.type, "SessionStarted");
  assert.equal(startedEvent?.payload["procedure_id"], "example.support_service");
  assert.equal(startedEvent?.payload["mode"], "learn");
  assert.equal(startedEvent?.payload["pack_id"], "example-demo");
  assert.equal(startedEvent?.payload["pack_version"], "0.1.0");
  assert.equal(startedEvent?.payload["pack_hash"], state.session.pack_hash);
  assert.equal(startedEvent?.payload["schema_version"], "0.1");

  const effectsSecure = state.events[2];
  assert.deepEqual(effectsSecure?.payload, {
    step_id: "example.step.secure_vehicle",
    changes: [{ state_id: "vehicle.supported_on_jack_stands", from: false, to: true }],
  });
  const completedEvent = state.events[1];
  assert.equal(completedEvent?.type, "StepActivated");

  const measurementEvent = state.events[14];
  assert.equal(measurementEvent?.type, "MeasurementRecorded");
  assert.equal(measurementEvent?.seq, 15);
  assert.deepEqual(measurementEvent?.payload, {
    step_id: "example.step.torque_plug",
    spec_id: "example.axle.torque",
    value_original: 25,
    unit_original: "N*m",
    value_normalized: 25,
    unit_normalized: "N*m",
    status: "within_tolerance",
    tolerance: { kind: "symmetric", value: 2.5, unit: "N*m" },
  });

  const finalEvent = state.events[23];
  assert.equal(finalEvent?.type, "SessionCompleted");
  assert.deepEqual(finalEvent?.payload, {
    procedure_id: "example.support_service",
    steps_done: 7,
    steps_skipped: 0,
    measurements: 1,
    final_checks_passed: 4,
  });

  assert.equal(state.measurements.length, 1);
  assert.deepEqual(state.measurements[0], {
    step_id: "example.step.torque_plug",
    spec_id: "example.axle.torque",
    value_original: 25,
    unit_original: "N*m",
    value_normalized: 25,
    unit_normalized: "N*m",
    status: "within_tolerance",
    tolerance: { kind: "symmetric", value: 2.5, unit: "N*m" },
    event_seq: 15,
  });

  assert.deepEqual(
    state.finalChecks.map((c) => [c.index, c.type, c.status]),
    [
      [0, "state", "passed"],
      [1, "state", "passed"],
      [2, "safety_gate", "passed"],
      [3, "measurement", "passed"],
    ],
  );
  assert.deepEqual(state.tools_used, [
    "tool.example_stand",
    "tool.example_wrench",
    "tool.example_torque_wrench",
  ]);
  for (const key of Object.keys(state.domainStates)) {
    if (key === "lift.support_points.front") continue;
    assert.equal(state.domainStates[key], true, "estado debería ser true: " + key);
  }
  assert.equal(state.domainStates["lift.support_points.front"], false);
  for (const st of state.steps) {
    assert.equal(st.status, "done");
    assert.equal(st.attempts.length, 1);
    assert.equal(st.attempts[0]?.outcome, "done");
  }
  assert.equal(state.blocking, null);
  assert.equal(state.abort_reason, null);

  assert.deepEqual(computeProgress(state), {
    status: "completed",
    total_steps: 7,
    done: 7,
    skipped: 0,
    required_remaining: 0,
    current_step_id: null,
  });
  assert.deepEqual(out.results[7]?.progress, computeProgress(state));

  // Estado terminal: cualquier acción posterior se rechaza con session_terminal.
  const afterTerminal = applyAction(state, { type: "abort_session" });
  assert.equal(afterTerminal.feedback.outcome, "rejected");
  assert.equal(afterTerminal.feedback.code, "session_terminal");
  assert.deepEqual(evTypes(afterTerminal.events), ["ActionRejected"]);
  assert.equal(afterTerminal.nextState.status, "completed");
  assert.equal(afterTerminal.nextState.events.length, 25);
  assert.equal(state.events.length, 24);
});

test("skip_step: omite el paso opcional y completa el procedimiento sin él", () => {
  const out = runActions(makeBundle(), happyPathActions({ skipOptional: true }));
  const state = out.state;
  assert.equal(state.status, "completed");
  const expected = [
    "SessionStarted",
    "StepActivated",
    "EffectsApplied",
    "StepCompleted",
    "StepActivated",
    "EffectsApplied",
    "StepCompleted",
    "StepActivated",
    "StepSkipped",
    "StepActivated",
    "EffectsApplied",
    "StepCompleted",
    "StepActivated",
    "MeasurementRecorded",
    "EffectsApplied",
    "StepCompleted",
    "StepActivated",
    "EffectsApplied",
    "StepCompleted",
    "StepActivated",
    "EffectsApplied",
    "StepCompleted",
    "SessionCompleted",
  ];
  assert.deepEqual(evTypes(state.events), expected);
  assert.equal(state.events.length, 23);
  assert.equal(state.seq, 23);

  const skipped = state.steps[2];
  assert.equal(skipped?.id, "example.step.lubricate_gasket");
  assert.equal(skipped?.status, "skipped");
  assert.deepEqual(skipped?.attempts, [
    { attempt: 1, action_type: "skip_step", outcome: "done", code: null },
  ]);
  const skipEvent = state.events[8];
  assert.equal(skipEvent?.type, "StepSkipped");
  assert.deepEqual(skipEvent?.payload, { step_id: "example.step.lubricate_gasket" });

  const skipResult = out.results[3];
  assert.equal(skipResult?.feedback.outcome, "accepted");
  assert.equal(skipResult?.feedback.code, "step_activated");
  assert.ok(skipResult?.feedback.message.includes("omitido"));
  assert.deepEqual(evTypes(skipResult?.events ?? []), ["StepSkipped", "StepActivated"]);

  const finalEvent = state.events[22];
  assert.equal(finalEvent?.type, "SessionCompleted");
  assert.deepEqual(finalEvent?.payload, {
    procedure_id: "example.support_service",
    steps_done: 6,
    steps_skipped: 1,
    measurements: 1,
    final_checks_passed: 4,
  });
  assert.deepEqual(computeProgress(state), {
    status: "completed",
    total_steps: 7,
    done: 6,
    skipped: 1,
    required_remaining: 0,
    current_step_id: null,
  });
  assert.equal(state.domainStates["example.leak_checked"], true);
});

test("skip_step sobre paso obligatorio se rechaza sin marcar el paso como fallido", () => {
  const state = started();
  const r = applyAction(state, { type: "skip_step" });
  assert.equal(r.feedback.outcome, "rejected");
  assert.equal(r.feedback.code, "step_not_optional");
  assert.ok(r.feedback.message.includes("example.step.secure_vehicle"));
  assert.deepEqual(evTypes(r.events), ["ActionRejected"]);
  assert.equal(r.events[0]?.payload["step_id"], "example.step.secure_vehicle");
  assert.equal(r.nextState.status, "in_progress");
  assert.equal(r.nextState.steps[0]?.status, "active");
  assert.equal(r.nextState.steps[0]?.attempts.length, 0);
  assert.equal(r.nextState.seq, state.seq + 1);

  // El paso sigue siendo ejecutable normalmente.
  const ok = applyAction(r.nextState, stepSecure());
  assert.equal(ok.feedback.outcome, "accepted");
  assert.equal(ok.nextState.steps[0]?.status, "done");
});

test("abort_session: disponible en ready e in_progress; motivo opcional; sin retorno desde terminal", () => {
  const ready = newSession();
  const a1 = applyAction(ready, { type: "abort_session", reason: "prueba en ready" });
  assert.equal(a1.feedback.outcome, "accepted");
  assert.equal(a1.feedback.code, "session_aborted");
  assert.equal(a1.nextState.status, "aborted");
  assert.equal(a1.nextState.abort_reason, "prueba en ready");
  assert.deepEqual(evTypes(a1.events), ["SessionAborted"]);
  assert.deepEqual(a1.events[0]?.payload, { reason: "prueba en ready", from_status: "ready" });
  assert.equal(a1.progress.status, "aborted");
  assert.equal(a1.progress.required_remaining, 6);

  const a2 = applyAction(applyAction(ready, { type: "abort_session" }).nextState, { type: "start_session" });
  assert.equal(a2.feedback.outcome, "rejected");
  assert.equal(a2.feedback.code, "session_terminal");
  assert.equal(a2.nextState.status, "aborted");
  assert.equal(a2.nextState.events.length, 2);

  const inProgress = started();
  const a3 = applyAction(inProgress, { type: "abort_session", reason: "   " });
  assert.equal(a3.feedback.outcome, "accepted");
  assert.equal(a3.feedback.code, "session_aborted");
  assert.equal(a3.nextState.status, "aborted");
  assert.equal(a3.nextState.abort_reason, null);
  assert.deepEqual(a3.events[0]?.payload, { reason: null, from_status: "in_progress" });
  assert.equal(a3.nextState.steps[0]?.status, "active");

  const a4 = applyAction(a3.nextState, stepSecure());
  assert.equal(a4.feedback.outcome, "rejected");
  assert.equal(a4.feedback.code, "session_terminal");
  assert.equal(a4.nextState.status, "aborted");
  assert.equal(a4.nextState.steps[0]?.status, "active");
});

test("fallo de paso: acción/target/herramienta/parámetros incorrectos marcan failed y es reintentable", () => {
  const state = started();
  const before = canonicalJson(state);

  const wrongTarget: Action = { ...stepSecure(), target: "example.drain_plug" };
  const noTool: Action = {
    type: "place_tool",
    target: "example.support_points",
    parameters: { support_points: REF_SUPPORT },
  };
  const wrongTool: Action = { ...stepSecure(), tool: "tool.example_wrench" };
  const extraKeys: Action = {
    ...stepSecure(),
    parameters: { support_points: REF_SUPPORT, extra: true },
  };
  const wrongParamValue: Action = {
    ...stepSecure(),
    parameters: { support_points: "@spec(example.axle.torque)" },
  };
  const missingKeys: Action = { ...stepSecure(), parameters: {} };

  const cases: Array<[Action, string]> = [
    [stepDrain(), "action_not_accepted"],
    [wrongTarget, "target_mismatch"],
    [wrongTool, "tool_mismatch"],
    [noTool, "tool_mismatch"],
    [extraKeys, "parameters_mismatch"],
    [missingKeys, "parameters_mismatch"],
    [wrongParamValue, "parameters_mismatch"],
  ];

  let current = state;
  let attempts = 0;
  for (const [action, expectedCode] of cases) {
    const r = applyAction(current, action);
    attempts += 1;
    assert.equal(r.feedback.outcome, "rejected", "código esperado " + expectedCode);
    assert.equal(r.feedback.code, expectedCode);
    assert.ok(r.feedback.how_to_fix !== null && r.feedback.how_to_fix.length > 0);
    assert.deepEqual(evTypes(r.events), ["ActionRejected", "StepFailed"]);
    assert.equal(r.events[0]?.payload["code"], expectedCode);
    assert.equal(r.events[0]?.payload["step_id"], "example.step.secure_vehicle");
    assert.equal(r.events[1]?.payload["code"], expectedCode);
    assert.equal(r.events[1]?.payload["attempt"], attempts);
    assert.equal(r.nextState.status, "in_progress");
    assert.equal(r.nextState.steps[0]?.status, "failed");
    assert.equal(r.nextState.steps[0]?.attempts.length, attempts);
    assert.equal(r.nextState.steps[0]?.attempts[attempts - 1]?.outcome, "failed");
    assert.equal(r.nextState.steps[0]?.attempts[attempts - 1]?.code, expectedCode);
    assert.equal(r.nextState.domainStates["vehicle.supported_on_jack_stands"], false);
    assert.equal(r.progress.current_step_id, "example.step.secure_vehicle");
    current = r.nextState;
  }
  assert.equal(canonicalJson(state), before);
  assert.equal(state.steps[0]?.status, "active");
  assert.equal(state.steps[0]?.attempts.length, 0);

  const ok = applyAction(current, stepSecure());
  assert.equal(ok.feedback.outcome, "accepted");
  assert.equal(ok.feedback.code, "step_activated");
  assert.equal(ok.nextState.status, "in_progress");
  assert.equal(ok.nextState.steps[0]?.status, "done");
  assert.equal(ok.nextState.steps[0]?.attempts.length, attempts + 1);
  const lastAttempt = ok.nextState.steps[0]?.attempts[attempts];
  assert.deepEqual(lastAttempt, {
    attempt: attempts + 1,
    action_type: "place_tool",
    outcome: "done",
    code: null,
  });
  assert.equal(ok.nextState.steps[1]?.status, "active");
  assert.equal(ok.nextState.domainStates["vehicle.supported_on_jack_stands"], true);
  assert.equal(ok.progress.current_step_id, "example.step.drain_fluid");
  assert.equal(ok.progress.done, 1);
});

test("paso sin herramienta declarada: introducir tool se rechaza con tool_mismatch", () => {
  const out = runActions(makeBundle(), [{ type: "start_session" }, stepSecure(), stepDrain()]);
  assert.equal(out.state.steps[2]?.status, "active");
  const withTool: Action = { ...stepLubricate(), tool: "tool.example_wrench" };
  const r = applyAction(out.state, withTool);
  assert.equal(r.feedback.code, "tool_mismatch");
  assert.equal(r.nextState.steps[2]?.status, "failed");
  const ok = applyAction(r.nextState, stepLubricate());
  assert.equal(ok.feedback.outcome, "accepted");
  assert.equal(ok.nextState.steps[2]?.status, "done");
  assert.equal(ok.nextState.steps[2]?.attempts.length, 2);
  // El paso opcional sin efectos registra EffectsApplied con changes vacío.
  assert.deepEqual(ok.events[0]?.type, "EffectsApplied");
  assert.deepEqual(ok.events[0]?.payload, { step_id: "example.step.lubricate_gasket", changes: [] });
});

test("parámetros de paso: claves exactas, tipos y valores", () => {
  const out = runActions(
    makeBundle(),
    [{ type: "start_session" }, stepSecure(), stepDrain(), stepLubricate()],
  );
  const state = out.state;
  assert.equal(state.steps[3]?.status, "active");

  const badCases: Action[] = [
    { type: "install", target: "example.drain_plug", tool: "tool.example_wrench", parameters: {} },
    { type: "install", target: "example.drain_plug", tool: "tool.example_wrench", parameters: { threads: 4, extra: 1 } },
    { type: "install", target: "example.drain_plug", tool: "tool.example_wrench", parameters: { threads: 3 } },
    { type: "install", target: "example.drain_plug", tool: "tool.example_wrench", parameters: { threads: "4" } },
    { type: "install", target: "example.drain_plug", tool: "tool.example_wrench", parameters: { threads: true } },
  ];
  let current = state;
  for (const action of badCases) {
    const r = applyAction(current, action);
    assert.equal(r.feedback.code, "parameters_mismatch");
    assert.equal(r.nextState.steps[3]?.status, "failed");
    current = r.nextState;
  }
  const ok = applyAction(current, stepInstall(4));
  assert.equal(ok.feedback.outcome, "accepted");
  assert.equal(ok.nextState.steps[3]?.status, "done");
  assert.equal(ok.nextState.steps[3]?.attempts.length, badCases.length + 1);
});

test("parámetro @spec: se acepta la referencia o el número igual al valor verificado", () => {
  const s1 = atTorqueStep();
  const r1 = applyAction(s1, stepTorque(25, "N*m", 25));
  assert.equal(r1.feedback.outcome, "accepted");
  assert.equal(r1.nextState.steps[4]?.status, "done");
  assert.equal(r1.nextState.measurements[0]?.status, "within_tolerance");

  const s2 = atTorqueStep();
  const r2 = applyAction(s2, stepTorque(25, "N*m", 25.5));
  assert.equal(r2.feedback.outcome, "rejected");
  assert.equal(r2.feedback.code, "parameters_mismatch");
  assert.equal(r2.nextState.steps[4]?.status, "failed");
  assert.equal(r2.nextState.measurements.length, 0);

  const s3 = atTorqueStep();
  const r3 = applyAction(s3, stepTorque(25, "N*m", true));
  assert.equal(r3.feedback.code, "parameters_mismatch");
  assert.equal(r3.nextState.measurements.length, 0);

  const s4 = atTorqueStep();
  const r4 = applyAction(s4, stepTorque(25, "N*m", null));
  assert.equal(r4.feedback.code, "parameters_mismatch");
  assert.equal(r4.feedback.outcome, "rejected");
});

test("medición: tolerancia simétrica con límites inclusivos, fuera de tolerancia y reintento", () => {
  const within = applyAction(atTorqueStep(), stepTorque(27.5, "N*m"));
  assert.equal(within.feedback.outcome, "accepted");
  assert.equal(within.nextState.measurements[0]?.status, "within_tolerance");
  assert.equal(within.nextState.measurements[0]?.value_normalized, 27.5);

  const withinLow = applyAction(atTorqueStep(), stepTorque(22.5, "N*m"));
  assert.equal(withinLow.feedback.outcome, "accepted");
  assert.equal(withinLow.nextState.measurements[0]?.status, "within_tolerance");

  const lowOut = applyAction(atTorqueStep(), stepTorque(22.49, "N*m"));
  assert.equal(lowOut.feedback.outcome, "rejected");
  assert.equal(lowOut.feedback.code, "out_of_tolerance");

  const s = atTorqueStep();
  const sBefore = canonicalJson(s);
  const rOut = applyAction(s, stepTorque(27.6, "N*m"));
  assert.equal(rOut.feedback.outcome, "rejected");
  assert.equal(rOut.feedback.code, "out_of_tolerance");
  assert.ok(rOut.feedback.how_to_fix !== null);
  assert.deepEqual(evTypes(rOut.events), ["MeasurementRecorded", "ActionRejected", "StepFailed"]);
  assert.equal(rOut.nextState.status, "in_progress");
  assert.equal(rOut.nextState.steps[4]?.status, "failed");
  assert.equal(rOut.nextState.domainStates["example.drain_plug.torqued"], false);
  assert.equal(rOut.nextState.measurements.length, 1);
  const rec = rOut.nextState.measurements[0];
  assert.equal(rec?.status, "out_of_tolerance");
  assert.equal(rec?.value_original, 27.6);
  assert.equal(rec?.unit_original, "N*m");
  assert.equal(rec?.value_normalized, 27.6);
  assert.equal(rec?.unit_normalized, "N*m");
  assert.deepEqual(rec?.tolerance, { kind: "symmetric", value: 2.5, unit: "N*m" });
  assert.equal(rOut.events[0]?.payload["status"], "out_of_tolerance");
  assert.equal(rOut.events[0]?.payload["code"], undefined);
  assert.equal(rOut.events[1]?.payload["code"], "out_of_tolerance");
  assert.equal(rOut.events[2]?.payload["code"], "out_of_tolerance");
  assert.equal(rec?.event_seq, rOut.events[0]?.seq);
  assert.equal(canonicalJson(s), sBefore);

  const retry = applyAction(rOut.nextState, stepTorque(25, "N*m"));
  assert.equal(retry.feedback.outcome, "accepted");
  assert.equal(retry.nextState.steps[4]?.status, "done");
  assert.equal(retry.nextState.steps[4]?.attempts.length, 2);
  assert.equal(retry.nextState.domainStates["example.drain_plug.torqued"], true);
  assert.equal(retry.nextState.measurements.length, 2);
  assert.equal(retry.nextState.measurements[0]?.status, "out_of_tolerance");
  assert.equal(retry.nextState.measurements[1]?.status, "within_tolerance");
  assert.equal(retry.nextState.measurements[1]?.value_original, 25);
  assert.equal(retry.nextState.measurements[1]?.event_seq, 18);
  assert.equal(retry.nextState.measurements[1]?.event_seq, retry.events[0]?.seq);
});

test("medición: unidad desconocida, textual o de dimensión incompatible se rechaza con E-UNIT", () => {
  const s = atTorqueStep();
  const badUnits = ["ft*lb", "L", "SAE"];
  let current = s;
  for (let i = 0; i < badUnits.length; i++) {
    const unit = badUnits[i] as string;
    const r = applyAction(current, stepTorque(25, unit));
    assert.equal(r.feedback.outcome, "rejected", "unidad: " + unit);
    assert.equal(r.feedback.code, "E-UNIT");
    assert.deepEqual(evTypes(r.events), ["MeasurementRecorded", "ActionRejected", "StepFailed"]);
    assert.equal(r.nextState.status, "in_progress");
    assert.equal(r.nextState.steps[4]?.status, "failed");
    const rec = r.nextState.measurements[i];
    assert.equal(rec?.status, "rejected_unit");
    assert.equal(rec?.unit_original, unit);
    assert.equal(rec?.value_normalized, null);
    assert.equal(rec?.unit_normalized, null);
    assert.equal(rec?.tolerance, null);
    assert.equal(rec?.spec_id, "example.axle.torque");
    assert.equal(rec?.value_original, 25);
    assert.equal(rec?.event_seq, r.events[0]?.seq);
    current = r.nextState;
  }
  assert.equal(current.measurements.length, badUnits.length);

  const ok = applyAction(current, stepTorque(25, "N*m"));
  assert.equal(ok.feedback.outcome, "accepted");
  assert.equal(ok.nextState.measurements.length, badUnits.length + 1);
  assert.equal(ok.nextState.measurements[badUnits.length]?.status, "within_tolerance");
  assert.equal(ok.nextState.steps[4]?.status, "done");
});

test("medición: el paso que exige measurement rechaza formas inválidas sin registrar medición", () => {
  const base: Action = {
    type: "torque",
    target: "example.drain_plug",
    tool: "tool.example_torque_wrench",
    parameters: { torque: REF_TORQUE },
  };
  const invalid: Action[] = [
    base,
    { ...base, measurement: null },
    { ...base, measurement: { value: "25" as unknown as number, unit: "N*m" } },
    { ...base, measurement: { value: Number.NaN, unit: "N*m" } },
    { ...base, measurement: { value: 25, unit: "" } },
  ];
  let current = atTorqueStep();
  for (const action of invalid) {
    const r = applyAction(current, action);
    assert.equal(r.feedback.outcome, "rejected");
    assert.equal(r.feedback.code, "parameters_mismatch");
    assert.deepEqual(evTypes(r.events), ["ActionRejected", "StepFailed"]);
    assert.equal(r.nextState.measurements.length, 0);
    assert.equal(r.nextState.steps[4]?.status, "failed");
    assert.equal(r.nextState.domainStates["example.drain_plug.torqued"], false);
    current = r.nextState;
  }
  const ok = applyAction(current, stepTorque(25, "N*m"));
  assert.equal(ok.feedback.outcome, "accepted");
  assert.equal(ok.nextState.measurements.length, 1);
});

test("medición: conversión de unidades y normalización canónica en rango (mL a L)", () => {
  function bundleWithVolume(): PackBundle {
    const b = makeBundle();
    const specs = b.specs as unknown as Array<Record<string, unknown>>;
    const torque = specs.find((s) => s["id"] === "example.axle.torque");
    assert.ok(torque !== undefined);
    if (torque === undefined) throw new Error("spec no encontrada");
    torque["unit"] = "L";
    torque["value"] = 4.5;
    torque["tolerance"] = { kind: "range", min: 4.4, max: 4.6 };
    return b;
  }
  const baseActions: Action[] = [{ type: "start_session" }, stepSecure(), stepDrain(), stepLubricate(), stepInstall()];

  const out = runActions(bundleWithVolume(), [...baseActions, stepTorque(4500, "mL")]);
  const m = out.state.measurements[0];
  assert.equal(out.state.status, "in_progress");
  assert.equal(out.state.steps[4]?.status, "done");
  assert.equal(out.state.steps[5]?.status, "active");
  assert.equal(m?.status, "within_tolerance");
  assert.equal(m?.value_original, 4500);
  assert.equal(m?.unit_original, "mL");
  assert.equal(m?.value_normalized, 4.5);
  assert.equal(m?.unit_normalized, "L");
  assert.deepEqual(m?.tolerance, { kind: "range", min: 4.4, max: 4.6, unit: "L" });

  const over = runActions(bundleWithVolume(), [...baseActions, stepTorque(4601, "mL")]);
  assert.equal(over.results[5]?.feedback.outcome, "rejected");
  assert.equal(over.results[5]?.feedback.code, "out_of_tolerance");
  assert.equal(over.state.measurements[0]?.status, "out_of_tolerance");
  assert.equal(over.state.measurements[0]?.value_normalized, 4.601);
  assert.equal(over.state.measurements[0]?.unit_normalized, "L");

  // tolerance.unit en mL se convierte a la unidad canónica de la dimensión (L).
  const b2 = bundleWithVolume();
  const torque2 = (b2.specs as unknown as Array<Record<string, unknown>>).find((s) => s["id"] === "example.axle.torque");
  assert.ok(torque2 !== undefined);
  if (torque2 !== undefined) torque2["tolerance"] = { kind: "range", min: 4400, max: 4600, unit: "mL" };
  const out2 = runActions(b2, [...baseActions, stepTorque(4.5, "L")]);
  assert.equal(out2.state.measurements[0]?.status, "within_tolerance");
  assert.deepEqual(out2.state.measurements[0]?.tolerance, { kind: "range", min: 4.4, max: 4.6, unit: "L" });
  assert.equal(out2.state.measurements[0]?.value_normalized, 4.5);
  assert.equal(out2.state.measurements[0]?.unit_normalized, "L");
});

test("determinismo e inmutabilidad: dos ejecuciones y estados intermedios intactos", () => {
  const a = runActions(makeBundle(), happyPathActions());
  const b = runActions(makeBundle(), happyPathActions());
  assert.equal(a.state.events.length, b.state.events.length);
  assert.equal(canonicalJson(a.state), canonicalJson(b.state));
  assert.equal(a.results[0]?.nextState.events.length, 2);
  assert.equal(a.state.events.length, 24);
  // El estado congelado no se puede mutar en modo estricto.
  assert.throws(() => {
    (a.state as unknown as Record<string, unknown>)["status"] = "ready";
  }, TypeError);
});

test("cierre con inspect: registra el efecto de fugas y completa la sesión", () => {
  const out = runActions(
    makeBundle(),
    [
      { type: "start_session" },
      stepSecure(),
      stepDrain(),
      stepLubricate(),
      stepInstall(),
      stepTorque(),
      stepFill(),
      stepInspect(),
    ],
  );
  assert.equal(out.state.status, "completed");
  assert.equal(out.state.domainStates["example.leak_checked"], true);
  const inspectResult = out.results[7];
  assert.equal(inspectResult?.feedback.code, "session_completed");
  assert.deepEqual(evTypes(inspectResult?.events ?? []), ["EffectsApplied", "StepCompleted", "SessionCompleted"]);
});
