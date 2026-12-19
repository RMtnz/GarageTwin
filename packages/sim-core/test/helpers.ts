// Helpers de prueba para sim-core: ejecutan acciones y devuelven estados/resultados.

import { applyAction, createSession, isSessionRejection } from "../src/index.ts";
import type { Action, ApplyResult, PackBundle, SessionState, UnitProfileSnapshot } from "../src/index.ts";
import { makeProfile } from "./fixtures.ts";

export interface RunOutcome {
  readonly state: SessionState;
  readonly results: ApplyResult[];
}

export function runActions(bundle: PackBundle, actions: ReadonlyArray<Action>, profile: Partial<UnitProfileSnapshot> | UnitProfileSnapshot = makeProfile()): RunOutcome {
  const created = createSession(bundle, "example.support_service", "learn", profile);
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

export function last(result: ApplyResult): ApplyResult {
  return result;
}
