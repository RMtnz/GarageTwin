// Pruebas del contrato v0.2 en @garage-twin/sim-core (ADR-0012):
// efectos con valor, acción lower_vehicle, gate «vehículo en el suelo» y replay determinista.
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyAction, createSession, isSessionRejection, replay, stateDigest } from "../src/index.ts";
import type { Action, PackBundle, SessionState } from "../src/index.ts";
import { makeBundle, makeProfile, REF_SUPPORT, REF_TORQUE, stepSecure } from "./fixtures.ts";
import { happyPathV02Actions, makeBundleV02, stepLower, stepStartEngine } from "./fixtures-v02.ts";
import { runActions } from "./helpers.ts";

interface LooseStep {
  id: string;
  action_type: string;
  target: string;
  tool?: string | null;
  parameters?: Record<string, unknown>;
  preconditions: string[];
  effects: unknown[];
  checks: Array<Record<string, unknown>>;
  safety_gate?: boolean;
  optional?: boolean;
}
interface LooseProcedure {
  id: string;
  final_checks: unknown[];
  steps: LooseStep[];
}
interface LooseBundle {
  schema_version: string;
  manifest: { schema: string; procedures: Array<Record<string, unknown>> };
  specs: Array<Record<string, unknown>>;
  procedures: LooseProcedure[];
}
function loose(b: PackBundle): LooseBundle {
  return b as unknown as LooseBundle;
}
function procOf(b: LooseBundle): LooseProcedure {
  const p = b.procedures[0];
  if (p === undefined) throw new Error("falta el procedimiento en el bundle de prueba");
  return p;
}
function stepAt(b: LooseBundle, index: number): LooseStep {
  const st = procOf(b).steps[index];
  if (st === undefined) throw new Error("falta el paso " + String(index));
  return st;
}
function runUntilLower(bundle: PackBundle): SessionState {
  const prep = happyPathV02Actions().slice(0, 7);
  const out = runActions(bundle, prep);
  for (const r of out.results) assert.equal(r.feedback.outcome, "accepted");
  assert.equal(out.state.steps[6]?.status, "active");
  return out.state;
}

test("v0.2: camino feliz con efectos con valor, lower_vehicle y arranque en el suelo", () => {
  const out = runActions(makeBundleV02(), happyPathV02Actions());
  const state = out.state;
  assert.equal(state.status, "completed");
  assert.equal(state.session.schema_version, "0.2");
  assert.equal(state.session.pack_hash, makeBundleV02().pack_hash);
  assert.equal(state.domainStates["vehicle.supported_on_jack_stands"], false);
  assert.equal(state.domainStates["example.engine_running"], true);
  assert.equal(state.domainStates["example.leak_checked"], true);
  assert.equal(state.domainStates["example.fluid_filled"], true);
  assert.equal(state.steps.length, 9);
  assert.equal(state.steps.every((s) => s.status === "done"), true);
  assert.deepEqual(state.finalChecks.map((c) => c.status), ["passed", "passed", "passed", "passed"]);
  assert.equal(state.finalChecks[2]?.detail, "vehicle.supported_on_jack_stands == false es verdadera");
  assert.equal(state.measurements.length, 1);
  assert.equal(state.measurements[0]?.status, "within_tolerance");
  assert.deepEqual(
    out.results.map((r) => r.feedback.outcome),
    new Array(10).fill("accepted"),
  );
  assert.equal(out.results[9]?.feedback.code, "session_completed");
  assert.equal(out.results[0]?.feedback.code, "session_started");

  // Activación: efecto con valor true sobre el estado protegido.
  const secureEvents = out.results[1]?.events ?? [];
  assert.deepEqual(secureEvents.map((e) => e.type), ["EffectsApplied", "StepCompleted", "StepActivated"]);
  assert.deepEqual(secureEvents[0]?.payload, {
    step_id: "example.step.secure_vehicle",
    changes: [{ state_id: "vehicle.supported_on_jack_stands", from: false, to: true }],
  });
  // Bajada/retirada: efecto con valor false sobre el estado protegido.
  const lowerEvents = out.results[7]?.events ?? [];
  assert.deepEqual(lowerEvents.map((e) => e.type), ["EffectsApplied", "StepCompleted", "StepActivated"]);
  assert.deepEqual(lowerEvents[0]?.payload, {
    step_id: "example.step.lower_vehicle",
    changes: [{ state_id: "vehicle.supported_on_jack_stands", from: true, to: false }],
  });
  // Arranque: efecto con valor true sobre un estado no protegido.
  const startEvents = out.results[8]?.events ?? [];
  assert.deepEqual(startEvents.map((e) => e.type), ["EffectsApplied", "StepCompleted", "StepActivated"]);
  assert.deepEqual(startEvents[0]?.payload, {
    step_id: "example.step.start_engine",
    changes: [{ state_id: "example.engine_running", from: false, to: true }],
  });
  // Cierre con verificación final.
  const inspectEvents = out.results[9]?.events ?? [];
  assert.deepEqual(inspectEvents.map((e) => e.type), ["EffectsApplied", "StepCompleted", "SessionCompleted"]);

  // Los eventos son append-only con seq consecutiva desde 1.
  assert.equal(state.seq, state.events.length);
  assert.deepEqual(
    state.events.map((e) => e.seq),
    state.events.map((_, i) => i + 1),
  );

  // Omitir el paso opcional sigue siendo válido en v0.2 y produce otro digest.
  const skipped = runActions(makeBundleV02(), happyPathV02Actions({ skipOptional: true }));
  assert.equal(skipped.state.status, "completed");
  assert.equal(skipped.state.steps[2]?.status, "skipped");
  assert.equal(skipped.state.domainStates["vehicle.supported_on_jack_stands"], false);
  assert.notEqual(stateDigest(state), stateDigest(skipped.state));
});

test("v0.2: replay determinista (mismo bundle, unidad y acciones => mismo digest)", () => {
  const request = {
    procedure_id: "example.support_service",
    mode: "learn" as const,
    unit_profile_snapshot: makeProfile(),
    actions: happyPathV02Actions(),
  };
  const r1 = replay(makeBundleV02(), request);
  const r2 = replay(makeBundleV02(), request);
  assert.deepEqual(r1, r2);
  assert.equal(r1.ok, true);
  assert.equal(r1.rejection, null);
  assert.deepEqual(r1.pack, {
    pack_id: "example-demo",
    pack_version: "0.1.0",
    pack_hash: makeBundleV02().pack_hash,
    schema_version: "0.2",
  });
  assert.match(r1.digest, /^[0-9a-f]{64}$/);
  assert.equal(r1.feedback_log.length, 10);
  const final = r1.final_state;
  assert.ok(final !== null);
  if (final === null) throw new Error("se esperaba estado final");
  assert.equal(final.status, "completed");
  assert.equal(final.domainStates["vehicle.supported_on_jack_stands"], false);
  assert.deepEqual(r1.events, final.events);
  assert.equal(r1.feedback_log[7]?.action_type, "lower_vehicle");
  assert.equal(r1.feedback_log[7]?.feedback.outcome, "accepted");
  assert.equal(r1.feedback_log[8]?.action_type, "start_engine");
  assert.equal(r1.feedback_log[8]?.feedback.outcome, "accepted");
  assert.equal(r1.feedback_log[9]?.feedback.code, "session_completed");
  const stateDigestFinal = stateDigest(final);
  assert.equal(r1.feedback_log[9]?.state_digest, stateDigestFinal);

  // El mismo flujo con el bundle v0.1 de ejemplo no completa igual (no admite lower_vehicle).
  const v01 = replay(makeBundle(), request);
  assert.equal(v01.ok, true);
  assert.equal(v01.final_state?.status, "completed");
  assert.notEqual(v01.digest, r1.digest);
});

test("v0.2 fail-closed: start_engine se bloquea con el estado protegido activo antes que gates y precondiciones", () => {
  const b = makeBundleV02();
  const lb = loose(b);
  const proc = procOf(lb);
  const secure = stepAt(lb, 0);
  const start = stepAt(lb, 7);
  assert.equal(start.action_type, "start_engine");
  // Bundle manipulado (saltándose el compilador): start_engine justo después de la activación,
  // sin gates y con precondiciones sin cumplir. La prohibición debe ser incondicional.
  start.checks = [];
  start.preconditions = ["example.drain_plug.torqued", "example.fluid_filled"];
  proc.steps = [secure, start, stepAt(lb, 1), stepAt(lb, 2), stepAt(lb, 3), stepAt(lb, 4), stepAt(lb, 5), stepAt(lb, 6), stepAt(lb, 8)];
  const out = runActions(b, [{ type: "start_session" }, { type: "place_tool", target: "example.support_points", tool: "tool.example_stand", parameters: { support_points: REF_SUPPORT } }, stepStartEngine()]);
  const blocked = out.results[2];
  assert.equal(blocked?.feedback.outcome, "blocked");
  assert.equal(blocked?.feedback.code, "E-SAFETY-GATE");
  assert.ok(blocked?.feedback.message.includes("prohibido ejecutar start_engine con el estado protegido 'vehicle.supported_on_jack_stands' activo"));
  assert.deepEqual(blocked?.events.map((e) => e.type), ["SafetyBlocked"]);
  assert.equal(blocked?.events[0]?.payload["step_id"], "example.step.start_engine");
  assert.equal(blocked?.events[0]?.payload["code"], "E-SAFETY-GATE");
  assert.equal(blocked?.events[0]?.payload["rule"], "vehicle.supported_on_jack_stands == false");
  assert.deepEqual(blocked?.events[0]?.payload["missing"], ["vehicle.supported_on_jack_stands"]);
  assert.equal(out.state.status, "blocked");
  assert.equal(out.state.blocking?.kind, "safety");
  assert.equal(out.state.blocking?.code, "E-SAFETY-GATE");
  assert.equal(out.state.blocking?.step_id, "example.step.start_engine");
  assert.equal(out.state.domainStates["vehicle.supported_on_jack_stands"], true);
  assert.equal(out.state.domainStates["example.engine_running"], false);
  assert.equal(out.state.steps[1]?.status, "active");
});

test("v0.2 fail-closed: solo un paso lower_vehicle con requisitos completos puede desactivar el estado protegido", () => {
  // (a) acción distinta de lower_vehicle.
  const b1 = makeBundleV02();
  stepAt(loose(b1), 6).action_type = "inspect";
  const r1 = applyAction(runUntilLower(b1), {
    type: "inspect",
    target: "example.support_points",
    tool: "tool.example_stand",
    parameters: { support_points: REF_SUPPORT },
  });
  assert.equal(r1.feedback.outcome, "blocked");
  assert.equal(r1.feedback.code, "E-SAFETY-GATE");
  assert.ok(r1.feedback.message.includes("no cumple los requisitos para desactivar el estado protegido (vehicle.supported_on_jack_stands): falta action_type lower_vehicle"));
  assert.deepEqual(r1.events.map((e) => e.type), ["SafetyBlocked"]);
  assert.equal(r1.nextState.domainStates["vehicle.supported_on_jack_stands"], true);
  assert.equal(r1.nextState.steps[6]?.status, "active");

  // (b) support_points distinto del usado en la activación vigente.
  const b2 = makeBundleV02();
  const lb2 = loose(b2);
  const frontSpec = lb2.specs.find((s) => s["id"] === "lift.support_points.front");
  assert.ok(frontSpec !== undefined);
  if (frontSpec === undefined) throw new Error("falta la spec de puntos de apoyo");
  lb2.specs.push({
    ...frontSpec,
    id: "lift.support_points.rear",
    label: "Puntos de apoyo traseros de ejemplo para soportes de gato",
  });
  stepAt(lb2, 6).parameters = { support_points: "@spec(lift.support_points.rear)" };
  const r2 = applyAction(runUntilLower(b2), {
    type: "lower_vehicle",
    target: "example.support_points",
    tool: "tool.example_stand",
    parameters: { support_points: "@spec(lift.support_points.rear)" },
  });
  assert.equal(r2.feedback.outcome, "blocked");
  assert.equal(r2.feedback.code, "E-SAFETY-GATE");
  assert.ok(r2.feedback.message.includes("falta support_points coincidente con el paso de activación"));
  assert.equal(r2.nextState.domainStates["vehicle.supported_on_jack_stands"], true);

  // (c) sin check tool_required de una herramienta con safety_equipment: true.
  const b3 = makeBundleV02();
  stepAt(loose(b3), 6).checks = [{ type: "safety_gate", rule: "example.parking_brake_set == true" }];
  const r3 = applyAction(runUntilLower(b3), stepLower());
  assert.equal(r3.feedback.outcome, "blocked");
  assert.equal(r3.feedback.code, "E-SAFETY-GATE");
  assert.ok(r3.feedback.message.includes("falta check tool_required de herramienta safety_equipment"));
  assert.equal(r3.nextState.domainStates["vehicle.supported_on_jack_stands"], true);

  // (d) sin la precondición del propio estado protegido.
  const b4 = makeBundleV02();
  stepAt(loose(b4), 6).preconditions = ["example.parking_brake_set"];
  const r4 = applyAction(runUntilLower(b4), stepLower());
  assert.equal(r4.feedback.outcome, "blocked");
  assert.equal(r4.feedback.code, "E-SAFETY-GATE");
  assert.ok(r4.feedback.message.includes("falta precondición del estado protegido"));
  assert.equal(r4.nextState.domainStates["vehicle.supported_on_jack_stands"], true);
  assert.equal(r4.nextState.status, "blocked");
});

test("v0.2 fail-closed: formas de efecto inválidas y efectos con valor en bundle v0.1", () => {
  // (a) bundle con schema_version 0.1 que contiene un efecto con valor explícito.
  const b1 = makeBundleV02();
  loose(b1).schema_version = "0.1";
  const out1 = runActions(b1, [{ type: "start_session" }, { type: "place_tool", target: "example.support_points", tool: "tool.example_stand", parameters: { support_points: REF_SUPPORT } }]);
  const res1 = out1.results[1];
  assert.equal(res1?.feedback.outcome, "blocked");
  assert.equal(res1?.feedback.code, "E-STATE-TYPE");
  assert.ok(res1?.feedback.message.includes("schema_version 0.1"));
  assert.equal(out1.state.domainStates["vehicle.supported_on_jack_stands"], false);
  assert.equal(out1.state.status, "blocked");

  // (b) efecto con forma inválida (sin value booleano).
  const b2 = makeBundleV02();
  stepAt(loose(b2), 6).effects = [{ state: "vehicle.supported_on_jack_stands" }];
  const r2 = applyAction(runUntilLower(b2), stepLower());
  assert.equal(r2.feedback.outcome, "blocked");
  assert.equal(r2.feedback.code, "E-STATE-TYPE");
  assert.ok(r2.feedback.message.includes("forma inválida"));
  assert.equal(r2.nextState.domainStates["vehicle.supported_on_jack_stands"], true);

  // (c) efectos contradictorios sobre el mismo estado en el mismo paso.
  const b3 = makeBundleV02();
  stepAt(loose(b3), 6).effects = [
    { state: "vehicle.supported_on_jack_stands", value: false },
    { state: "vehicle.supported_on_jack_stands", value: true },
  ];
  const r3 = applyAction(runUntilLower(b3), stepLower());
  assert.equal(r3.feedback.outcome, "blocked");
  assert.equal(r3.feedback.code, "E-STATE-TYPE");
  assert.ok(r3.feedback.message.includes("contradictorios"));
  assert.equal(r3.nextState.domainStates["vehicle.supported_on_jack_stands"], true);

  // (d) efecto sobre estado no declarado.
  const b4 = makeBundleV02();
  stepAt(loose(b4), 6).effects = [{ state: "example.ghost_state", value: false }];
  const r4 = applyAction(runUntilLower(b4), stepLower());
  assert.equal(r4.feedback.outcome, "blocked");
  assert.equal(r4.feedback.code, "E-STATE-UNDECLARED");
  assert.ok(r4.feedback.message.includes("example.ghost_state"));
  assert.equal(r4.nextState.domainStates["vehicle.supported_on_jack_stands"], true);

  // (e) createSession rechaza schema_version desconocidos y acepta 0.1 y 0.2.
  const b5 = makeBundleV02();
  loose(b5).schema_version = "0.3";
  const rej = createSession(b5, "example.support_service", "learn", makeProfile());
  assert.equal(isSessionRejection(rej), true);
  if (!isSessionRejection(rej)) throw new Error("se esperaba rechazo");
  assert.equal(rej.code, "bundle_invalid");
  assert.ok(rej.detail.includes("0.3"));
  assert.ok(rej.detail.includes("0.1 y 0.2"));
  assert.equal(isSessionRejection(createSession(makeBundle(), "example.support_service", "learn", makeProfile())), false);
  assert.equal(isSessionRejection(createSession(makeBundleV02(), "example.support_service", "learn", makeProfile())), false);
});

test("v0.2: safety_gate con literal false se evalúa (bloquea si el estado es true) en pasos y en final_checks", () => {
  // En un paso: ejemplo.parking_brake_set es true y la regla exige false.
  const b1 = makeBundleV02();
  stepAt(loose(b1), 8).checks = [{ type: "safety_gate", rule: "example.parking_brake_set == false" }];
  const out1 = runActions(b1, happyPathV02Actions());
  const last1 = out1.results[out1.results.length - 1];
  assert.equal(last1?.feedback.outcome, "blocked");
  assert.equal(last1?.feedback.code, "safety_gate_failed");
  assert.ok(last1?.feedback.message.includes("example.parking_brake_set == false"));
  assert.equal(last1?.events[0]?.type, "SafetyBlocked");
  assert.equal(last1?.events[0]?.payload["rule"], "example.parking_brake_set == false");
  assert.equal(out1.state.status, "blocked");
  assert.equal(out1.state.blocking?.kind, "safety");
  assert.equal(out1.state.domainStates["example.leak_checked"], false);
  assert.equal(out1.state.steps[8]?.status, "active");

  // En final_checks: el estado protegido quedó false y la regla exige true.
  const b2 = makeBundleV02();
  procOf(loose(b2)).final_checks = [
    { type: "state", state: "example.leak_checked", equals: true },
    { type: "state", state: "example.fluid_filled", equals: true },
    { type: "safety_gate", rule: "vehicle.supported_on_jack_stands == true" },
    { type: "measurement", spec: REF_TORQUE },
  ];
  const out2 = runActions(b2, happyPathV02Actions());
  const last2 = out2.results[out2.results.length - 1];
  assert.equal(last2?.feedback.outcome, "blocked");
  assert.equal(last2?.feedback.code, "safety_gate_failed");
  assert.ok(last2?.feedback.message.includes("verificación final incumplida"));
  assert.equal(out2.state.status, "blocked");
  assert.equal(out2.state.blocking?.kind, "safety");
  assert.equal(out2.state.blocking?.step_id, null);
  assert.equal(out2.state.finalChecks[2]?.status, "failed");
  assert.equal(out2.state.domainStates["vehicle.supported_on_jack_stands"], false);
});

test("v0.2 fail-closed: un efecto objeto con propiedades extra es forma inválida (E-STATE-TYPE) y no se aplica (P2-01)", () => {
  // (a) propiedad extra en el paso lower_vehicle (estado protegido).
  const b1 = makeBundleV02();
  stepAt(loose(b1), 6).effects = [{ state: "vehicle.supported_on_jack_stands", value: false, extra: 1 }];
  const r1 = applyAction(runUntilLower(b1), stepLower());
  assert.equal(r1.feedback.outcome, "blocked");
  assert.equal(r1.feedback.code, "E-STATE-TYPE");
  assert.ok(r1.feedback.message.includes("forma inválida"));
  assert.deepEqual(r1.events.map((e) => e.type), ["SafetyBlocked"]);
  assert.equal(r1.nextState.domainStates["vehicle.supported_on_jack_stands"], true);
  assert.equal(r1.nextState.status, "blocked");
  assert.equal(r1.nextState.steps[6]?.status, "active");
  assert.equal(r1.events.some((e) => e.type === "EffectsApplied"), false);

  // (b) propiedad extra en un paso no protegido (drain).
  const b2 = makeBundleV02();
  stepAt(loose(b2), 1).effects = [{ state: "example.fluid_drained", value: true, extra: 1 }];
  const out2 = runActions(b2, happyPathV02Actions().slice(0, 3));
  const r2 = out2.results[2];
  assert.equal(r2?.feedback.outcome, "blocked");
  assert.equal(r2?.feedback.code, "E-STATE-TYPE");
  assert.ok(r2?.feedback.message.includes("forma inválida"));
  assert.equal(out2.state.domainStates["example.fluid_drained"], false);
  assert.equal(out2.state.status, "blocked");

  // (c) propiedad extra en la activación (secure_vehicle).
  const b3 = makeBundleV02();
  stepAt(loose(b3), 0).effects = [{ state: "vehicle.supported_on_jack_stands", value: true, extra: true }];
  const out3 = runActions(b3, happyPathV02Actions().slice(0, 2));
  const r3 = out3.results[1];
  assert.equal(r3?.feedback.outcome, "blocked");
  assert.equal(r3?.feedback.code, "E-STATE-TYPE");
  assert.ok(r3?.feedback.message.includes("forma inválida"));
  assert.equal(out3.state.domainStates["vehicle.supported_on_jack_stands"], false);
  assert.equal(out3.state.status, "blocked");

  // (d) objeto con clave de más y valor ausente: también forma inválida.
  const b4 = makeBundleV02();
  stepAt(loose(b4), 6).effects = [{ state: "vehicle.supported_on_jack_stands", value: false, note: "x" }, { state: "example.fluid_filled", value: true }];
  const r4 = applyAction(runUntilLower(b4), stepLower());
  assert.equal(r4.feedback.outcome, "blocked");
  assert.equal(r4.feedback.code, "E-STATE-TYPE");
  assert.equal(r4.nextState.domainStates["vehicle.supported_on_jack_stands"], true);
});

test("v0.2 fail-closed: no se reactiva un estado protegido ya activo ni se desactiva uno inactivo (E-SAFETY-GATE, P2-02)", () => {
  // (a) reactivación true→true en lower_vehicle: E-SAFETY-GATE, sin EffectsApplied y sin cambios.
  const b1 = makeBundleV02();
  stepAt(loose(b1), 6).effects = [{ state: "vehicle.supported_on_jack_stands", value: true }];
  const r1 = applyAction(runUntilLower(b1), stepLower());
  assert.equal(r1.feedback.outcome, "blocked");
  assert.equal(r1.feedback.code, "E-SAFETY-GATE");
  assert.ok(r1.feedback.message.includes("estado protegido inactivo (ya estaba activo)"));
  assert.deepEqual(r1.events.map((e) => e.type), ["SafetyBlocked"]);
  assert.equal(r1.nextState.domainStates["vehicle.supported_on_jack_stands"], true);
  assert.equal(r1.nextState.status, "blocked");
  assert.equal(r1.nextState.steps[6]?.status, "active");
  assert.equal(r1.events.some((e) => e.type === "EffectsApplied"), false);

  // (b) segunda desactivación con la precondición protegida declarada: bloquea en la precondición.
  const b2 = makeBundleV02();
  const lb2 = loose(b2);
  const proc2 = procOf(lb2);
  const lowerAgain = JSON.parse(JSON.stringify(stepAt(lb2, 6))) as LooseStep;
  lowerAgain.id = "example.step.lower_vehicle_again";
  proc2.steps.splice(7, 0, lowerAgain);
  const outPrep2 = runActions(b2, happyPathV02Actions().slice(0, 8));
  assert.equal(outPrep2.results[outPrep2.results.length - 1]?.feedback.outcome, "accepted");
  assert.equal(outPrep2.state.steps[7]?.status, "active");
  assert.equal(outPrep2.state.domainStates["vehicle.supported_on_jack_stands"], false);
  const r2 = applyAction(outPrep2.state, stepLower());
  assert.equal(r2.feedback.outcome, "blocked");
  assert.equal(r2.feedback.code, "protected_precondition_failed");
  assert.deepEqual(r2.events.map((e) => e.type), ["SafetyBlocked"]);
  assert.equal(r2.events.some((e) => e.type === "EffectsApplied"), false);
  assert.equal(r2.nextState.domainStates["vehicle.supported_on_jack_stands"], false);
  assert.equal(r2.nextState.steps[7]?.status, "active");
  assert.equal(r2.nextState.status, "blocked");

  // (c) segunda desactivación sin la precondición protegida (bundle manipulado): la guarda explícita
  // de desactivación bloquea con E-SAFETY-GATE y missing incluye el estado protegido activo.
  const b3 = makeBundleV02();
  const lb3 = loose(b3);
  const proc3 = procOf(lb3);
  const lowerAgainNoPre = JSON.parse(JSON.stringify(stepAt(lb3, 6))) as LooseStep;
  lowerAgainNoPre.id = "example.step.lower_vehicle_again_no_pre";
  lowerAgainNoPre.preconditions = ["example.parking_brake_set"];
  proc3.steps.splice(7, 0, lowerAgainNoPre);
  const outPrep3 = runActions(b3, happyPathV02Actions().slice(0, 8));
  assert.equal(outPrep3.state.steps[7]?.status, "active");
  assert.equal(outPrep3.state.domainStates["vehicle.supported_on_jack_stands"], false);
  const r3 = applyAction(outPrep3.state, stepLower());
  assert.equal(r3.feedback.outcome, "blocked");
  assert.equal(r3.feedback.code, "E-SAFETY-GATE");
  assert.ok(r3.feedback.message.includes("estado protegido activo (desactivación de un estado inactivo)"));
  assert.ok(r3.feedback.message.includes("precondición del estado protegido"));
  assert.deepEqual(r3.events.map((e) => e.type), ["SafetyBlocked"]);
  assert.equal(r3.events.some((e) => e.type === "EffectsApplied"), false);
  assert.equal(r3.nextState.domainStates["vehicle.supported_on_jack_stands"], false);
  assert.equal(r3.nextState.status, "blocked");
});

test("v0.2: las guardas de ejecución de activación y lower_vehicle exigen procedimiento validated y executable:true (defensa en profundidad)", () => {
  // (a) activación: estado de sesión con el plan degradado a draft/no ejecutable (simulación de bundle manipulado).
  const b1 = makeBundleV02();
  const created1 = createSession(b1, "example.support_service", "learn", makeProfile());
  assert.equal(isSessionRejection(created1), false);
  if (isSessionRejection(created1)) throw new Error("sesión rechazada: " + created1.code);
  const started = applyAction(created1, { type: "start_session" });
  assert.equal(started.feedback.outcome, "accepted");
  assert.equal(started.nextState.steps[0]?.status, "active");
  const demoted1 = JSON.parse(JSON.stringify(started.nextState)) as {
    plan: { procedure: { status: string }; manifest_entry: { executable: boolean } | null };
  } & SessionState;
  demoted1.plan.procedure.status = "draft";
  if (demoted1.plan.manifest_entry !== null) demoted1.plan.manifest_entry.executable = false;
  const r1 = applyAction(demoted1, stepSecure());
  assert.equal(r1.feedback.outcome, "blocked");
  assert.equal(r1.feedback.code, "E-SAFETY-GATE");
  assert.ok(r1.feedback.message.includes("procedimiento validated y executable"));
  assert.deepEqual(r1.events.map((e) => e.type), ["SafetyBlocked"]);
  assert.equal(r1.nextState.domainStates["vehicle.supported_on_jack_stands"], false);
  assert.equal(r1.nextState.steps[0]?.status, "active");
  assert.equal(r1.nextState.status, "blocked");

  // (b) desactivación (lower_vehicle): mismo requisito en la guarda de ejecución.
  const b2 = makeBundleV02();
  const demoted2 = JSON.parse(JSON.stringify(runUntilLower(b2))) as {
    plan: { procedure: { status: string }; manifest_entry: { executable: boolean } | null };
  } & SessionState;
  demoted2.plan.procedure.status = "draft";
  if (demoted2.plan.manifest_entry !== null) demoted2.plan.manifest_entry.executable = false;
  const r2 = applyAction(demoted2, stepLower());
  assert.equal(r2.feedback.outcome, "blocked");
  assert.equal(r2.feedback.code, "E-SAFETY-GATE");
  assert.ok(r2.feedback.message.includes("procedimiento validated y executable"));
  assert.deepEqual(r2.events.map((e) => e.type), ["SafetyBlocked"]);
  assert.equal(r2.nextState.domainStates["vehicle.supported_on_jack_stands"], true);
  assert.equal(r2.nextState.steps[6]?.status, "active");
  assert.equal(r2.nextState.status, "blocked");
});
