// Pruebas de replay determinista, informe y aviso persistente de sim-core.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyAction,
  createSession,
  isSessionRejection,
  replay,
  renderReport,
  stateDigest,
  stepStatusLabel,
} from "../src/index.ts";
import type { Action, PackBundle, ReplayRequest, SessionMode, SessionState } from "../src/index.ts";
import {
  makeBundle,
  makeProfile,
  happyPathActions,
  stepSecure,
  stepDrain,
  NOTICE_TEXT,
} from "./fixtures.ts";
import { runActions } from "./helpers.ts";

function completedState(): SessionState {
  const out = runActions(makeBundle(), happyPathActions());
  assert.equal(out.state.status, "completed");
  return out.state;
}

function cloneBundle(): PackBundle {
  return makeBundle();
}

test("replay determinista: mismo bundle, unidad y acciones producen el mismo resultado", () => {
  const request: ReplayRequest = {
    procedure_id: "example.support_service",
    mode: "learn",
    unit_profile_snapshot: makeProfile(),
    actions: happyPathActions(),
  };
  const bundle = cloneBundle();
  const r1 = replay(bundle, request);
  const r2 = replay(cloneBundle(), request);
  assert.deepEqual(r1, r2);
  assert.equal(r1.ok, true);
  assert.equal(r1.rejection, null);
  assert.match(r1.digest, /^[0-9a-f]{64}$/);
  assert.deepEqual(r1.pack, {
    pack_id: "example-demo",
    pack_version: "0.1.0",
    pack_hash: bundle.pack_hash,
    schema_version: "0.1",
  });
  assert.equal(r1.procedure_id, "example.support_service");
  assert.equal(r1.mode, "learn");

  const final = r1.final_state;
  assert.ok(final !== null);
  if (final === null) throw new Error("se esperaba estado final");
  assert.equal(final.status, "completed");
  assert.equal(r1.events.length, 24);
  assert.deepEqual(r1.events, final.events);
  assert.equal(r1.feedback_log.length, 8);
  assert.equal(r1.feedback_log[0]?.index, 0);
  assert.equal(r1.feedback_log[0]?.action_type, "start_session");
  assert.equal(r1.feedback_log[0]?.feedback.code, "session_started");
  assert.equal(r1.feedback_log[0]?.progress.status, "in_progress");
  const last = r1.feedback_log[7];
  assert.equal(last?.index, 7);
  assert.equal(last?.feedback.outcome, "accepted");
  assert.equal(last?.feedback.code, "session_completed");
  assert.deepEqual(last?.progress, {
    status: "completed",
    total_steps: 7,
    done: 7,
    skipped: 0,
    required_remaining: 0,
    current_step_id: null,
  });
  assert.equal(last?.state_digest, stateDigest(final));
  for (let i = 0; i < r1.feedback_log.length; i++) {
    const step = r1.feedback_log[i];
    assert.equal(step?.index, i);
    assert.match(step?.state_digest ?? "", /^[0-9a-f]{64}$/);
  }

  assert.ok(r1.report_markdown !== null);
  assert.equal(r1.report_markdown, renderReport(final).markdown);
  assert.ok(r1.report_markdown.includes("# Informe de sesión · Servicio de ejemplo con soporte elevado (example.support_service)"));
  assert.ok(r1.report_markdown.includes(NOTICE_TEXT));
});

test("replay: omitir el paso opcional es determinista y produce otro digest", () => {
  const full: ReplayRequest = {
    procedure_id: "example.support_service",
    mode: "learn",
    unit_profile_snapshot: makeProfile(),
    actions: happyPathActions(),
  };
  const skip: ReplayRequest = { ...full, actions: happyPathActions({ skipOptional: true }) };
  const rFull = replay(makeBundle(), full);
  const rSkip1 = replay(makeBundle(), skip);
  const rSkip2 = replay(makeBundle(), skip);
  assert.deepEqual(rSkip1, rSkip2);
  assert.equal(rSkip1.ok, true);
  assert.notEqual(rSkip1.digest, rFull.digest);
  const final = rSkip1.final_state;
  assert.ok(final !== null);
  if (final === null) throw new Error("se esperaba estado final");
  assert.equal(final.status, "completed");
  assert.equal(final.steps[2]?.status, "skipped");
  assert.equal(rSkip1.events.length, 23);
  const skipStep = rSkip1.feedback_log[3];
  assert.equal(skipStep?.action_type, "skip_step");
  assert.equal(skipStep?.feedback.code, "step_activated");
  assert.deepEqual(skipStep?.events.map((e) => e.type), ["StepSkipped", "StepActivated"]);
  assert.equal(skipStep?.progress.done, 2);
  assert.equal(skipStep?.progress.skipped, 1);
  assert.equal(skipStep?.progress.required_remaining, 4);
});

test("replay: rechazos de creación deterministas, sin estado final ni informe", () => {
  const missing: ReplayRequest = {
    procedure_id: "example.no_existe",
    mode: "learn",
    unit_profile_snapshot: makeProfile(),
    actions: [],
  };
  const r1 = replay(makeBundle(), missing);
  const r2 = replay(makeBundle(), missing);
  assert.deepEqual(r1, r2);
  assert.equal(r1.ok, false);
  assert.equal(r1.final_state, null);
  assert.deepEqual(r1.events, []);
  assert.deepEqual(r1.feedback_log, []);
  assert.equal(r1.report_markdown, null);
  assert.equal(r1.rejection?.accepted, false);
  assert.equal(r1.rejection?.code, "procedure_not_found");
  assert.ok((r1.rejection?.detail ?? "").includes("example.no_existe"));
  assert.match(r1.digest, /^[0-9a-f]{64}$/);

  const author: ReplayRequest = {
    procedure_id: "example.support_service",
    mode: "author" as unknown as SessionMode,
    unit_profile_snapshot: makeProfile(),
    actions: [],
  };
  const r3 = replay(makeBundle(), author);
  assert.equal(r3.ok, false);
  assert.equal(r3.rejection?.code, "mode_not_supported");
  assert.equal(r3.final_state, null);
  assert.equal(r3.report_markdown, null);
  assert.notEqual(r3.digest, r1.digest);
});

test("replay: sesión bloqueada por seguridad, rechazo posterior y aborto final", () => {
  const b = makeBundle();
  (b.procedures[0]?.steps[0] as unknown as Record<string, unknown>)["effects"] = [];
  const actions: Action[] = [
    { type: "start_session" },
    stepSecure(),
    stepDrain(),
    stepDrain(),
    { type: "abort_session", reason: "tras bloqueo" },
  ];
  const r = replay(b, {
    procedure_id: "example.support_service",
    mode: "learn",
    unit_profile_snapshot: makeProfile(),
    actions,
  });
  assert.equal(r.ok, true);
  assert.equal(r.feedback_log.length, 5);
  assert.equal(r.feedback_log[2]?.feedback.outcome, "blocked");
  assert.equal(r.feedback_log[2]?.feedback.code, "safety_gate_failed");
  assert.deepEqual(r.feedback_log[2]?.events.map((e) => e.type), ["SafetyBlocked"]);
  assert.equal(r.feedback_log[2]?.progress.status, "blocked");
  assert.equal(r.feedback_log[3]?.feedback.outcome, "rejected");
  assert.equal(r.feedback_log[3]?.feedback.code, "session_blocked");
  assert.deepEqual(r.feedback_log[3]?.events.map((e) => e.type), ["ActionRejected"]);
  assert.equal(r.feedback_log[3]?.progress.status, "blocked");
  assert.equal(r.feedback_log[4]?.feedback.outcome, "accepted");
  assert.equal(r.feedback_log[4]?.feedback.code, "session_aborted");
  assert.equal(r.feedback_log[4]?.progress.status, "aborted");

  const final = r.final_state;
  assert.ok(final !== null);
  if (final === null) throw new Error("se esperaba estado final");
  assert.equal(final.status, "aborted");
  assert.equal(final.abort_reason, "tras bloqueo");
  assert.equal(r.events.length, 8);
  assert.deepEqual(
    r.events.slice(5).map((e) => e.type),
    ["SafetyBlocked", "ActionRejected", "SessionAborted"],
  );
  assert.equal(r.events[5]?.payload["step_id"], "example.step.drain_fluid");
  assert.equal(r.events[6]?.payload["code"], "session_blocked");
  assert.deepEqual(r.events[7]?.payload, { reason: "tras bloqueo", from_status: "blocked" });
  assert.ok(r.report_markdown !== null && r.report_markdown.includes("Motivo de aborto: tras bloqueo"));
  assert.ok(r.report_markdown !== null && r.report_markdown.includes("Estado de sesión: aborted"));
});

test("replay: start_session bloqueado por spec no aplicable mantiene ready y admite aborto", () => {
  const actions: Action[] = [{ type: "start_session" }, stepSecure(), { type: "abort_session" }];
  const r = replay(makeBundle(), {
    procedure_id: "example.support_service",
    mode: "learn",
    unit_profile_snapshot: makeProfile({ year: 2031 }),
    actions,
  });
  assert.equal(r.ok, true);
  assert.equal(r.feedback_log[0]?.feedback.outcome, "blocked");
  assert.equal(r.feedback_log[0]?.feedback.code, "E-SPEC-COND");
  assert.deepEqual(r.feedback_log[0]?.events.map((e) => e.type), ["MissingVerifiedSpec"]);
  assert.equal(r.feedback_log[0]?.progress.status, "ready");
  assert.equal(r.feedback_log[1]?.feedback.outcome, "rejected");
  assert.equal(r.feedback_log[1]?.feedback.code, "action_not_accepted");
  assert.equal(r.feedback_log[1]?.progress.status, "ready");
  assert.equal(r.feedback_log[2]?.feedback.code, "session_aborted");
  const final = r.final_state;
  assert.ok(final !== null);
  if (final === null) throw new Error("se esperaba estado final");
  assert.equal(final.status, "aborted");
  assert.deepEqual(final.events.map((e) => e.type), ["MissingVerifiedSpec", "ActionRejected", "SessionAborted"]);
});

test("replay sin acciones: sesión ready e informe sin inventar aviso", () => {
  const b = makeBundle();
  (b as unknown as Record<string, unknown>)["persistent_notice"] = {
    declared: false,
    text: null,
    paragraphs: [],
    source: null,
  };
  const r = replay(b, {
    procedure_id: "example.support_service",
    mode: "learn",
    unit_profile_snapshot: makeProfile(),
    actions: [],
  });
  assert.equal(r.ok, true);
  assert.deepEqual(r.events, []);
  assert.deepEqual(r.feedback_log, []);
  const final = r.final_state;
  assert.ok(final !== null);
  if (final === null) throw new Error("se esperaba estado final");
  assert.equal(final.status, "ready");
  assert.ok(r.report_markdown !== null);
  assert.ok(r.report_markdown.includes("Estado de sesión: ready"));
  assert.equal(r.report_markdown.includes("Aviso persistente del pack"), false);
  assert.ok(r.report_markdown.includes("Sin eventos registrados."));
  assert.ok(r.report_markdown.includes("Sin mediciones registradas."));
});

test("informe: aviso persistente del bundle, perfil, mediciones, eventos y checklist", () => {
  const state = completedState();
  const report = renderReport(state);
  assert.equal(report.notice_included, true);
  assert.deepEqual(report.persistent_notice, {
    declared: true,
    text: NOTICE_TEXT,
    paragraphs: [NOTICE_TEXT],
    source: "README.md",
  });
  const md = report.markdown;
  assert.ok(md.includes("> **Aviso persistente del pack** (README.md):"));
  assert.ok(md.includes("> " + NOTICE_TEXT));
  assert.ok(md.includes("## Perfil de unidad (snapshot sin datos privados)"));
  assert.ok(md.includes("| year | 2030 |"));
  assert.ok(md.includes("| market | Mercado Ejemplo |"));
  assert.ok(md.includes("| engine_code | EX20 |"));
  assert.equal(md.includes("private_vin_ref"), false);
  assert.ok(md.includes("## Pasos"));
  assert.ok(md.includes("| 1 | example.step.secure_vehicle | Apoyar el vehículo en los soportes de gato | done | no | 1 |"));
  assert.ok(md.includes("## Checklist de taller"));
  assert.ok(md.includes("- [x] example.step.secure_vehicle — Apoyar el vehículo en los soportes de gato (hecho)"));
  assert.ok(md.includes("- [x] example.step.lubricate_gasket — Lubricar la junta nueva de ejemplo (hecho, opcional)"));
  assert.ok(md.includes("## Mediciones"));
  assert.ok(md.includes("| example.step.torque_plug | example.axle.torque | 25 N*m | 25 N*m | within_tolerance | ± 2.5 N*m |"));
  assert.ok(md.includes("## Cambios de estado de dominio"));
  assert.ok(md.includes("| 3 | example.step.secure_vehicle | vehicle.supported_on_jack_stands: false → true |"));
  assert.ok(md.includes("## Verificación final"));
  assert.ok(md.includes("| 4 | measurement | passed | medición dentro de tolerancia para 'example.axle.torque' |"));
  assert.ok(md.includes("## Registro de eventos (append-only)"));
  assert.ok(md.includes("| 24 | SessionCompleted |"));
  assert.ok(md.includes("_Informe determinista derivado del estado y del registro de eventos; sin marcas de tiempo de host._"));
  assert.equal(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(md), false);

  assert.equal(report.checklist.length, 7);
  for (const item of report.checklist) {
    assert.equal(item.done, true);
    assert.equal(item.status, "done");
  }
  assert.deepEqual(
    report.checklist.map((c) => c.optional),
    [false, false, true, false, false, false, false],
  );
  assert.equal(report.checklist[0]?.id, "example.step.secure_vehicle");
  assert.equal(report.checklist[6]?.id, "example.step.inspect_leak");
  assert.equal(report.checklist[6]?.title, "Comprobar fugas y cerrar la verificación de ejemplo");
  assert.equal(md, renderReport(state).markdown);
});

test("informe: sin aviso declarado o con texto vacío no se incluye aviso inventado", () => {
  const b1 = makeBundle();
  (b1 as unknown as Record<string, unknown>)["persistent_notice"] = {
    declared: false,
    text: null,
    paragraphs: [],
    source: null,
  };
  const r1 = renderReport(runActions(b1, happyPathActions()).state);
  assert.equal(r1.notice_included, false);
  assert.deepEqual(r1.persistent_notice, { declared: false, text: null, paragraphs: [], source: null });
  assert.equal(r1.markdown.includes("Aviso persistente del pack"), false);

  const b2 = makeBundle();
  (b2 as unknown as Record<string, unknown>)["persistent_notice"] = {
    declared: true,
    text: "   ",
    paragraphs: [],
    source: "README.md",
  };
  const r2 = renderReport(runActions(b2, happyPathActions()).state);
  assert.equal(r2.notice_included, false);
  assert.equal(r2.markdown.includes("Aviso persistente del pack"), false);

  const b3 = makeBundle();
  delete (b3 as unknown as Record<string, unknown>)["persistent_notice"];
  const state3 = runActions(b3, happyPathActions()).state;
  assert.deepEqual(state3.plan.persistent_notice, { declared: false, text: null, paragraphs: [], source: null });
  const r3 = renderReport(state3);
  assert.equal(r3.notice_included, false);
  assert.equal(r3.markdown.includes("Aviso persistente del pack"), false);
});

test("informe: checklist refleja el paso opcional omitido; etiquetas de estado de paso", () => {
  const state = runActions(makeBundle(), happyPathActions({ skipOptional: true })).state;
  const report = renderReport(state);
  const skipped = report.checklist[2];
  assert.deepEqual(skipped, {
    id: "example.step.lubricate_gasket",
    title: "Lubricar la junta nueva de ejemplo",
    status: "skipped",
    optional: true,
    done: false,
  });
  const md = report.markdown;
  assert.ok(md.includes("- [ ] example.step.lubricate_gasket — Lubricar la junta nueva de ejemplo (omitido, opcional)"));
  const doneLines = md.split("\n").filter((line) => line.startsWith("- [x] "));
  const pendingLines = md.split("\n").filter((line) => line.startsWith("- [ ] "));
  assert.equal(doneLines.length, 6);
  assert.equal(pendingLines.length, 1);
  assert.equal(md.includes("| 3 | example.step.lubricate_gasket | Lubricar la junta nueva de ejemplo | skipped | sí | 1 |"), true);

  assert.equal(stepStatusLabel("done"), "hecho");
  assert.equal(stepStatusLabel("skipped"), "omitido");
  assert.equal(stepStatusLabel("failed"), "fallido");
  assert.equal(stepStatusLabel("active"), "activo");
  assert.equal(stepStatusLabel("available"), "disponible");
  assert.equal(stepStatusLabel("locked"), "bloqueado");
});

test("stateDigest: estable ante el mismo estado y sensible a los cambios", () => {
  const s1 = createSession(makeBundle(), "example.support_service", "learn", makeProfile());
  const s2 = createSession(makeBundle(), "example.support_service", "learn", makeProfile());
  if (isSessionRejection(s1) || isSessionRejection(s2)) throw new Error("rechazo inesperado");
  assert.match(stateDigest(s1), /^[0-9a-f]{64}$/);
  assert.equal(stateDigest(s1), stateDigest(s2));

  const r1 = applyAction(s1, { type: "start_session" });
  const r2 = applyAction(s2, { type: "start_session" });
  assert.notEqual(stateDigest(r1.nextState), stateDigest(s1));
  assert.equal(stateDigest(r1.nextState), stateDigest(r2.nextState));
  assert.equal(stateDigest(s2), stateDigest(s1));
});
