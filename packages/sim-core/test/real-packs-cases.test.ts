// Batería de CASOS de reparación sobre los packs reales del workspace.
// - Solo lectura: los packs se descubren en vehicle-packs/ (sin nombrar ninguno en el código, para
//   mantener la neutralidad del núcleo) y se compilan en memoria; sus hashes están pinneados para
//   detectar cualquier cambio de un byte.
// - Todos los valores críticos (pasos, parámetros, estados, herramientas, specs y recuentos) se
//   derivan del bundle compilado y del plan de sesión; no se hardcodea ningún valor del vehículo.
// - Las variantes hipotéticas se construyen SIEMPRE sobre copias en memoria del bundle compilado.
// - Sin reloj ni aleatoriedad: mismo pack + misma unidad + mismas acciones => mismo resultado.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { compilePack } from "../../pack-compiler/src/index.ts";
import { createNodeAdapter } from "../../pack-compiler/src/node-input.ts";
import { applyAction, canonicalJson, createSession, isSessionRejection, renderReport, replay, stateDigest } from "../src/index.ts";
import type { Action, ApplyResult, Check, PackBundle, Procedure, SessionEvent, SessionState, Step, StepRuntime } from "../src/index.ts";

const PACKS_DIR = join(resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", ".."), "vehicle-packs");

// Hashes vigentes y recuento de pasos/opcionales esperado por pack (pinza de integridad).
const EXPECTED_PACKS: Readonly<Record<string, { readonly steps: number; readonly optional: number }>> = {
  "37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190": { steps: 24, optional: 3 },
  "5589f4760f19493289098238a94e73e95becf6548e07f7c649d84f4344a82d1f": { steps: 23, optional: 0 },
};

interface ExecutableProcedure {
  readonly bundle: PackBundle;
  readonly procedure: Procedure;
  readonly packKey: string;
  readonly expected: { readonly steps: number; readonly optional: number };
}

interface Ctx {
  readonly pack: ExecutableProcedure;
  readonly steps: Step[];
  readonly actions: Action[];
  /** states[k] = estado tras start_session + los k primeros pasos (states[0] = recién iniciada). */
  readonly states: SessionState[];
}

let discovered: ExecutableProcedure[] | null = null;
const ctxCache = new Map<string, Ctx>();

function discoverExecutable(): ExecutableProcedure[] {
  if (discovered !== null) return discovered;
  const names = readdirSync(PACKS_DIR, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();
  assert.ok(names.length >= 2, "se esperaban al menos dos packs reales en vehicle-packs/");
  const out: ExecutableProcedure[] = [];
  const compiledHashes: string[] = [];
  for (const name of names) {
    const compiled = compilePack(createNodeAdapter(join(PACKS_DIR, name)));
    assert.equal(compiled.report.errors.length, 0, "el pack " + name + " debe compilar sin errores: " + JSON.stringify(compiled.report.errors));
    assert.equal(compiled.ok, true, "el pack " + name + " debe ser válido");
    assert.ok(compiled.bundle !== null, "el pack " + name + " debe producir bundle");
    if (compiled.bundle === null) continue;
    const bundle = compiled.bundle as unknown as PackBundle;
    compiledHashes.push(bundle.pack_hash);
    const expected = EXPECTED_PACKS[bundle.pack_hash];
    if (expected === undefined) continue;
    for (const procedure of bundle.procedures) {
      const entry = (bundle.manifest.procedures ?? []).find((p) => p.id === procedure.id);
      if (procedure.status !== "validated" || entry === undefined || entry.executable !== true) continue;
      out.push({ bundle, procedure, packKey: bundle.pack_hash.slice(0, 8), expected });
    }
  }
  assert.deepEqual(compiledHashes.slice().sort(), Object.keys(EXPECTED_PACKS).sort(), "los packs reales del workspace no coinciden con los hashes pinneados (¿cambió algún byte?)");
  for (const key of Object.keys(EXPECTED_PACKS)) {
    assert.equal(out.some((p) => p.bundle.pack_hash === key), true, "no se encontró procedimiento validated+executable en el pack " + key);
  }
  out.sort((a, b) => (a.bundle.pack_hash < b.bundle.pack_hash ? -1 : 1));
  discovered = out;
  return out;
}

function protectedIds(bundle: PackBundle): string[] {
  return bundle.states.filter((s) => s.protected === true).map((s) => s.id);
}

function normalizedEffects(step: Step): Array<{ state: string; value: boolean }> {
  const out: Array<{ state: string; value: boolean }> = [];
  for (const eff of step.effects ?? []) {
    if (typeof eff === "string") out.push({ state: eff, value: true });
    else out.push({ state: eff.state, value: eff.value });
  }
  return out;
}

function referencedSpecIds(procedure: Procedure): string[] {
  const ids: string[] = [];
  const seen = new Set<string>();
  const pushRef = (value: unknown): void => {
    if (typeof value !== "string") return;
    const m = /^@spec\(([^()]+)\)$/.exec(value);
    if (m === null) return;
    const id = m[1] as string;
    if (!seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  };
  for (const step of procedure.steps) {
    const params = (step.parameters ?? {}) as Record<string, unknown>;
    for (const key of Object.keys(params).sort()) pushRef(params[key]);
    for (const chk of step.checks ?? []) if (chk.type === "measurement") pushRef(chk.spec);
  }
  for (const chk of procedure.final_checks ?? []) if (chk.type === "measurement") pushRef(chk.spec);
  return ids;
}

// Acción canónica del paso derivada del propio plan (sin inventar valores críticos).
function actionForStep(step: Step, bundle: PackBundle): Action {
  const parameters: Record<string, unknown> = { ...(step.parameters ?? {}) };
  const action: { type: string; target: string; tool: string | null; parameters: Record<string, unknown>; measurement?: { value: number; unit: string } } = {
    type: step.action_type,
    target: step.target,
    tool: typeof step.tool === "string" && step.tool.length > 0 ? step.tool : null,
    parameters,
  };
  const measurementChecks = (step.checks ?? []).filter((c): c is { type: "measurement"; spec: string } => c.type === "measurement");
  if (step.action_type === "measure" || measurementChecks.length > 0) {
    const check = measurementChecks[0];
    assert.ok(check !== undefined, "el paso " + step.id + " exige medición sin spec declarada");
    if (check !== undefined) {
      const m = /^@spec\(([^()]+)\)$/.exec(check.spec);
      const spec = bundle.specs.find((s) => s.id === (m?.[1] ?? ""));
      assert.ok(spec !== undefined && typeof spec.value === "number", "spec numérica ausente para la medición de " + step.id);
      if (spec !== undefined && typeof spec.value === "number") action.measurement = { value: spec.value, unit: spec.unit };
    }
  }
  return action;
}

function contextFor(pack: ExecutableProcedure): Ctx {
  const key = pack.bundle.pack_hash + "|" + pack.procedure.id;
  const cached = ctxCache.get(key);
  if (cached !== undefined) return cached;
  const steps = pack.procedure.steps as Step[];
  const actions = steps.map((s) => actionForStep(s, pack.bundle));
  const created = createSession(pack.bundle, pack.procedure.id, "learn", pack.bundle.unit_profile);
  assert.equal(isSessionRejection(created), false, "createSession debe aceptar el pack y el procedimiento");
  if (isSessionRejection(created)) throw new Error("sesión rechazada: " + created.code);
  const started = applyAction(created, { type: "start_session" });
  assert.equal(started.feedback.outcome, "accepted", "start_session debe aceptarse: " + started.feedback.message);
  const states: SessionState[] = [started.nextState];
  let current = started.nextState;
  for (let i = 0; i < steps.length; i++) {
    const r = applyAction(current, actions[i] as Action);
    assert.equal(r.feedback.outcome, "accepted", "paso " + (steps[i] as Step).id + " debe aceptarse: " + r.feedback.message);
    current = r.nextState;
    states.push(current);
  }
  const ctx: Ctx = { pack, steps, actions, states };
  ctxCache.set(key, ctx);
  return ctx;
}

// Proyección de dominio (todo menos el registro de eventos y seq).
function domainOf(state: SessionState) {
  return {
    status: state.status,
    steps: state.steps,
    domainStates: state.domainStates,
    measurements: state.measurements,
    blocking: state.blocking,
    finalChecks: state.finalChecks,
    tools_used: state.tools_used,
    abort_reason: state.abort_reason,
  };
}

// Oráculo del contrato público de applyAction para los rechazos de paso construidos aquí:
// orden tipo -> target -> herramienta (y tool_required) -> claves y valores de parameters.
function expectedMismatch(step: Step, action: Action): string | null {
  if (action.type !== step.action_type) return "action_not_accepted";
  const target = typeof action.target === "string" && action.target.length > 0 ? action.target : null;
  if (target !== step.target) return "target_mismatch";
  const stepTool = typeof step.tool === "string" && step.tool.length > 0 ? step.tool : null;
  const actTool = typeof action.tool === "string" && action.tool.length > 0 ? action.tool : null;
  if (stepTool !== null) {
    if (actTool !== stepTool) return "tool_mismatch";
  } else if (actTool !== null) {
    return "tool_mismatch";
  }
  for (const chk of step.checks ?? []) {
    if (chk.type !== "tool_required") continue;
    const effective = actTool !== null ? actTool : stepTool;
    if (effective !== chk.tool) return "tool_mismatch";
  }
  const expParams = (step.parameters ?? {}) as Record<string, unknown>;
  const expectedKeys = Object.keys(expParams).sort();
  const provided = (action.parameters ?? {}) as Record<string, unknown>;
  const providedKeys = Object.keys(provided).sort();
  if (expectedKeys.length !== providedKeys.length || expectedKeys.some((k, idx) => k !== providedKeys[idx])) return "parameters_mismatch";
  for (const key of expectedKeys) {
    const ev = expParams[key];
    const av = provided[key];
    if (typeof ev === "string" && ev.startsWith("@spec(")) {
      if (av === ev) continue;
      return "parameters_mismatch";
    }
    if (typeof ev === "number" || typeof ev === "boolean") {
      if (av === ev) continue;
      return "parameters_mismatch";
    }
    return "parameters_mismatch";
  }
  return null;
}

function assertRejectedStep(before: SessionState, result: ApplyResult, step: Step, stepIndex: number, expectedCode: string, action: Action): void {
  const beforeJson = canonicalJson(before);
  const context = "paso " + step.id + " (" + action.type + ", esperado " + expectedCode + ")";
  assert.equal(result.feedback.outcome, "rejected", context + ": " + result.feedback.message);
  assert.equal(result.feedback.code, expectedCode, context + ": " + result.feedback.message);
  assert.ok(result.feedback.message.length > 0, context);
  assert.ok(result.feedback.how_to_fix !== null && result.feedback.how_to_fix.length > 0, context + ": how_to_fix obligatorio");
  assert.deepEqual(result.events.map((e) => e.type), ["ActionRejected", "StepFailed"], context);
  const rejectedEvent = result.events[0] as SessionEvent;
  const failedEvent = result.events[1] as SessionEvent;
  assert.equal(rejectedEvent.seq, before.seq + 1, context);
  assert.equal(failedEvent.seq, before.seq + 2, context);
  assert.equal(rejectedEvent.payload["step_id"], step.id, context);
  assert.equal(rejectedEvent.payload["action_type"], String(action.type), context);
  assert.equal(rejectedEvent.payload["code"], expectedCode, context);
  assert.equal(typeof rejectedEvent.payload["detail"], "string", context);
  assert.equal(typeof rejectedEvent.payload["how_to_fix"], "string", context);
  assert.equal(failedEvent.payload["step_id"], step.id, context);
  assert.equal(failedEvent.payload["action_type"], String(action.type), context);
  assert.equal(failedEvent.payload["code"], expectedCode, context);
  const next = result.nextState;
  assert.equal(next.status, "in_progress", context);
  assert.equal(next.blocking, null, context);
  assert.equal(next.abort_reason, before.abort_reason, context);
  assert.deepEqual(next.domainStates, before.domainStates, context + ": sin efectos de dominio");
  assert.deepEqual(next.measurements, before.measurements, context);
  assert.deepEqual(next.tools_used, before.tools_used, context);
  assert.deepEqual(next.finalChecks, before.finalChecks, context);
  assert.equal(next.seq, before.seq + 2, context);
  assert.equal(next.events.length, before.events.length + 2, context);
  assert.deepEqual(next.events.slice(0, before.events.length), before.events, context + ": registro append-only");
  assert.equal(result.events.some((e) => e.type === "EffectsApplied"), false, context);
  for (let i = 0; i < next.steps.length; i++) {
    const runtime = next.steps[i] as StepRuntime;
    const prior = before.steps[i] as StepRuntime;
    if (i === stepIndex) {
      assert.equal(runtime.status, "failed", context);
      assert.equal(runtime.attempts.length, prior.attempts.length + 1, context);
      assert.deepEqual(runtime.attempts.slice(0, prior.attempts.length), prior.attempts, context);
      assert.deepEqual(
        runtime.attempts[runtime.attempts.length - 1],
        { attempt: prior.attempts.length + 1, action_type: String(action.type), outcome: "failed", code: expectedCode },
        context,
      );
    } else {
      assert.deepEqual(runtime, prior, context + ": el paso " + runtime.id + " no debe cambiar");
    }
  }
  assert.equal((before.steps[stepIndex] as StepRuntime).status, "active", context);
  assert.equal((before.steps[stepIndex] as StepRuntime).id, step.id, context);
  assert.equal(result.progress.current_step_id, step.id, context);
  assert.equal(result.progress.done, before.steps.filter((s) => s.status === "done").length, context);
  assert.equal(result.progress.status, "in_progress", context);
  assert.equal(Object.isFrozen(next), true, context);
  assert.equal(Object.isFrozen(next.domainStates), true, context);
  assert.equal(canonicalJson(before), beforeJson, context + ": el estado de entrada no se muta");
}

function corruptedStepAction(step: Step, bundle: PackBundle): { action: Action; code: string } {
  const base = actionForStep(step, bundle);
  const stepTool = typeof step.tool === "string" && step.tool.length > 0 ? step.tool : null;
  const otherTool = bundle.tools.map((t) => t.id).find((id) => id !== stepTool);
  if (stepTool !== null) {
    return { action: { ...base, tool: otherTool ?? "tool.inexistente.de.prueba" }, code: "tool_mismatch" };
  }
  if (otherTool !== undefined) return { action: { ...base, tool: otherTool }, code: "tool_mismatch" };
  return { action: { ...base, target: step.target + ".incorrecto" }, code: "target_mismatch" };
}

function directRun(pack: ExecutableProcedure): SessionState {
  const created = createSession(pack.bundle, pack.procedure.id, "learn", pack.bundle.unit_profile);
  if (isSessionRejection(created)) throw new Error("createSession rechazado: " + created.code);
  let state = applyAction(created, { type: "start_session" }).nextState;
  for (const step of pack.procedure.steps as Step[]) {
    const r = applyAction(state, actionForStep(step, pack.bundle));
    assert.equal(r.feedback.outcome, "accepted", step.id + ": " + r.feedback.message);
    state = r.nextState;
  }
  return state;
}

// ----- Copias mutables en memoria (nunca se escribe en el pack) -----

interface LooseStep {
  id: string;
  action_type: string;
  parameters?: Record<string, unknown>;
  preconditions: string[];
  effects: unknown[];
  checks: Array<Record<string, unknown>>;
  [key: string]: unknown;
}
interface LooseProcedure {
  steps: LooseStep[];
  [key: string]: unknown;
}
interface LooseBundle {
  specs: Array<Record<string, unknown>>;
  procedures: LooseProcedure[];
  [key: string]: unknown;
}
function cloneBundle(bundle: PackBundle): LooseBundle {
  return JSON.parse(JSON.stringify(bundle)) as LooseBundle;
}
function looseProcedure(bundle: LooseBundle, id: string): LooseProcedure {
  const proc = bundle.procedures.find((p) => p.id === id);
  assert.ok(proc !== undefined, "la copia debe conservar el procedimiento " + id);
  if (proc === undefined) throw new Error("sin procedimiento en la copia");
  return proc;
}
function asBundle(bundle: LooseBundle): PackBundle {
  return bundle as unknown as PackBundle;
}
function normalizedLooseEffects(step: LooseStep): Array<{ state: string; value: boolean }> {
  const out: Array<{ state: string; value: boolean }> = [];
  for (const eff of step.effects ?? []) {
    if (typeof eff === "string") out.push({ state: eff, value: true });
    else if (typeof eff === "object" && eff !== null) {
      const rec = eff as Record<string, unknown>;
      if (typeof rec["state"] === "string" && typeof rec["value"] === "boolean") out.push({ state: rec["state"], value: rec["value"] });
    }
  }
  return out;
}

// ===========================================================================

test("packs reales: integridad pinneada (hash, esquema y recuento de pasos) y compilación determinista", () => {
  const packs = discoverExecutable();
  assert.equal(packs.length, Object.keys(EXPECTED_PACKS).length, "se esperaba un procedimiento ejecutable por pack real");
  for (const pack of packs) {
    assert.equal(pack.bundle.schema_version, "0.2", "contrato vigente del pack " + pack.packKey);
    assert.equal(pack.bundle.status, "validated", "estado del pack " + pack.packKey);
    assert.equal(pack.bundle.pack_hash in EXPECTED_PACKS, true);
    assert.equal(pack.procedure.steps.length, pack.expected.steps, "recuento de pasos inesperado en el pack " + pack.packKey);
    assert.equal(pack.procedure.steps.filter((s) => s.optional === true).length, pack.expected.optional, "recuento de opcionales inesperado en el pack " + pack.packKey);
    const entry = (pack.bundle.manifest.procedures ?? []).find((p) => p.id === pack.procedure.id);
    assert.ok(entry !== undefined);
    assert.equal(entry?.status, "validated");
    assert.equal(entry?.executable, true);
    assert.equal(pack.procedure.status, "validated");
    assert.ok(pack.procedure.steps.length > 0);
    assert.ok(pack.bundle.specs.length > 0);
    // Los procedimientos no ejecutables del manifiesto (p. ej. borradores draft / executable: false)
    // nunca deben descubrirse como ejecutables aunque el pack compile válido.
    const discoveredIds = packs.filter((p) => p.bundle === pack.bundle).map((p) => p.procedure.id);
    for (const entry of pack.bundle.manifest.procedures ?? []) {
      const isExecutable = entry.status === "validated" && entry.executable === true;
      if (isExecutable) {
        assert.equal(discoveredIds.includes(entry.id), true, "todo procedimiento validated + executable del manifiesto debe descubrirse: " + entry.id);
      } else {
        assert.equal(discoveredIds.includes(entry.id), false, "un procedimiento no ejecutable del manifiesto no puede descubrirse como ejecutable: " + entry.id);
      }
    }
  }
});

for (const pack of discoverExecutable()) {
  const tag = "pack " + pack.packKey;

  test(tag + ": recorrido completo derivado del plan, estado final, verificación final e informe", () => {
    const ctx = contextFor(pack);
    const { bundle, procedure } = pack;
    const steps = ctx.steps;
    const n = steps.length;
    const prot = protectedIds(bundle);
    assert.ok(prot.length >= 1, "el pack debe declarar al menos un estado protegido");

    // Sesión recién creada: ready, pasos bloqueados y estados en su valor inicial declarado.
    const created = createSession(bundle, procedure.id, "learn", bundle.unit_profile);
    assert.equal(isSessionRejection(created), false);
    if (isSessionRejection(created)) throw new Error("sesión rechazada: " + created.code);
    assert.equal(created.status, "ready");
    assert.equal(created.steps.length, n);
    assert.equal(created.steps.every((s) => s.status === "locked"), true);
    assert.equal(created.seq, 0);
    assert.deepEqual(created.events, []);
    assert.equal(created.blocking, null);
    for (const decl of bundle.states) assert.equal(created.domainStates[decl.id], decl.initial === true, "estado inicial " + decl.id);
    const refs = referencedSpecIds(procedure);
    assert.ok(refs.length > 0, "el procedimiento debe referenciar specs verificadas");
    assert.equal(created.plan.specs.length, refs.length, "el plan expone exactamente las specs referenciadas");
    for (const spec of created.plan.specs) {
      assert.equal(spec.status, "verified", "la spec referenciada " + spec.id + " debe estar verified");
      assert.equal(spec.conditions.applies_to_unit, true, "la spec referenciada " + spec.id + " debe ser aplicable");
    }
    assert.ok(created.plan.manifest_entry !== null);
    assert.equal(created.plan.manifest_entry?.executable, true);
    assert.equal(created.plan.manifest_entry?.status, "validated");

    const started = applyAction(created, { type: "start_session" });
    assert.equal(started.feedback.outcome, "accepted", started.feedback.message);
    assert.equal(started.feedback.code, "session_started");
    assert.deepEqual(started.events.map((e) => e.type), ["SessionStarted", "StepActivated"]);
    assert.equal(started.events[0]?.payload["procedure_id"], procedure.id);
    assert.equal(started.events[0]?.payload["mode"], "learn");
    assert.equal(started.events[0]?.payload["pack_id"], bundle.id);
    assert.equal(started.events[0]?.payload["pack_hash"], bundle.pack_hash);
    assert.equal(started.events[0]?.payload["schema_version"], bundle.schema_version);
    assert.equal(started.events[1]?.payload["step_id"], (steps[0] as Step).id);
    assert.equal(started.events[1]?.payload["index"], 0);
    assert.equal(started.nextState.status, "in_progress");
    assert.equal(started.nextState.steps[0]?.status, "active");

    // Estado esperado por el oráculo independiente: inicial + efectos declarados en orden.
    const expectedStates: Record<string, boolean> = {};
    for (const decl of bundle.states) if (!Object.prototype.hasOwnProperty.call(expectedStates, decl.id)) expectedStates[decl.id] = decl.type === "boolean" && decl.initial === true;
    const expectedTools: string[] = [];
    let state = started.nextState;
    let expectedMeasurementRecords = 0;

    for (let i = 0; i < n; i++) {
      const step = steps[i] as Step;
      const action = ctx.actions[i] as Action;
      const before = state;
      const beforeJson = canonicalJson(before);
      const last = i === n - 1;
      const r = applyAction(before, action);
      assert.equal(r.feedback.outcome, "accepted", "paso " + step.id + ": " + r.feedback.message);
      assert.equal(r.feedback.code, last ? "session_completed" : "step_activated", "código tras " + step.id);
      assert.deepEqual(
        r.events.map((e) => e.type),
        last ? ["EffectsApplied", "StepCompleted", "SessionCompleted"] : ["EffectsApplied", "StepCompleted", "StepActivated"],
        "eventos tras " + step.id,
      );
      // EffectsApplied: cambios exactos respecto al oráculo.
      assert.equal(r.events[0]?.payload["step_id"], step.id);
      const changes = (r.events[0]?.payload["changes"] ?? []) as Array<{ state_id: string; from: boolean; to: boolean }>;
      const expectedChanges: Array<{ state_id: string; from: boolean; to: boolean }> = [];
      for (const eff of normalizedEffects(step)) {
        const from = expectedStates[eff.state] === true;
        if (from !== eff.value) expectedChanges.push({ state_id: eff.state, from, to: eff.value });
        expectedStates[eff.state] = eff.value;
      }
      assert.deepEqual(changes, expectedChanges, "cambios de estado en " + step.id);
      assert.equal(r.events[1]?.payload["step_id"], step.id);
      if (!last) {
        assert.equal(r.events[2]?.payload["step_id"], (steps[i + 1] as Step).id);
        assert.equal(r.events[2]?.payload["index"], i + 1);
        assert.equal(r.nextState.steps[i + 1]?.status, "active");
      }
      // Runtime del paso completado.
      const runtime = r.nextState.steps[i] as StepRuntime;
      assert.equal(runtime.status, "done");
      assert.deepEqual(runtime.attempts, [{ attempt: 1, action_type: step.action_type, outcome: "done", code: null }]);
      // Dominio.
      assert.deepEqual(r.nextState.domainStates, expectedStates, "domainStates tras " + step.id);
      for (const pid of prot) assert.equal(r.nextState.domainStates[pid], expectedStates[pid], "estado protegido tras " + step.id);
      assert.equal(r.nextState.status, last ? "completed" : "in_progress");
      assert.equal(r.nextState.blocking, null);
      assert.equal(r.nextState.abort_reason, null);
      // Herramientas usadas: únicas, en orden de uso y solo si el paso las declara.
      if (typeof step.tool === "string" && step.tool.length > 0 && !expectedTools.includes(step.tool)) expectedTools.push(step.tool);
      assert.deepEqual(r.nextState.tools_used, expectedTools, "tools_used tras " + step.id);
      for (const chk of step.checks ?? []) if (chk.type === "measurement") expectedMeasurementRecords += 1;
      assert.equal(r.nextState.seq, r.nextState.events.length);
      assert.equal(r.nextState.events.length, before.events.length + 3);
      assert.equal(canonicalJson(before), beforeJson, "el estado previo no se muta en " + step.id);
      state = r.nextState;
    }

    // Estado final.
    assert.equal(state.status, "completed");
    assert.equal(state.blocking, null);
    assert.equal(state.abort_reason, null);
    assert.equal(state.steps.length, n);
    assert.equal(state.steps.every((s) => s.status === "done"), true, "todos los pasos deben quedar hechos");
    assert.deepEqual(state.domainStates, expectedStates);
    assert.equal(state.tools_used.length > 0, true);
    assert.equal(state.measurements.length, expectedMeasurementRecords, "mediciones registradas = checks de medición ejecutados");
    for (let i = 0; i < state.events.length; i++) assert.equal(state.events[i]?.seq, i + 1, "secuencia de eventos contigua");
    assert.equal(state.seq, state.events.length);
    assert.equal(state.events.filter((e) => e.type === "EffectsApplied").length, n);
    assert.equal(state.events.filter((e) => e.type === "StepCompleted").length, n);
    const lastEvent = state.events[state.events.length - 1] as SessionEvent;
    assert.equal(lastEvent.type, "SessionCompleted");
    assert.equal(lastEvent.payload["procedure_id"], procedure.id);
    assert.equal(lastEvent.payload["steps_done"], n);
    assert.equal(lastEvent.payload["steps_skipped"], 0);
    assert.equal(lastEvent.payload["measurements"], state.measurements.length);
    assert.equal(lastEvent.payload["final_checks_passed"], procedure.final_checks.length);

    // Estado protegido al cierre: inactivo y exigido por la verificación final.
    for (const pid of prot) {
      assert.equal(state.domainStates[pid], false, "el estado protegido " + pid + " debe quedar inactivo al cerrar");
      assert.equal(
        procedure.final_checks.some((c) => c.type === "safety_gate" && c.rule === pid + " == false"),
        true,
        "la verificación final debe exigir " + pid + " == false",
      );
    }

    // Verificación final.
    assert.equal(state.finalChecks.length, procedure.final_checks.length);
    for (let i = 0; i < state.finalChecks.length; i++) {
      const fc = state.finalChecks[i];
      const def = procedure.final_checks[i] as Check;
      assert.ok(fc !== undefined);
      assert.equal(fc?.index, i);
      assert.equal(fc?.type, def.type);
      assert.equal(fc?.status, "passed", "verificación final " + i + " (" + def.type + "): " + String(fc?.detail));
      assert.ok((fc?.detail ?? "").length > 0);
    }

    // Determinismo: una segunda ejecución directa produce el mismo estado y el mismo JSON.
    const second = directRun(pack);
    assert.equal(canonicalJson(state), canonicalJson(second), "dos ejecuciones directas deben ser idénticas");
    assert.equal(JSON.stringify(state), JSON.stringify(second));
    assert.equal(stateDigest(state), stateDigest(second));

    // Informe determinista y checklist completo.
    const report = renderReport(state);
    assert.equal(report.checklist.length, n);
    for (let i = 0; i < report.checklist.length; i++) {
      const item = report.checklist[i];
      const def = steps[i] as Step;
      assert.equal(item?.id, def.id);
      assert.equal(item?.title, def.title);
      assert.equal(item?.status, "done");
      assert.equal(item?.done, true);
      assert.equal(item?.optional, def.optional === true);
    }
    const notice = bundle.persistent_notice;
    const expectNotice = notice.declared === true && typeof notice.text === "string" && notice.text.trim() !== "";
    assert.equal(report.notice_included, expectNotice);
    assert.equal(report.markdown, renderReport(state).markdown);
    assert.equal(renderReport(second).markdown, report.markdown);
    assert.ok(report.markdown.includes("## Sesión"));
    assert.ok(report.markdown.includes("## Pasos"));
    assert.ok(report.markdown.includes("## Checklist de taller"));
    assert.ok(report.markdown.includes("## Verificación final"));
    assert.ok(report.markdown.includes("## Registro de eventos (append-only)"));
  });

  test(tag + ": replay determinista del recorrido completo (dos ejecuciones idénticas, estado congelado)", () => {
    const ctx = contextFor(pack);
    const actions: Action[] = [{ type: "start_session" }, ...ctx.actions];
    const request = { procedure_id: pack.procedure.id, mode: "learn" as const, unit_profile_snapshot: pack.bundle.unit_profile, actions };
    const first = replay(pack.bundle, request);
    const second = replay(pack.bundle, request);
    assert.deepEqual(first, second, "dos replays de la misma secuencia deben ser idénticos");
    assert.equal(JSON.stringify(first), JSON.stringify(second));
    assert.equal(first.ok, true);
    assert.equal(first.rejection, null);
    assert.match(first.digest, /^[0-9a-f]{64}$/);
    const finalState = first.final_state;
    assert.ok(finalState !== null, "el replay completo debe producir estado final");
    if (finalState === null) throw new Error("sin estado final en el replay");
    const canonicalFinal = ctx.states[ctx.steps.length] as SessionState;
    assert.equal(finalState.status, "completed");
    assert.equal(stateDigest(finalState), stateDigest(canonicalFinal), "el replay reproduce el estado del recorrido paso a paso");
    assert.equal(canonicalJson(finalState), canonicalJson(canonicalFinal));
    assert.equal(first.report_markdown, renderReport(finalState).markdown);
    assert.equal(first.feedback_log.length, actions.length);
    assert.equal(first.feedback_log[0]?.feedback.code, "session_started");
    assert.equal(first.feedback_log[first.feedback_log.length - 1]?.feedback.code, "session_completed");
    assert.deepEqual(first.events, finalState.events);
    assert.equal(Object.isFrozen(finalState), true);
    assert.equal(first.pack.pack_id, pack.bundle.id);
    assert.equal(first.pack.pack_hash, pack.bundle.pack_hash);
    assert.equal(first.pack.schema_version, pack.bundle.schema_version);
    // El digest depende de las acciones: un prefijo produce otro digest y nunca completa.
    const shortened = replay(pack.bundle, { ...request, actions: actions.slice(0, -1) });
    assert.notEqual(shortened.digest, first.digest);
    assert.equal(shortened.final_state?.status, "in_progress");
  });

  test(tag + ": replay incompleto, acción manipulada y acciones intercambiadas son deterministas y no corrompen el estado", () => {
    const ctx = contextFor(pack);
    const n = ctx.steps.length;
    const full: Action[] = [{ type: "start_session" }, ...ctx.actions];

    // (a) Prefijos incompletos: reproducen exactamente el estado del recorrido directo en ese punto.
    for (const done of [0, 1, Math.floor(n / 2), n - 1]) {
      const req = { procedure_id: pack.procedure.id, mode: "learn" as const, unit_profile_snapshot: pack.bundle.unit_profile, actions: full.slice(0, 1 + done) };
      const a = replay(pack.bundle, req);
      const b = replay(pack.bundle, req);
      assert.deepEqual(a, b, "replay incompleto determinista con " + done + " pasos");
      assert.equal(a.ok, true);
      assert.equal(a.final_state?.status, "in_progress", "un replay incompleto nunca completa la sesión");
      assert.equal(stateDigest(a.final_state as SessionState), stateDigest(ctx.states[done] as SessionState));
      assert.equal(a.feedback_log.length, 1 + done);
      assert.equal(a.events.some((e) => e.type === "SessionCompleted"), false);
      assert.equal(a.report_markdown, renderReport(a.final_state as SessionState).markdown);
    }

    // (b) Acción manipulada en medio: se rechaza en su índice, el paso sigue siendo reintentable y la
    //     secuencia original se recupera; el intento fallido queda en el registro y cambia el digest.
    const j = Math.floor(n / 2);
    const stepJ = ctx.steps[j] as Step;
    const goodJ = ctx.actions[j] as Action;
    const bad = corruptedStepAction(stepJ, pack.bundle);
    assert.equal(expectedMismatch(stepJ, bad.action), bad.code, "oráculo coherente para la acción manipulada");
    const tampered: Action[] = [...full.slice(0, 1 + j), bad.action, goodJ, ...full.slice(2 + j)];
    const tamperedReq = { procedure_id: pack.procedure.id, mode: "learn" as const, unit_profile_snapshot: pack.bundle.unit_profile, actions: tampered };
    const t1 = replay(pack.bundle, tamperedReq);
    const t2 = replay(pack.bundle, tamperedReq);
    assert.deepEqual(t1, t2);
    assert.equal(t1.ok, true);
    assert.equal(t1.final_state?.status, "completed", "tras el rechazo, la acción correcta reintenta y completa la sesión");
    assert.equal(t1.feedback_log[1 + j]?.feedback.outcome, "rejected");
    assert.equal(t1.feedback_log[1 + j]?.feedback.code, bad.code);
    assert.equal(t1.feedback_log[1 + j]?.progress.current_step_id, stepJ.id);
    assert.equal(t1.feedback_log[2 + j]?.feedback.outcome, "accepted");
    assert.equal(t1.final_state?.steps[j]?.attempts.length, 2);
    const clean = replay(pack.bundle, { procedure_id: pack.procedure.id, mode: "learn", unit_profile_snapshot: pack.bundle.unit_profile, actions: full });
    assert.notEqual(t1.digest, clean.digest, "el intento fallido queda en el registro y cambia el digest");
    assert.deepEqual(t1.final_state?.domainStates, clean.final_state?.domainStates, "la recuperación deja el mismo dominio");
    assert.equal(t1.final_state?.finalChecks.every((c) => c.status === "passed"), true);

    // (c) Intercambio de dos acciones consecutivas: no completa, es determinista y no aplica efectos indebidos.
    let swapIndex = -1;
    let swapCode = "";
    for (let i = 1; i < n - 1; i++) {
      // Tras intercambiar, la acción del paso i+1 se ejecuta con el paso i activo.
      const mismatch = expectedMismatch(ctx.steps[i] as Step, ctx.actions[i + 1] as Action);
      if (mismatch !== null) {
        swapIndex = i;
        swapCode = mismatch;
        break;
      }
    }
    assert.notEqual(swapIndex, -1, "debe existir algún par de pasos consecutivos con acciones distintas");
    const swapped: Action[] = [...full];
    const tmpAction = swapped[1 + swapIndex] as Action;
    swapped[1 + swapIndex] = swapped[2 + swapIndex] as Action;
    swapped[2 + swapIndex] = tmpAction;
    const swapReq = { procedure_id: pack.procedure.id, mode: "learn" as const, unit_profile_snapshot: pack.bundle.unit_profile, actions: swapped };
    const s1 = replay(pack.bundle, swapReq);
    const s2 = replay(pack.bundle, swapReq);
    assert.deepEqual(s1, s2);
    assert.equal(s1.ok, true);
    assert.equal(s1.final_state?.status, "in_progress", "la secuencia intercambiada no completa la sesión");
    assert.equal(s1.events.some((e) => e.type === "SessionCompleted"), false);
    assert.equal(s1.feedback_log[1 + swapIndex]?.feedback.outcome, "rejected");
    assert.equal(s1.feedback_log[1 + swapIndex]?.feedback.code, swapCode);
    assert.notEqual(s1.digest, clean.digest);
    // Ningún estado de dominio cambia sin que su paso se haya completado.
    const appliedSteps = new Set(s1.events.filter((e) => e.type === "EffectsApplied").map((e) => e.payload["step_id"]));
    assert.equal(s1.final_state?.steps.every((s) => s.status !== "done" || appliedSteps.has(s.id)), true);
  });

  test(tag + ": matriz de rechazo fail-closed por paso (desconocida, tipo, target, herramienta, parámetros) sin efectos parciales", () => {
    const ctx = contextFor(pack);
    const tools = pack.bundle.tools.map((t) => t.id);
    const actionTypes = ["install", "remove", "torque", "drain", "fill", "inspect", "verify", "start_engine", "stop_engine", "clean", "lubricate", "loosen", "place_tool", "lower_vehicle"];
    for (let i = 0; i < ctx.steps.length; i++) {
      const step = ctx.steps[i] as Step;
      const before = ctx.states[i] as SessionState;
      const valid = ctx.actions[i] as Action;
      const variants: Array<{ action: Action; code: string; label: string }> = [];
      variants.push({ action: { ...valid, type: "accion_desconocida_de_prueba" }, code: "action_not_accepted", label: "acción desconocida" });
      const otherType = actionTypes.find((t) => t !== step.action_type) as string;
      variants.push({ action: { ...valid, type: otherType }, code: "action_not_accepted", label: "tipo de acción incorrecto" });
      variants.push({ action: { ...valid, target: step.target + ".incorrecto" }, code: "target_mismatch", label: "pieza/target incorrecto" });
      variants.push({ action: { ...valid, target: null }, code: "target_mismatch", label: "target ausente" });
      const stepTool = typeof step.tool === "string" && step.tool.length > 0 ? step.tool : null;
      if (stepTool !== null) {
        const otherTool = tools.find((t) => t !== stepTool) ?? "tool.no_declarada";
        variants.push({ action: { ...valid, tool: otherTool }, code: "tool_mismatch", label: "herramienta equivocada" });
        variants.push({ action: { ...valid, tool: null }, code: "tool_mismatch", label: "herramienta ausente" });
      } else {
        const anyTool = tools[0] as string;
        variants.push({ action: { ...valid, tool: anyTool }, code: "tool_mismatch", label: "herramienta no declarada por el paso" });
      }
      const paramKeys = Object.keys(step.parameters ?? {});
      if (paramKeys.length > 0) {
        variants.push({ action: { ...valid, parameters: { ...(valid.parameters ?? {}), clave_extra: 1 } }, code: "parameters_mismatch", label: "clave extra en parameters" });
        const firstKey = [...paramKeys].sort()[0] as string;
        const expectedValue = ((step.parameters ?? {}) as Record<string, unknown>)[firstKey];
        const badValue = typeof expectedValue === "string" ? "@spec(spec.inexistente.de.prueba)" : typeof expectedValue === "number" ? expectedValue + 1 : !expectedValue;
        variants.push({ action: { ...valid, parameters: { ...(valid.parameters ?? {}), [firstKey]: badValue } }, code: "parameters_mismatch", label: "valor de parámetro incorrecto" });
        const missingParams: Record<string, unknown> = { ...(valid.parameters ?? {}) };
        delete missingParams[firstKey];
        variants.push({ action: { ...valid, parameters: missingParams }, code: "parameters_mismatch", label: "falta una clave de parameters" });
      } else {
        variants.push({ action: { ...valid, parameters: { inesperado: true } }, code: "parameters_mismatch", label: "parámetros inesperados" });
      }
      for (const variant of variants) {
        assert.equal(expectedMismatch(step, variant.action), variant.code, "oráculo incoherente en " + step.id + " / " + variant.label);
        const rejected = applyAction(before, variant.action);
        assertRejectedStep(before, rejected, step, i, variant.code, variant.action);
        // Recuperación: la acción válida del mismo paso se acepta tras el rechazo y el dominio coincide.
        const recovered = applyAction(rejected.nextState, valid);
        assert.equal(recovered.feedback.outcome, "accepted", "recuperación tras " + variant.label + " en " + step.id + ": " + recovered.feedback.message);
        const canonicalNext = ctx.states[i + 1] as SessionState;
        assert.deepEqual(recovered.nextState.domainStates, canonicalNext.domainStates);
        assert.deepEqual(recovered.nextState.tools_used, canonicalNext.tools_used);
        assert.equal(recovered.nextState.steps[i]?.status, "done");
        assert.equal(recovered.nextState.steps[i]?.attempts.length, 2);
        assert.equal(recovered.nextState.steps[i]?.attempts[0]?.outcome, "failed");
        assert.equal(recovered.nextState.steps[i]?.attempts[1]?.outcome, "done");
        assert.equal(recovered.nextState.status, canonicalNext.status);
      }
    }
  });

  test(tag + ": doble aplicación de la acción anterior, acción fuera de orden y acción directa en ready", () => {
    const ctx = contextFor(pack);
    const n = ctx.steps.length;

    // (a) Doble aplicación: estando activo el paso i, reaplicar la acción del paso i-1.
    for (let i = 1; i < n; i++) {
      const step = ctx.steps[i] as Step;
      const before = ctx.states[i] as SessionState;
      const previous = ctx.actions[i - 1] as Action;
      const code = expectedMismatch(step, previous);
      assert.notEqual(code, null, "los pasos consecutivos " + (ctx.steps[i - 1] as Step).id + " y " + step.id + " no deben aceptar la misma acción");
      const rejected = applyAction(before, previous);
      assertRejectedStep(before, rejected, step, i, code as string, previous);
      // La acción del paso actual sigue recuperando el flujo.
      const recovered = applyAction(rejected.nextState, ctx.actions[i] as Action);
      assert.equal(recovered.feedback.outcome, "accepted", recovered.feedback.message);
      assert.deepEqual(recovered.nextState.domainStates, (ctx.states[i + 1] as SessionState).domainStates);
      assert.equal(recovered.nextState.steps[i]?.status, "done");
    }

    // (b) Fuera de orden: con el paso i activo, ejecutar la acción de un paso posterior k > i.
    for (let i = 0; i < n - 1; i++) {
      const step = ctx.steps[i] as Step;
      const before = ctx.states[i] as SessionState;
      let chosen = -1;
      let code: string | null = null;
      for (let k = i + 1; k < n; k++) {
        const mismatch = expectedMismatch(step, ctx.actions[k] as Action);
        if (mismatch !== null) {
          chosen = k;
          code = mismatch;
          break;
        }
      }
      if (chosen === -1) continue; // todos los pasos posteriores declaran la misma acción que el actual
      const action = ctx.actions[chosen] as Action;
      const rejected = applyAction(before, action);
      assertRejectedStep(before, rejected, step, i, code as string, action);
    }

    // (c) Acción directa sobre la sesión en ready (sin start_session): rechazo de sesión sin efectos.
    const created = createSession(pack.bundle, pack.procedure.id, "learn", pack.bundle.unit_profile);
    assert.equal(isSessionRejection(created), false);
    if (isSessionRejection(created)) throw new Error("sesión rechazada");
    const readyJson = canonicalJson(created);
    const readyActions: Action[] = [ctx.actions[0] as Action, { type: "skip_step" }, { type: "accion_desconocida_de_prueba" }];
    for (const action of readyActions) {
      const r = applyAction(created, action);
      assert.equal(r.feedback.outcome, "rejected", action.type);
      assert.equal(r.feedback.code, "action_not_accepted");
      assert.deepEqual(r.events.map((e) => e.type), ["ActionRejected"]);
      assert.deepEqual(domainOf(r.nextState), domainOf(created));
      assert.equal(r.nextState.status, "ready");
      assert.equal(r.nextState.seq, created.seq + 1);
    }
    assert.equal(canonicalJson(created), readyJson, "el estado ready no se muta");
  });

  test(tag + ": skip_step solo omite pasos opcionales; en obligatorios rechaza sin marcar fallido; omisión completa", () => {
    const ctx = contextFor(pack);
    const n = ctx.steps.length;
    for (let i = 0; i < n; i++) {
      const step = ctx.steps[i] as Step;
      const before = ctx.states[i] as SessionState;
      const r = applyAction(before, { type: "skip_step" });
      if (step.optional === true) {
        assert.equal(r.feedback.outcome, "accepted", "el paso opcional " + step.id + " debe poder omitirse");
        assert.equal(r.feedback.code, "step_activated");
        assert.deepEqual(r.events.map((e) => e.type), ["StepSkipped", "StepActivated"]);
        assert.equal(r.events[0]?.payload["step_id"], step.id);
        assert.equal(r.nextState.steps[i]?.status, "skipped");
        assert.deepEqual(r.nextState.steps[i]?.attempts, [{ attempt: 1, action_type: "skip_step", outcome: "done", code: null }]);
        assert.deepEqual(r.nextState.domainStates, before.domainStates);
        assert.equal(r.nextState.steps[i + 1]?.status, "active");
        assert.equal(r.nextState.status, "in_progress");
      } else {
        assert.equal(r.feedback.outcome, "rejected", "el paso obligatorio " + step.id + " no puede omitirse");
        assert.equal(r.feedback.code, "step_not_optional");
        assert.deepEqual(r.events.map((e) => e.type), ["ActionRejected"]);
        assert.equal(r.events[0]?.payload["step_id"], step.id);
        assert.deepEqual(domainOf(r.nextState), domainOf(before));
        assert.equal(r.nextState.steps[i]?.status, "active");
        assert.equal(r.nextState.steps[i]?.attempts.length, 0);
        assert.equal(r.nextState.blocking, null);
        assert.equal(r.nextState.seq, before.seq + 1);
      }
    }

    // Sesión que omite todos los pasos opcionales: completa y deja constancia en la checklist.
    const optionalCount = ctx.steps.filter((s) => s.optional === true).length;
    const created = createSession(pack.bundle, pack.procedure.id, "learn", pack.bundle.unit_profile);
    if (isSessionRejection(created)) throw new Error("sesión rechazada");
    const started = applyAction(created, { type: "start_session" });
    assert.equal(started.feedback.outcome, "accepted");
    let state = started.nextState;
    for (let i = 0; i < n; i++) {
      const step = ctx.steps[i] as Step;
      const action: Action = step.optional === true ? { type: "skip_step" } : (ctx.actions[i] as Action);
      const r = applyAction(state, action);
      assert.equal(r.feedback.outcome, "accepted", step.id + ": " + r.feedback.message);
      state = r.nextState;
    }
    assert.equal(state.status, "completed");
    assert.equal(state.steps.filter((s) => s.status === "skipped").length, optionalCount);
    assert.equal(state.steps.filter((s) => s.status === "done").length, n - optionalCount);
    assert.equal(state.finalChecks.every((c) => c.status === "passed"), true);
    const report = renderReport(state);
    assert.equal(report.checklist.filter((c) => c.status === "skipped" && c.done === false).length, optionalCount);
    const full = ctx.states[n] as SessionState;
    if (optionalCount === 0) {
      assert.equal(stateDigest(state), stateDigest(full), "sin pasos opcionales la secuencia es la del recorrido completo");
    } else {
      assert.notEqual(stateDigest(state), stateDigest(full), "omitir opcionales cambia el registro y el digest");
      assert.deepEqual(state.domainStates, full.domainStates);
    }
  });

  test(tag + ": gate de arranque en el suelo: sin la bajada efectiva, start_engine bloquea siempre (E-SAFETY-GATE) y la sesión bloqueada solo admite abort", () => {
    const ctx = contextFor(pack);
    const { bundle, procedure } = pack;
    const steps = ctx.steps;
    const prot = protectedIds(bundle);
    const pid = prot[0] as string;
    const lowerIdx = steps.findIndex((s) => s.action_type === "lower_vehicle" && normalizedEffects(s).some((e) => e.state === pid && e.value === false));
    const startIdx = steps.findIndex((s) => s.action_type === "start_engine");
    assert.notEqual(lowerIdx, -1, "el pack debe declarar un paso lower_vehicle que desactive " + pid);
    assert.notEqual(startIdx, -1, "el pack debe declarar un paso start_engine");
    assert.ok(lowerIdx < startIdx, "la bajada debe ir antes del arranque");

    // Copia en memoria: la bajada no aplica efectos, así que el estado protegido sigue activo.
    const copy = cloneBundle(bundle);
    const proc = looseProcedure(copy, procedure.id);
    (proc.steps[lowerIdx] as LooseStep).effects = [];
    const copiedBundle = asBundle(copy);
    const created = createSession(copiedBundle, procedure.id, "learn", copiedBundle.unit_profile);
    assert.equal(isSessionRejection(created), false);
    if (isSessionRejection(created)) throw new Error("sesión rechazada");
    const started = applyAction(created, { type: "start_session" });
    assert.equal(started.feedback.outcome, "accepted", started.feedback.message);
    let state = started.nextState;
    for (let i = 0; i < startIdx; i++) {
      const step = proc.steps[i] as LooseStep;
      const r = applyAction(state, actionForStep(step as unknown as Step, copiedBundle));
      assert.equal(r.feedback.outcome, "accepted", "paso " + step.id + ": " + r.feedback.message);
      state = r.nextState;
    }
    assert.equal(state.domainStates[pid], true, "sin bajada efectiva el estado protegido sigue activo");
    assert.equal(state.steps[startIdx]?.status, "active");
    const startStep = proc.steps[startIdx] as LooseStep;
    const startDef = startStep as unknown as Step;
    const before = state;
    const beforeJson = canonicalJson(before);
    const blocked = applyAction(before, actionForStep(startDef, copiedBundle));
    assert.equal(blocked.feedback.outcome, "blocked", blocked.feedback.message);
    assert.equal(blocked.feedback.code, "E-SAFETY-GATE");
    assert.ok(blocked.feedback.how_to_fix !== null && blocked.feedback.how_to_fix.length > 0);
    assert.deepEqual(blocked.events.map((e) => e.type), ["SafetyBlocked"]);
    const ev = blocked.events[0] as SessionEvent;
    assert.equal(ev.payload["step_id"], startDef.id);
    assert.equal(ev.payload["rule"], pid + " == false");
    assert.deepEqual(ev.payload["state_refs"], [pid]);
    assert.deepEqual(ev.payload["missing"], [pid]);
    assert.equal(ev.payload["code"], "E-SAFETY-GATE");
    assert.ok(String(ev.payload["detail"]).includes("start_engine"));
    assert.ok(String(ev.payload["detail"]).includes(pid));
    assert.equal(typeof ev.payload["how_to_fix"], "string");
    const next = blocked.nextState;
    assert.equal(next.status, "blocked");
    assert.deepEqual(next.blocking, { kind: "safety", code: "E-SAFETY-GATE", step_id: startDef.id, detail: String(blocked.feedback.message) });
    assert.deepEqual(next.domainStates, before.domainStates, "el bloqueo no aplica efectos");
    assert.equal(next.domainStates[pid], true);
    assert.deepEqual(next.measurements, before.measurements);
    assert.deepEqual(next.tools_used, before.tools_used);
    assert.deepEqual(next.finalChecks, before.finalChecks);
    assert.equal(next.abort_reason, before.abort_reason);
    assert.equal(next.seq, before.seq + 1);
    assert.equal(next.events.length, before.events.length + 1);
    assert.equal(blocked.events.some((e) => e.type === "EffectsApplied"), false);
    for (let i = 0; i < next.steps.length; i++) {
      const runtime = next.steps[i] as StepRuntime;
      const prior = before.steps[i] as StepRuntime;
      if (i === startIdx) {
        assert.equal(runtime.status, "active", "el paso bloqueado sigue activo");
        assert.deepEqual(runtime.attempts, prior.attempts);
      } else {
        assert.deepEqual(runtime, prior);
      }
    }
    assert.equal(canonicalJson(before), beforeJson, "el estado previo al bloqueo no se muta");

    // Sesión bloqueada: cualquier acción distinta de abort_session se rechaza con session_blocked.
    const blockedDomain = domainOf(next);
    const attempts: Action[] = [actionForStep(startDef, copiedBundle), { type: "skip_step" }, { type: "start_session" }, { type: "accion_desconocida_de_prueba" }];
    for (const action of attempts) {
      const r = applyAction(next, action);
      assert.equal(r.feedback.outcome, "rejected", action.type);
      assert.equal(r.feedback.code, "session_blocked");
      assert.deepEqual(r.events.map((e) => e.type), ["ActionRejected"]);
      assert.equal(r.events[0]?.payload["step_id"], startDef.id);
      assert.equal(r.events[0]?.payload["code"], "session_blocked");
      assert.equal(r.nextState.status, "blocked");
      assert.deepEqual(domainOf(r.nextState), blockedDomain);
      assert.equal(r.nextState.seq, next.seq + 1);
    }
    const abort = applyAction(next, { type: "abort_session", reason: "vehículo no bajado" });
    assert.equal(abort.feedback.outcome, "accepted");
    assert.equal(abort.feedback.code, "session_aborted");
    assert.equal(abort.nextState.status, "aborted");
    assert.equal(abort.nextState.abort_reason, "vehículo no bajado");
    assert.deepEqual(abort.events.map((e) => e.type), ["SessionAborted"]);
    assert.equal(abort.events[0]?.payload["from_status"], "blocked");
    assert.equal(abort.nextState.domainStates[pid], true, "abortar no aplica efectos");
  });

  test(tag + ": omitir pasos de seguridad en la copia en memoria (preparación o elevación) bloquea fail-closed sin efectos", () => {
    const { bundle, procedure } = pack;
    const pid = protectedIds(bundle)[0] as string;

    // (b) Sin el primer paso (preparación): el paso de colocación de soportes falla su gate de seguridad.
    const noPrep = cloneBundle(bundle);
    const procNoPrep = looseProcedure(noPrep, procedure.id);
    const removedFirst = procNoPrep.steps.shift() as LooseStep;
    const firstRemaining = procNoPrep.steps[0] as LooseStep;
    assert.notEqual(removedFirst.id, firstRemaining.id);
    const firstDef = firstRemaining as unknown as Step;
    const gateChecks = (firstDef.checks ?? []).filter((c): c is { type: "safety_gate"; rule: string } => c.type === "safety_gate");
    assert.ok(gateChecks.length > 0, "el paso tras la preparación debe declarar safety_gate");
    const firstGate = gateChecks[0] as { type: "safety_gate"; rule: string };
    const gateMatch = /^([a-z][a-z0-9_-]*(?:\.[a-z0-9][a-z0-9_-]*)+)\s*==\s*(.+)$/.exec(firstGate.rule);
    assert.ok(gateMatch !== null);
    const gateState = gateMatch?.[1] as string;
    const gateLiteral = (gateMatch?.[2] as string).trim();
    assert.equal(gateLiteral, "true");
    assert.notEqual(gateState, pid, "el gate del paso de preparación no debe ser el estado protegido");
    const noPrepBundle = asBundle(noPrep);
    const createdNoPrep = createSession(noPrepBundle, procedure.id, "learn", noPrepBundle.unit_profile);
    assert.equal(isSessionRejection(createdNoPrep), false);
    if (isSessionRejection(createdNoPrep)) throw new Error("sesión rechazada");
    const startedNoPrep = applyAction(createdNoPrep, { type: "start_session" });
    assert.equal(startedNoPrep.feedback.outcome, "accepted", startedNoPrep.feedback.message);
    const beforeNoPrep = startedNoPrep.nextState;
    assert.equal(beforeNoPrep.domainStates[gateState], false, "sin preparación el estado exigido por el gate está inactivo");
    const blockedNoPrep = applyAction(beforeNoPrep, actionForStep(firstDef, noPrepBundle));
    assert.equal(blockedNoPrep.feedback.outcome, "blocked", blockedNoPrep.feedback.message);
    assert.equal(blockedNoPrep.feedback.code, "safety_gate_failed");
    assert.deepEqual(blockedNoPrep.events.map((e) => e.type), ["SafetyBlocked"]);
    const evNoPrep = blockedNoPrep.events[0] as SessionEvent;
    assert.equal(evNoPrep.payload["rule"], firstGate.rule);
    assert.deepEqual(evNoPrep.payload["state_refs"], [gateState]);
    assert.deepEqual(evNoPrep.payload["missing"], [gateState]);
    assert.equal(evNoPrep.payload["step_id"], firstDef.id);
    assert.equal(evNoPrep.payload["code"], "safety_gate_failed");
    assert.equal(blockedNoPrep.nextState.status, "blocked");
    assert.equal(blockedNoPrep.nextState.blocking?.kind, "safety");
    assert.equal(blockedNoPrep.nextState.blocking?.code, "safety_gate_failed");
    assert.equal(blockedNoPrep.nextState.blocking?.step_id, firstDef.id);
    assert.deepEqual(blockedNoPrep.nextState.domainStates, beforeNoPrep.domainStates);
    assert.equal(blockedNoPrep.nextState.domainStates[pid], false);
    assert.deepEqual(blockedNoPrep.nextState.tools_used, beforeNoPrep.tools_used);
    assert.equal(blockedNoPrep.events.some((e) => e.type === "EffectsApplied"), false);
    assert.equal(blockedNoPrep.nextState.steps[0]?.status, "active");

    // (c) Sin el paso de activación: el primer paso que exige el estado protegido bloquea fail-closed.
    const noActivation = cloneBundle(bundle);
    const procNoActivation = looseProcedure(noActivation, procedure.id);
    const activationIdx = procNoActivation.steps.findIndex((s) => normalizedLooseEffects(s).some((e) => e.state === pid && e.value === true));
    assert.notEqual(activationIdx, -1, "el pack debe declarar un paso que active " + pid);
    assert.equal(activationIdx > 0, true);
    procNoActivation.steps.splice(activationIdx, 1);
    const noActivationBundle = asBundle(noActivation);
    const createdNoActivation = createSession(noActivationBundle, procedure.id, "learn", noActivationBundle.unit_profile);
    assert.equal(isSessionRejection(createdNoActivation), false);
    if (isSessionRejection(createdNoActivation)) throw new Error("sesión rechazada");
    const startedNoActivation = applyAction(createdNoActivation, { type: "start_session" });
    assert.equal(startedNoActivation.feedback.outcome, "accepted", startedNoActivation.feedback.message);
    const procSteps = procNoActivation.steps as unknown as Step[];
    const firstRequiring = procSteps.findIndex(
      (s) => (s.preconditions ?? []).includes(pid) || (s.checks ?? []).some((c) => c.type === "safety_gate" && c.rule === pid + " == true"),
    );
    assert.notEqual(firstRequiring, -1, "debe existir un paso que exija el estado protegido");
    let state = startedNoActivation.nextState;
    for (let i = 0; i < firstRequiring; i++) {
      const r = applyAction(state, actionForStep(procSteps[i] as Step, noActivationBundle));
      assert.equal(r.feedback.outcome, "accepted", (procSteps[i] as Step).id + ": " + r.feedback.message);
      state = r.nextState;
    }
    assert.equal(state.domainStates[pid], false, "sin el paso de activación el estado protegido nunca se activa");
    const requiringStep = procSteps[firstRequiring] as Step;
    const blockedNoActivation = applyAction(state, actionForStep(requiringStep, noActivationBundle));
    assert.equal(blockedNoActivation.feedback.outcome, "blocked", blockedNoActivation.feedback.message);
    assert.equal(blockedNoActivation.feedback.code, "safety_gate_failed");
    assert.deepEqual(blockedNoActivation.events.map((e) => e.type), ["SafetyBlocked"]);
    assert.equal(blockedNoActivation.events[0]?.payload["rule"], pid + " == true");
    assert.deepEqual(blockedNoActivation.events[0]?.payload["state_refs"], [pid]);
    assert.equal(blockedNoActivation.nextState.status, "blocked");
    assert.equal(blockedNoActivation.nextState.domainStates[pid], false);
    assert.deepEqual(blockedNoActivation.nextState.domainStates, state.domainStates);
    assert.equal(blockedNoActivation.events.some((e) => e.type === "EffectsApplied"), false);
    assert.equal(blockedNoActivation.nextState.blocking?.kind, "safety");

    // Las copias en memoria no alteran el bundle real ni el Catálogo de sesión.
    const realSteps = pack.bundle.procedures.find((p) => p.id === procedure.id)?.steps ?? [];
    assert.equal(realSteps.length, pack.procedure.steps.length);
    const realLowerIdx = lowerIdxOf(pack);
    assert.notEqual(realLowerIdx, -1);
    assert.equal(normalizedEffects(realSteps[realLowerIdx] as Step).some((e) => e.state === pid && e.value === false), true);
  });

  test(tag + ": specs referenciadas: cada una degradada bloquea start_session (E-SPEC-UNVERIFIED); ausente E-REF; no aplicable E-SPEC-COND; perfil incompleto E-UNIT", () => {
    const { bundle, procedure } = pack;
    const pid = protectedIds(bundle)[0] as string;
    const refs = referencedSpecIds(procedure);
    assert.ok(refs.length > 0, "el procedimiento debe referenciar specs");
    const makeStarted = (copy: PackBundle, profile: unknown = copy.unit_profile) => {
      const created = createSession(copy, procedure.id, "learn", profile);
      assert.equal(isSessionRejection(created), false, "createSession no debe rechazar el procedimiento");
      if (isSessionRejection(created)) throw new Error("sesión rechazada: " + created.code);
      return created;
    };
    const assertStartBlocked = (created: SessionState, code: string, specId: string | null, detailIncludes: string): ApplyResult => {
      const before = canonicalJson(created);
      const r = applyAction(created, { type: "start_session" });
      assert.equal(r.feedback.outcome, "blocked", detailIncludes + ": " + r.feedback.message);
      assert.equal(r.feedback.code, code, detailIncludes + ": " + r.feedback.message);
      assert.ok(r.feedback.how_to_fix !== null && r.feedback.how_to_fix.length > 0);
      assert.deepEqual(r.events.map((e) => e.type), ["MissingVerifiedSpec"], detailIncludes);
      const ev = r.events[0] as SessionEvent;
      assert.equal(ev.payload["code"], code, detailIncludes);
      assert.equal(ev.payload["spec_id"], specId, detailIncludes);
      assert.equal(ev.payload["step_id"], null);
      assert.ok(String(ev.payload["detail"]).includes(detailIncludes), "detalle esperado '" + detailIncludes + "': " + String(ev.payload["detail"]));
      assert.equal(typeof ev.payload["how_to_fix"], "string");
      const next = r.nextState;
      assert.equal(next.status, "ready", "un start_session bloqueado no sale de ready");
      assert.equal(next.steps.every((s) => s.status === "locked"), true);
      assert.equal(next.blocking, null);
      assert.equal(next.domainStates[pid], false);
      assert.equal(next.seq, 1);
      assert.equal(next.events.length, 1);
      assert.equal(canonicalJson(created), before, "el estado ready original no se muta");
      return r;
    };

    // (1) Cada spec referenciada, degradada a unverified por separado, bloquea el arranque.
    for (const id of refs) {
      const copy = cloneBundle(bundle);
      const spec = copy.specs.find((s) => s["id"] === id);
      assert.ok(spec !== undefined, "la spec referenciada " + id + " debe existir en el bundle");
      if (spec === undefined) continue;
      spec["status"] = "unverified";
      const created = makeStarted(asBundle(copy));
      const r = assertStartBlocked(created, "E-SPEC-UNVERIFIED", id, "no está verified");
      assert.ok(String(r.events[0]?.payload["detail"]).includes("unverified"));
      assert.equal(r.events.some((e) => e.type === "SessionStarted" || e.type === "EffectsApplied"), false);
      // Desde ready con el arranque bloqueado por spec aún se puede abortar sin efectos.
      const abort = applyAction(r.nextState, { type: "abort_session", reason: "spec no verificada" });
      assert.equal(abort.feedback.outcome, "accepted");
      assert.equal(abort.feedback.code, "session_aborted");
      assert.equal(abort.nextState.status, "aborted");
      assert.equal(abort.nextState.domainStates[pid], false);
      assert.equal(abort.nextState.steps.every((s) => s.status === "locked"), true);
    }

    const firstId = refs[0] as string;

    // (2) Otros estados no verificados de la primera spec referenciada.
    for (const status of ["deprecated", "quarantine"]) {
      const copy = cloneBundle(bundle);
      const spec = copy.specs.find((s) => s["id"] === firstId);
      assert.ok(spec !== undefined);
      if (spec !== undefined) spec["status"] = status;
      assertStartBlocked(makeStarted(asBundle(copy)), "E-SPEC-UNVERIFIED", firstId, status);
    }

    // (3) Spec ausente del bundle: E-REF.
    {
      const copy = cloneBundle(bundle);
      copy.specs = copy.specs.filter((s) => s["id"] !== firstId);
      assertStartBlocked(makeStarted(asBundle(copy)), "E-REF", firstId, "no existe en el bundle");
    }

    // (4) Spec no aplicable a la unidad: applies_to_unit false -> E-SPEC-COND.
    {
      const copy = cloneBundle(bundle);
      const spec = copy.specs.find((s) => s["id"] === firstId);
      assert.ok(spec !== undefined);
      if (spec !== undefined) spec["conditions"] = { ...(spec["conditions"] as Record<string, unknown>), applies_to_unit: false };
      assertStartBlocked(makeStarted(asBundle(copy)), "E-SPEC-COND", firstId, "applies_to_unit");
    }

    // (5) Condiciones de unidad que no contienen el token del perfil: E-SPEC-COND.
    {
      const profile = { ...(bundle.unit_profile as Record<string, unknown>), market: "Mercado inexistente de prueba" };
      assertStartBlocked(makeStarted(bundle, profile), "E-SPEC-COND", firstId, "conditions.market");
    }

    // (6) Perfil incompleto en cada campo crítico: E-UNIT sin salir de ready (S-05).
    for (const field of ["year", "market", "transmission", "engine_code"]) {
      const profile = { ...(bundle.unit_profile as Record<string, unknown>) };
      profile[field] = field === "year" ? null : "";
      assertStartBlocked(makeStarted(bundle, profile), "E-UNIT", null, field);
    }
  });

  test(tag + ": sesión abortada y sesión completada son terminales; abortar no aplica efectos", () => {
    const ctx = contextFor(pack);
    const created = createSession(pack.bundle, pack.procedure.id, "learn", pack.bundle.unit_profile);
    assert.equal(isSessionRejection(created), false);
    if (isSessionRejection(created)) throw new Error("sesión rechazada");
    const started = applyAction(created, { type: "start_session" });
    assert.equal(started.feedback.outcome, "accepted");
    const beforeAbort = canonicalJson(started.nextState);
    const aborted = applyAction(started.nextState, { type: "abort_session", reason: "prueba de cierre" });
    assert.equal(aborted.feedback.outcome, "accepted");
    assert.equal(aborted.feedback.code, "session_aborted");
    assert.deepEqual(aborted.events.map((e) => e.type), ["SessionAborted"]);
    assert.equal(aborted.events[0]?.payload["from_status"], "in_progress");
    assert.equal(aborted.events[0]?.payload["reason"], "prueba de cierre");
    assert.equal(aborted.nextState.status, "aborted");
    assert.equal(aborted.nextState.abort_reason, "prueba de cierre");
    assert.equal(canonicalJson(started.nextState), beforeAbort);
    const terminalAttempts: Action[] = [
      ctx.actions[0] as Action,
      { type: "start_session" },
      { type: "abort_session" },
      { type: "skip_step" },
      { type: "accion_desconocida_de_prueba" },
    ];
    const abortedDomain = domainOf(aborted.nextState);
    for (const action of terminalAttempts) {
      const r = applyAction(aborted.nextState, action);
      assert.equal(r.feedback.outcome, "rejected", action.type);
      assert.equal(r.feedback.code, "session_terminal");
      assert.deepEqual(r.events.map((e) => e.type), ["ActionRejected"]);
      assert.deepEqual(domainOf(r.nextState), abortedDomain);
      assert.equal(r.nextState.status, "aborted");
      assert.equal(r.nextState.seq, aborted.nextState.seq + 1);
    }
    // Abortar desde ready sin motivo: aceptado, abort_reason null, sin efectos.
    const abortedReady = applyAction(created, { type: "abort_session" });
    assert.equal(abortedReady.feedback.outcome, "accepted");
    assert.equal(abortedReady.feedback.code, "session_aborted");
    assert.equal(abortedReady.events[0]?.payload["from_status"], "ready");
    assert.equal(abortedReady.events[0]?.payload["reason"], null);
    assert.equal(abortedReady.nextState.status, "aborted");
    assert.equal(abortedReady.nextState.abort_reason, null);
    assert.equal(abortedReady.nextState.steps.every((s) => s.status === "locked"), true);
    assert.equal(abortedReady.nextState.domainStates[protectedIds(pack.bundle)[0] as string], false);
    // Sesión completada: también terminal.
    const completed = ctx.states[ctx.steps.length] as SessionState;
    assert.equal(completed.status, "completed");
    const rCompleted = applyAction(completed, { type: "abort_session" });
    assert.equal(rCompleted.feedback.outcome, "rejected");
    assert.equal(rCompleted.feedback.code, "session_terminal");
    assert.equal(rCompleted.nextState.status, "completed");
    assert.deepEqual(domainOf(rCompleted.nextState), domainOf(completed));
  });
}

function lowerIdxOf(pack: ExecutableProcedure): number {
  const pid = protectedIds(pack.bundle)[0] as string;
  return pack.procedure.steps.findIndex((s) => s.action_type === "lower_vehicle" && normalizedEffects(s).some((e) => e.state === pid && e.value === false));
}
