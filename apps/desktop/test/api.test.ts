// apps/desktop/test/api.test.ts
// Pruebas de la API JSON local (apps/desktop/src/api.ts) contra el pack real GT86 (ZN6) expuesto
// por la aplicación y contra el ocultamiento del pack BRZ (decisión de producto: los archivos del
// pack siguen intactos, pero la app no lo lista ni lo sirve).
// Sin dependencias, sin red, sin reloj: node --test "apps/desktop/test/*.test.ts".
// La lógica de dominio no se reimplementa aquí: se ejercita @garage-twin/sim-core a través de la API.

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ACCESS_COOKIE_NAME,
  collectLocalHostNames,
  cookieValue,
  createApi,
  DEFAULT_PACK_ID,
  HIDDEN_PACK_IDS,
  isAllowedHostHeader,
  loadPacksFromWorkspace,
  MAX_ACTIONS_PER_SESSION,
  MAX_SESSIONS,
  normalizeBindHost,
  normalizeHostName,
  parseAllowedHosts,
  sha256AccessToken,
  verifyAccessCookie,
  verifyAccessToken,
} from "../src/api.ts";
import type { ApiHandler, PackEntry } from "../src/api.ts";
import type { Action, PackBundle } from "../../../packages/sim-core/src/index.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const PUBLIC_DIR = join(ROOT, "apps", "desktop", "public");
const VIEWER_MODULE = join(ROOT, "packages", "viewer-2d", "src", "viewer-2d.js");
const GT86_ID = "toyota-gt86-zn6";
const GT86_PROCEDURE = "maint.oil_and_filter";
const GT86_HASH = "9ffd428fb4f891200bba5b074bd1dcb359c6ebb06b14b5e933ba23fb2ef34e3f";
const BRZ_ID = "subaru-brz-zc6-2020";
const GT86_DRAFT_PROCEDURE = "brake.front_pads_and_discs";
const SVG_ASSET = "assets/gt86-lubrication-2d.svg";
const SVG_SHA256 = "4e2ec14cc02a8abfc3cac61d3c490e06db2921a1492b15b2ca372cb4b1c8c988";
const STEP_LOWER = "maint.oil_and_filter.lower_vehicle_and_remove_jack_stands";
const STEP_PLACE = "maint.oil_and_filter.place_jack_stands";
const STEP_PREPARE = "maint.oil_and_filter.prepare_vehicle";
const AUX_GATE_STATES = [
  "vehicle.parking_brake_set",
  "vehicle.shift_in_park",
  "vehicle.engine_off",
  "vehicle.level_hard_surface",
];
const NOTICE_FRAGMENT = "Este pack documenta el Toyota GT86 (ZN6)";
const BACKTICK = String.fromCharCode(96);

const PACKS = loadPacksFromWorkspace(ROOT);

function makeApi(packs: ReadonlyArray<PackEntry> = PACKS): ApiHandler {
  return createApi({ packs, publicDir: PUBLIC_DIR, viewerModulePath: VIEWER_MODULE });
}

interface Call {
  readonly status: number;
  readonly json: any;
  readonly text: string;
  readonly headers: Readonly<Record<string, string>>;
}

function call(handler: ApiHandler, method: string, url: string, body?: unknown, contentType?: string | null): Call {
  const res = handler({
    method,
    url,
    body: body === undefined ? null : JSON.stringify(body),
    ...(contentType === undefined ? {} : { content_type: contentType }),
  });
  let json: any = null;
  try {
    json = JSON.parse(res.body);
  } catch {
    json = null;
  }
  return { status: res.status, json, text: res.body, headers: res.headers };
}

function actionFor(step: any): Action {
  const action: Record<string, unknown> = { type: step.action_type, target: step.target };
  if (typeof step.tool === "string" && step.tool.length > 0) action["tool"] = step.tool;
  action["parameters"] = step.parameters ? JSON.parse(JSON.stringify(step.parameters)) : {};
  return action as Action;
}

function openSession(handler: ApiHandler, packId: string = GT86_ID, procedureId: string = GT86_PROCEDURE, mode: string = "learn", actions: ReadonlyArray<Action> = []): Call {
  return call(handler, "POST", "/api/session", { pack_id: packId, procedure_id: procedureId, mode, actions });
}

function send(handler: ApiHandler, sessionId: string, action: Action): Call {
  return call(handler, "POST", "/api/session/" + sessionId + "/action", { action });
}

function fullSequence(steps: ReadonlyArray<any>): Action[] {
  return [{ type: "start_session" } as Action].concat(steps.map(actionFor));
}

function runSequence(handler: ApiHandler, sessionId: string, actions: ReadonlyArray<Action>): Call {
  let last: Call | null = null;
  for (const action of actions) {
    last = send(handler, sessionId, action);
    assert.equal(last.status, 200, "la API debe procesar la acción: " + last.text);
  }
  if (last === null) throw new Error("secuencia vacía");
  return last;
}

function tampered(mutate: (bundle: any) => void): PackEntry {
  const gt86 = PACKS.find((p) => p.id === GT86_ID);
  if (gt86 === undefined || gt86.bundle === null) throw new Error("falta el pack GT86");
  const clone = JSON.parse(JSON.stringify(gt86.bundle));
  mutate(clone);
  return { id: GT86_ID, dir: gt86.dir, bundle: clone as PackBundle, compile_issues: [], is_default: true };
}

function stepIndex(steps: ReadonlyArray<any>, id: string): number {
  const index = steps.findIndex((s) => s.id === id);
  if (index === -1) throw new Error("no se encontró el paso " + id);
  return index;
}

// Localiza procedimientos y entradas de manifiesto por id (el orden del bundle/manifiesto no
// garantiza que el primero sea el de aceite: brake.front_pads_and_discs es procedures[0]).
function procedureById(bundle: any, id: string): any {
  const proc = Array.isArray(bundle.procedures) ? bundle.procedures.find((p: any) => p !== null && p.id === id) : undefined;
  if (proc === undefined) throw new Error("no se encontró el procedimiento " + id);
  return proc;
}

function manifestEntryById(bundle: any, id: string): any {
  const list = bundle.manifest && Array.isArray(bundle.manifest.procedures) ? bundle.manifest.procedures : [];
  const entry = list.find((p: any) => p !== null && p.id === id);
  if (entry === undefined) throw new Error("no se encontró la entrada de manifiesto " + id);
  return entry;
}

// ---------------------------------------------------------------------------
// Pack expuesto y decisión de producto: el BRZ se oculta solo en la aplicación.

test("API: el pack GT86 se carga en memoria con el pack_hash de la promoción controlada", () => {
  const handler = makeApi();
  const packs = call(handler, "GET", "/api/packs");
  assert.equal(packs.status, 200);
  assert.equal(packs.json.packs.length, 1, "solo se lista el pack del vehículo de la aplicación");
  const gt86 = packs.json.packs.find((p: any) => p.pack_id === GT86_ID);
  assert.ok(gt86 !== undefined);
  assert.equal(gt86.is_default, true);
  assert.equal(gt86.pack_hash, GT86_HASH);
  assert.equal(gt86.status, "validated");
  assert.equal(gt86.schema_version, "0.2");
  // Procedimientos por id: el bundle lista primero brake.front_pads_and_discs (draft), no el aceite.
  const oilProcedure = gt86.procedures.find((p: any) => p.id === GT86_PROCEDURE);
  assert.ok(oilProcedure !== undefined, "el pack declara el procedimiento de aceite");
  assert.equal(oilProcedure.status, "validated");
  assert.equal(oilProcedure.steps_count, 23);
  assert.equal(oilProcedure.optional_steps_count, 0);
  const oilManifest = gt86.manifest_procedures.find((p: any) => p.id === GT86_PROCEDURE);
  assert.ok(oilManifest !== undefined, "el manifiesto declara el procedimiento de aceite");
  assert.equal(oilManifest.executable, true);
  assert.deepEqual(
    gt86.manifest_procedures.filter((p: any) => p.executable === true).map((p: any) => p.id),
    [GT86_PROCEDURE],
    "solo el cambio de aceite es ejecutable: los borradores GT-173 no se ofrecen para ejecutar",
  );

  const catalog = call(handler, "GET", "/api/pack?pack_id=" + GT86_ID);
  assert.equal(catalog.status, 200);
  assert.equal(catalog.json.specs.length, 109);
  assert.equal(catalog.json.sources.length, 21);
  assert.equal(catalog.json.states.length, 119);
  assert.equal(catalog.json.parts.length, 38);
  assert.equal(catalog.json.tools.length, 23);
  assert.equal(catalog.json.consumables.length, 6);
  assert.equal(catalog.json.counts.procedures, 5);
  assert.equal(catalog.json.persistent_notice.declared, true);
  assert.ok(String(catalog.json.persistent_notice.text).includes(NOTICE_FRAGMENT));

  // La ruta sin pack_id usa el mismo pack por defecto.
  const byDefault = call(handler, "GET", "/api/pack");
  assert.equal(byDefault.status, 200);
  assert.equal(byDefault.json.pack_id, GT86_ID);
  assert.equal(DEFAULT_PACK_ID, GT86_ID);
});

test("API (oculto): el pack BRZ no se lista ni se sirve, pero sus archivos siguen intactos", () => {
  assert.deepEqual([...HIDDEN_PACK_IDS], [BRZ_ID]);
  assert.equal(PACKS.some((p) => p.id === BRZ_ID), false, "loadPacksFromWorkspace no carga el pack oculto");
  assert.equal(PACKS.length, 1);
  assert.equal(existsSync(join(ROOT, "vehicle-packs", BRZ_ID, "pack.yaml")), true, "ocultar en la app no borra los archivos del pack");

  const handler = makeApi();
  const packs = call(handler, "GET", "/api/packs");
  assert.equal(packs.json.packs.some((p: any) => p.pack_id === BRZ_ID), false);
  const health = call(handler, "GET", "/api/health");
  assert.equal(health.status, 200);
  assert.equal(health.json.packs, 1);

  const cat = call(handler, "GET", "/api/pack?pack_id=" + BRZ_ID);
  assert.equal(cat.status, 404);
  assert.equal(cat.json.error.code, "pack_not_found");
  const asset = call(handler, "GET", "/api/asset?pack_id=" + BRZ_ID + "&asset=assets/lubrication-2d.svg");
  assert.equal(asset.status, 404);
  assert.equal(asset.json.error.code, "pack_not_found");
  const session = openSession(handler, BRZ_ID, "maint.oil_and_filter");
  assert.equal(session.status, 404);
  assert.equal(session.json.error.code, "pack_not_found");
  assert.equal(JSON.stringify(session.json).includes("session_id"), false, "no se crea ninguna sesión");

  // Defensa en profundidad: aunque un llamador pase un PackEntry con id oculto, createApi lo filtra.
  const gt86 = PACKS.find((p) => p.id === GT86_ID);
  if (gt86 === undefined) throw new Error("falta el pack GT86");
  const fakeHidden: PackEntry = { id: BRZ_ID, dir: join(ROOT, "vehicle-packs", BRZ_ID), bundle: gt86.bundle, compile_issues: [], is_default: false };
  const guarded = makeApi([gt86, fakeHidden]);
  const guardedPacks = call(guarded, "GET", "/api/packs");
  assert.equal(guardedPacks.json.packs.length, 1);
  assert.equal(guardedPacks.json.packs[0].pack_id, GT86_ID);
  assert.equal(call(guarded, "GET", "/api/pack?pack_id=" + BRZ_ID).status, 404);
  assert.equal(call(guarded, "GET", "/api/health").json.packs, 1);
  assert.equal(openSession(guarded, BRZ_ID).status, 404);
});

test("API (a): recorrido completo del cambio de aceite y filtro GT86 (23 pasos) hasta completed", () => {
  const handler = makeApi();
  const created = openSession(handler);
  assert.equal(created.status, 201);
  assert.equal(created.json.state.status, "ready");
  assert.equal(created.json.state.session.pack_hash, GT86_HASH);
  assert.equal(created.json.state.steps.length, 23);
  assert.equal(created.json.state.plan.procedure.steps.length, 23);
  assert.equal(created.json.state.steps.some((s: any) => s.optional === true), false, "el GT86 no declara pasos opcionales");
  assert.equal(created.json.presentation_cautions.length, 1);
  assert.equal(created.json.presentation_cautions[0].step_id, STEP_LOWER);

  const steps = created.json.state.plan.procedure.steps;
  const last = runSequence(handler, created.json.session_id, fullSequence(steps));

  assert.equal(last.json.state.status, "completed");
  assert.equal(last.json.feedback.outcome, "accepted");
  assert.equal(last.json.feedback.code, "session_completed");
  assert.equal(last.json.progress.total_steps, 23);
  assert.equal(last.json.progress.done, 23);
  assert.equal(last.json.progress.skipped, 0);
  assert.equal(last.json.progress.required_remaining, 0);
  assert.equal(last.json.state.measurements.length, 0);
  assert.equal(last.json.state.finalChecks.length, 10);
  assert.equal(last.json.state.finalChecks.every((c: any) => c.status === "passed"), true);
  assert.equal(last.json.state.domainStates["vehicle.supported_on_jack_stands"], false);
  assert.equal(last.json.state.domainStates["engine.oil_drain_plug_torqued"], true);
  assert.equal(last.json.state.domainStates["engine.oil_filter_torqued"], true);
  assert.equal(last.json.state.events[last.json.state.events.length - 1].type, "SessionCompleted");
});

test("API (b1): skip_step sobre un paso obligatorio se rechaza y no avanza el estado", () => {
  const handler = makeApi();
  const created = openSession(handler);
  const sessionId = created.json.session_id;
  const started = send(handler, sessionId, { type: "start_session" });
  assert.equal(started.json.feedback.outcome, "accepted");

  const attempt = send(handler, sessionId, { type: "skip_step" });
  assert.equal(attempt.status, 200);
  assert.equal(attempt.json.feedback.outcome, "rejected");
  assert.equal(attempt.json.feedback.code, "step_not_optional");
  assert.ok(String(attempt.json.feedback.how_to_fix).length > 0);
  assert.equal(attempt.json.state.steps[0].status, "active");
  assert.equal(attempt.json.progress.done, 0);
  assert.equal(attempt.json.progress.current_step_id, created.json.state.plan.procedure.steps[0].id);
  assert.equal(attempt.json.state.status, "in_progress");
  assert.equal(attempt.json.state.steps[0].attempts.length, 0);
});

test("API (b2): herramienta y parámetros incorrectos se rechazan y no avanza el estado", () => {
  const handler = makeApi();
  const created = openSession(handler);
  const sessionId = created.json.session_id;
  const steps = created.json.state.plan.procedure.steps;
  send(handler, sessionId, { type: "start_session" });
  send(handler, sessionId, actionFor(steps[0]));

  const wrongTool = actionFor(steps[1]);
  wrongTool.tool = "tool.wrench";
  const toolRes = send(handler, sessionId, wrongTool);
  assert.equal(toolRes.json.feedback.outcome, "rejected");
  assert.equal(toolRes.json.feedback.code, "tool_mismatch");
  assert.equal(toolRes.json.state.steps[1].status, "failed");
  assert.equal(toolRes.json.progress.done, 1);

  const wrongParams = actionFor(steps[1]);
  wrongParams.parameters = { support_points: "@spec(lift.support_points.no_existe)" };
  const paramRes = send(handler, sessionId, wrongParams);
  assert.equal(paramRes.json.feedback.outcome, "rejected");
  assert.equal(paramRes.json.feedback.code, "parameters_mismatch");
  assert.equal(paramRes.json.progress.done, 1);
  assert.equal(paramRes.json.state.status, "in_progress");

  const wrongType = { type: "install", target: steps[1].target, parameters: {} } as Action;
  const typeRes = send(handler, sessionId, wrongType);
  assert.equal(typeRes.json.feedback.code, "action_not_accepted");
  assert.equal(typeRes.json.progress.done, 1);
});

test("API (b3): el gate de arranque en el suelo no se puede saltar (bundle manipulado sin la bajada del paso 18)", () => {
  const entry = tampered((bundle) => {
    const steps = procedureById(bundle, GT86_PROCEDURE).steps;
    steps[stepIndex(steps, STEP_LOWER)].effects = [];
  });
  const handler = makeApi([entry]);
  const created = openSession(handler);
  const steps = created.json.state.plan.procedure.steps;
  const lowerIndex = stepIndex(steps, STEP_LOWER);
  assert.equal(lowerIndex, 17, "la bajada es el paso 18");
  const actions = fullSequence(steps).slice(0, lowerIndex + 3); // start + pasos 1..18 + arranque (paso 19)
  const last = runSequence(handler, created.json.session_id, actions);

  assert.equal(last.json.feedback.outcome, "blocked");
  assert.equal(last.json.feedback.code, "E-SAFETY-GATE");
  assert.equal(last.json.state.status, "blocked");
  assert.equal(last.json.state.blocking.kind, "safety");
  assert.equal(last.json.state.domainStates["vehicle.supported_on_jack_stands"], true);
  assert.equal(last.json.progress.done, lowerIndex + 1);
  assert.equal(last.json.state.steps[lowerIndex + 1].status, "active");

  const afterBlocked = send(handler, created.json.session_id, actionFor(steps[lowerIndex + 1]));
  assert.equal(afterBlocked.json.feedback.outcome, "rejected");
  assert.equal(afterBlocked.json.feedback.code, "session_blocked");
  assert.equal(afterBlocked.json.progress.done, lowerIndex + 1);
});

test("API (b4): la precondición protegida no se puede saltar (bundle manipulado sin la activación del paso 2)", () => {
  const entry = tampered((bundle) => {
    const steps = procedureById(bundle, GT86_PROCEDURE).steps;
    steps[stepIndex(steps, STEP_PLACE)].effects = [];
  });
  const handler = makeApi([entry]);
  const created = openSession(handler);
  const steps = created.json.state.plan.procedure.steps;
  const placeIndex = stepIndex(steps, STEP_PLACE);
  const actions = fullSequence(steps).slice(0, placeIndex + 3); // start + pasos 1..2 + paso 3
  const last = runSequence(handler, created.json.session_id, actions);

  assert.equal(last.json.feedback.outcome, "blocked");
  assert.equal(last.json.feedback.code, "safety_gate_failed");
  assert.equal(last.json.state.status, "blocked");
  assert.equal(last.json.state.blocking.kind, "safety");
  assert.equal(last.json.state.domainStates["vehicle.supported_on_jack_stands"], false);
  assert.equal(last.json.progress.done, placeIndex + 1);
});

test("API (c): replay determinista ×2 produce el mismo digest y coincide con el estado de la sesión", () => {
  const handler = makeApi();
  const created = openSession(handler);
  const steps = created.json.state.plan.procedure.steps;
  const actions = fullSequence(steps);
  const last = runSequence(handler, created.json.session_id, actions);

  const replay1 = call(handler, "POST", "/api/session/" + created.json.session_id + "/replay");
  const replay2 = call(handler, "POST", "/api/session/" + created.json.session_id + "/replay");
  assert.equal(replay1.status, 200);
  assert.equal(replay2.status, 200);
  assert.equal(replay1.json.ok, true);
  assert.equal(replay1.json.actions_replayed, actions.length);
  assert.equal(replay1.json.replay_state_digest, replay2.json.replay_state_digest);
  assert.equal(replay1.json.replay_digest, replay2.json.replay_digest);
  assert.equal(replay1.json.matches_current_state, true);
  assert.equal(replay1.json.current_state_digest, last.json.state_digest);
  assert.equal(replay1.json.report_markdown.includes("## Checklist de taller"), true);

  // Reanudar la sesión desde el registro de acciones produce el mismo estado.
  const resumed = openSession(handler, GT86_ID, GT86_PROCEDURE, "learn", actions);
  assert.equal(resumed.status, 201);
  assert.equal(resumed.json.state_digest, last.json.state_digest);
  assert.equal(resumed.json.state.status, "completed");
});

test("API (d): informe y checklist GT86 son deterministas, autocontenidos y con aviso y cautela del paso 18", () => {
  const handler = makeApi();
  const created = openSession(handler);
  const steps = created.json.state.plan.procedure.steps;
  const last = runSequence(handler, created.json.session_id, fullSequence(steps));

  const md1 = call(handler, "GET", "/api/session/" + created.json.session_id + "/report?format=markdown");
  const md2 = call(handler, "GET", "/api/session/" + created.json.session_id + "/report?format=markdown");
  assert.equal(md1.status, 200);
  assert.equal(md1.headers["content-type"], "text/markdown; charset=utf-8");
  assert.equal(md1.text, md2.text);
  assert.ok(md1.text.includes("> **Aviso persistente del pack**"));
  assert.ok(md1.text.includes(NOTICE_FRAGMENT));
  assert.ok(md1.text.includes("pack_hash: " + GT86_HASH));
  assert.ok(md1.text.includes("## Checklist de taller"));
  assert.ok(md1.text.includes("## Verificación final"));
  assert.ok(md1.text.includes("Cautela · bajada del vehículo y retirada de los soportes de gato"));
  assert.ok(md1.text.includes("paso 18"), "el número de paso se calcula con la posición real del step_id");
  assert.ok(md1.text.includes("### Trazabilidad de las especificaciones usadas"));
  assert.ok(md1.text.includes("engine.oil.drain_plug_torque"));
  assert.ok(md1.text.includes("42 N*m"));
  assert.ok(md1.text.includes("Estado de verificación: verified"));
  assert.ok(md1.text.includes("S-020"));
  assert.ok(md1.text.includes("RM2098-ES"));
  assert.ok(md1.text.includes("revisión: full_text"));
  assert.ok(md1.text.includes("texto completo revisado: sí"));
  assert.ok(md1.text.includes("### Pasos que usan especificaciones"));
  assert.ok(md1.text.includes("### Aproximaciones de identificación (Aprox.)"));
  assert.ok(md1.text.includes("### Checklist · referencia orientativa de aproximaciones (nunca instrucción de compra)"));
  assert.equal(/[A-Za-z]:\\Users\\/.test(md1.text), false, "el informe no debe exportar rutas locales privadas");
  assert.equal(md1.text.includes("C:/Users/"), false, "el informe no debe exportar rutas locales privadas");
  assert.equal(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(md1.text), false, "el informe no debe llevar marcas de tiempo de host");
  assert.ok(md1.text.includes("transición modelada"));
  assert.ok(md1.text.includes(STEP_LOWER));
  assert.equal(md1.text.includes("sigue draft"), false, "el informe no debe exportar la nota obsoleta de draft/executable: false");

  const json1 = call(handler, "GET", "/api/session/" + created.json.session_id + "/report?format=json");
  const json2 = call(handler, "GET", "/api/session/" + created.json.session_id + "/report?format=json");
  assert.equal(json1.status, 200);
  assert.equal(json1.text, json2.text);
  const doc = JSON.parse(json1.text);
  assert.equal(doc.export_kind, "garage-twin.session-report");
  assert.equal(doc.state_digest, last.json.state_digest);
  assert.equal(doc.notice_included, true);
  assert.equal(doc.checklist.length, 23);
  assert.equal(doc.checklist.every((i: any) => i.done === true), true);
  assert.equal(doc.presentation_cautions.length, 1);
  assert.equal(doc.presentation_cautions[0].step_id, STEP_LOWER);
  assert.equal(doc.presentation_cautions[0].step_number, 18);
  assert.equal(doc.spec_traceability.length, 7);
  const torque = doc.spec_traceability.find((s: any) => s.spec_id === "engine.oil.drain_plug_torque");
  assert.equal(torque.status, "verified");
  assert.equal(torque.value_text, "42 N*m");
  assert.equal(torque.source_refs[0], "S-020");
  assert.equal(torque.sources[0].source_id, "S-020");
  assert.equal(torque.sources[0].review_level, "full_text");
  assert.equal(torque.sources[0].full_text_reviewed, true);
  assert.equal(doc.spec_traceability.every((s: any) => s.status === "verified"), true);
  assert.equal(doc.step_spec_usage.filter((s: any) => s.spec_ids.length > 0).length > 0, true);
  assert.equal(doc.approximations.length, 5, "el plan real GT86 declara 5 aproximaciones de identificación (4 de aceite + 1 de frenos)");
  assert.equal(doc.approximation_checklist_reference.length, 5);
  assert.equal(JSON.stringify(doc).includes("C:/Users/"), false, "el JSON no debe exportar rutas locales privadas");
  assert.equal(JSON.stringify(doc).includes("sigue draft"), false, "el JSON no debe exportar la nota obsoleta de draft/executable: false");
  assert.equal(doc.status, "completed");
  assert.equal(doc.session.pack_hash, GT86_HASH);
  assert.equal(doc.final_checks.length, 10);
  assert.equal(doc.final_checks.every((c: any) => c.status === "passed"), true);

  const bad = call(handler, "GET", "/api/session/" + created.json.session_id + "/report?format=pdf");
  assert.equal(bad.status, 400);
});

// Contrato real del pack GT86 tras la promoción controlada (2026-12-17): la API abre la sesión y el
// núcleo acepta start_session si —y solo si— el manifiesto declara el procedimiento como
// ejecutable. Los estados se derivan de lo que devuelve la API (el pack puede cambiar en paralelo) y
// lo que se fija es el invariante: lo declarado en el manifiesto y lo que decide el núcleo coinciden.
test("API (e1): el pack GT86 abre sesión y el núcleo acepta start_session si y solo si el procedimiento es ejecutable", () => {
  const handler = makeApi();
  const packs = call(handler, "GET", "/api/packs");
  assert.equal(packs.status, 200);
  const gt86 = packs.json.packs.find((p: any) => p.pack_id === GT86_ID);
  assert.ok(gt86 !== undefined, "el pack GT86 se carga en memoria");
  const manifestEntry = gt86.manifest_procedures.find((p: any) => p.id === GT86_PROCEDURE);
  assert.ok(manifestEntry !== undefined, "el manifiesto declara el procedimiento");
  const declaredExecutable = manifestEntry.executable === true;

  const created = openSession(handler, GT86_ID, GT86_PROCEDURE);
  assert.equal(created.status, 201, "un Procedure estructurado permite abrir la sesión en ready");
  assert.equal(created.json.state.status, "ready");
  assert.equal(created.json.state.plan.pack_status, gt86.status, "el plan lleva el estado real del pack");
  assert.equal(created.json.state.plan.manifest_entry.status, manifestEntry.status);
  assert.equal(created.json.state.plan.manifest_entry.executable, declaredExecutable);
  assert.ok(created.json.state.steps.length > 0, "el plan trae los pasos del procedimiento");
  assert.equal(created.json.state.steps.every((s: any) => s.status === "locked"), true);
  assert.equal(created.json.progress.done, 0);
  assert.equal(created.json.progress.current_step_id, null);

  const started = send(handler, created.json.session_id, { type: "start_session" });
  assert.equal(started.status, 200);
  assert.equal(
    started.json.feedback.outcome === "accepted",
    declaredExecutable,
    "el núcleo decide según lo declarado en el manifiesto: " + started.text,
  );

  if (!declaredExecutable) {
    assert.equal(started.json.feedback.outcome, "rejected");
    assert.equal(started.json.feedback.code, "action_not_accepted");
    assert.ok(String(started.json.feedback.message).includes(String(gt86.status)));
    assert.ok(String(started.json.feedback.how_to_fix).length > 0);
    assert.equal(started.json.state.status, "ready");
    assert.equal(started.json.state.blocking, null);
    assert.equal(started.json.progress.done, 0);
    assert.equal(started.json.progress.current_step_id, null);
    assert.equal(started.json.state.steps.every((s: any) => s.status === "locked"), true);
    assert.equal(started.json.state.steps.every((s: any) => s.attempts.length === 0), true);
    assert.equal(started.json.state.events.every((e: any) => e.type === "ActionRejected"), true);
    assert.equal(started.json.state.events.some((e: any) => e.type === "SessionStarted"), false);
    assert.equal(Object.values(started.json.state.domainStates).some((v: any) => v === true), false);
    const rejectedSteps = created.json.state.plan.procedure.steps;
    const attempt = send(handler, created.json.session_id, actionFor(rejectedSteps[0]));
    assert.equal(attempt.status, 200);
    assert.equal(attempt.json.feedback.outcome, "rejected");
    assert.equal(attempt.json.feedback.code, "action_not_accepted");
    assert.equal(attempt.json.state.status, "ready");
    assert.equal(attempt.json.progress.done, 0);
    const rejectedReplay = call(handler, "POST", "/api/session/" + created.json.session_id + "/replay");
    assert.equal(rejectedReplay.status, 200);
    assert.equal(rejectedReplay.json.ok, true);
    assert.equal(rejectedReplay.json.actions_replayed, 2);
    assert.equal(rejectedReplay.json.matches_current_state, true);
    assert.equal(rejectedReplay.json.feedback_log.every((f: any) => f.outcome === "rejected"), true);
    return;
  }

  assert.equal(started.json.feedback.code, "session_started");
  assert.equal(started.json.state.status, "in_progress");
  assert.equal(started.json.state.events.some((e: any) => e.type === "SessionStarted"), true);
  const steps = created.json.state.plan.procedure.steps;
  assert.equal(started.json.progress.current_step_id, steps[0].id);
  assert.equal(started.json.state.steps[0].status, "active");

  const last = runSequence(handler, created.json.session_id, steps.map(actionFor));
  assert.equal(last.json.state.status, "completed", "recorrido completo: " + last.text);
  assert.equal(last.json.feedback.code, "session_completed");
  assert.equal(last.json.progress.total_steps, steps.length);
  assert.equal(last.json.progress.done, steps.length);
  assert.equal(last.json.progress.skipped, 0);
  assert.equal(last.json.progress.required_remaining, 0);
  assert.equal(last.json.state.finalChecks.length > 0, true);
  assert.equal(last.json.state.finalChecks.every((c: any) => c.status === "passed"), true);
  assert.equal(last.json.state.domainStates["vehicle.supported_on_jack_stands"], false, "el vehículo termina en el suelo");

  const replayed = call(handler, "POST", "/api/session/" + created.json.session_id + "/replay");
  assert.equal(replayed.status, 200);
  assert.equal(replayed.json.ok, true, "replay: " + replayed.text);
  assert.equal(replayed.json.matches_current_state, true);
});

test("API (e1b): un borrador draft no puede iniciar ni avanzar, y un id desconocido o sin Procedure estructurado da procedure_not_found", () => {
  const handler = makeApi();

  // 1) El borrador GT-173 existe como Procedure estructurado draft: la sesión se abre en ready,
  //    pero start_session se rechaza (action_not_accepted) y el estado no avanza.
  const packs = call(handler, "GET", "/api/packs");
  const gt86 = packs.json.packs.find((p: any) => p.pack_id === GT86_ID);
  const draftManifest = gt86.manifest_procedures.find((p: any) => p.id === GT86_DRAFT_PROCEDURE);
  assert.ok(draftManifest !== undefined, "el manifiesto declara el borrador");
  assert.equal(draftManifest.status, "draft");
  assert.equal(draftManifest.executable, false);
  const draftCreated = openSession(handler, GT86_ID, GT86_DRAFT_PROCEDURE);
  assert.equal(draftCreated.status, 201);
  assert.equal(draftCreated.json.state.status, "ready");
  assert.equal(draftCreated.json.state.plan.procedure.id, GT86_DRAFT_PROCEDURE);
  assert.ok(draftCreated.json.state.steps.length > 0);
  assert.equal(draftCreated.json.state.steps.every((s: any) => s.status === "locked"), true);

  const draftStarted = send(handler, draftCreated.json.session_id, { type: "start_session" });
  assert.equal(draftStarted.status, 200);
  assert.equal(draftStarted.json.feedback.outcome, "rejected");
  assert.equal(draftStarted.json.feedback.code, "action_not_accepted");
  assert.equal(draftStarted.json.state.status, "ready");
  assert.equal(draftStarted.json.progress.done, 0);
  assert.equal(draftStarted.json.progress.current_step_id, null);
  assert.equal(draftStarted.json.state.steps.every((s: any) => s.status === "locked"), true);
  assert.equal(draftStarted.json.state.steps.every((s: any) => s.attempts.length === 0), true);
  assert.equal(draftStarted.json.state.events.some((e: any) => e.type === "SessionStarted"), false);
  assert.equal(Object.values(draftStarted.json.state.domainStates).some((v: any) => v === true), false, "el borrador no aplica ningún efecto");

  // Tampoco avanza un paso directamente.
  const draftStep = draftCreated.json.state.plan.procedure.steps[0];
  const draftAttempt = send(handler, draftCreated.json.session_id, actionFor(draftStep));
  assert.equal(draftAttempt.status, 200);
  assert.equal(draftAttempt.json.feedback.outcome, "rejected");
  assert.equal(draftAttempt.json.feedback.code, "action_not_accepted");
  assert.equal(draftAttempt.json.state.status, "ready");
  assert.equal(draftAttempt.json.progress.done, 0);

  // 2) Un id desconocido sigue siendo procedure_not_found (409).
  const unknown = openSession(handler, GT86_ID, "brake.procedimiento_inexistente");
  assert.equal(unknown.status, 409);
  assert.equal(unknown.json.accepted, false);
  assert.equal(unknown.json.rejection.code, "procedure_not_found");
  assert.ok(String(unknown.json.rejection.how_to_fix).length > 0);

  // 3) Una entrada de manifiesto sin Procedure estructurado también da procedure_not_found:
  //    bundle manipulado en memoria sin el Procedure del borrador (el manifiesto lo conserva).
  const entry = tampered((bundle) => {
    bundle.procedures = bundle.procedures.filter((p: any) => p.id !== GT86_DRAFT_PROCEDURE);
    assert.ok(bundle.manifest.procedures.some((p: any) => p.id === GT86_DRAFT_PROCEDURE), "la entrada de manifiesto sigue presente");
  });
  const orphanHandler = makeApi([entry]);
  const orphan = openSession(orphanHandler, GT86_ID, GT86_DRAFT_PROCEDURE);
  assert.equal(orphan.status, 409);
  assert.equal(orphan.json.accepted, false);
  assert.equal(orphan.json.rejection.code, "procedure_not_found");
  assert.ok(String(orphan.json.rejection.how_to_fix).length > 0);
  // El procedimiento ejecutable sigue funcionando con el bundle manipulado.
  assert.equal(openSession(orphanHandler, GT86_ID, GT86_PROCEDURE).status, 201);
});

test("API (e2): un procedimiento no ejecutable no puede iniciar sesión y el estado no avanza", () => {
  const entry = tampered((bundle) => {
    bundle.status = "draft";
    const manifestEntry = manifestEntryById(bundle, GT86_PROCEDURE);
    manifestEntry.executable = false;
    manifestEntry.status = "draft";
    procedureById(bundle, GT86_PROCEDURE).status = "draft";
  });
  const handler = makeApi([entry]);
  const created = openSession(handler);
  assert.equal(created.status, 201);
  assert.equal(created.json.state.status, "ready");

  const started = send(handler, created.json.session_id, { type: "start_session" });
  assert.equal(started.json.feedback.outcome, "rejected");
  assert.equal(started.json.feedback.code, "action_not_accepted");
  assert.equal(started.json.state.status, "ready");
  assert.equal(started.json.progress.done, 0);
  assert.equal(started.json.state.steps.every((s: any) => s.status === "locked"), true);
});

test("API (e3): el modo autor no abre sesión", () => {
  const handler = makeApi();
  const res = openSession(handler, GT86_ID, GT86_PROCEDURE, "author");
  assert.equal(res.status, 409);
  assert.equal(res.json.rejection.code, "mode_not_supported");
});

test("API: abortar la sesión siempre está disponible y no penaliza (S-12)", () => {
  const handler = makeApi();
  const created = openSession(handler);
  send(handler, created.json.session_id, { type: "start_session" });
  const aborted = send(handler, created.json.session_id, { type: "abort_session", reason: "prueba" });
  assert.equal(aborted.json.feedback.outcome, "accepted");
  assert.equal(aborted.json.state.status, "aborted");
  assert.equal(aborted.json.state.abort_reason, "prueba");
  const after = send(handler, created.json.session_id, { type: "start_session" });
  assert.equal(after.json.feedback.code, "session_terminal");
});

test("API: el esquema 2D del GT86 se sirve desde el pack (solo lectura) y se rechazan rutas fuera de assets/", () => {
  const handler = makeApi();
  const ok = call(handler, "GET", "/api/asset?pack_id=" + GT86_ID + "&asset=" + SVG_ASSET);
  assert.equal(ok.status, 200);
  assert.equal(ok.headers["content-type"], "image/svg+xml; charset=utf-8");
  assert.equal(ok.headers["x-gt-asset-sha256"], SVG_SHA256);
  assert.ok(ok.text.includes("data-gt-node=\"oil_drain_plug\""));

  const traversal = call(handler, "GET", "/api/asset?pack_id=" + GT86_ID + "&asset=assets/../../package.json");
  assert.equal(traversal.status, 400);
  const outside = call(handler, "GET", "/api/asset?pack_id=" + GT86_ID + "&asset=pack.yaml");
  assert.equal(outside.status, 400);
  const missing = call(handler, "GET", "/api/asset?pack_id=" + GT86_ID + "&asset=assets/no-existe.svg");
  assert.equal(missing.status, 404);
});

test("API: la UI estática es la vista única de juego y el módulo del visor se sirve sin rutas fuera del directorio público", () => {
  const handler = makeApi();
  const index = call(handler, "GET", "/");
  assert.equal(index.status, 200);
  assert.equal(index.headers["content-type"], "text/html; charset=utf-8");
  assert.ok(index.text.includes("GarageTwin"));
  assert.ok(index.text.includes("id=\"juego\""));
  assert.ok(index.text.includes("id=\"viewer3d\""));
  assert.ok(index.text.includes("id=\"juego-btn-info\""));
  assert.ok(index.text.includes("id=\"juego-btn-tecnico\""));
  assert.ok(index.text.includes("id=\"juego-btn-2d\""));
  assert.ok(index.text.includes("id=\"juego-btn-fiel\""));
  assert.ok(index.text.includes("id=\"juego-pack-select\""));
  assert.ok(index.text.includes('rel="icon"'), "index.html declara favicon (GT-158/P3-03)");
  assert.ok(index.text.includes('href="/icons/gt-mark.svg"'), "favicon local propio, sin recurso externo");
  const favicon = call(handler, "GET", "/icons/gt-mark.svg");
  assert.equal(favicon.status, 200, "el favicon declarado se sirve desde el directorio público");
  assert.equal(favicon.headers["content-type"], "image/svg+xml; charset=utf-8");
  assert.ok(favicon.text.includes("<svg"));
  for (const removed of ["juego-btn-avanzado", "btn-volver-juego", "zona-pasos", "id=\"pack-select\"", "approximations-panel"]) {
    assert.equal(index.text.includes(removed), false, "la pantalla Taller clásica no está en el HTML: " + removed);
  }
  assert.equal(/subaru|brz/i.test(index.text), false, "el HTML visible no nombra el pack oculto");

  const app = call(handler, "GET", "/app.js");
  assert.equal(app.status, 200);
  assert.ok(app.text.includes("function renderJuego("));
  assert.ok(app.text.includes("function juegoActivo("));
  assert.equal(app.text.includes("/viewer/viewer-2d.js"), false, "app.js no carga el visor 2D clásico");
  // GT-168: el aviso legal de no afiliación nombra «Subaru» y «BRZ» de forma nominativa; el pack
  // oculto sigue sin nombrarse fuera de ese aviso ni referenciarse por su id.
  const avisoMarcas = "GarageTwin no está afiliado, patrocinado ni respaldado por Toyota, Subaru ni sus marcas asociadas. Las denominaciones Toyota, GT86, Subaru y BRZ se usan de forma nominativa para identificar el vehículo simulado.";
  assert.ok(app.text.includes(avisoMarcas), "app.js incluye el aviso legal de marcas y no afiliación (GT-168)");
  assert.equal(app.text.includes(BRZ_ID), false, "app.js no referencia el id del pack oculto");
  assert.equal(/subaru|brz/i.test(app.text.replace(avisoMarcas, "")), false, "app.js no nombra el pack oculto fuera del aviso legal de marcas (GT-168)");
  assert.equal(app.text.includes("juego-btn-avanzado"), false);
  assert.equal(app.text.includes("btn-volver-juego"), false);

  const juegoCss = call(handler, "GET", "/juego.css");
  assert.equal(juegoCss.status, 200);
  assert.equal(/subaru|brz/i.test(juegoCss.text), false);
  assert.equal(juegoCss.text.includes("#viewer3d-card"), true, "la escena 3D se ancla dentro de #juego");

  const viewer = call(handler, "GET", "/viewer/viewer-2d.js");
  assert.equal(viewer.status, 200);
  assert.ok(viewer.text.includes("export function createViewer"));

  const traversal = call(handler, "GET", "/../../package.json");
  assert.equal(traversal.status === 400 || traversal.status === 404, true);
  const unknown = call(handler, "GET", "/api/no-existe");
  assert.equal(unknown.status, 404);
  const sessionUnknown = call(handler, "GET", "/api/session/ses-0000-00000000");
  assert.equal(sessionUnknown.status, 404);
});

test("API (f): los cuatro gates auxiliares del paso 2 no se pueden saltar (bundles manipulados)", () => {
  for (const stateId of AUX_GATE_STATES) {
    const entry = tampered((bundle) => {
      const steps = procedureById(bundle, GT86_PROCEDURE).steps;
      const prepare = steps[stepIndex(steps, STEP_PREPARE)];
      prepare.effects = prepare.effects.filter((effect: unknown) => effect !== stateId);
    });
    const handler = makeApi([entry]);
    const created = openSession(handler);
    const steps = created.json.state.plan.procedure.steps;
    const placeIndex = stepIndex(steps, STEP_PLACE);
    const actions = fullSequence(steps).slice(0, placeIndex + 2); // start + paso 1 + paso 2
    const last = runSequence(handler, created.json.session_id, actions);

    assert.equal(last.json.feedback.outcome, "blocked", stateId);
    assert.equal(last.json.feedback.code, "safety_gate_failed", stateId);
    assert.equal(last.json.state.status, "blocked", stateId);
    assert.equal(last.json.state.blocking.kind, "safety", stateId);
    assert.equal(last.json.state.domainStates[stateId], false, stateId);
    assert.equal(last.json.progress.done, placeIndex, stateId);
    assert.equal(last.json.state.steps[placeIndex].status, "active", stateId);

    const after = send(handler, created.json.session_id, actionFor(steps[placeIndex]));
    assert.equal(after.json.feedback.outcome, "rejected", stateId);
    assert.equal(after.json.feedback.code, "session_blocked", stateId);
    assert.equal(after.json.progress.done, placeIndex, stateId);
    assert.equal(after.json.state.domainStates[stateId], false, stateId);
  }
});

test("API (g): los campos desconocidos de action se rechazan y el registro solo guarda el contrato", () => {
  const handler = makeApi();
  const created = openSession(handler);
  const sessionId = created.json.session_id;

  const extra = send(handler, sessionId, { type: "start_session", hacking: true, admin: 1 } as unknown as Action);
  assert.equal(extra.status, 400);
  assert.equal(extra.json.error.code, "bad_request");
  assert.ok(String(extra.json.error.message).includes("hacking"));

  const noType = send(handler, sessionId, { target: "vehicle" } as unknown as Action);
  assert.equal(noType.status, 400);

  const badParameters = send(handler, sessionId, { type: "start_session", parameters: [] } as unknown as Action);
  assert.equal(badParameters.status, 400);

  const unchanged = call(handler, "GET", "/api/session/" + sessionId);
  assert.equal(unchanged.json.state.status, "ready");
  assert.equal(unchanged.json.actions_count, 0);

  const accepted = send(handler, sessionId, { type: "start_session" });
  assert.equal(accepted.json.feedback.outcome, "accepted");
  const log = call(handler, "GET", "/api/session/" + sessionId + "/actions");
  assert.deepEqual(log.json.actions, [{ type: "start_session" }]);
});

test("API: el cuerpo de POST debe ser application/json cuando el servidor informa el content-type", () => {
  const handler = makeApi();
  const body = { pack_id: GT86_ID, procedure_id: GT86_PROCEDURE, mode: "learn" };
  const plain = call(handler, "POST", "/api/session", body, "text/plain");
  assert.equal(plain.status, 415);
  assert.equal(plain.json.error.code, "unsupported_media_type");
  const absent = call(handler, "POST", "/api/session", body, null);
  assert.equal(absent.status, 415);
  const json = call(handler, "POST", "/api/session", body, "application/json; charset=utf-8");
  assert.equal(json.status, 201);
});

test("API: tope de sesiones en memoria y de acciones por sesión, sin afectar al flujo normal", () => {
  const handler = makeApi();
  let firstId = "";
  for (let i = 0; i < MAX_SESSIONS; i += 1) {
    const res = openSession(handler);
    assert.equal(res.status, 201, "sesión " + String(i + 1));
    if (i === 0) firstId = res.json.session_id;
  }
  const overflow = openSession(handler);
  assert.equal(overflow.status, 429);
  assert.equal(overflow.json.error.code, "too_many_sessions");
  assert.ok(String(overflow.json.error.how_to_fix).length > 0);

  const aborted = send(handler, firstId, { type: "abort_session", reason: "prueba de tope" });
  assert.equal(aborted.json.feedback.outcome, "accepted");
  const afterAbort = openSession(handler);
  assert.equal(afterAbort.status, 201, "al terminar una sesión se libera hueco en memoria");
  const list = call(handler, "GET", "/api/packs");
  assert.equal(list.status, 200, "el catálogo sigue disponible con el tope alcanzado");

  const handler2 = makeApi();
  const created = openSession(handler2);
  for (let i = 0; i < MAX_ACTIONS_PER_SESSION; i += 1) {
    const res = send(handler2, created.json.session_id, { type: "skip_step" });
    assert.equal(res.status, 200, "acción " + String(i + 1));
  }
  const over = send(handler2, created.json.session_id, { type: "skip_step" });
  assert.equal(over.status, 429);
  assert.equal(over.json.error.code, "too_many_actions");
  const view = call(handler2, "GET", "/api/session/" + created.json.session_id);
  assert.equal(view.json.actions_count, MAX_ACTIONS_PER_SESSION);
  assert.equal(view.json.state.status, "ready", "las acciones rechazadas no avanzan el estado");
});

test("API: métodos no admitidos sobre rutas conocidas devuelven 405 con Allow y HEAD se sirve como GET", () => {
  const handler = makeApi();
  const del = call(handler, "DELETE", "/api/packs");
  assert.equal(del.status, 405);
  assert.equal(del.headers["allow"], "GET, HEAD");
  const post = call(handler, "POST", "/api/packs", {});
  assert.equal(post.status, 405);
  const headHealth = call(handler, "HEAD", "/api/health");
  assert.equal(headHealth.status, 200);
  const headStatic = call(handler, "HEAD", "/");
  assert.equal(headStatic.status, 200);
  assert.equal(headStatic.headers["content-type"], "text/html; charset=utf-8");
  const postStatic = call(handler, "POST", "/index.html", {});
  assert.equal(postStatic.status, 405);
  assert.equal(postStatic.headers["allow"], "GET, HEAD");
  const unknown = call(handler, "GET", "/api/no-existe");
  assert.equal(unknown.status, 404, "una ruta desconocida sigue devolviendo 404");
});

test("API: isAllowedHostHeader solo admite loopback con el puerto real de escucha", () => {
  assert.equal(isAllowedHostHeader("127.0.0.1:4173", 4173), true);
  assert.equal(isAllowedHostHeader("localhost:4173", 4173), true);
  assert.equal(isAllowedHostHeader("[::1]:4173", 4173), true);
  assert.equal(isAllowedHostHeader("127.0.0.1:4174", 4173), false);
  assert.equal(isAllowedHostHeader("evil.example:4173", 4173), false);
  assert.equal(isAllowedHostHeader("127.0.0.1", 4173), false);
  assert.equal(isAllowedHostHeader("", 4173), false);
  assert.equal(isAllowedHostHeader(undefined, 4173), false);
  assert.equal(isAllowedHostHeader(null, 4173), false);
});

test("API: isAllowedHostHeader admite hosts extra opcionales (GT_ALLOWED_HOSTS) sin ampliar el loopback por defecto", () => {
  const extras = ["tunel.example", "mi-pc.local"];
  assert.equal(isAllowedHostHeader("tunel.example:4173", 4173, extras), true);
  assert.equal(isAllowedHostHeader("TUNEL.EXAMPLE:4173", 4173, extras), true);
  assert.equal(isAllowedHostHeader("mi-pc.local:4173", 4173, extras), true);
  assert.equal(isAllowedHostHeader("tunel.example:4174", 4173, extras), false);
  assert.equal(isAllowedHostHeader("otro.example:4173", 4173, extras), false);
  assert.equal(isAllowedHostHeader("tunel.example", 4173, extras), false);
  assert.equal(isAllowedHostHeader("127.0.0.1:4173", 4173, extras), true);
  assert.equal(isAllowedHostHeader("127.0.0.1:4173", 4173, new Set(["tunel.example"])), true);
  assert.equal(isAllowedHostHeader("tunel.example:4173", 4173, new Set(["tunel.example"])), true);
  assert.equal(isAllowedHostHeader("otro.example:4173", 4173, new Set(["tunel.example"])), false);
  // Sin extras el loopback sigue siendo estricto.
  assert.equal(isAllowedHostHeader("tunel.example:4173", 4173), false);
});

test("API: parseAllowedHosts normaliza y rechaza esquema, ruta, espacios, puerto y comodines", () => {
  const ok = parseAllowedHosts(" Tunel.Example , mi-pc.local,, 10.0.0.5 ");
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.hosts, ["tunel.example", "mi-pc.local", "10.0.0.5"]);
  assert.equal(parseAllowedHosts(undefined).ok, true);
  assert.equal(parseAllowedHosts("  ").hosts.length, 0);
  for (const bad of [
    "https://tunel.example",
    "tunel.example/ruta",
    "tunel.example:4173",
    "tunel mal.example",
    "*.example",
    "[::1]",
    "a@b.example",
    "tunel.example?x=1",
  ]) {
    const parsed = parseAllowedHosts(bad);
    assert.equal(parsed.ok, false, "debe rechazar " + bad);
    assert.ok(parsed.message.length > 0);
  }
  assert.equal(parseAllowedHosts(",").ok, false);
});

test("API: normalizeBindHost admite loopback, comodines e IP locales concretas y rechaza el resto", () => {
  const local = ["192.168.1.50", "fe80::1"];
  const def = normalizeBindHost(undefined, local);
  assert.equal(def.ok, true);
  if (def.ok) {
    assert.equal(def.value.host, "127.0.0.1");
    assert.equal(def.value.loopback, true);
    assert.equal(def.value.displayHost, "127.0.0.1");
  }
  const lh = normalizeBindHost("localhost", local);
  assert.equal(lh.ok, true);
  if (lh.ok) {
    assert.equal(lh.value.host, "127.0.0.1");
    assert.equal(lh.value.loopback, true);
  }
  const v6 = normalizeBindHost("::1", local);
  assert.equal(v6.ok, true);
  if (v6.ok) {
    assert.equal(v6.value.host, "::1");
    assert.equal(v6.value.loopback, true);
    assert.equal(v6.value.displayHost, "[::1]");
  }
  const any = normalizeBindHost("0.0.0.0", local);
  assert.equal(any.ok, true);
  if (any.ok) {
    assert.equal(any.value.loopback, false);
    assert.equal(any.value.unspecified, true);
  }
  const any6 = normalizeBindHost("::", local);
  assert.equal(any6.ok, true);
  if (any6.ok) {
    assert.equal(any6.value.host, "::");
    assert.equal(any6.value.unspecified, true);
  }
  const lan = normalizeBindHost("192.168.1.50", local);
  assert.equal(lan.ok, true);
  if (lan.ok) {
    assert.equal(lan.value.host, "192.168.1.50");
    assert.equal(lan.value.loopback, false);
  }
  assert.equal(normalizeBindHost("evil.example", local).ok, false);
  assert.equal(normalizeBindHost("10.9.9.9", local).ok, false);
  assert.equal(normalizeBindHost("   ", local).ok, false);
  assert.equal(normalizeBindHost("192.168.1.50:4173", local).ok, false);
});

test("API: utilidades de token comparan en tiempo constante y extraen la cookie gt_access", () => {
  const token = "token-de-prueba-1234567890";
  const digest = sha256AccessToken(token);
  assert.equal(digest.length, 64);
  assert.equal(verifyAccessToken(token, token), true);
  assert.equal(verifyAccessToken(token + "x", token), false);
  assert.equal(verifyAccessToken("", token), false);
  assert.equal(verifyAccessToken(null, token), false);
  assert.equal(verifyAccessCookie(digest, token), true);
  assert.equal(verifyAccessCookie(digest.toUpperCase(), token), true);
  assert.equal(verifyAccessCookie(token, token), false, "la cookie no es el token en claro");
  assert.equal(verifyAccessCookie("", token), false);
  assert.equal(cookieValue("a=1; " + ACCESS_COOKIE_NAME + "=" + digest + "; b=2", ACCESS_COOKIE_NAME), digest);
  assert.equal(cookieValue("a=1", ACCESS_COOKIE_NAME), null);
  assert.equal(cookieValue(null, ACCESS_COOKIE_NAME), null);
  assert.equal(collectLocalHostNames({}, "Mi-Equipo").indexOf("mi-equipo") !== -1, true);
  assert.equal(normalizeHostName("[FE80::1%12]"), "fe80::1");
});

// --------------------------------------------------------------------------- aproximaciones (ADR-0014 §5)
// Fixture de prueba sobre una copia en memoria del bundle GT86: no toca el pack ni su pack_hash.

const APPROX_SPEC_ID = "engine.oil.drain_plug_part_number_fixture";
const APPROX_PART_ID = "engine.oil_filler_cap";
const APPROX_ORPHAN_SPEC_ID = "engine.oil.fixture_orphan_part_number";
const APPROX_CAUTION =
  "Aproximación no verificada: usable en simulación con aviso; no usar en el taller real; confirmar con catálogo oficial antes de comprar o instalar.";
const APPROX_BASIS = "Familia de piezas de la generación anterior; no hay catálogo oficial aplicable a la unidad.";
// Aproximaciones de identificación del pack real GT86: 4 de aceite (ADR-0014) + 1 de frenos
// (brakes.front_pad_part_number, GT-173) = 5.
const APPROX_REAL_PARTS = 5;

function withApproximation(): PackEntry {
  return tampered((bundle) => {
    bundle.specs.push({
      id: APPROX_SPEC_ID,
      label: "Número de pieza de la tapa de llenado (aproximación)",
      value: "SU00300311",
      unit: "P/N",
      status: "unverified",
      source_refs: ["S-011"],
      conditions: { applies_to_unit: false },
      approximation: {
        scope: "identification",
        basis: APPROX_BASIS,
        caution: APPROX_CAUTION,
        declared_on: "2026-12-17",
        declared_by: "prueba de la capa de presentación",
      },
    });
    const part = bundle.parts.find((p: any) => p.id === APPROX_PART_ID);
    if (part === undefined) throw new Error("no se encontró la pieza " + APPROX_PART_ID);
    part.spec_refs.push(APPROX_SPEC_ID);
  });
}

test("API (h): una aproximación de catálogo no bloquea la sesión y llega al plan con su cautela", () => {
  const handler = makeApi([withApproximation()]);
  const created = openSession(handler);
  assert.equal(created.status, 201, "una aproximación de catálogo no bloquea la apertura de sesión");
  const steps = created.json.state.plan.procedure.steps;
  const last = runSequence(handler, created.json.session_id, fullSequence(steps));
  assert.equal(last.json.state.status, "completed", "ni bloquea ningún paso");

  const part = last.json.state.plan.parts.find((p: any) => p.id === APPROX_PART_ID);
  assert.ok(part !== undefined);
  assert.equal(part.approximate, true);
  const spec = part.specs.find((s: any) => s.spec_id === APPROX_SPEC_ID);
  assert.ok(spec !== undefined, "la proyección del plan resuelve la spec aproximada");
  assert.equal(spec.approximate, true);
  assert.equal(spec.caution, APPROX_CAUTION);
  assert.equal(spec.status, "unverified");
  assert.equal(spec.value, "SU00300311");
  assert.equal(last.json.state.plan.parts.filter((p: any) => p.approximate === true).length, APPROX_REAL_PARTS + 1);
  assert.equal(last.json.state.plan.consumables.some((c: any) => c.approximate === true), false);
});

test("API (h2): el export marca la aproximación con «Aprox.», su cautela, base, fecha y origen, y la checklist como referencia orientativa", () => {
  const handler = makeApi([withApproximation()]);
  const created = openSession(handler);
  const steps = created.json.state.plan.procedure.steps;
  const actions = fullSequence(steps);
  runSequence(handler, created.json.session_id, actions);

  const md1 = call(handler, "GET", "/api/session/" + created.json.session_id + "/report?format=markdown");
  const md2 = call(handler, "GET", "/api/session/" + created.json.session_id + "/report?format=markdown");
  assert.equal(md1.status, 200);
  assert.equal(md1.text, md2.text, "el export con aproximaciones sigue siendo determinista");
  assert.ok(md1.text.includes("### Aproximaciones de identificación (Aprox.)"));
  assert.ok(md1.text.includes("· Aprox. · unverified"), "la entrada lleva el chip y su estado");
  assert.ok(md1.text.includes(APPROX_CAUTION), "la cautela del pack va en el anexo");
  assert.ok(md1.text.includes("Base (basis): " + APPROX_BASIS));
  assert.ok(md1.text.includes("Declarada el: 2026-12-17 · por: prueba de la capa de presentación"));
  assert.ok(md1.text.includes("Alcance: identification"));
  assert.ok(md1.text.includes("pieza " + BACKTICK + APPROX_PART_ID), "la pieza que la referencia, entre comillas de código");
  assert.ok(md1.text.includes("Fuentes (origen):"));
  assert.ok(md1.text.includes("S-011 · 2020 Subaru BRZ Service Manual"), "el origen sale del catálogo de fuentes");
  assert.ok(md1.text.includes("### Checklist · referencia orientativa de aproximaciones (nunca instrucción de compra)"));
  assert.ok(md1.text.includes("no son una instrucción de compra ni de instalación"));
  assert.ok(md1.text.includes("No usar en el taller real: confirma con el catálogo oficial antes de comprar o instalar."));
  assert.ok(md1.text.includes("Referencia orientativa · Aprox. · pieza " + BACKTICK + APPROX_PART_ID), "la línea de checklist nombra la pieza");
  assert.equal(md1.text.includes("C:/Users/"), false, "sin rutas locales privadas");

  const json1 = call(handler, "GET", "/api/session/" + created.json.session_id + "/report?format=json");
  const json2 = call(handler, "GET", "/api/session/" + created.json.session_id + "/report?format=json");
  assert.equal(json1.status, 200);
  assert.equal(json1.text, json2.text, "el JSON con aproximaciones sigue siendo determinista");
  const doc = JSON.parse(json1.text);
  assert.equal(doc.approximations.length, APPROX_REAL_PARTS + 1);
  const approx = doc.approximations.find((a: any) => a.spec_id === APPROX_SPEC_ID);
  assert.ok(approx !== undefined);
  assert.equal(approx.status, "unverified");
  assert.equal(approx.value_text, "SU00300311 P/N");
  assert.equal(approx.scope, "identification");
  assert.equal(approx.basis, APPROX_BASIS);
  assert.equal(approx.caution, APPROX_CAUTION);
  assert.equal(approx.caution_declared, true);
  assert.equal(approx.declared_on, "2026-12-17");
  assert.equal(approx.declared_by, "prueba de la capa de presentación");
  assert.deepEqual(approx.source_refs, ["S-011"]);
  assert.equal(approx.sources[0].source_id, "S-011");
  assert.equal(approx.referenced_by.length, 1);
  assert.equal(approx.referenced_by[0].kind, "pieza");
  assert.equal(approx.referenced_by[0].item_id, APPROX_PART_ID);

  assert.equal(doc.approximation_checklist_reference.length, APPROX_REAL_PARTS + 1);
  const line = doc.approximation_checklist_reference.find((l: any) => l.item_id === APPROX_PART_ID);
  assert.ok(line !== undefined);
  assert.equal(line.reference_label, "referencia orientativa");
  assert.equal(line.is_purchase_instruction, false, "nunca es una instrucción de compra");
  assert.equal(line.caution, APPROX_CAUTION);
  assert.ok(String(line.note).includes("no es una instrucción de compra ni de instalación"));

  // Dos sesiones distintas con las mismas acciones exportan byte a byte lo mismo.
  const other = openSession(handler, GT86_ID, GT86_PROCEDURE, "learn", actions);
  const md3 = call(handler, "GET", "/api/session/" + other.json.session_id + "/report?format=markdown");
  const json3 = call(handler, "GET", "/api/session/" + other.json.session_id + "/report?format=json");
  assert.equal(md3.text, md1.text, "misma sesión lógica → mismo Markdown byte a byte");
  assert.equal(json3.text, json1.text, "misma sesión lógica → mismo JSON byte a byte");
});

test("API (h3): el pack real GT86 declara sus 5 aproximaciones de identificación en el export", () => {
  const handler = makeApi();
  const created = openSession(handler);
  const steps = created.json.state.plan.procedure.steps;
  runSequence(handler, created.json.session_id, fullSequence(steps));

  const md = call(handler, "GET", "/api/session/" + created.json.session_id + "/report?format=markdown");
  assert.equal(md.status, 200);
  assert.ok(md.text.includes("### Aproximaciones de identificación (Aprox.)"));
  assert.ok(md.text.includes("### Checklist · referencia orientativa de aproximaciones"));
  assert.ok(md.text.includes("No usar en el taller real"));

  const json = call(handler, "GET", "/api/session/" + created.json.session_id + "/report?format=json");
  const doc = JSON.parse(json.text);
  assert.equal(doc.approximations.length, 5);
  assert.equal(doc.approximation_checklist_reference.length, 5);
  assert.equal(doc.approximation_checklist_reference.every((l: any) => l.is_purchase_instruction === false), true);
  assert.equal(doc.spec_traceability.length, 7);
  assert.equal(doc.spec_traceability.every((s: any) => s.status === "verified"), true);
  assert.equal(/^[0-9a-f]{64}$/.test(String(doc.state_digest)), true);

  // Nueva aproximación de identificación de GT-173 (frenos): declarada, con «Aprox.», cautela y
  // solo asociada a la pieza brakes.front_pads; nunca en el rastro de specs verificadas ni en @spec.
  const pad = doc.approximations.find((a: any) => a.spec_id === "brakes.front_pad_part_number");
  assert.ok(pad !== undefined, "brakes.front_pad_part_number declarada en el export");
  assert.equal(pad.status, "unverified");
  assert.equal(pad.scope, "identification");
  assert.equal(pad.caution_declared, true);
  assert.ok(pad.caution.includes("no usar en el taller real"));
  assert.ok(pad.caution.includes("nunca en @spec de par o medición"));
  assert.equal(pad.referenced_by.length, 1);
  assert.equal(pad.referenced_by[0].kind, "pieza");
  assert.equal(pad.referenced_by[0].item_id, "brakes.front_pads");
  assert.ok(md.text.includes(BACKTICK + "brakes.front_pad_part_number" + BACKTICK + " · Aprox. · unverified"), "la entrada Markdown lleva el chip «Aprox.» y su estado");
  assert.ok(md.text.includes("- Cautela: " + pad.caution), "la cautela declarada va en el anexo");
  const padLine = doc.approximation_checklist_reference.find((l: any) => l.spec_id === "brakes.front_pad_part_number");
  assert.ok(padLine !== undefined, "línea de checklist de referencia orientativa para la aproximación de frenos");
  assert.equal(padLine.reference_label, "referencia orientativa");
  assert.equal(padLine.item_id, "brakes.front_pads");
  assert.equal(padLine.is_purchase_instruction, false);
  assert.equal(doc.spec_traceability.some((s: any) => s.spec_id === "brakes.front_pad_part_number"), false, "no entra en el rastro de specs usadas (todas verified)");

  // En el pack real solo la pieza brakes.front_pads referencia la aproximación y ningún paso la usa
  // como @spec (ni de par ni de medición).
  const gt86 = PACKS.find((p) => p.id === GT86_ID);
  assert.ok(gt86 !== undefined && gt86.bundle !== null);
  const referencingParts = gt86.bundle.parts.filter((p: any) => Array.isArray(p.spec_refs) && p.spec_refs.includes("brakes.front_pad_part_number")).map((p: any) => p.id);
  assert.deepEqual(referencingParts, ["brakes.front_pads"]);
  const allStepsJson = JSON.stringify(gt86.bundle.procedures.map((p: any) => p.steps));
  assert.equal(allStepsJson.includes("@spec(brakes.front_pad_part_number)"), false, "ninguna acción usa la aproximación como @spec");
});

test("API (h4): una aproximación del catálogo sin pieza asociada también llega al anexo y a la checklist", () => {
  const entry = tampered((bundle) => {
    bundle.specs.push({
      id: APPROX_ORPHAN_SPEC_ID,
      label: "Número de pieza huérfano (aproximación)",
      value: "SU00300311",
      unit: "P/N",
      status: "unverified",
      source_refs: ["S-011"],
      conditions: { applies_to_unit: false },
      approximation: {
        scope: "identification",
        basis: APPROX_BASIS,
        caution: APPROX_CAUTION,
        declared_on: "2026-12-17",
      },
    });
  });
  const handler = makeApi([entry]);
  const created = openSession(handler);
  assert.equal(created.status, 201);
  assert.equal(created.json.state.plan.parts.some((p: any) => p.approximate === true && p.specs.some((s: any) => s.spec_id === APPROX_ORPHAN_SPEC_ID)), false, "ninguna pieza del plan la referencia");

  const md = call(handler, "GET", "/api/session/" + created.json.session_id + "/report?format=markdown");
  assert.equal(md.status, 200);
  assert.ok(md.text.includes("### Aproximaciones de identificación (Aprox.)"));
  assert.ok(md.text.includes(APPROX_CAUTION));
  assert.ok(md.text.includes("ninguna pieza ni consumible del plan de la sesión"));

  const json = call(handler, "GET", "/api/session/" + created.json.session_id + "/report?format=json");
  const doc = JSON.parse(json.text);
  assert.equal(doc.approximations.length, APPROX_REAL_PARTS + 1);
  const orphan = doc.approximations.find((a: any) => a.spec_id === APPROX_ORPHAN_SPEC_ID);
  assert.ok(orphan !== undefined);
  assert.equal(orphan.referenced_by.length, 0);
  assert.equal(doc.approximation_checklist_reference.length, APPROX_REAL_PARTS + 1);
  const line = doc.approximation_checklist_reference.find((l: any) => l.kind === "sin pieza asociada");
  assert.ok(line !== undefined);
  assert.equal(line.is_purchase_instruction, false);
});

// --------------------------------------------------------------------------- visor 3D y catálogo ampliado (2026-12-17)

const VIEWER3D_BUNDLE = join(ROOT, "packages", "viewer-3d", "demo", "viewer-3d.bundle.js");
const VIEWER3D_CSS = join(ROOT, "packages", "viewer-3d", "src", "viewer-3d.css");
const VIEWER3D_MODEL_DIRS = [
  join(ROOT, "packages", "viewer-3d", "assets", "models", "mpgs"),
  join(ROOT, "biblioteca-privada", "GT86", "modelos-3d", "mpgs-toyota-gt86-ccby"),
];

function makeApiWithViewer3d(): ApiHandler {
  return createApi({
    packs: PACKS,
    publicDir: PUBLIC_DIR,
    viewerModulePath: VIEWER_MODULE,
    viewer3d: { bundlePath: VIEWER3D_BUNDLE, cssPath: VIEWER3D_CSS, modelDirs: VIEWER3D_MODEL_DIRS },
  });
}

test("API: el catálogo añade título, procedimientos estructurados y avisos del compilador (aditivo)", () => {
  const handler = makeApi();
  const catalog = call(handler, "GET", "/api/pack?pack_id=" + GT86_ID);
  assert.equal(catalog.status, 200);
  assert.equal(typeof catalog.json.title, "string");
  assert.ok(Array.isArray(catalog.json.procedures), "procedimientos estructurados en lectura");
  assert.ok(Array.isArray(catalog.json.compile_issues), "avisos del compilador");
  assert.equal(catalog.json.compile_issues.length, 3, "3 avisos E-SPEC-UNVERIFIED de los borradores tras el dictamen de specs de 2026-12-19");
  assert.equal(catalog.json.compile_issues.every((i: any) => i.code === "E-SPEC-UNVERIFIED" && i.severity === "warning"), true, "todos son avisos E-SPEC-UNVERIFIED de specs unverified");
  // Los 3 avisos corresponden a las dos specs no verificadas que referencian los borradores:
  // brakes.pb_adjuster_nut_torque (adjust_pb_left y adjust_pb_right) y wheels.rotation_pattern (rotate_tires).
  const pbIssues = catalog.json.compile_issues.filter((i: any) => String(i.message).includes("'brakes.pb_adjuster_nut_torque'"));
  assert.equal(pbIssues.length, 2, "dos avisos de brakes.pb_adjuster_nut_torque");
  assert.equal(pbIssues.every((i: any) => i.file === "procedures/brake-rear-pads-and-discs.yaml"), true, "ambos en brake-rear-pads-and-discs.yaml");
  assert.ok(pbIssues.some((i: any) => String(i.message).includes("brake.rear_pads_and_discs.adjust_pb_left")), "aviso de adjust_pb_left");
  assert.ok(pbIssues.some((i: any) => String(i.message).includes("brake.rear_pads_and_discs.adjust_pb_right")), "aviso de adjust_pb_right");
  const rotationIssues = catalog.json.compile_issues.filter((i: any) => String(i.message).includes("'wheels.rotation_pattern'"));
  assert.equal(rotationIssues.length, 1, "un aviso de wheels.rotation_pattern");
  assert.equal(rotationIssues[0].file, "procedures/wheels-tire-inspection-and-rotation.yaml");
  assert.ok(String(rotationIssues[0].message).includes("wheels.tire_inspection_and_rotation.rotate_tires"), "aviso de rotate_tires");
  assert.equal(pbIssues.length + rotationIssues.length, catalog.json.compile_issues.length, "los 3 avisos son de esas dos specs");
  const warningSpecs = new Set([...pbIssues, ...rotationIssues].map((i: any) => /\bspec '([^']+)'/.exec(String(i.message))?.[1]));
  assert.deepEqual([...warningSpecs].sort(), ["brakes.pb_adjuster_nut_torque", "wheels.rotation_pattern"]);
  const specStatusById = new Map(catalog.json.specs.map((s: any) => [s.id, s.status]));
  assert.equal(specStatusById.get("brakes.pb_adjuster_nut_torque"), "unverified");
  assert.equal(specStatusById.get("wheels.rotation_pattern"), "unverified");
  const statusCounts = catalog.json.specs.reduce((acc: Record<string, number>, s: any) => { acc[s.status] = (acc[s.status] ?? 0) + 1; return acc; }, {});
  assert.deepEqual(statusCounts, { verified: 95, unverified: 12, quarantine: 1, deprecated: 1 });
  assert.equal(catalog.json.specs.length, 109);
  assert.equal(catalog.json.sources.length, 21);
  assert.equal(catalog.json.procedures.length, 5, "5 procedimientos estructurados: 1 validado y 4 borradores");
  assert.deepEqual(catalog.json.procedures.filter((p: any) => p.status === "validated").map((p: any) => p.id), [GT86_PROCEDURE]);
  assert.equal(catalog.json.procedures.filter((p: any) => p.status === "draft").length, 4);
  assert.equal(catalog.json.manifest.procedures.length, 5);

  const packs = call(handler, "GET", "/api/packs");
  assert.equal(packs.status, 200);
  assert.equal(typeof packs.json.packs[0].title, "string");
  assert.equal(packs.json.packs[0].pack_id, PACKS[0].id);
  assert.equal(packs.json.packs[0].procedures.length, 5);
});

test("API: el visor 3D se sirve desde el paquete del visor y el modelo fiel solo por su ruta", () => {
  const handler = makeApiWithViewer3d();
  const bundle = call(handler, "GET", "/viewer3d/viewer-3d.bundle.js");
  assert.equal(bundle.status, 200);
  assert.ok(String(bundle.headers["content-type"]).includes("text/javascript"));
  assert.ok(bundle.text.includes("GTViewer3D"), "es el bundle del visor 3D");

  const css = call(handler, "GET", "/viewer3d/viewer-3d.css");
  assert.equal(css.status, 200);
  assert.ok(String(css.headers["content-type"]).includes("text/css"));

  assert.equal(call(makeApi(), "GET", "/viewer3d/viewer-3d.bundle.js").status, 404);

  for (const url of [
    "/assets/models/mpgs/../secret.md",
    "/assets/models/mpgs/sub/x.glb",
    "/assets/models/mpgs/modelo.txt",
    "/assets/models/mpgs/",
  ]) {
    assert.equal(call(handler, "GET", url).status, 404, "ruta de modelo no admitida: " + url);
  }

  const attr = call(handler, "GET", "/assets/models/mpgs/ATRIBUCION.md");
  assert.ok(attr.status === 200 || attr.status === 404, "la atribución se sirve o no está disponible");
  if (attr.status === 200) assert.ok(attr.text.includes("CC BY 4.0"), "con la licencia del modelo");
});
