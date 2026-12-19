// Motor determinista y fail-closed de GarageTwin (ADR-0003).
// TypeScript puro: sin React, DOM, Three.js, Tauri, red, reloj, entorno ni aleatoriedad.
// Mismo pack + misma unidad + mismas acciones => mismo estado, eventos y feedback.

import {
  addRational,
  canonicalUnitOf,
  compareRational,
  convertToCanonical,
  getUnit,
  rationalToMicroNumber,
  subRational,
} from "./units.ts";
import type { Rational } from "./units.ts";
import type {
  Action,
  ApplyResult,
  BlockingInfo,
  CatalogItemProjection,
  CatalogSpecProjection,
  DomainStateDecl,
  Feedback,
  FinalCheckResult,
  MeasurementRecord,
  PackBundle,
  Procedure,
  Progress,
  SessionEvent,
  SessionMode,
  SessionRejection,
  SessionState,
  SessionStatus,
  Spec,
  Step,
  StepAttempt,
  StepRuntime,
  StepStatus,
  Tolerance,
  Tool,
  UnitProfileSnapshot,
} from "./types.ts";

const SUPPORT_POINTS_NAMESPACE = /^@spec\(lift\.support_points\.[a-z0-9][a-z0-9_-]*(?:\.[a-z0-9][a-z0-9_-]*)*\)$/;
const RULE_PATTERN = /^([a-z][a-z0-9_-]*(?:\.[a-z0-9][a-z0-9_-]*)+)\s*==\s*(.+)$/;
const ALNUM_BOUNDARY = /[\p{L}\p{N}]/u;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Un efecto objeto del contrato v0.2 tiene exactamente las claves propias `state` y `value`
// ($defs/effect con additionalProperties: false). Cualquier propiedad extra es forma inválida
// y bloquea con E-STATE-TYPE (ADR-0012 §2 y §6; corrección P2-01).
function hasExactEffectKeys(effect: Record<string, unknown>): boolean {
  const keys = Object.keys(effect);
  return (
    keys.length === 2 &&
    Object.prototype.hasOwnProperty.call(effect, "state") &&
    Object.prototype.hasOwnProperty.call(effect, "value")
  );
}

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object") {
    if (Object.isFrozen(value)) return value;
    Object.freeze(value);
    if (Array.isArray(value)) {
      for (const item of value) deepFreeze(item);
    } else {
      const rec = value as Record<string, unknown>;
      for (const key of Object.keys(rec)) deepFreeze(rec[key]);
    }
  }
  return value;
}

function parseSpecRef(ref: string): string | null {
  const m = /^@spec\(([^()]+)\)$/.exec(ref);
  if (m === null) return null;
  const id = m[1];
  return id === undefined ? null : id;
}

function containsToken(haystack: string, token: string): boolean {
  if (token.length === 0) return false;
  let from = 0;
  for (;;) {
    const idx = haystack.indexOf(token, from);
    if (idx === -1) return false;
    const before = idx > 0 ? haystack.charAt(idx - 1) : "";
    const afterIdx = idx + token.length;
    const after = afterIdx < haystack.length ? haystack.charAt(afterIdx) : "";
    const beforeOk = before === "" || !ALNUM_BOUNDARY.test(before);
    const afterOk = after === "" || !ALNUM_BOUNDARY.test(after);
    if (beforeOk && afterOk) return true;
    from = idx + 1;
  }
}

function missingCriticalProfileFields(profile: UnitProfileSnapshot): string[] {
  const missing: string[] = [];
  if (typeof profile.year !== "number" || !Number.isFinite(profile.year)) missing.push("year");
  if (typeof profile.market !== "string" || profile.market.trim() === "") missing.push("market");
  if (typeof profile.transmission !== "string" || profile.transmission.trim() === "") missing.push("transmission");
  if (typeof profile.engine_code !== "string" || profile.engine_code.trim() === "") missing.push("engine_code");
  return missing;
}

// Snapshot de perfil de unidad para la sesión: solo campos permitidos; descarta
// private_vin_ref, VIN, matrícula y cualquier dato privado o desconocido (S-11).
export function sanitizeUnitProfileSnapshot(input: unknown): UnitProfileSnapshot {
  const r: Record<string, unknown> = isRecord(input) ? input : {};
  const strOrNull = (v: unknown): string | null => (typeof v === "string" ? v : null);
  const numOrNull = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const boolOrNull = (v: unknown): boolean | null => (typeof v === "boolean" ? v : null);
  const mods: string[] = [];
  if (Array.isArray(r["modifications"])) {
    for (const item of r["modifications"]) if (typeof item === "string") mods.push(item);
  }
  const status = r["status"] === "complete" || r["status"] === "incomplete" ? (r["status"] as "complete" | "incomplete") : null;
  const snapshot: UnitProfileSnapshot = {
    status,
    year: numOrNull(r["year"]),
    first_registration: strOrNull(r["first_registration"]),
    market: strOrNull(r["market"]),
    trim: strOrNull(r["trim"]),
    transmission: strOrNull(r["transmission"]),
    engine_code: strOrNull(r["engine_code"]),
    mileage_km: numOrNull(r["mileage_km"]),
    modifications: mods,
    tire_size: strOrNull(r["tire_size"]),
    wheel_size: strOrNull(r["wheel_size"]),
    owner_manual_edition: strOrNull(r["owner_manual_edition"]),
    maintenance_history_available: boolOrNull(r["maintenance_history_available"]),
    obd_adapter: strOrNull(r["obd_adapter"]),
    notes: strOrNull(r["notes"]),
  };
  return deepFreeze(snapshot);
}

export function isSessionRejection(value: SessionState | SessionRejection): value is SessionRejection {
  return isRecord(value) && (value as Record<string, unknown>)["accepted"] === false;
}

function collectReferencedSpecIds(procedure: Procedure): string[] {
  const ids = new Set<string>();
  const add = (value: unknown): void => {
    if (typeof value !== "string") return;
    const id = parseSpecRef(value);
    if (id !== null) ids.add(id);
  };
  const addChecks = (checks: unknown): void => {
    if (!Array.isArray(checks)) return;
    for (const check of checks) {
      if (isRecord(check) && check["type"] === "measurement") add(check["spec"]);
    }
  };
  if (Array.isArray(procedure.steps)) {
    for (const step of procedure.steps) {
      if (!isRecord(step)) continue;
      const params = step["parameters"];
      if (isRecord(params)) {
        for (const key of Object.keys(params).sort()) add(params[key]);
      }
      addChecks(step["checks"]);
    }
  }
  addChecks(procedure.final_checks);
  return Array.from(ids).sort();
}

export function createSession(
  bundle: PackBundle,
  procedureId: string,
  mode: SessionMode,
  unitProfileSnapshot: unknown,
): SessionState | SessionRejection {
  if (!isRecord(bundle) || !Array.isArray(bundle.procedures)) {
    return {
      accepted: false,
      code: "bundle_invalid",
      detail: "el bundle no tiene una lista 'procedures' válida",
      how_to_fix: "Compila el pack con @garage-twin/pack-compiler y usa el pack.bundle.json resultante.",
    };
  }
  const rawSchemaVersion = (bundle as unknown as Record<string, unknown>)["schema_version"];
  if (rawSchemaVersion !== "0.1" && rawSchemaVersion !== "0.2") {
    return {
      accepted: false,
      code: "bundle_invalid",
      detail: "schema_version del bundle no soportado: '" + String(rawSchemaVersion) + "' (el motor admite 0.1 y 0.2)",
      how_to_fix: "Compila el pack con una versión compatible de @garage-twin/pack-compiler; no se asume compatibilidad entre versiones de esquema.",
    };
  }
  if (mode !== "learn" && mode !== "exam") {
    return {
      accepted: false,
      code: "mode_not_supported",
      detail: "modo de sesión no admitido: '" + String(mode) + "'. El modo autor solo inspecciona el pack y no ejecuta sesiones (S-04).",
      how_to_fix: "Usa mode 'learn' o 'exam'.",
    };
  }
  const rawProcedures = bundle.procedures as unknown[];
  let procedureRaw: Record<string, unknown> | null = null;
  for (const p of rawProcedures) {
    if (isRecord(p) && p["id"] === procedureId) {
      procedureRaw = p;
      break;
    }
  }
  if (procedureRaw === null) {
    return {
      accepted: false,
      code: "procedure_not_found",
      detail: "el bundle '" + String(bundle.id) + "' no contiene el Procedure estructurado '" + String(procedureId) + "'.",
      how_to_fix: "Un procedimiento ejecutable necesita un Procedure estructurado en procedures/*.yaml; compila el pack y usa su id.",
    };
  }
  if (!Array.isArray(procedureRaw["steps"]) || (procedureRaw["steps"] as unknown[]).length === 0) {
    return {
      accepted: false,
      code: "bundle_invalid",
      detail: "el Procedure '" + procedureId + "' no declara pasos",
      how_to_fix: "Corrige el Procedure en el pack y recompila.",
    };
  }
  const procedure = cloneJson(procedureRaw) as unknown as Procedure;

  // Entrada de manifiesto (executable/status) asociada al procedimiento.
  let manifestEntry: { id: string; status: string; executable: boolean; risk: string } | null = null;
  const manifest = bundle.manifest;
  if (isRecord(manifest) && Array.isArray(manifest.procedures)) {
    for (const entry of manifest.procedures as unknown[]) {
      if (isRecord(entry) && entry["id"] === procedureId) {
        manifestEntry = {
          id: procedureId,
          status: typeof entry["status"] === "string" ? (entry["status"] as string) : "",
          executable: entry["executable"] === true,
          risk: typeof entry["risk"] === "string" ? (entry["risk"] as string) : "",
        };
        break;
      }
    }
  }

  // Specs referenciadas por el procedimiento (parámetros, checks y final_checks).
  const refIds = new Set(collectReferencedSpecIds(procedure));
  const allSpecs = Array.isArray(bundle.specs) ? (bundle.specs as unknown[]) : [];
  const specById = new Map<string, Spec>();
  for (const raw of allSpecs) {
    if (!isRecord(raw) || typeof raw["id"] !== "string") continue;
    const id = raw["id"] as string;
    if (!specById.has(id)) specById.set(id, cloneJson(raw) as unknown as Spec);
  }
  const planSpecs: Spec[] = [];
  for (const id of Array.from(refIds).sort()) {
    const found = specById.get(id);
    if (found !== undefined) planSpecs.push(found);
  }
  const cloneSortedById = <T>(rawList: unknown): T[] => {
    const list = Array.isArray(rawList) ? (rawList as unknown[]) : [];
    const items: T[] = [];
    for (const raw of list) {
      if (isRecord(raw) && typeof raw["id"] === "string") items.push(cloneJson(raw) as unknown as T);
    }
    items.sort((a, b) => {
      const ai = String((a as Record<string, unknown>)["id"]);
      const bi = String((b as Record<string, unknown>)["id"]);
      return ai < bi ? -1 : ai > bi ? 1 : 0;
    });
    return items;
  };
  const planTools = cloneSortedById<Tool>(bundle.tools);
  const planStates = cloneSortedById<DomainStateDecl>(bundle.states);

  let notice: PersistentNoticeLike;
  if (isRecord(bundle.persistent_notice)) {
    notice = cloneJson(bundle.persistent_notice) as PersistentNoticeLike;
  } else {
    notice = { declared: false, text: null, paragraphs: [], source: null };
  }
  const riskPolicy = isRecord(manifest) && isRecord(manifest.scope) && isRecord(manifest.scope.risk_policy) ? manifest.scope.risk_policy : null;
  const visual3dOptional = !(isRecord(riskPolicy) && riskPolicy["visual_3d_optional"] === false);

  // Proyección de catálogo (ADR-0014 §4): solo presentación; no bloquea la sesión ni los pasos.
  const projectCatalogSpec = (ref: string): CatalogSpecProjection => {
    const spec = specById.get(ref);
    if (spec === undefined) {
      return { spec_id: ref, resolved: false, label: null, value: null, unit: null, status: null, approximate: false, caution: null };
    }
    const raw = spec as unknown as Record<string, unknown>;
    const approx = isRecord(raw["approximation"]) ? (raw["approximation"] as Record<string, unknown>) : null;
    return {
      spec_id: ref,
      resolved: true,
      label: typeof spec.label === "string" ? spec.label : null,
      value: typeof spec.value === "number" || typeof spec.value === "string" ? spec.value : null,
      unit: typeof spec.unit === "string" ? spec.unit : null,
      status: typeof spec.status === "string" ? spec.status : null,
      approximate: approx !== null,
      caution: approx !== null && typeof approx["caution"] === "string" ? (approx["caution"] as string) : null,
    };
  };
  const projectCatalog = (rawList: unknown): CatalogItemProjection[] => {
    const list = Array.isArray(rawList) ? (rawList as unknown[]) : [];
    const items: CatalogItemProjection[] = [];
    for (const rawItem of list) {
      if (!isRecord(rawItem) || typeof rawItem["id"] !== "string") continue;
      const refs = Array.isArray(rawItem["spec_refs"]) ? (rawItem["spec_refs"] as unknown[]) : [];
      const specs: CatalogSpecProjection[] = [];
      for (const ref of refs) {
        if (typeof ref === "string") specs.push(projectCatalogSpec(ref));
      }
      items.push({
        id: rawItem["id"] as string,
        name: typeof rawItem["name"] === "string" ? (rawItem["name"] as string) : "",
        system: typeof rawItem["system"] === "string" ? (rawItem["system"] as string) : null,
        replaceable: typeof rawItem["replaceable"] === "boolean" ? (rawItem["replaceable"] as boolean) : null,
        specs,
        approximate: specs.some((s) => s.approximate),
      });
    }
    items.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    return items;
  };
  const planParts = projectCatalog(bundle.parts);
  const planConsumables = projectCatalog(bundle.consumables);

  const plan = {
    procedure,
    manifest_entry: manifestEntry,
    specs: planSpecs,
    tools: planTools,
    states: planStates,
    parts: planParts,
    consumables: planConsumables,
    persistent_notice: notice,
    pack_status: typeof bundle.status === "string" ? bundle.status : "",
    visual_3d_optional: visual3dOptional,
  };

  const snapshot = sanitizeUnitProfileSnapshot(unitProfileSnapshot);
  const steps: StepRuntime[] = procedure.steps.map((step) => ({
    id: String(step.id),
    status: "locked" as StepStatus,
    attempts: [] as StepAttempt[],
  }));
  const domainStates: Record<string, boolean> = {};
  for (const decl of planStates) {
    if (typeof decl.id !== "string") continue;
    if (Object.prototype.hasOwnProperty.call(domainStates, decl.id)) continue;
    domainStates[decl.id] = decl.type === "boolean" && typeof decl.initial === "boolean" ? decl.initial : false;
  }
  const state: SessionState = {
    session: {
      procedure_id: procedure.id,
      pack_id: String(bundle.id),
      pack_version: String(bundle.version),
      pack_hash: String(bundle.pack_hash),
      schema_version: String(bundle.schema_version),
      mode,
    },
    plan,
    unit_profile_snapshot: snapshot,
    status: "ready",
    steps,
    domainStates,
    measurements: [],
    blocking: null,
    finalChecks: [],
    tools_used: [],
    abort_reason: null,
    events: [],
    seq: 0,
  };
  return deepFreeze(state);
}

interface PersistentNoticeLike {
  readonly declared: boolean;
  readonly text: string | null;
  readonly paragraphs: ReadonlyArray<string>;
  readonly source: string | null;
}

export function computeProgress(state: SessionState): Progress {
  const procSteps = Array.isArray(state.plan.procedure.steps) ? state.plan.procedure.steps : [];
  let done = 0;
  let skipped = 0;
  let requiredRemaining = 0;
  let current: string | null = null;
  for (let i = 0; i < state.steps.length; i++) {
    const rt = state.steps[i] as StepRuntime;
    const def = procSteps[i];
    if (rt.status === "done") done += 1;
    else if (rt.status === "skipped") skipped += 1;
    if (rt.status === "active" || rt.status === "failed") current = rt.id;
    if (rt.status !== "done" && rt.status !== "skipped" && (def === undefined || def.optional !== true)) requiredRemaining += 1;
  }
  return {
    status: state.status,
    total_steps: state.steps.length,
    done,
    skipped,
    required_remaining: requiredRemaining,
    current_step_id: current,
  };
}

interface SpecResolutionFailure {
  readonly ok: false;
  readonly spec_id: string;
  readonly code: string;
  readonly detail: string;
  readonly message: string;
  readonly how_to_fix: string;
}

type SpecResolution = { readonly ok: true; readonly spec: Spec } | SpecResolutionFailure;

function resolveSpecRef(
  refValue: string,
  specMap: ReadonlyMap<string, Spec>,
  profile: UnitProfileSnapshot,
  needTolerance: boolean,
): SpecResolution {
  const id = parseSpecRef(refValue);
  if (id === null) {
    return {
      ok: false,
      spec_id: refValue,
      code: "E-REF",
      detail: "referencia @spec mal formada: '" + refValue + "'",
      message: "La referencia '" + refValue + "' no tiene la forma @spec(id).",
      how_to_fix: "Corrige el parámetro del paso en el pack y recompila.",
    };
  }
  const spec = specMap.get(id);
  if (spec === undefined) {
    return {
      ok: false,
      spec_id: id,
      code: "E-REF",
      detail: "la spec '" + id + "' no existe en el bundle",
      message: "La spec '" + id + "' no está en el bundle compilado.",
      how_to_fix: "Añade la spec al pack y recompila; no se asume ningún valor ausente.",
    };
  }
  // Defensa ante bundles manipulados (ADR-0014 §4): una spec con bloque approximation nunca es
  // resoluble en parámetros ni mediciones, aunque el status del bundle dijera verified.
  const rawSpec = spec as unknown as Record<string, unknown>;
  if (rawSpec["approximation"] !== undefined && rawSpec["approximation"] !== null) {
    return {
      ok: false,
      spec_id: id,
      code: "E-SPEC-APPROX",
      detail: "la spec '" + id + "' declara approximation (aproximación de identificación); no es resoluble en parámetros ni mediciones",
      message: "La spec '" + id + "' es una aproximación de identificación y no puede respaldar un parámetro de paso ni una medición.",
      how_to_fix: "Usa una spec verified y aplicable en el paso; deja la aproximación solo en el catálogo (parts[].spec_refs / consumables[].spec_refs) y recompila el pack.",
    };
  }
  if (spec.status !== "verified") {
    return {
      ok: false,
      spec_id: id,
      code: "E-SPEC-UNVERIFIED",
      detail: "la spec '" + id + "' no está verified (status: " + String(spec.status) + ")",
      message: "La spec '" + id + "' no está verificada (status: " + String(spec.status) + "); no puede usarse en simulación.",
      how_to_fix: "Obtén una fuente aplicable, verifica la spec y recompila el pack; o no uses este paso.",
    };
  }
  if (!isRecord(spec.conditions) || spec.conditions.applies_to_unit !== true) {
    return {
      ok: false,
      spec_id: id,
      code: "E-SPEC-COND",
      detail: "la spec '" + id + "' no aplica a la unidad: conditions.applies_to_unit no es true",
      message: "La spec '" + id + "' no aplica a esta unidad: conditions.applies_to_unit no es true.",
      how_to_fix: "Usa una spec aplicable a la unidad o corrige conditions en el pack con fuente.",
    };
  }
  const missing = missingCriticalProfileFields(profile);
  if (missing.length > 0) {
    return {
      ok: false,
      spec_id: id,
      code: "E-UNIT",
      detail: "el perfil de unidad carece de condiciones críticas: " + missing.join(", "),
      message: "La spec '" + id + "' no puede evaluarse: el perfil de unidad de la sesión carece de " + missing.join(", ") + ".",
      how_to_fix: "Completa year, market, transmission y engine_code en el perfil de unidad y abre una sesión nueva (S-05).",
    };
  }
  const pairs: ReadonlyArray<readonly [string, string, unknown]> = [
    ["year", String(profile.year), (spec.conditions as unknown as Record<string, unknown>)["year"]],
    ["market", String(profile.market), (spec.conditions as unknown as Record<string, unknown>)["market"]],
    ["transmission", String(profile.transmission), (spec.conditions as unknown as Record<string, unknown>)["transmission"]],
    ["engine", String(profile.engine_code), (spec.conditions as unknown as Record<string, unknown>)["engine"]],
  ];
  for (const pair of pairs) {
    const label = pair[0];
    const token = pair[1];
    const raw = pair[2];
    if (typeof raw !== "string" || !containsToken(raw, token)) {
      return {
        ok: false,
        spec_id: id,
        code: "E-SPEC-COND",
        detail: "conditions." + label + " no contiene el token de la unidad '" + token + "'",
        message: "La spec '" + id + "' no aplica a esta unidad: conditions." + label + " no contiene el token '" + token + "'.",
        how_to_fix: "Usa una spec verificada y aplicable a la unidad; no se extrapola entre mercados, años, motores ni transmisiones.",
      };
    }
  }
  if (needTolerance && spec.tolerance === undefined) {
    return {
      ok: false,
      spec_id: id,
      code: "E-SPEC-UNVERIFIED",
      detail: "tolerance_missing",
      message: "La spec '" + id + "' no declara tolerance explícita; sin dato no se evalúa si la medición está dentro de rango.",
      how_to_fix: "Añade tolerance (symmetric o range) con fuente a la spec y recompila el pack; 'sin dato' nunca es 'dentro de rango' (S-07).",
    };
  }
  return { ok: true, spec };
}

export function applyAction(state: SessionState, action: Action): ApplyResult {
  const actionRec: Record<string, unknown> = isRecord(action) ? (action as unknown as Record<string, unknown>) : {};
  const actionType = typeof actionRec["type"] === "string" ? (actionRec["type"] as string) : String(actionRec["type"]);
  const actionTarget = typeof actionRec["target"] === "string" && (actionRec["target"] as string).length > 0 ? (actionRec["target"] as string) : null;
  const actionTool = typeof actionRec["tool"] === "string" && (actionRec["tool"] as string).length > 0 ? (actionRec["tool"] as string) : null;
  const actionParams: Record<string, unknown> = isRecord(actionRec["parameters"]) ? (actionRec["parameters"] as Record<string, unknown>) : {};
  const actionMeasurement: unknown = actionRec["measurement"];

  let status: SessionStatus = state.status;
  let steps: StepRuntime[] = state.steps.map((s) => ({ id: s.id, status: s.status, attempts: s.attempts.slice() }));
  let domainStates: Record<string, boolean> = { ...state.domainStates };
  let measurements: MeasurementRecord[] = state.measurements.slice();
  let blocking: BlockingInfo | null = state.blocking;
  let finalChecks: FinalCheckResult[] = state.finalChecks.slice();
  let toolsUsed: string[] = state.tools_used.slice();
  let abortReason: string | null = state.abort_reason;

  const newEvents: SessionEvent[] = [];
  let nextSeq = state.seq;
  const emit = (type: string, payload: Record<string, unknown>): void => {
    nextSeq += 1;
    newEvents.push({ seq: nextSeq, type, payload });
  };

  const finish = (feedback: Feedback): ApplyResult => {
    const nextState: SessionState = {
      session: state.session,
      plan: state.plan,
      unit_profile_snapshot: state.unit_profile_snapshot,
      status,
      steps,
      domainStates,
      measurements,
      blocking,
      finalChecks,
      tools_used: toolsUsed,
      abort_reason: abortReason,
      events: [...state.events, ...newEvents],
      seq: state.seq + newEvents.length,
    };
    deepFreeze(nextState);
    return {
      nextState,
      events: newEvents.slice(),
      feedback,
      progress: computeProgress(nextState),
    };
  };

  const procedure = state.plan.procedure;
  const procSteps: ReadonlyArray<Step> = Array.isArray(procedure.steps) ? procedure.steps : [];
  const stateDecls = new Map<string, DomainStateDecl>();
  for (const decl of state.plan.states) {
    if (isRecord(decl) && typeof decl.id === "string" && !stateDecls.has(decl.id)) stateDecls.set(decl.id, decl);
  }
  const specMap = new Map<string, Spec>();
  for (const spec of state.plan.specs) {
    if (isRecord(spec) && typeof spec.id === "string" && !specMap.has(spec.id)) specMap.set(spec.id, spec);
  }
  const toolsById = new Map<string, Tool>();
  for (const tool of state.plan.tools) {
    if (isRecord(tool) && typeof tool.id === "string" && !toolsById.has(tool.id)) toolsById.set(tool.id, tool);
  }

  let currentIdx = -1;

  const rejectSession = (code: string, detail: string, howToFix: string, stepId: string | null = null): ApplyResult => {
    emit("ActionRejected", { step_id: stepId, action_type: actionType, code, detail, how_to_fix: howToFix });
    return finish({ outcome: "rejected", code, message: detail, how_to_fix: howToFix });
  };

  const failCurrentStep = (code: string, detail: string, howToFix: string): ApplyResult => {
    const idx = currentIdx;
    const rt = steps[idx] as StepRuntime;
    const attempts: StepAttempt[] = [...rt.attempts, { attempt: rt.attempts.length + 1, action_type: actionType, outcome: "failed", code }];
    steps = steps.map((s, i) => (i === idx ? { ...s, status: "failed" as StepStatus, attempts } : s));
    emit("ActionRejected", { step_id: rt.id, action_type: actionType, code, detail, how_to_fix: howToFix });
    emit("StepFailed", { step_id: rt.id, action_type: actionType, code, attempt: attempts.length });
    return finish({ outcome: "rejected", code, message: detail, how_to_fix: howToFix });
  };

  const setCurrentActive = (): void => {
    if (currentIdx < 0) return;
    const idx = currentIdx;
    steps = steps.map((s, i) => (i === idx ? { ...s, status: "active" as StepStatus } : s));
  };

  const safetyBlockCurrent = (code: string, detail: string, howToFix: string, rule: string | null, stateRefs: string[], missing: string[]): ApplyResult => {
    const stepId = currentIdx >= 0 ? (steps[currentIdx] as StepRuntime).id : null;
    setCurrentActive();
    status = "blocked";
    blocking = { kind: "safety", code, step_id: stepId, detail };
    emit("SafetyBlocked", { step_id: stepId, rule, state_refs: stateRefs, missing, code, detail, how_to_fix: howToFix });
    return finish({ outcome: "blocked", code, message: detail, how_to_fix: howToFix });
  };

  const specBlockCurrent = (code: string, specId: string | null, detailMachine: string, message: string, howToFix: string): ApplyResult => {
    const stepId = currentIdx >= 0 ? (steps[currentIdx] as StepRuntime).id : null;
    setCurrentActive();
    status = "blocked";
    blocking = { kind: "spec", code, step_id: stepId, detail: message };
    emit("MissingVerifiedSpec", { step_id: stepId, spec_id: specId, code, detail: detailMachine, how_to_fix: howToFix });
    return finish({ outcome: "blocked", code, message, how_to_fix: howToFix });
  };

  const blockFinalSafety = (code: string, detail: string, howToFix: string, rule: string | null, stateRefs: string[], missing: string[]): ApplyResult => {
    status = "blocked";
    blocking = { kind: "safety", code, step_id: null, detail };
    emit("SafetyBlocked", { step_id: null, rule, state_refs: stateRefs, missing, code, detail, how_to_fix: howToFix });
    return finish({ outcome: "blocked", code, message: detail, how_to_fix: howToFix });
  };

  const blockFinalSpec = (code: string, specId: string | null, detailMachine: string, message: string, howToFix: string): ApplyResult => {
    status = "blocked";
    blocking = { kind: "spec", code, step_id: null, detail: message };
    emit("MissingVerifiedSpec", { step_id: null, spec_id: specId, code, detail: detailMachine, how_to_fix: howToFix });
    return finish({ outcome: "blocked", code, message, how_to_fix: howToFix });
  };

  const blockFinalRejected = (code: string, detail: string, howToFix: string): ApplyResult => {
    emit("ActionRejected", { step_id: null, action_type: actionType, code, detail, how_to_fix: howToFix });
    return finish({ outcome: "rejected", code, message: detail, how_to_fix: howToFix });
  };

  const evaluateFinalChecks = (prefix: string): ApplyResult => {
    const finals: ReadonlyArray<unknown> = Array.isArray(procedure.final_checks) ? procedure.final_checks : [];
    const results: FinalCheckResult[] = [];
    for (let fi = 0; fi < finals.length; fi++) {
      const chk = finals[fi];
      if (!isRecord(chk)) continue;
      const type = typeof chk["type"] === "string" ? (chk["type"] as string) : "unknown";
      if (type === "safety_gate") {
        const rule = typeof chk["rule"] === "string" ? (chk["rule"] as string) : "";
        const m = RULE_PATTERN.exec(rule);
        if (m === null) {
          results.push({ index: fi, type, status: "failed", detail: "regla safety_gate inválida: " + rule });
          finalChecks = results;
          return blockFinalSafety("E-SAFETY-GATE", "verificación final " + String(fi) + ": regla safety_gate con gramática inválida '" + rule + "'", "Corrige la regla a <estado> == true|false en el pack.", rule, [], []);
        }
        const sid = m[1] as string;
        const literal = (m[2] as string).trim();
        const decl = stateDecls.get(sid);
        if (decl === undefined) {
          results.push({ index: fi, type, status: "failed", detail: "estado no declarado: " + sid });
          finalChecks = results;
          return blockFinalSafety("E-STATE-UNDECLARED", "verificación final: la regla '" + rule + "' referencia el estado no declarado '" + sid + "'", "Declara el estado en states.yaml del pack y recompila; un estado desconocido nunca evalúa como verdadero.", rule, [sid], [sid]);
        }
        if (decl.type !== "boolean" || (literal !== "true" && literal !== "false")) {
          results.push({ index: fi, type, status: "failed", detail: "regla incompatible con el estado booleano " + sid });
          finalChecks = results;
          return blockFinalSafety("E-STATE-TYPE", "verificación final: la regla '" + rule + "' no es compatible con el estado booleano '" + sid + "'", "Usa true o false en la regla; en v0.1 los estados son booleanos.", rule, [sid], []);
        }
        const expected = literal === "true";
        const actual = domainStates[sid] === true;
        if (actual !== expected) {
          results.push({ index: fi, type, status: "failed", detail: rule + " es falsa" });
          finalChecks = results;
          return blockFinalSafety("safety_gate_failed", "verificación final incumplida: la regla '" + rule + "' es falsa (estado actual: " + sid + " = " + String(actual) + ")", "Completa los pasos que activan el estado exigido por la verificación final.", rule, [sid], [sid]);
        }
        results.push({ index: fi, type, status: "passed", detail: rule + " es verdadera" });
      } else if (type === "state") {
        const sid = typeof chk["state"] === "string" ? (chk["state"] as string) : "";
        const equals = chk["equals"];
        const decl = stateDecls.get(sid);
        if (decl === undefined) {
          results.push({ index: fi, type, status: "failed", detail: "estado no declarado: " + sid });
          finalChecks = results;
          return blockFinalSafety("E-STATE-UNDECLARED", "verificación final: estado no declarado '" + sid + "'", "Declara el estado en states.yaml del pack y recompila.", null, [sid], [sid]);
        }
        if (decl.type !== "boolean" || typeof equals !== "boolean") {
          results.push({ index: fi, type, status: "failed", detail: "check state incompatible con estado booleano" });
          finalChecks = results;
          return blockFinalSafety("E-STATE-TYPE", "verificación final: check state incompatible con el estado booleano '" + sid + "'", "En v0.1 equals debe ser true o false.", null, [sid], []);
        }
        const actual = domainStates[sid] === true;
        if (actual !== equals) {
          results.push({ index: fi, type, status: "failed", detail: "el estado " + sid + " debería ser " + String(equals) });
          finalChecks = results;
          if (decl.protected === true) {
            return blockFinalSafety("protected_precondition_failed", "verificación final: el estado protegido '" + sid + "' debería ser " + String(equals) + " y es " + String(actual), "Completa el paso verificado que activa '" + sid + "' con sus requisitos de seguridad.", sid + " == " + String(equals), [sid], [sid]);
          }
          return blockFinalRejected("final_check_failed", "verificación final: el estado '" + sid + "' debería ser " + String(equals) + " y es " + String(actual), "Completa los pasos que dejan '" + sid + "' en " + String(equals) + ".");
        }
        results.push({ index: fi, type, status: "passed", detail: sid + " == " + String(actual) });
      } else if (type === "tool_required") {
        const tid = typeof chk["tool"] === "string" ? (chk["tool"] as string) : "";
        if (!toolsUsed.includes(tid)) {
          results.push({ index: fi, type, status: "failed", detail: "no se usó la herramienta '" + tid + "'" });
          finalChecks = results;
          return blockFinalRejected("final_check_failed", "verificación final: no consta el uso de la herramienta exigida '" + tid + "'", "Usa la herramienta '" + tid + "' en el paso correspondiente antes de cerrar.");
        }
        results.push({ index: fi, type, status: "passed", detail: "herramienta usada: " + tid });
      } else if (type === "measurement") {
        const specRef = typeof chk["spec"] === "string" ? (chk["spec"] as string) : "";
        const r = resolveSpecRef(specRef, specMap, state.unit_profile_snapshot, true);
        if (!r.ok) {
          results.push({ index: fi, type, status: "failed", detail: r.detail });
          finalChecks = results;
          return blockFinalSpec(r.code, r.spec_id, r.detail, r.message, r.how_to_fix);
        }
        const ok = measurements.some((m) => m.spec_id === r.spec.id && m.status === "within_tolerance");
        if (!ok) {
          results.push({ index: fi, type, status: "failed", detail: "no hay medición dentro de tolerancia para '" + r.spec.id + "'" });
          finalChecks = results;
          return blockFinalRejected("final_check_failed", "verificación final: no hay medición dentro de tolerancia para la spec '" + r.spec.id + "'", "Registra la medición en el paso correspondiente; sin dato no se da por correcta (S-07).");
        }
        results.push({ index: fi, type, status: "passed", detail: "medición dentro de tolerancia para '" + r.spec.id + "'" });
      } else {
        results.push({ index: fi, type, status: "failed", detail: "tipo de check final no admitido: " + type });
        finalChecks = results;
        return blockFinalRejected("final_check_failed", "verificación final con tipo de check no admitido: " + type, "Usa safety_gate, state, tool_required o measurement.");
      }
    }
    finalChecks = results;
    status = "completed";
    emit("SessionCompleted", {
      procedure_id: procedure.id,
      steps_done: steps.filter((s) => s.status === "done").length,
      steps_skipped: steps.filter((s) => s.status === "skipped").length,
      measurements: measurements.length,
      final_checks_passed: results.length,
    });
    return finish({
      outcome: "accepted",
      code: "session_completed",
      message: prefix + "Procedimiento completado: todos los pasos obligatorios están hechos y las verificaciones finales son correctas.",
      how_to_fix: null,
    });
  };

  const advanceFrom = (idx: number, prefix: string): ApplyResult => {
    const nextIdx = idx + 1;
    if (nextIdx < procSteps.length) {
      const nextDef = procSteps[nextIdx] as Step;
      steps = steps.map((s, i) => (i === nextIdx ? { ...s, status: "active" as StepStatus } : s));
      emit("StepActivated", { step_id: nextDef.id, step_title: nextDef.title, index: nextIdx });
      return finish({
        outcome: "accepted",
        code: "step_activated",
        message: prefix + "Siguiente paso: '" + nextDef.id + "' — " + nextDef.title + ".",
        how_to_fix: null,
      });
    }
    return evaluateFinalChecks(prefix);
  };

  // ---------- Paso 1.a: sesión terminal ----------
  if (state.status === "completed" || state.status === "aborted") {
    return rejectSession(
      "session_terminal",
      "la sesión está en estado terminal (" + state.status + "); no se aceptan más acciones",
      "Abre una sesión nueva para repetir o continuar el procedimiento.",
    );
  }

  // ---------- Paso 1.b: abort_session (siempre disponible en estados no terminales; S-12) ----------
  if (actionType === "abort_session") {
    const fromStatus = state.status;
    const rawReason = actionRec["reason"];
    const reason = typeof rawReason === "string" && rawReason.trim() !== "" ? rawReason : null;
    status = "aborted";
    abortReason = reason;
    emit("SessionAborted", { reason, from_status: fromStatus });
    return finish({
      outcome: "accepted",
      code: "session_aborted",
      message: "Sesión abortada" + (reason !== null ? ": " + reason : " (sin motivo)") + "; no penaliza (S-12).",
      how_to_fix: null,
    });
  }

  // ---------- Paso 0: sesión ready ----------
  if (state.status === "ready") {
    if (actionType !== "start_session") {
      return rejectSession(
        "action_not_accepted",
        "la sesión está en ready: solo se aceptan start_session o abort_session (recibido: " + actionType + ")",
        "Ejecuta start_session para iniciar el procedimiento.",
      );
    }
    if (state.plan.pack_status !== "validated") {
      return rejectSession(
        "action_not_accepted",
        "no se puede iniciar la sesión: el pack no está validated (status: " + state.plan.pack_status + "). Un pack draft solo sirve para autoría e inspección (S-04).",
        "Promueve y valida el pack con el Verificador antes de simular.",
      );
    }
    const me = state.plan.manifest_entry;
    if (me === null) {
      return rejectSession(
        "action_not_accepted",
        "no se puede iniciar la sesión: el procedimiento '" + procedure.id + "' no tiene entrada en el manifiesto del pack.",
        "Añade la entrada del procedimiento en pack.yaml y recompila.",
      );
    }
    if (!me.executable || me.status !== "validated" || procedure.status !== "validated") {
      return rejectSession(
        "action_not_accepted",
        "no se puede iniciar la sesión: el procedimiento '" + procedure.id + "' no es ejecutable (status del procedimiento: " + String(procedure.status) + "; executable: " + String(me.executable) + "; status en manifiesto: " + String(me.status) + ").",
        "Solo un procedimiento validated y con executable: true puede ejecutarse (S-04).",
      );
    }
    if (procSteps.length === 0) {
      return rejectSession(
        "action_not_accepted",
        "no se puede iniciar la sesión: el procedimiento no tiene pasos.",
        "Corrige el Procedure en el pack y recompila.",
      );
    }
    const missingProfile = missingCriticalProfileFields(state.unit_profile_snapshot);
    if (missingProfile.length > 0) {
      const detail = "el perfil de unidad de la sesión carece de condiciones críticas: " + missingProfile.join(", ");
      const howFix = "Completa year, market, transmission y engine_code en el perfil de unidad y abre una sesión nueva (S-05); no se completa por defecto.";
      emit("MissingVerifiedSpec", { step_id: null, spec_id: null, code: "E-UNIT", detail, how_to_fix: howFix });
      return finish({ outcome: "blocked", code: "E-UNIT", message: "No se puede iniciar la sesión: " + detail + ".", how_to_fix: howFix });
    }
    // Specs referenciadas comprobables antes de iniciar (orden determinista).
    const refs: Array<{ ref: string; measurement: boolean }> = [];
    for (const st of procSteps) {
      const params: Record<string, unknown> = isRecord(st.parameters) ? (st.parameters as Record<string, unknown>) : {};
      for (const key of Object.keys(params).sort()) {
        const value = params[key];
        if (typeof value === "string" && value.startsWith("@spec(")) refs.push({ ref: value, measurement: false });
      }
      if (Array.isArray(st.checks)) {
        for (const c of st.checks as unknown[]) {
          if (isRecord(c) && c["type"] === "measurement" && typeof c["spec"] === "string") refs.push({ ref: c["spec"] as string, measurement: true });
        }
      }
    }
    if (Array.isArray(procedure.final_checks)) {
      for (const c of procedure.final_checks as unknown[]) {
        if (isRecord(c) && c["type"] === "measurement" && typeof c["spec"] === "string") refs.push({ ref: c["spec"] as string, measurement: true });
      }
    }
    for (const item of refs) {
      const r = resolveSpecRef(item.ref, specMap, state.unit_profile_snapshot, item.measurement);
      if (!r.ok) {
        emit("MissingVerifiedSpec", { step_id: null, spec_id: r.spec_id, code: r.code, detail: r.detail, how_to_fix: r.how_to_fix });
        return finish({
          outcome: "blocked",
          code: r.code,
          message: "No se puede iniciar la sesión: " + r.message,
          how_to_fix: r.how_to_fix,
        });
      }
    }
    status = "in_progress";
    emit("SessionStarted", {
      procedure_id: procedure.id,
      procedure_title: procedure.title,
      mode: state.session.mode,
      pack_id: state.session.pack_id,
      pack_version: state.session.pack_version,
      pack_hash: state.session.pack_hash,
      schema_version: state.session.schema_version,
    });
    const firstStep = procSteps[0] as Step;
    steps = steps.map((s, i) => (i === 0 ? { ...s, status: "active" as StepStatus } : s));
    emit("StepActivated", { step_id: firstStep.id, step_title: firstStep.title, index: 0 });
    return finish({
      outcome: "accepted",
      code: "session_started",
      message: "Sesión iniciada en modo " + state.session.mode + ". Primer paso activo: '" + firstStep.id + "' — " + firstStep.title + ".",
      how_to_fix: null,
    });
  }

  // ---------- Paso 1.c: sesión blocked (no vuelve a in_progress en v0.1) ----------
  if (state.status === "blocked") {
    const active = steps.find((s) => s.status === "active");
    const stepId = active !== undefined ? active.id : null;
    const b = state.blocking;
    return rejectSession(
      "session_blocked",
      "la sesión está bloqueada" + (b !== null ? " (" + b.code + ": " + b.detail + ")" : "") + "; en v0.1 blocked no vuelve a in_progress",
      "Ejecuta abort_session y abre una sesión nueva con el pack o la unidad corregidos.",
      stepId,
    );
  }

  // ---------- Paso 1.d: localizar el paso activo o fallido ----------
  currentIdx = steps.findIndex((s) => s.status === "active" || s.status === "failed");

  if (actionType === "skip_step") {
    if (currentIdx === -1) {
      return rejectSession("action_not_accepted", "no hay paso activo que omitir", "Abre una sesión nueva si la sesión ya no tiene paso activo.");
    }
    const stepDef = procSteps[currentIdx] as Step;
    if (stepDef.optional !== true) {
      return rejectSession(
        "step_not_optional",
        "el paso '" + stepDef.id + "' no es opcional y no puede omitirse con skip_step",
        "Ejecuta la acción aceptada por el paso: " + stepDef.action_type + ".",
        stepDef.id,
      );
    }
    const rt = steps[currentIdx] as StepRuntime;
    const attempts: StepAttempt[] = [...rt.attempts, { attempt: rt.attempts.length + 1, action_type: "skip_step", outcome: "done", code: null }];
    steps = steps.map((s, i) => (i === currentIdx ? { ...s, status: "skipped" as StepStatus, attempts } : s));
    emit("StepSkipped", { step_id: stepDef.id });
    return advanceFrom(currentIdx, "Paso opcional '" + stepDef.id + "' omitido. ");
  }

  if (currentIdx === -1) {
    return rejectSession(
      "action_not_accepted",
      "no hay paso activo en la sesión (todos los pasos están hechos u omitidos y la verificación final no se superó)",
      "Ejecuta abort_session si necesitas cerrar la sesión.",
    );
  }

  const step = procSteps[currentIdx] as Step;
  const stepId = String(step.id);
  const checks: ReadonlyArray<unknown> = Array.isArray(step.checks) ? step.checks : [];

  // Coincidencia de tipo de acción, target, herramienta y claves de parámetros.
  if (actionType !== step.action_type) {
    return failCurrentStep(
      "action_not_accepted",
      "el paso activo '" + stepId + "' espera la acción '" + String(step.action_type) + "' y se recibió '" + actionType + "'",
      "Ejecuta '" + String(step.action_type) + "' sobre el objetivo '" + String(step.target) + "'.",
    );
  }
  if (actionTarget !== step.target) {
    return failCurrentStep(
      "target_mismatch",
      "target incorrecto para el paso '" + stepId + "': se esperaba '" + String(step.target) + "'" + (actionTarget === null ? " y no se indicó target" : " y se recibió '" + actionTarget + "'"),
      "Indica target: " + String(step.target) + ".",
    );
  }
  const stepTool = typeof step.tool === "string" && step.tool.length > 0 ? step.tool : null;
  if (stepTool !== null) {
    if (actionTool !== stepTool) {
      return failCurrentStep(
        "tool_mismatch",
        "herramienta incorrecta para el paso '" + stepId + "': se espera '" + stepTool + "'" + (actionTool === null ? " y no se indicó tool" : " y se recibió '" + actionTool + "'"),
        "Indica tool: " + stepTool + ".",
      );
    }
  } else if (actionTool !== null) {
    return failCurrentStep(
      "tool_mismatch",
      "el paso '" + stepId + "' no declara herramienta y la acción introduce '" + actionTool + "'",
      "Omite tool en la acción.",
    );
  }
  for (const chk of checks) {
    if (!isRecord(chk) || chk["type"] !== "tool_required") continue;
    const requiredTool = typeof chk["tool"] === "string" ? (chk["tool"] as string) : null;
    const effective = actionTool !== null ? actionTool : stepTool;
    if (requiredTool === null || effective !== requiredTool) {
      return failCurrentStep(
        "tool_mismatch",
        "el check tool_required del paso '" + stepId + "' exige la herramienta '" + String(requiredTool) + "'" + (effective === null ? " y la acción no usa ninguna" : " y la acción usa '" + effective + "'"),
        "Usa tool: " + String(requiredTool) + " o declara esa herramienta en el paso.",
      );
    }
  }
  const expectedParams: Record<string, unknown> = isRecord(step.parameters) ? (step.parameters as Record<string, unknown>) : {};
  const expectedKeys = Object.keys(expectedParams).sort();
  const providedKeys = Object.keys(actionParams).sort();
  let sameKeys = expectedKeys.length === providedKeys.length;
  if (sameKeys) {
    for (let i = 0; i < expectedKeys.length; i++) {
      if (expectedKeys[i] !== providedKeys[i]) {
        sameKeys = false;
        break;
      }
    }
  }
  if (!sameKeys) {
    return failCurrentStep(
      "parameters_mismatch",
      "claves de parameters incorrectas para el paso '" + stepId + "': se esperan [" + expectedKeys.join(", ") + "]" + (providedKeys.length === 0 ? " y no se aportó parameters" : " y se recibió [" + providedKeys.join(", ") + "]"),
      "Aporta exactamente las claves: " + (expectedKeys.length === 0 ? "(ninguna)" : expectedKeys.join(", ")) + ".",
    );
  }

  // ---------- Paso 2 (ADR-0012): prohibición de arrancar con el estado protegido activo ----------
  if (step.action_type === "start_engine" && domainStates["vehicle.supported_on_jack_stands"] === true) {
    return safetyBlockCurrent(
      "E-SAFETY-GATE",
      "paso '" + stepId + "': prohibido ejecutar start_engine con el estado protegido 'vehicle.supported_on_jack_stands' activo (vehículo sobre soportes de gato); baja el vehículo y retira los soportes antes de arrancar",
      "Ejecuta el paso validated de bajada/retirada (lower_vehicle) que desactiva 'vehicle.supported_on_jack_stands' y repite start_engine con el vehículo en el suelo.",
      "vehicle.supported_on_jack_stands == false",
      ["vehicle.supported_on_jack_stands"],
      ["vehicle.supported_on_jack_stands"],
    );
  }

  // ---------- Paso 2: gates de seguridad y precondiciones ----------
  for (const chk of checks) {
    if (!isRecord(chk) || chk["type"] !== "safety_gate") continue;
    const rule = typeof chk["rule"] === "string" ? (chk["rule"] as string) : "";
    const m = RULE_PATTERN.exec(rule);
    if (m === null) {
      return safetyBlockCurrent("E-SAFETY-GATE", "regla safety_gate con gramática inválida en el paso '" + stepId + "': '" + rule + "'", "Corrige la regla a <estado> == true|false en el pack.", rule, [], []);
    }
    const stateId = m[1] as string;
    const literal = (m[2] as string).trim();
    const decl = stateDecls.get(stateId);
    if (decl === undefined) {
      return safetyBlockCurrent("E-STATE-UNDECLARED", "la regla safety_gate del paso '" + stepId + "' referencia el estado no declarado '" + stateId + "'", "Declara el estado en states.yaml del pack y recompila; un estado desconocido nunca evalúa como verdadero.", rule, [stateId], [stateId]);
    }
    if (decl.type !== "boolean") {
      return safetyBlockCurrent("E-STATE-TYPE", "el estado '" + stateId + "' de la regla safety_gate del paso '" + stepId + "' no es booleano", "En v0.1 los estados deben ser booleanos.", rule, [stateId], []);
    }
    if (literal !== "true" && literal !== "false") {
      return safetyBlockCurrent("E-STATE-TYPE", "literal '" + literal + "' incompatible con el estado booleano '" + stateId + "' en la regla safety_gate del paso '" + stepId + "'", "Usa true o false en la regla.", rule, [stateId], []);
    }
    const expected = literal === "true";
    const actual = domainStates[stateId] === true;
    if (actual !== expected) {
      return safetyBlockCurrent("safety_gate_failed", "gate de seguridad incumplido en el paso '" + stepId + "': la regla '" + rule + "' es falsa (estado actual: " + stateId + " = " + String(actual) + ")", "Resuelve primero el estado exigido por la regla '" + rule + "' antes de ejecutar este paso.", rule, [stateId], [stateId]);
    }
  }
  const preconditions: ReadonlyArray<unknown> = Array.isArray(step.preconditions) ? step.preconditions : [];
  for (const rawStateId of preconditions) {
    if (typeof rawStateId !== "string") continue;
    const decl = stateDecls.get(rawStateId);
    if (decl === undefined) {
      return safetyBlockCurrent("E-STATE-UNDECLARED", "la precondición '" + rawStateId + "' del paso '" + stepId + "' no está declarada en states.yaml", "Declara el estado en states.yaml del pack y recompila.", null, [rawStateId], [rawStateId]);
    }
    if (decl.type !== "boolean") {
      return safetyBlockCurrent("E-STATE-TYPE", "la precondición '" + rawStateId + "' del paso '" + stepId + "' no es booleana", "En v0.1 los estados deben ser booleanos.", null, [rawStateId], []);
    }
    if (domainStates[rawStateId] !== true) {
      if (decl.protected === true) {
        return safetyBlockCurrent("protected_precondition_failed", "precondición protegida incumplida en el paso '" + stepId + "': '" + rawStateId + "' es false", "Completa el paso verificado que activa '" + rawStateId + "' con sus requisitos de seguridad (soportes de gato y support_points).", rawStateId + " == true", [rawStateId], [rawStateId]);
      }
      return failCurrentStep("precondition_unmet", "precondición incumplida en el paso '" + stepId + "': '" + rawStateId + "' es false", "Completa antes los pasos que activan '" + rawStateId + "'.");
    }
  }
  for (const chk of checks) {
    if (!isRecord(chk) || chk["type"] !== "state") continue;
    const stateId = typeof chk["state"] === "string" ? (chk["state"] as string) : "";
    const equals = chk["equals"];
    const decl = stateDecls.get(stateId);
    if (decl === undefined) {
      return safetyBlockCurrent("E-STATE-UNDECLARED", "el check state del paso '" + stepId + "' referencia el estado no declarado '" + stateId + "'", "Declara el estado en states.yaml del pack y recompila.", null, [stateId], [stateId]);
    }
    if (decl.type !== "boolean" || typeof equals !== "boolean") {
      return safetyBlockCurrent("E-STATE-TYPE", "el check state del paso '" + stepId + "' exige un estado booleano y equals true|false", "En v0.1 los estados y equals son booleanos.", null, [stateId], []);
    }
    const actual = domainStates[stateId] === true;
    if (actual !== equals) {
      if (decl.protected === true) {
        return safetyBlockCurrent("protected_precondition_failed", "el check state protegido del paso '" + stepId + "' no se cumple: '" + stateId + "' debería ser " + String(equals), "Completa el paso verificado que activa '" + stateId + "'.", stateId + " == " + String(equals), [stateId], [stateId]);
      }
      return failCurrentStep("precondition_unmet", "el check state del paso '" + stepId + "' no se cumple: '" + stateId + "' debería ser " + String(equals) + " y es " + String(actual), "Resuelve el estado '" + stateId + "' antes de repetir el paso.");
    }
  }

  // ---------- Paso 3: estado protegido (support_points) y resolución de @spec(id) ----------
  const effects: ReadonlyArray<unknown> = Array.isArray(step.effects) ? step.effects : [];
  let effectsShapeValid = true;
  let hasExplicitValueEffect = false;
  const normalizedEffects: Array<{ state: string; value: boolean }> = [];
  for (const eff of effects) {
    if (typeof eff === "string") {
      normalizedEffects.push({ state: eff, value: true });
    } else if (isRecord(eff) && hasExactEffectKeys(eff) && typeof eff["state"] === "string" && typeof eff["value"] === "boolean") {
      normalizedEffects.push({ state: eff["state"] as string, value: eff["value"] as boolean });
      hasExplicitValueEffect = true;
    } else {
      // Incluye objetos con propiedades extra, sin `state`/`value` o con `value` no booleano (P2-01).
      effectsShapeValid = false;
    }
  }
  const protectedEffectIds: string[] = [];
  for (const ef of normalizedEffects) {
    if (stateDecls.get(ef.state)?.protected === true && !protectedEffectIds.includes(ef.state)) protectedEffectIds.push(ef.state);
  }
  if (protectedEffectIds.length > 0) {
    const sp = expectedParams["support_points"];
    if (!(typeof sp === "string" && SUPPORT_POINTS_NAMESPACE.test(sp))) {
      const detail = "el paso '" + stepId + "' tiene efecto sobre el estado protegido (" + protectedEffectIds.join(", ") + ") y parameters.support_points " + (sp === undefined ? "no está declarado" : "no pertenece al namespace reservado lift.support_points.* (valor: '" + String(sp) + "')");
      return safetyBlockCurrent("E-SAFETY-GATE", detail, "Declara parameters.support_points como @spec(lift.support_points.<…>) con una spec verified y aplicable a la unidad.", null, protectedEffectIds, ["support_points"]);
    }
  }
  interface RefItem {
    readonly ref: string;
    readonly measurement: boolean;
    readonly where: string;
  }
  const specRefs: RefItem[] = [];
  for (const key of expectedKeys) {
    const value = expectedParams[key];
    if (typeof value === "string" && value.startsWith("@spec(")) {
      specRefs.push({ ref: value, measurement: false, where: "parameters." + key });
    }
  }
  for (let ci = 0; ci < checks.length; ci++) {
    const chk = checks[ci];
    if (isRecord(chk) && chk["type"] === "measurement" && typeof chk["spec"] === "string") {
      specRefs.push({ ref: chk["spec"] as string, measurement: true, where: "checks[" + String(ci) + "] (measurement)" });
    }
  }
  for (const item of specRefs) {
    const r = resolveSpecRef(item.ref, specMap, state.unit_profile_snapshot, item.measurement);
    if (!r.ok) {
      return specBlockCurrent(r.code, r.spec_id, r.detail, r.message + " (" + item.where + ")", r.how_to_fix);
    }
  }

  // ---------- Paso 4: valores de parámetros y medición ----------
  for (const key of expectedKeys) {
    const expectedVal = expectedParams[key];
    const actualVal = actionParams[key];
    if (typeof expectedVal === "string") {
      const expectedId = parseSpecRef(expectedVal);
      const spec = expectedId !== null ? specMap.get(expectedId) : undefined;
      if (typeof actualVal === "string" && actualVal === expectedVal) continue;
      if (typeof actualVal === "number" && spec !== undefined && typeof spec.value === "number" && actualVal === spec.value) continue;
      const expectedText = "'" + expectedVal + "'" + (spec !== undefined && typeof spec.value === "number" ? " o el valor numérico " + String(spec.value) : "");
      return failCurrentStep(
        "parameters_mismatch",
        "el parámetro '" + key + "' del paso '" + stepId + "' no coincide: se espera " + expectedText + " y se recibió " + JSON.stringify(actualVal),
        "Aporta parameters." + key + " con " + expectedText + ".",
      );
    }
    if (typeof expectedVal === "number") {
      if (typeof actualVal !== "number" || actualVal !== expectedVal) {
        return failCurrentStep(
          "parameters_mismatch",
          "el parámetro '" + key + "' del paso '" + stepId + "' debe ser el número " + String(expectedVal) + " y se recibió " + JSON.stringify(actualVal),
          "Aporta parameters." + key + " = " + String(expectedVal) + ".",
        );
      }
    } else if (typeof expectedVal === "boolean") {
      if (typeof actualVal !== "boolean" || actualVal !== expectedVal) {
        return failCurrentStep(
          "parameters_mismatch",
          "el parámetro '" + key + "' del paso '" + stepId + "' debe ser " + String(expectedVal) + " y se recibió " + JSON.stringify(actualVal),
          "Aporta parameters." + key + " = " + String(expectedVal) + ".",
        );
      }
    } else {
      return failCurrentStep(
        "parameters_mismatch",
        "el parámetro '" + key + "' del paso '" + stepId + "' tiene un tipo no admitido en v0.1",
        "Usa número, booleano o @spec(id).",
      );
    }
  }

  interface MeasurementOutcome {
    readonly status: "recorded" | "within_tolerance" | "out_of_tolerance" | "rejected_unit";
    readonly message: string;
    readonly howToFix: string | null;
  }
  const recordMeasurement = (spec: Spec | null, specId: string | null, valueOriginal: number, unitOriginal: string): MeasurementOutcome => {
    const base = { step_id: stepId, spec_id: specId, value_original: valueOriginal, unit_original: unitOriginal };
    const push = (valueNormalized: number | null, unitNormalized: string | null, recordStatus: MeasurementRecord["status"], tolerance: Tolerance | null): void => {
      const eventSeq = nextSeq + 1;
      measurements = [
        ...measurements,
        {
          ...base,
          value_normalized: valueNormalized,
          unit_normalized: unitNormalized,
          status: recordStatus,
          tolerance: tolerance === null ? null : (cloneJson(tolerance) as Tolerance),
          event_seq: eventSeq,
        },
      ];
      emit("MeasurementRecorded", {
        ...base,
        value_normalized: valueNormalized,
        unit_normalized: unitNormalized,
        status: recordStatus,
        tolerance: tolerance === null ? null : cloneJson(tolerance),
      });
    };
    if (spec === null) {
      push(null, null, "recorded", null);
      return { status: "recorded", message: "Medición registrada sin spec asociada en el paso '" + stepId + "'.", howToFix: null };
    }
    const unitInfo = getUnit(unitOriginal);
    if (unitInfo === undefined || unitInfo.kind !== "numeric") {
      const detail = unitInfo === undefined ? "unidad desconocida fuera del registro v0.1: '" + unitOriginal + "'" : "unidad textual no medible: '" + unitOriginal + "'";
      push(null, null, "rejected_unit", null);
      return {
        status: "rejected_unit",
        message: "Medición rechazada en el paso '" + stepId + "' para la spec '" + String(specId) + "': " + detail + ".",
        howToFix: "Usa una unidad numérica del registro v0.1 compatible con la dimensión de la spec ('" + String(spec.unit) + "').",
      };
    }
    const specUnitInfo = getUnit(spec.unit);
    if (specUnitInfo === undefined || specUnitInfo.kind !== "numeric") {
      push(null, null, "rejected_unit", null);
      return {
        status: "rejected_unit",
        message: "Medición rechazada: la unidad de la spec '" + String(specId) + "' ('" + String(spec.unit) + "') no es numérica del registro v0.1.",
        howToFix: "Corrige la spec en el pack; no se puede medir contra una unidad textual.",
      };
    }
    if (unitInfo.dimension !== specUnitInfo.dimension) {
      push(null, null, "rejected_unit", null);
      return {
        status: "rejected_unit",
        message: "Medición rechazada en el paso '" + stepId + "': la unidad '" + unitOriginal + "' (dimensión " + unitInfo.dimension + ") no es compatible con la spec '" + String(specId) + "' (unidad '" + spec.unit + "', dimensión " + specUnitInfo.dimension + ").",
        howToFix: "Usa una unidad de la dimensión " + specUnitInfo.dimension + " (unidad canónica: " + String(specUnitInfo.canonical) + ").",
      };
    }
    if (typeof spec.value !== "number") {
      push(null, null, "rejected_unit", null);
      return {
        status: "rejected_unit",
        message: "Medición rechazada: la spec '" + String(specId) + "' no tiene valor numérico y no admite comparación numérica.",
        howToFix: "Una spec textual no se mide; usa una spec numérica verificada.",
      };
    }
    const measured: Rational | null = convertToCanonical(valueOriginal, unitOriginal);
    const target: Rational | null = convertToCanonical(spec.value, spec.unit);
    const tol = spec.tolerance;
    if (measured === null || target === null || tol === undefined || !isRecord(tol)) {
      push(null, null, "rejected_unit", null);
      return {
        status: "rejected_unit",
        message: "Medición rechazada en el paso '" + stepId + "': no se pudo convertir la medición o la spec '" + String(specId) + "' no tiene tolerancia explícita válida.",
        howToFix: "Revisa las unidades y la tolerancia explícita de la spec; sin tolerancia no se evalúa (S-07).",
      };
    }
    const tolUnitRaw = typeof tol.unit === "string" && tol.unit.length > 0 ? tol.unit : spec.unit;
    const tolUnitInfo = getUnit(tolUnitRaw);
    if (tolUnitInfo === undefined || tolUnitInfo.kind !== "numeric" || tolUnitInfo.dimension !== specUnitInfo.dimension) {
      push(null, null, "rejected_unit", null);
      return {
        status: "rejected_unit",
        message: "Medición rechazada en el paso '" + stepId + "': tolerance.unit '" + tolUnitRaw + "' de la spec '" + String(specId) + "' es inválida o de dimensión incompatible.",
        howToFix: "Corrige tolerance.unit en la spec y recompila.",
      };
    }
    const normalizedUnit = canonicalUnitOf(unitOriginal) ?? null;
    const normalizedValue = rationalToMicroNumber(measured);
    let lower: Rational;
    let upper: Rational;
    let tolerance: Tolerance;
    let toleranceText: string;
    if (tol.kind === "symmetric") {
      const tVal = typeof tol.value === "number" ? convertToCanonical(tol.value, tolUnitRaw) : null;
      if (tVal === null) {
        push(null, null, "rejected_unit", null);
        return { status: "rejected_unit", message: "Medición rechazada: tolerancia symmetric inválida en la spec '" + String(specId) + "'.", howToFix: "Corrige tolerance.value en la spec y recompila." };
      }
      lower = subRational(target, tVal);
      upper = addRational(target, tVal);
      tolerance = { kind: "symmetric", value: rationalToMicroNumber(tVal), unit: String(tolUnitInfo.canonical) };
      toleranceText = "valor " + String(spec.value) + " " + spec.unit + " ± " + String(tol.value) + " " + tolUnitRaw;
    } else if (tol.kind === "range") {
      const minC = typeof tol.min === "number" ? convertToCanonical(tol.min, tolUnitRaw) : null;
      const maxC = typeof tol.max === "number" ? convertToCanonical(tol.max, tolUnitRaw) : null;
      if (minC === null || maxC === null || compareRational(minC, maxC) > 0) {
        push(null, null, "rejected_unit", null);
        return { status: "rejected_unit", message: "Medición rechazada: tolerancia range inválida en la spec '" + String(specId) + "' (min > max o valores no numéricos).", howToFix: "Corrige tolerance (min <= max) en la spec y recompila." };
      }
      lower = minC;
      upper = maxC;
      tolerance = { kind: "range", min: rationalToMicroNumber(minC), max: rationalToMicroNumber(maxC), unit: String(tolUnitInfo.canonical) };
      toleranceText = "rango [" + String(tol.min) + ", " + String(tol.max) + "] " + tolUnitRaw;
    } else {
      push(null, null, "rejected_unit", null);
      return { status: "rejected_unit", message: "Medición rechazada: tipo de tolerancia desconocido en la spec '" + String(specId) + "'.", howToFix: "Usa tolerance symmetric o range." };
    }
    const within = compareRational(measured, lower) >= 0 && compareRational(measured, upper) <= 0;
    push(normalizedValue, normalizedUnit, within ? "within_tolerance" : "out_of_tolerance", tolerance);
    if (within) {
      return {
        status: "within_tolerance",
        message: "Medición dentro de tolerancia para '" + String(specId) + "': " + String(valueOriginal) + " " + unitOriginal + " (= " + String(normalizedValue) + " " + String(normalizedUnit) + ").",
        howToFix: null,
      };
    }
    return {
      status: "out_of_tolerance",
      message: "Medición fuera de tolerancia en el paso '" + stepId + "' para la spec '" + String(specId) + "': " + String(valueOriginal) + " " + unitOriginal + " (= " + String(normalizedValue) + " " + String(normalizedUnit) + "); se esperaba " + toleranceText + ".",
      howToFix: "Repite la medición y ajusta hasta quedar dentro de la tolerancia explícita de la spec.",
    };
  };

  const measurementChecks = checks.filter((c) => isRecord(c) && c["type"] === "measurement") as Array<Record<string, unknown>>;
  const requiresMeasurement = step.action_type === "measure" || measurementChecks.length > 0;
  if (requiresMeasurement) {
    const m = actionMeasurement;
    const validShape = isRecord(m) && typeof m["value"] === "number" && Number.isFinite(m["value"]) && typeof m["unit"] === "string" && (m["unit"] as string).length > 0;
    if (!validShape) {
      return failCurrentStep(
        "parameters_mismatch",
        "el paso '" + stepId + "' requiere measurement con { value: número, unit: texto } y la acción no lo aporta o es inválido",
        "Aporta measurement: { value: <lectura>, unit: <unidad del registro v0.1> }.",
      );
    }
    const mValue = (m as Record<string, unknown>)["value"] as number;
    const mUnit = (m as Record<string, unknown>)["unit"] as string;
    const targets: Array<{ spec: Spec | null; specId: string | null }> = [];
    for (const chk of measurementChecks) {
      const specRef = typeof chk["spec"] === "string" ? (chk["spec"] as string) : "";
      const sid = parseSpecRef(specRef);
      const spec = sid !== null ? specMap.get(sid) ?? null : null;
      targets.push({ spec, specId: sid });
    }
    if (targets.length === 0) targets.push({ spec: null, specId: null });
    for (const target of targets) {
      const outcome = recordMeasurement(target.spec, target.specId, mValue, mUnit);
      if (outcome.status === "rejected_unit") {
        return failCurrentStep("E-UNIT", outcome.message, outcome.howToFix ?? "Usa una unidad del registro v0.1 compatible con la dimensión de la spec.");
      }
      if (outcome.status === "out_of_tolerance") {
        return failCurrentStep("out_of_tolerance", outcome.message, outcome.howToFix ?? "Repite la medición dentro de la tolerancia explícita.");
      }
    }
  }

  // ---------- Paso 5: efectos inmutables ----------
  if (!effectsShapeValid) {
    return safetyBlockCurrent("E-STATE-TYPE", "el paso '" + stepId + "' declara un efecto con forma inválida (se espera un id de estado o { state, value } con value booleano)", "Corrige effects en el pack y recompila; no se aplica ningún efecto.", null, [], []);
  }
  if (hasExplicitValueEffect && state.session.schema_version === "0.1") {
    return safetyBlockCurrent("E-STATE-TYPE", "el paso '" + stepId + "' usa un efecto con valor explícito y el bundle declara schema_version 0.1: en v0.1 cada efecto asigna true y no se admiten efectos con valor", "Migra el pack al contrato v0.2 (ADR-0012) o elimina el efecto con valor.", null, protectedEffectIds, []);
  }
  const effectValues = new Map<string, boolean>();
  for (const ef of normalizedEffects) {
    const decl = stateDecls.get(ef.state);
    if (decl === undefined) {
      return safetyBlockCurrent("E-STATE-UNDECLARED", "el paso '" + stepId + "' declara un efecto sobre el estado no declarado '" + ef.state + "'", "Declara el estado en states.yaml del pack y recompila; un efecto sobre estado no declarado bloquea fail-closed.", null, [ef.state], [ef.state]);
    }
    if (decl.type !== "boolean") {
      return safetyBlockCurrent("E-STATE-TYPE", "el efecto del paso '" + stepId + "' sobre '" + ef.state + "' no es booleano", "Los estados son booleanos y cada efecto asigna un valor booleano.", null, [ef.state], []);
    }
    const prevValue = effectValues.get(ef.state);
    if (prevValue !== undefined && prevValue !== ef.value) {
      return safetyBlockCurrent("E-STATE-TYPE", "el paso '" + stepId + "' declara efectos contradictorios sobre '" + ef.state + "' (true y false en el mismo paso)", "Declara un único valor por estado en effects.", null, [ef.state], [ef.state]);
    }
    effectValues.set(ef.state, ef.value);
  }
  const protectedActivationIds: string[] = [];
  const protectedDeactivationIds: string[] = [];
  for (const ef of normalizedEffects) {
    if (stateDecls.get(ef.state)?.protected !== true) continue;
    const targetList = ef.value ? protectedActivationIds : protectedDeactivationIds;
    if (!targetList.includes(ef.state)) targetList.push(ef.state);
  }
  const hasSafetyToolCheck = checks.some((c) => {
    if (!isRecord(c) || c["type"] !== "tool_required" || typeof c["tool"] !== "string") return false;
    const tool = toolsById.get(c["tool"] as string);
    return tool !== undefined && tool.safety_equipment === true;
  });
  if (protectedActivationIds.length > 0) {
    const me = state.plan.manifest_entry;
    const procOk = procedure.status === "validated" && me !== null && me.executable === true;
    const toolOk = hasSafetyToolCheck;
    const preOk = preconditions.length > 0;
    const sp = expectedParams["support_points"];
    const spOk = typeof sp === "string" && SUPPORT_POINTS_NAMESPACE.test(sp);
    // Solo se activa un estado inactivo: una reactivación true→true es E-SAFETY-GATE (ADR-0012 §4.1 y §5.4; P2-02).
    const inactiveOk = protectedActivationIds.every((pid) => domainStates[pid] !== true);
    if (!procOk || !toolOk || !preOk || !spOk || !inactiveOk) {
      const missingParts: string[] = [];
      if (!procOk) missingParts.push("procedimiento validated y executable");
      if (!toolOk) missingParts.push("check tool_required de herramienta safety_equipment");
      if (!preOk) missingParts.push("precondiciones no vacías");
      if (!spOk) missingParts.push("support_points del namespace lift.support_points.*");
      if (!inactiveOk) missingParts.push("estado protegido inactivo (ya estaba activo)");
      return safetyBlockCurrent(
        "E-SAFETY-GATE",
        "el paso '" + stepId + "' no cumple los requisitos para activar el estado protegido (" + protectedActivationIds.join(", ") + "): falta " + missingParts.join("; "),
        "Solo un paso de un procedimiento validated y executable puede activar un estado protegido inactivo con support_points verificado, EPI con tool_required y precondiciones satisfechas (ADR-0003 §7; ADR-0012 §4.1).",
        null,
        protectedActivationIds,
        missingParts,
      );
    }
  }
  if (protectedDeactivationIds.length > 0) {
    const me = state.plan.manifest_entry;
    const procOk = procedure.status === "validated" && me !== null && me.executable === true;
    const actionOk = step.action_type === "lower_vehicle";
    const toolOk = hasSafetyToolCheck;
    const preOk = protectedDeactivationIds.every((pid) => preconditions.includes(pid));
    const sp = expectedParams["support_points"];
    const spOk = typeof sp === "string" && SUPPORT_POINTS_NAMESPACE.test(sp);
    let spMatchOk = true;
    for (const pid of protectedDeactivationIds) {
      let prevActivationSp: string | null | undefined = undefined;
      for (let pi = currentIdx - 1; pi >= 0; pi--) {
        const prevStep = procSteps[pi];
        if (!isRecord(prevStep)) continue;
        const prevEffectsRaw: ReadonlyArray<unknown> = Array.isArray(prevStep.effects) ? (prevStep.effects as ReadonlyArray<unknown>) : [];
        let activates = false;
        for (const pe of prevEffectsRaw) {
          if (typeof pe === "string" && pe === pid) activates = true;
          else if (isRecord(pe) && pe["state"] === pid && pe["value"] === true) activates = true;
        }
        if (activates) {
          const pp: Record<string, unknown> = isRecord(prevStep.parameters) ? (prevStep.parameters as Record<string, unknown>) : {};
          prevActivationSp = typeof pp["support_points"] === "string" ? (pp["support_points"] as string) : null;
          break;
        }
      }
      if (prevActivationSp === undefined || prevActivationSp === null || typeof sp !== "string" || sp !== prevActivationSp) spMatchOk = false;
    }
    // Solo se desactiva un estado activo: una desactivación de un estado inactivo es E-SAFETY-GATE
    // (la precondición del estado protegido ya lo exige en el paso 2; aquí se comprueba de forma
    // explícita como defensa en profundidad; ADR-0012 §4.1 y §5.4; P2-02).
    const activeOk = protectedDeactivationIds.every((pid) => domainStates[pid] === true);
    if (!procOk || !actionOk || !toolOk || !preOk || !spOk || !spMatchOk || !activeOk) {
      const missingParts: string[] = [];
      if (!procOk) missingParts.push("procedimiento validated y executable");
      if (!actionOk) missingParts.push("action_type lower_vehicle");
      if (!toolOk) missingParts.push("check tool_required de herramienta safety_equipment");
      if (!preOk) missingParts.push("precondición del estado protegido");
      if (!spOk) missingParts.push("support_points del namespace lift.support_points.*");
      if (!spMatchOk) missingParts.push("support_points coincidente con el paso de activación");
      if (!activeOk) missingParts.push("estado protegido activo (desactivación de un estado inactivo)");
      return safetyBlockCurrent(
        "E-SAFETY-GATE",
        "el paso '" + stepId + "' no cumple los requisitos para desactivar el estado protegido (" + protectedDeactivationIds.join(", ") + "): falta " + missingParts.join("; "),
        "Solo un paso lower_vehicle de un procedimiento validated y executable puede desactivar un estado protegido activo, con support_points verificado coincidente con la activación, EPI con tool_required y la precondición del estado protegido (ADR-0012).",
        null,
        protectedDeactivationIds,
        missingParts,
      );
    }
  }
  const newDomainStates: Record<string, boolean> = { ...domainStates };
  const changes: Array<{ state_id: string; from: boolean; to: boolean }> = [];
  for (const ef of normalizedEffects) {
    const from = newDomainStates[ef.state] === true;
    newDomainStates[ef.state] = ef.value;
    if (from !== ef.value) changes.push({ state_id: ef.state, from, to: ef.value });
  }
  domainStates = newDomainStates;
  emit("EffectsApplied", { step_id: stepId, changes });
  const rtDone = steps[currentIdx] as StepRuntime;
  const doneAttempts: StepAttempt[] = [...rtDone.attempts, { attempt: rtDone.attempts.length + 1, action_type: actionType, outcome: "done", code: null }];
  steps = steps.map((s, i) => (i === currentIdx ? { ...s, status: "done" as StepStatus, attempts: doneAttempts } : s));
  if (actionTool !== null && !toolsUsed.includes(actionTool)) toolsUsed = [...toolsUsed, actionTool];
  emit("StepCompleted", { step_id: stepId });

  // ---------- Paso 6: siguiente paso o cierre ----------
  return advanceFrom(currentIdx, "Paso '" + stepId + "' completado. ");
}

