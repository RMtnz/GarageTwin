// Casos de reparación del núcleo con los fixtures SINTÉTICOS (namespace example.*).
// Cubren lo que los packs reales no ejercitan: pasos con medición, límites exactos de
// tolerancia, tolerancias en otra unidad o inválidas, doble aplicación, fuera de orden,
// omisión de opcionales y cierre terminal en los contratos v0.1 y v0.2.
// Sin reloj, sin aleatoriedad y sin valores críticos hardcodeados: los valores de spec y
// los recuentos se derivan de los fixtures/bundles.
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyAction, canonicalJson, createSession, isSessionRejection, stateDigest } from "../src/index.ts";
import type { Action, ApplyResult, PackBundle, SessionState, Step } from "../src/index.ts";
import { makeBundle, makeProfile, stepDrain, stepInstall, stepLubricate, stepSecure, stepTorque } from "./fixtures.ts";
import { happyPathV02Actions, makeBundleV02 } from "./fixtures-v02.ts";

function runOn(bundle: PackBundle, actions: ReadonlyArray<Action>): { state: SessionState; results: ApplyResult[] } {
  const created = createSession(bundle, "example.support_service", "learn", makeProfile());
  if (isSessionRejection(created)) throw new Error("createSession rechazado: " + created.code + " — " + created.detail);
  let state: SessionState = created;
  const results: ApplyResult[] = [];
  for (const action of actions) {
    const r = applyAction(state, action);
    state = r.nextState;
    results.push(r);
  }
  return { state, results };
}

// Proyección de dominio de la sesión (todo menos el registro de eventos y seq).
function domainOf(state: SessionState) {
  return {
    status: state.status,
    domainStates: state.domainStates,
    measurements: state.measurements,
    tools_used: state.tools_used,
    finalChecks: state.finalChecks,
    blocking: state.blocking,
    abort_reason: state.abort_reason,
  };
}

// Deja la sesión en el paso de medición (torque) con la spec example.axle.torque ya resuelta.
function atTorqueStep(bundle: PackBundle): SessionState {
  const out = runOn(bundle, [{ type: "start_session" }, stepSecure(), stepDrain(), stepLubricate(), stepInstall()]);
  for (const r of out.results) assert.equal(r.feedback.outcome, "accepted", r.feedback.message);
  const active = out.state.steps.find((s) => s.status === "active");
  assert.ok(active !== undefined, "debe haber un paso activo");
  const def = out.state.plan.procedure.steps.find((s) => s.id === active?.id);
  assert.equal(def?.action_type, "torque", "el paso activo debe ser el de medición de par");
  return out.state;
}

function bundleWithTorqueSpec(mutator: (spec: Record<string, unknown>) => void): PackBundle {
  const bundle = makeBundleV02();
  const specs = bundle.specs as unknown as Array<Record<string, unknown>>;
  const spec = specs.find((s) => s["id"] === "example.axle.torque");
  assert.ok(spec !== undefined, "el fixture debe declarar la spec de par de ejemplo");
  if (spec === undefined) throw new Error("spec example.axle.torque ausente");
  mutator(spec);
  return bundle;
}

test("medición: límites exactos de la tolerancia simétrica (inclusivos) y comparación sin redondeo", () => {
  const bundle = makeBundleV02();
  const base = atTorqueStep(bundle);
  const before = canonicalJson(base);
  assert.deepEqual(base.plan.specs.find((s) => s.id === "example.axle.torque")?.tolerance, { kind: "symmetric", value: 2.5 });
  const rows: Array<{ value: number; status: "within_tolerance" | "out_of_tolerance"; outcome: "accepted" | "rejected"; normalized: number }> = [
    { value: 22.5, status: "within_tolerance", outcome: "accepted", normalized: 22.5 },
    { value: 27.5, status: "within_tolerance", outcome: "accepted", normalized: 27.5 },
    { value: 27.499999999, status: "within_tolerance", outcome: "accepted", normalized: 27.5 },
    { value: 22.499999999, status: "out_of_tolerance", outcome: "rejected", normalized: 22.5 },
    { value: 27.500000001, status: "out_of_tolerance", outcome: "rejected", normalized: 27.5 },
  ];
  for (const row of rows) {
    const r = applyAction(base, stepTorque(row.value, "N*m"));
    assert.equal(r.feedback.outcome, row.outcome, "valor " + row.value + ": " + r.feedback.message);
    const m = r.nextState.measurements[0];
    assert.ok(m !== undefined, "toda medición queda registrada");
    assert.equal(m?.status, row.status, "valor " + row.value);
    assert.equal(m?.value_original, row.value);
    assert.equal(m?.unit_original, "N*m");
    assert.equal(m?.value_normalized, row.normalized, "la representación normalizada redondea a 6 decimales");
    assert.equal(m?.unit_normalized, "N*m");
    assert.equal(r.nextState.domainStates["example.drain_plug.torqued"], row.outcome === "accepted");
    if (row.outcome === "accepted") {
      assert.equal(r.feedback.code, "step_activated");
      assert.deepEqual(r.events.map((e) => e.type), ["MeasurementRecorded", "EffectsApplied", "StepCompleted", "StepActivated"]);
    } else {
      assert.equal(r.feedback.code, "out_of_tolerance");
      assert.deepEqual(r.events.map((e) => e.type), ["MeasurementRecorded", "ActionRejected", "StepFailed"]);
      assert.equal(r.nextState.steps[4]?.status, "failed");
      assert.equal(r.nextState.status, "in_progress");
      assert.equal(r.events.some((e) => e.type === "EffectsApplied"), false);
    }
  }
  assert.equal(canonicalJson(base), before, "el estado de partida no se muta");
});

test("medición: tolerancia de rango inclusiva con conversión exacta bar/psi→kPa y rechazo por dimensión o unidad desconocida", () => {
  const bundle = bundleWithTorqueSpec((spec) => {
    spec["value"] = 220;
    spec["unit"] = "kPa";
    spec["tolerance"] = { kind: "range", min: 210, max: 230 };
  });
  const base = atTorqueStep(bundle);
  const rows: Array<{ value: number; unit: string; status: "within_tolerance" | "out_of_tolerance" | "rejected_unit"; normalized?: number }> = [
    { value: 210, unit: "kPa", status: "within_tolerance", normalized: 210 },
    { value: 230, unit: "kPa", status: "within_tolerance", normalized: 230 },
    { value: 209.999, unit: "kPa", status: "out_of_tolerance", normalized: 209.999 },
    { value: 230.001, unit: "kPa", status: "out_of_tolerance", normalized: 230.001 },
    { value: 2.3, unit: "bar", status: "within_tolerance", normalized: 230 },
    { value: 2.1, unit: "bar", status: "within_tolerance", normalized: 210 },
    { value: 2.09, unit: "bar", status: "out_of_tolerance", normalized: 209 },
    { value: 2.31, unit: "bar", status: "out_of_tolerance", normalized: 231 },
    { value: 32, unit: "psi", status: "within_tolerance" },
    { value: 30, unit: "psi", status: "out_of_tolerance" },
    { value: 4.5, unit: "L", status: "rejected_unit" },
    { value: 22, unit: "SAE", status: "rejected_unit" },
    { value: 22, unit: "N*M", status: "rejected_unit" },
  ];
  for (const row of rows) {
    const r = applyAction(base, stepTorque(row.value, row.unit));
    const m = r.nextState.measurements[0];
    assert.ok(m !== undefined, "toda medición queda registrada para " + row.value + " " + row.unit);
    assert.equal(m?.status, row.status, row.value + " " + row.unit + ": " + r.feedback.message);
    assert.equal(m?.unit_original, row.unit);
    assert.equal(m?.value_original, row.value);
    if (row.status === "rejected_unit") {
      assert.equal(r.feedback.outcome, "rejected");
      assert.equal(r.feedback.code, "E-UNIT");
      assert.equal(m?.value_normalized, null);
      assert.equal(m?.unit_normalized, null);
      assert.equal(m?.tolerance, null);
      assert.equal(r.nextState.domainStates["example.drain_plug.torqued"], false);
      assert.deepEqual(r.events.map((e) => e.type), ["MeasurementRecorded", "ActionRejected", "StepFailed"]);
      assert.equal(r.nextState.status, "in_progress");
      continue;
    }
    assert.equal(m?.unit_normalized, "kPa");
    assert.deepEqual(m?.tolerance, { kind: "range", min: 210, max: 230, unit: "kPa" });
    if (row.normalized !== undefined) assert.equal(m?.value_normalized, row.normalized, row.value + " " + row.unit);
    if (row.status === "within_tolerance") {
      assert.equal(r.feedback.outcome, "accepted", r.feedback.message);
      assert.equal(r.nextState.steps[4]?.status, "done");
      assert.equal(r.nextState.domainStates["example.drain_plug.torqued"], true);
    } else {
      assert.equal(r.feedback.outcome, "rejected");
      assert.equal(r.feedback.code, "out_of_tolerance");
      assert.equal(r.nextState.steps[4]?.status, "failed");
      assert.equal(r.nextState.domainStates["example.drain_plug.torqued"], false);
    }
  }
});

test("medición: tolerancia simétrica expresada en otra unidad (mL sobre spec en L) y tolerancia cero exacta", () => {
  const bundle = bundleWithTorqueSpec((spec) => {
    spec["value"] = 4.5;
    spec["unit"] = "L";
    spec["tolerance"] = { kind: "symmetric", value: 100, unit: "mL" };
  });
  const base = atTorqueStep(bundle);
  const rows: Array<{ value: number; unit: string; status: "within_tolerance" | "out_of_tolerance"; normalized: number }> = [
    { value: 4400, unit: "mL", status: "within_tolerance", normalized: 4.4 },
    { value: 4600, unit: "mL", status: "within_tolerance", normalized: 4.6 },
    { value: 4601, unit: "mL", status: "out_of_tolerance", normalized: 4.601 },
    { value: 4399, unit: "mL", status: "out_of_tolerance", normalized: 4.399 },
    { value: 4.4, unit: "L", status: "within_tolerance", normalized: 4.4 },
    { value: 4.39, unit: "L", status: "out_of_tolerance", normalized: 4.39 },
  ];
  for (const row of rows) {
    const r = applyAction(base, stepTorque(row.value, row.unit));
    const m = r.nextState.measurements[0];
    assert.equal(m?.status, row.status, row.value + " " + row.unit + ": " + r.feedback.message);
    assert.equal(m?.value_normalized, row.normalized);
    assert.equal(m?.unit_normalized, "L");
    assert.deepEqual(m?.tolerance, { kind: "symmetric", value: 0.1, unit: "L" });
    assert.equal(r.feedback.outcome, row.status === "within_tolerance" ? "accepted" : "rejected");
  }
  // Tolerancia cero: solo el valor exacto (comparado en fracciones exactas) queda dentro.
  const zeroBundle = bundleWithTorqueSpec((spec) => {
    spec["value"] = 4.5;
    spec["unit"] = "L";
    spec["tolerance"] = { kind: "symmetric", value: 0 };
  });
  const zeroBase = atTorqueStep(zeroBundle);
  const zeroRows: Array<{ value: number; unit: string; status: "within_tolerance" | "out_of_tolerance"; normalized: number }> = [
    { value: 4500, unit: "mL", status: "within_tolerance", normalized: 4.5 },
    { value: 4.5, unit: "L", status: "within_tolerance", normalized: 4.5 },
    { value: 4500.001, unit: "mL", status: "out_of_tolerance", normalized: 4.500001 },
    { value: 4499, unit: "mL", status: "out_of_tolerance", normalized: 4.499 },
    { value: 4.499999999, unit: "L", status: "out_of_tolerance", normalized: 4.5 },
  ];
  for (const row of zeroRows) {
    const r = applyAction(zeroBase, stepTorque(row.value, row.unit));
    const m = r.nextState.measurements[0];
    assert.equal(m?.status, row.status, row.value + " " + row.unit + ": " + r.feedback.message);
    assert.equal(m?.value_normalized, row.normalized);
    assert.deepEqual(m?.tolerance, { kind: "symmetric", value: 0, unit: "L" });
  }
});

test("medición: tolerancia inválida en un bundle manipulado falla cerrado con E-UNIT sin registrar valor ni aplicar efectos", () => {
  const variants: Array<{ label: string; tolerance: unknown }> = [
    { label: "range con min > max", tolerance: { kind: "range", min: 26, max: 24 } },
    { label: "tipo de tolerancia desconocido", tolerance: { kind: "porcentaje", value: 5 } },
    { label: "symmetric con unidad de otra dimensión", tolerance: { kind: "symmetric", value: 1, unit: "L" } },
    { label: "symmetric con valor no numérico", tolerance: { kind: "symmetric", value: "dos" } },
    { label: "range con max no numérico", tolerance: { kind: "range", min: 24, max: "25" } },
  ];
  for (const variant of variants) {
    const bundle = bundleWithTorqueSpec((spec) => {
      spec["tolerance"] = variant.tolerance;
    });
    const base = atTorqueStep(bundle);
    const before = canonicalJson(base);
    const r = applyAction(base, stepTorque(25, "N*m"));
    assert.equal(r.feedback.outcome, "rejected", variant.label);
    assert.equal(r.feedback.code, "E-UNIT", variant.label + ": " + r.feedback.message);
    assert.ok(r.feedback.how_to_fix !== null && r.feedback.how_to_fix.length > 0);
    assert.deepEqual(r.events.map((e) => e.type), ["MeasurementRecorded", "ActionRejected", "StepFailed"], variant.label);
    const m = r.nextState.measurements[0];
    assert.equal(m?.status, "rejected_unit", variant.label);
    assert.equal(m?.value_normalized, null);
    assert.equal(m?.unit_normalized, null);
    assert.equal(m?.tolerance, null);
    assert.equal(m?.value_original, 25);
    assert.equal(r.nextState.steps[4]?.status, "failed");
    assert.equal(r.nextState.status, "in_progress");
    assert.equal(r.nextState.blocking, null);
    assert.equal(r.nextState.domainStates["example.drain_plug.torqued"], false);
    assert.equal(r.events.some((e) => e.type === "EffectsApplied"), false);
    assert.equal(canonicalJson(base), before, "el estado de partida no se muta: " + variant.label);
  }
  // Contraste: el mismo flujo con la tolerancia intacta del fixture sí acepta.
  const ok = applyAction(atTorqueStep(makeBundle()), stepTorque(25, "N*m"));
  assert.equal(ok.feedback.outcome, "accepted");
});

test("v0.2: doble aplicación, fuera de orden y omisión de opcionales: rechazo sin efectos, recuperación y cierre determinista", () => {
  const bundle = makeBundleV02();
  const actions = happyPathV02Actions();
  const steps = bundle.procedures[0]?.steps ?? [];
  assert.equal(actions[0]?.type, "start_session");
  assert.equal(actions.length, steps.length + 1, "el fixture v0.2 debe declarar una acción por paso");
  const clean = runOn(bundle, actions);
  assert.equal(clean.state.status, "completed");
  for (const r of clean.results) assert.equal(r.feedback.outcome, "accepted", r.feedback.message);
  const after: SessionState[] = clean.results.map((r) => r.nextState); // after[k] = estado tras actions[0..k]
  const completed = clean.state;

  // (a) Doble aplicación de la acción anterior cuando ya está activo el paso siguiente.
  for (let i = 2; i < actions.length; i++) {
    const before = after[i - 1] as SessionState;
    const stepIndex = i - 1;
    const step = steps[stepIndex] as Step;
    const previous = actions[i - 1] as Action;
    assert.equal(before.steps[stepIndex]?.status, "active");
    const beforeJson = canonicalJson(before);
    const r = applyAction(before, previous);
    assert.equal(r.feedback.outcome, "rejected", "paso " + step.id + ": " + r.feedback.message);
    assert.equal(r.feedback.code, "action_not_accepted");
    assert.deepEqual(r.events.map((e) => e.type), ["ActionRejected", "StepFailed"]);
    assert.equal(r.events[0]?.payload["step_id"], step.id);
    assert.equal(r.events[0]?.payload["action_type"], previous.type);
    assert.equal(r.events[1]?.payload["code"], "action_not_accepted");
    const next = r.nextState;
    assert.equal(next.status, "in_progress");
    assert.equal(next.blocking, null);
    assert.deepEqual(next.domainStates, before.domainStates);
    assert.deepEqual(next.measurements, before.measurements);
    assert.deepEqual(next.tools_used, before.tools_used);
    assert.deepEqual(next.finalChecks, before.finalChecks);
    assert.equal(next.seq, before.seq + 2);
    assert.equal(r.events.some((e) => e.type === "EffectsApplied"), false);
    for (let s = 0; s < next.steps.length; s++) {
      if (s === stepIndex) {
        assert.equal(next.steps[s]?.status, "failed");
        assert.deepEqual(next.steps[s]?.attempts, [{ attempt: 1, action_type: previous.type, outcome: "failed", code: "action_not_accepted" }]);
      } else {
        assert.deepEqual(next.steps[s], before.steps[s]);
      }
    }
    assert.equal(canonicalJson(before), beforeJson, "el estado previo no se muta");
    // Recuperación: la acción válida del paso reintenta y deja el mismo dominio que el recorrido limpio.
    const recovered = applyAction(next, actions[i] as Action);
    assert.equal(recovered.feedback.outcome, "accepted", recovered.feedback.message);
    const canonical = after[i] as SessionState;
    assert.deepEqual(recovered.nextState.domainStates, canonical.domainStates);
    // La medición conserva su contenido; solo cambia event_seq porque el rechazo añadió eventos antes.
    const stripSeq = (list: SessionState["measurements"]) => list.map((m) => ({ ...m, event_seq: 0 }));
    assert.deepEqual(stripSeq(recovered.nextState.measurements), stripSeq(canonical.measurements));
    assert.deepEqual(recovered.nextState.tools_used, canonical.tools_used);
    assert.equal(recovered.nextState.steps[stepIndex]?.status, "done");
    assert.equal(recovered.nextState.steps[stepIndex]?.attempts.length, 2);
    assert.equal(recovered.nextState.status, canonical.status);
  }

  // (b) Fuera de orden: con el primer paso activo, la acción de un paso posterior se rechaza.
  const startedState = after[0] as SessionState;
  const startedJson = canonicalJson(startedState);
  const outOfOrder = applyAction(startedState, actions[2] as Action);
  assert.equal(outOfOrder.feedback.outcome, "rejected");
  assert.equal(outOfOrder.feedback.code, "action_not_accepted");
  assert.deepEqual(outOfOrder.events.map((e) => e.type), ["ActionRejected", "StepFailed"]);
  assert.equal(outOfOrder.nextState.steps[0]?.status, "failed");
  assert.equal(outOfOrder.nextState.domainStates["vehicle.supported_on_jack_stands"], false);
  assert.equal(canonicalJson(startedState), startedJson);
  const recoveredFirst = applyAction(outOfOrder.nextState, actions[1] as Action);
  assert.equal(recoveredFirst.feedback.outcome, "accepted");
  assert.deepEqual(recoveredFirst.nextState.domainStates, (after[1] as SessionState).domainStates);

  // (c) skip_step en paso obligatorio: rechazo de sesión, sin marcar fallido ni tocar el dominio.
  const skippedRequired = applyAction(startedState, { type: "skip_step" });
  assert.equal(skippedRequired.feedback.outcome, "rejected");
  assert.equal(skippedRequired.feedback.code, "step_not_optional");
  assert.deepEqual(skippedRequired.events.map((e) => e.type), ["ActionRejected"]);
  assert.equal(skippedRequired.events[0]?.payload["step_id"], (steps[0] as Step).id);
  assert.deepEqual(domainOf(skippedRequired.nextState), domainOf(startedState));
  assert.equal(skippedRequired.nextState.seq, startedState.seq + 1);

  // (d) skip_step en el paso opcional: lo omite y la sesión sigue hasta completarse sin él.
  const optionalIdx = steps.findIndex((s) => s.optional === true);
  assert.notEqual(optionalIdx, -1, "el fixture v0.2 declara el paso opcional de lubricación");
  const beforeOptional = after[optionalIdx] as SessionState;
  assert.equal(beforeOptional.steps[optionalIdx]?.status, "active");
  const skippedOptional = applyAction(beforeOptional, { type: "skip_step" });
  assert.equal(skippedOptional.feedback.outcome, "accepted");
  assert.equal(skippedOptional.feedback.code, "step_activated");
  assert.deepEqual(skippedOptional.events.map((e) => e.type), ["StepSkipped", "StepActivated"]);
  assert.equal(skippedOptional.events[0]?.payload["step_id"], (steps[optionalIdx] as Step).id);
  assert.equal(skippedOptional.nextState.steps[optionalIdx]?.status, "skipped");
  assert.deepEqual(skippedOptional.nextState.domainStates, beforeOptional.domainStates);
  assert.equal(skippedOptional.nextState.steps[optionalIdx + 1]?.status, "active");
  let stateAfterSkip = skippedOptional.nextState;
  for (const action of actions.slice(optionalIdx + 2)) {
    const r = applyAction(stateAfterSkip, action);
    assert.equal(r.feedback.outcome, "accepted", r.feedback.message);
    stateAfterSkip = r.nextState;
  }
  assert.equal(stateAfterSkip.status, "completed");
  assert.equal(stateAfterSkip.steps.filter((s) => s.status === "skipped").length, 1);
  assert.equal(stateAfterSkip.steps.filter((s) => s.status === "done").length, steps.length - 1);
  assert.equal(stateAfterSkip.finalChecks.every((c) => c.status === "passed"), true);
  assert.deepEqual(stateAfterSkip.domainStates, completed.domainStates, "omitir el paso opcional sin efectos deja el mismo dominio");
  assert.notEqual(stateDigest(stateAfterSkip), stateDigest(completed), "el registro de eventos difiere y el digest cambia");

  // (e) Estado completado es terminal: cualquier acción se rechaza sin tocar el dominio.
  const completedJson = canonicalJson(completed);
  const terminalActions: Action[] = [
    { type: "start_session" },
    actions[actions.length - 1] as Action,
    { type: "abort_session" },
    { type: "skip_step" },
    { type: "accion_desconocida_de_prueba" },
  ];
  for (const action of terminalActions) {
    const r = applyAction(completed, action);
    assert.equal(r.feedback.outcome, "rejected", "acción terminal " + action.type);
    assert.equal(r.feedback.code, "session_terminal");
    assert.deepEqual(r.events.map((e) => e.type), ["ActionRejected"]);
    assert.deepEqual(domainOf(r.nextState), domainOf(completed));
    assert.equal(r.nextState.status, "completed");
    assert.equal(r.nextState.seq, completed.seq + 1);
  }
  assert.equal(canonicalJson(completed), completedJson);

  // (f) Aborto desde in_progress: aceptado, y la sesión abortada es terminal.
  const aborted = runOn(bundle, [{ type: "start_session" }, { type: "abort_session", reason: "prueba de cierre" }]);
  assert.equal(aborted.state.status, "aborted");
  assert.equal(aborted.state.abort_reason, "prueba de cierre");
  assert.deepEqual(aborted.results[1]?.events.map((e) => e.type), ["SessionAborted"]);
  assert.equal(aborted.results[1]?.events[0]?.payload["from_status"], "in_progress");
  const afterAbort = applyAction(aborted.state, actions[1] as Action);
  assert.equal(afterAbort.feedback.outcome, "rejected");
  assert.equal(afterAbort.feedback.code, "session_terminal");
  assert.equal(afterAbort.nextState.status, "aborted");
  assert.equal(afterAbort.events.some((e) => e.type === "EffectsApplied"), false);
});
