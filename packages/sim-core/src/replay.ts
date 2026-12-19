// Replay determinista: mismo bundle + mismo perfil de unidad + mismas acciones =>
// mismo estado final, mismos eventos, mismo informe y mismo digest.

import { canonicalJson } from "./canonical.ts";
import { sha256Hex } from "./sha256.ts";
import { applyAction, createSession, isSessionRejection } from "./engine.ts";
import { renderReport } from "./report.ts";
import type {
  Action,
  Feedback,
  PackBundle,
  Progress,
  SessionEvent,
  SessionMode,
  SessionRejection,
  SessionState,
} from "./types.ts";

export interface ReplayRequest {
  readonly procedure_id: string;
  readonly mode: SessionMode;
  readonly unit_profile_snapshot: unknown;
  readonly actions: ReadonlyArray<Action>;
}

export interface ReplayStep {
  readonly index: number;
  readonly action_type: string;
  readonly feedback: Feedback;
  readonly events: ReadonlyArray<SessionEvent>;
  readonly progress: Progress;
  readonly state_digest: string;
}

export interface ReplayResult {
  readonly ok: boolean;
  readonly procedure_id: string;
  readonly mode: SessionMode;
  readonly pack: {
    readonly pack_id: string;
    readonly pack_version: string;
    readonly pack_hash: string;
    readonly schema_version: string;
  };
  readonly rejection: SessionRejection | null;
  readonly final_state: SessionState | null;
  readonly events: ReadonlyArray<SessionEvent>;
  readonly feedback_log: ReadonlyArray<ReplayStep>;
  readonly report_markdown: string | null;
  readonly digest: string;
}

export function stateDigest(state: SessionState): string {
  return sha256Hex(canonicalJson(state));
}

export function replay(bundle: PackBundle, request: ReplayRequest): ReplayResult {
  const pack = {
    pack_id: String(bundle.id),
    pack_version: String(bundle.version),
    pack_hash: String(bundle.pack_hash),
    schema_version: String(bundle.schema_version),
  };
  const created = createSession(bundle, request.procedure_id, request.mode, request.unit_profile_snapshot);
  if (isSessionRejection(created)) {
    const digest = sha256Hex(canonicalJson({ ok: false, pack, procedure_id: request.procedure_id, mode: request.mode, rejection: created }));
    return {
      ok: false,
      procedure_id: request.procedure_id,
      mode: request.mode,
      pack,
      rejection: created,
      final_state: null,
      events: [],
      feedback_log: [],
      report_markdown: null,
      digest,
    };
  }
  let state: SessionState = created;
  const log: ReplayStep[] = [];
  const actions = Array.isArray(request.actions) ? request.actions : [];
  for (let i = 0; i < actions.length; i++) {
    const action = actions[i] as Action;
    const result = applyAction(state, action);
    state = result.nextState;
    const actionType = typeof action.type === "string" ? action.type : String(action.type);
    log.push({
      index: i,
      action_type: actionType,
      feedback: result.feedback,
      events: result.events,
      progress: result.progress,
      state_digest: stateDigest(state),
    });
  }
  const report = renderReport(state);
  const digest = sha256Hex(canonicalJson({ final_state: state, report_markdown: report.markdown }));
  return {
    ok: true,
    procedure_id: request.procedure_id,
    mode: request.mode,
    pack,
    rejection: null,
    final_state: state,
    events: state.events,
    feedback_log: log,
    report_markdown: report.markdown,
    digest,
  };
}
