// Gates de seguridad de la vertical del cambio de aceite y filtro del pack REAL toyota-gt86-zn6.
// Cierra la brecha P3-05 de docs/reviews/2026-12-17-auditoria-vertical-gt86-v0-2-y-puntos-soporte-rm2098.md
// («sin prueba automatizada de los gates de la vertical GT86») y se actualiza por la condición CP-04 de
// docs/reviews/2026-12-17-reauditoria-correccion-vertical-gt86-y-spec-soportes.md (SHA-256 6ce951a8…):
// tras la promoción autorizada de lift.support_points.jack_stand_locations_rm2098 a verified, las pruebas
// que afirmaban «unverified» dejarían de ser ciertas y había que adaptarlas sin debilitar el fail-closed.
// Se vuelve a actualizar tras la promoción controlada del pack a validated / executable: true
// (2026-12-17; veredicto separado favorable de QA,
// docs/reviews/2026-12-17-veredicto-separado-validated-gt86.md, SHA-256 b8cf93d3…; condiciones CP-A…CP-G):
// las pruebas que asumían «draft» comprueban ahora el contrato promovido y el recorrido real de la
// sesión, y las garantías fail-closed se conservan con copias hipotéticas en memoria.
//
// Qué usa pack real y qué no:
// - Todo lo que sigue usa el pack REAL compilado desde vehicle-packs/toyota-gt86-zn6 (solo lectura).
//   No se escribe nada dentro del pack: las variantes hipotéticas se construyen en memoria
//   (copias de los YAML para el compilador y copias del bundle para el motor).
// - La prueba (10) usa el fixture SINTÉTICO v0.2 de packages/sim-core/test (namespace example.*):
//   NO es el pack GT86. La prueba (13) cubre el mismo gate del motor con el bundle REAL degradado en
//   memoria; la (4) cubre el rechazo del compilador (sin bundle no hay sesión posible).
// - Sin recuentos frágiles: los pasos se localizan por acción/efecto y los estados por nombre. Única
//   excepción declarada: la prueba (9) comprueba que el procedimiento promovido declara 23 pasos no
//   opcionales y que la sesión los recorre todos hasta session_completed.
//
// Límites declarados (para no confundir cobertura con promesa):
// - Las pruebas (1), (3) y (9) verifican el contrato VIGENTE tras la promoción (pack validated,
//   procedimiento validated y executable: true, spec de puntos de soporte verified). Si el pack en disco
//   volviera a draft o a unverified, fallan por diseño: es la señal que debe saltar, no un falso positivo.
// - Las comprobaciones de texto (freno/palanca y coordenadas) se aplican al campo operativo "value" y,
//   para las dos frases de posición, también a "label". "origin", "conditions" y "reason_not_usable"
//   pueden mencionar legítimamente el freno o la palanca como trazabilidad (CP-02 permite reescribirlos);
//   el barrido de todo el pack es competencia de QA, no de esta prueba.
// - La prueba (4) NO depende del estado en disco: fuerza en la copia en memoria el status de la spec y el
//   blocked_by de la entrada, de modo que el diferencial verified/unverified y el bloqueo por esquema se
//   verifican igual hoy y después de la promoción.
// - Las pruebas (11), (12) y (13) mutan el BUNDLE compilado en memoria (nunca el pack): comprueban el
//   comportamiento del motor ante datos que el compilador ya rechaza o que un pack futuro podría
//   declarar. No sustituyen a la validación del compilador.
//
// Contratos: ADR-0003 (fail-closed), ADR-0012 (v0.2: lower_vehicle, gate de arranque en el suelo),
// ADR-0014 (aproximaciones de identificación), AGENTS.md reglas 1-4 y 7.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { compilePack, compilePackFromFiles, SUPPORT_POINTS_NAMESPACE } from "../packages/pack-compiler/src/index.ts";
import type { CompileResult } from "../packages/pack-compiler/src/index.ts";
import { createNodeAdapter } from "../packages/pack-compiler/src/node-input.ts";
import { applyAction, createSession, isSessionRejection, replay, stateDigest } from "../packages/sim-core/src/index.ts";
import type { Action, ApplyResult, PackBundle, Procedure, SessionState, Step } from "../packages/sim-core/src/index.ts";
import { makeProfile, REF_SUPPORT, stepSecure } from "../packages/sim-core/test/fixtures.ts";
import { makeBundleV02 } from "../packages/sim-core/test/fixtures-v02.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PACK_DIR = join(ROOT, "vehicle-packs", "toyota-gt86-zn6");
const PROCEDURE_ID = "maint.oil_and_filter";
const PROCEDURE_FILE = "procedures/cambio-aceite-y-filtro.yaml";
const VEHICLE_FILE = "vehicle.yaml";
const SUPPORT_SPEC_ID = "lift.support_points.jack_stand_locations_rm2098";
const SUPPORT_REF = "@spec(" + SUPPORT_SPEC_ID + ")";
const PROTECTED = "vehicle.supported_on_jack_stands";
const SUPPORTED_RULE = PROTECTED + " == true";
const GROUND_RULE = PROTECTED + " == false";
// Estados de preparación que el dictamen QA 2026-12-17 §7.7 exige antes de elevar.
const CORE_PREP_STATES = [
  "vehicle.parking_brake_set",
  "vehicle.shift_in_park",
  "vehicle.engine_off",
  "vehicle.level_hard_surface",
  "vehicle.wheel_chocks_placed",
];
// Estados de preparación adicionales que el pack puede declarar (p. ej. vehículo sin carga).
const EXTRA_PREP_STATES = ["vehicle.unloaded"];
// Estados que deben seguir siendo ciertos al arrancar con el vehículo en el suelo.
const START_PREP_STATES = ["vehicle.parking_brake_set", "vehicle.shift_in_park", "vehicle.engine_off"];

interface Compiled {
  readonly result: CompileResult;
  readonly bundle: PackBundle;
}

let cached: Compiled | null = null;

// Compila el pack real una sola vez (solo lectura) y exige que siga siendo válido.
function gt86(): Compiled {
  if (cached !== null) return cached;
  const result = compilePack(createNodeAdapter(PACK_DIR));
  assert.equal(result.report.errors.length, 0, "el pack GT86 debe compilar sin errores: " + JSON.stringify(result.report.errors));
  assert.equal(result.ok, true);
  assert.ok(result.bundle !== null, "el compilador debe producir bundle");
  if (result.bundle === null) throw new Error("sin bundle compilado");
  cached = { result, bundle: result.bundle as unknown as PackBundle };
  return cached;
}

function procedure(): Procedure {
  const found = gt86().bundle.procedures.find((p) => p.id === PROCEDURE_ID);
  assert.ok(found !== undefined, "el bundle debe declarar el Procedure " + PROCEDURE_ID);
  if (found === undefined) throw new Error("sin procedimiento");
  return found;
}

function only<T>(items: ReadonlyArray<T>, what: string): T {
  assert.equal(items.length, 1, "se esperaba exactamente un " + what + " y hay " + String(items.length));
  const first = items[0];
  if (first === undefined) throw new Error("sin " + what);
  return first;
}

function indexOfStep(id: string): number {
  const idx = procedure().steps.findIndex((s) => s.id === id);
  assert.notEqual(idx, -1, "el procedimiento debe declarar el paso " + id);
  return idx;
}

function gateRules(step: Step): string[] {
  const out: string[] = [];
  for (const check of step.checks) if (check.type === "safety_gate") out.push(check.rule);
  return out;
}

function finalGateRules(proc: Procedure): string[] {
  const out: string[] = [];
  for (const check of proc.final_checks) if (check.type === "safety_gate") out.push(check.rule);
  return out;
}

function requiredToolIds(step: Step): string[] {
  const out: string[] = [];
  for (const check of step.checks) if (check.type === "tool_required") out.push(check.tool);
  return out;
}

function effectValues(step: Step): Array<{ state: string; value: boolean }> {
  const out: Array<{ state: string; value: boolean }> = [];
  for (const effect of step.effects) {
    if (typeof effect === "string") out.push({ state: effect, value: true });
    else out.push({ state: effect.state, value: effect.value });
  }
  return out;
}

function requiresStateTrue(step: Step, stateId: string): boolean {
  return step.preconditions.includes(stateId) || gateRules(step).includes(stateId + " == true");
}

function requiresStateFalse(step: Step, stateId: string): boolean {
  return gateRules(step).includes(stateId + " == false");
}

function activationStep(): Step {
  const found = procedure().steps.filter((s) => effectValues(s).some((e) => e.state === PROTECTED && e.value === true));
  return only(found, "paso que activa el estado protegido " + PROTECTED);
}

function loweringStep(): Step {
  const found = procedure().steps.filter((s) => effectValues(s).some((e) => e.state === PROTECTED && e.value === false));
  return only(found, "paso que desactiva el estado protegido " + PROTECTED);
}

// Paso de preparación: el que activa los estados auxiliares de preparación (no el estado protegido).
function preparationStep(): Step {
  const found = procedure().steps.filter((s) => effectValues(s).some((e) => CORE_PREP_STATES.includes(e.state) && e.value === true));
  return only(found, "paso que activa los estados de preparación");
}

// Primer paso de arranque declarado por el procedimiento.
function firstStartEngineStep(): Step {
  const found = procedure().steps.filter((s) => s.action_type === "start_engine");
  assert.ok(found.length >= 1, "el procedimiento debe declarar al menos un arranque");
  const first = found[0];
  if (first === undefined) throw new Error("sin paso de arranque");
  return first;
}

function safetyToolIds(step: Step): string[] {
  const tools = gt86().bundle.tools;
  return requiredToolIds(step).filter((id) => tools.find((t) => t.id === id)?.safety_equipment === true);
}

function sessionFor(bundle: PackBundle): SessionState {
  const created = createSession(bundle, PROCEDURE_ID, "learn", bundle.unit_profile);
  assert.equal(isSessionRejection(created), false, "el bundle declara el Procedure; el bloqueo debe llegar al iniciar la sesión");
  if (isSessionRejection(created)) throw new Error("sesión rechazada: " + created.code);
  return created;
}

function newSession(): SessionState {
  return sessionFor(gt86().bundle);
}

// Copia profunda del bundle compilado para mutaciones hipotéticas (el pack en disco no se toca).
function cloneBundle(bundle: PackBundle): PackBundle {
  return JSON.parse(JSON.stringify(bundle)) as PackBundle;
}

function stepsOf(bundle: PackBundle): Step[] {
  const found = bundle.procedures.find((p) => p.id === PROCEDURE_ID);
  assert.ok(found !== undefined, "la copia debe declarar el Procedure " + PROCEDURE_ID);
  if (found === undefined) throw new Error("sin procedimiento");
  return found.steps as Step[];
}

function mutableProcedure(bundle: PackBundle): { status: string; steps: Step[] } {
  const found = bundle.procedures.find((p) => p.id === PROCEDURE_ID);
  if (found === undefined) throw new Error("sin procedimiento en la copia");
  return found as unknown as { status: string; steps: Step[] };
}

function mutableStep(bundle: PackBundle, stepId: string): Step {
  const found = stepsOf(bundle).find((s) => s.id === stepId);
  if (found === undefined) throw new Error("la copia debe declarar el paso " + stepId);
  return found;
}

// La acción que el paso espera, derivada del propio pack (tipo, target, herramienta y parámetros):
// el motor exige coincidencia exacta con el paso activo y aquí no se inventa ningún valor.
function stepAction(step: Step): Action {
  return { type: step.action_type, target: step.target, tool: step.tool ?? null, parameters: step.parameters ?? {} };
}

function startSessionOn(bundle: PackBundle): { state: SessionState; result: ApplyResult } {
  const result = applyAction(sessionFor(bundle), { type: "start_session" });
  assert.equal(result.feedback.outcome, "accepted", "la sesión debe poder iniciarse: " + result.feedback.message);
  return { state: result.nextState, result };
}

// Ejecuta en orden los pasos anteriores al indicado y devuelve la sesión en ese punto.
function runUntil(bundle: PackBundle, stopBeforeStepId: string): SessionState {
  const steps = stepsOf(bundle);
  const stop = steps.findIndex((s) => s.id === stopBeforeStepId);
  assert.notEqual(stop, -1, "el bundle debe declarar el paso " + stopBeforeStepId);
  let state = startSessionOn(bundle).state;
  for (let i = 0; i < stop; i++) {
    const step = steps[i] as Step;
    const applied = applyAction(state, stepAction(step));
    assert.equal(applied.feedback.outcome, "accepted", "el paso previo " + step.id + " debe aceptarse: " + applied.feedback.message);
    state = applied.nextState;
  }
  return state;
}

// Estado del gate derivado de los DATOS del pack (no de una suposición): si algún día el pack pasa a
// validated / executable: true, las pruebas de sesión cambian de rama en vez de fallar por obsoletas.
interface GateState {
  readonly packStatus: string;
  readonly procedureStatus: string;
  readonly entryStatus: string;
  readonly executable: boolean;
  readonly blockedBy: ReadonlyArray<string>;
  readonly sessionExecutable: boolean;
}

// La proyección del plan de sesión (sim-core) solo expone id/status/executable/risk de la entrada del
// manifiesto; blocked_by se lee del manifiesto del bundle compilado (copia literal de pack.yaml).
interface BundleManifestEntry {
  readonly id: string;
  readonly status: string;
  readonly executable: boolean;
  readonly document?: string;
  readonly blocked_by?: ReadonlyArray<string>;
}

function bundleManifestEntry(): BundleManifestEntry {
  const entries = (gt86().bundle.manifest.procedures ?? []) as ReadonlyArray<BundleManifestEntry>;
  const found = entries.find((entry) => entry.id === PROCEDURE_ID);
  assert.ok(found !== undefined, "el manifiesto del bundle debe declarar la entrada de " + PROCEDURE_ID);
  if (found === undefined) throw new Error("sin entrada de manifiesto en el bundle");
  return found;
}

function gateState(): GateState {
  const created = newSession();
  const entry = created.plan.manifest_entry;
  if (entry === null) throw new Error("sin entrada de manifiesto");
  const manifestEntry = bundleManifestEntry();
  const packStatus = created.plan.pack_status;
  const procedureStatus = created.plan.procedure.status;
  const entryStatus = entry.status;
  const executable = entry.executable;
  return {
    packStatus,
    procedureStatus,
    entryStatus,
    executable,
    blockedBy: manifestEntry.blocked_by ?? [],
    sessionExecutable: packStatus === "validated" && procedureStatus === "validated" && entryStatus === "validated" && executable,
  };
}

// Lectura del pack en memoria (sin escribir en disco) para las copias hipotéticas del compilador.
function readPackFiles(dir: string): Record<string, Uint8Array> {
  const files: Record<string, Uint8Array> = {};
  const walk = (current: string, prefix: string): void => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const rel = prefix === "" ? entry.name : prefix + "/" + entry.name;
      if (entry.isDirectory()) walk(join(current, entry.name), rel);
      else if (entry.isFile()) files[rel] = new Uint8Array(readFileSync(join(current, entry.name)));
    }
  };
  walk(dir, "");
  return files;
}

function decode(bytes: Uint8Array | undefined): string {
  if (bytes === undefined) throw new Error("falta el archivo en la copia en memoria");
  return new TextDecoder("utf-8").decode(bytes);
}

// Modo de la copia hipotética del manifiesto para el blocked_by de la entrada del procedimiento.
type BlockedByMode = "keep" | "empty" | "inject";
const BLOCKED_BY_HYPOTHESIS = "hipotesis-de-prueba: blocked_by no vacio en estado validated";

// Promueve SOLO en memoria el manifiesto: pack validated y entrada del procedimiento validated + executable.
// Es idempotente: si el pack ya está promovido no cambia nada y la copia sigue siendo una hipótesis válida;
// si el pack volviera a draft, lo promueve. El modo decide qué se hace con el blocked_by de esa entrada:
//   - "keep": se deja tal cual.
//   - "empty": se garantiza blocked_by: [] (hipótesis de puerta abierta: aísla el efecto de la spec).
//   - "inject": se declara un blocked_by no vacío (hipótesis de puerta cerrada por el esquema).
// La copia se verifica estructuralmente al final (no con un recuento de cambios). Nunca se escribe en el pack.
function promotePackManifest(yaml: string, mode: BlockedByMode): string {
  const out: string[] = [];
  let inTarget = false;
  let dropping = false;
  let changes = 0;
  let touched = 0;
  for (const raw of yaml.split("\n")) {
    const line = raw ?? "";
    if (dropping) {
      // Elementos y continuaciones de la lista blocked_by (indentación >= 6): se descartan.
      if (/^ {6,}\S/.test(line)) continue;
      dropping = false;
    }
    if (line.startsWith("  - id: ")) {
      inTarget = line.startsWith("  - id: " + PROCEDURE_ID);
      out.push(line);
      continue;
    }
    if (line.startsWith("status: ")) {
      const rest = line.slice("status: ".length);
      const hash = rest.indexOf("#");
      const value = (hash === -1 ? rest : rest.slice(0, hash)).trim();
      const comment = hash === -1 ? "" : rest.slice(hash);
      if (value === "validated") {
        out.push(line);
      } else {
        out.push("status: validated" + (comment === "" ? "" : " " + comment));
        changes += 1;
      }
      continue;
    }
    if (inTarget && line.startsWith("    status: ")) {
      if (line.trim() === "status: validated") {
        out.push(line);
      } else {
        out.push("    status: validated");
        changes += 1;
      }
      continue;
    }
    if (inTarget && line.startsWith("    executable: ")) {
      if (line.trim() === "executable: true") {
        out.push(line);
      } else {
        out.push("    executable: true");
        changes += 1;
      }
      continue;
    }
    if (inTarget && mode !== "keep" && /^ {4}blocked_by:/.test(line)) {
      touched += 1;
      out.push(mode === "empty" ? "    blocked_by: []" : "    blocked_by:");
      if (mode === "inject") out.push("      - \"" + BLOCKED_BY_HYPOTHESIS + "\"");
      dropping = true;
      continue;
    }
    out.push(line);
  }

  // Verificación estructural de la copia hipotética (idempotente: no depende de cuántos cambios hubo).
  const packStatus = out.find((l) => l.startsWith("status: "));
  assert.ok(packStatus !== undefined && packStatus.startsWith("status: validated"), "la copia hipotética debe dejar el pack en validated");
  const entryStart = out.findIndex((l) => l.startsWith("  - id: " + PROCEDURE_ID));
  assert.notEqual(entryStart, -1, "la copia debe conservar la entrada del procedimiento " + PROCEDURE_ID);
  const entry: string[] = [];
  for (let i = entryStart + 1; i < out.length; i++) {
    const line = out[i] ?? "";
    if (line.startsWith("  - id: ") || /^[^\s#-]/.test(line)) break;
    entry.push(line);
  }
  assert.equal(entry.includes("    status: validated"), true, "la entrada del procedimiento debe quedar validated");
  assert.equal(entry.includes("    executable: true"), true, "la entrada del procedimiento debe quedar executable: true");
  if (mode === "keep") {
    assert.equal(touched, 0, "en modo keep la copia no toca blocked_by");
  } else {
    assert.equal(touched, 1, "la copia hipotética debe reescribir exactamente el blocked_by del procedimiento objetivo");
    if (mode === "empty") {
      assert.equal(entry.includes("    blocked_by: []"), true, "la copia debe dejar blocked_by vacío");
    } else {
      assert.equal(entry.includes("    blocked_by:"), true, "la copia debe declarar blocked_by como lista");
      assert.equal(entry.some((l) => l.trim() === "- \"" + BLOCKED_BY_HYPOTHESIS + "\""), true, "la copia debe declarar un elemento en blocked_by");
    }
  }
  return out.join("\n");
}

// Promueve SOLO en memoria el status del Procedure estructurado (línea "status:" de primer nivel).
// Es idempotente: si ya está validated no cambia nada; si está en draft o review lo promueve; cualquier
// otro estado (p. ej. deprecated) no se promueve en silencio: la copia hipotética no se construye.
function promoteProcedure(yaml: string): string {
  const lines = yaml.split("\n");
  let found = 0;
  let changes = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (!line.startsWith("status: ")) continue;
    found += 1;
    const rest = line.slice("status: ".length);
    const hash = rest.indexOf("#");
    const value = (hash === -1 ? rest : rest.slice(0, hash)).trim();
    const comment = hash === -1 ? "" : rest.slice(hash);
    if (value === "validated") continue;
    assert.ok(value === "draft" || value === "review", "la copia hipotética solo promueve un Procedure en draft o review (encontrado: '" + value + "')");
    lines[i] = "status: validated" + (comment === "" ? "" : " " + comment);
    changes += 1;
  }
  assert.equal(found, 1, "el Procedure estructurado debe declarar exactamente una línea status de primer nivel");
  assert.equal(
    lines.filter((l) => (l ?? "").startsWith("status: validated")).length,
    1,
    "la copia hipotética debe dejar el Procedure en validated (cambios aplicados: " + String(changes) + ")",
  );
  return lines.join("\n");
}

// Degrada SOLO en memoria el manifiesto a la forma anterior a la promoción: pack draft y entrada del
// procedimiento draft, no ejecutable y con un blocked_by no vacío. Nunca se escribe en el pack.
function degradePackManifest(yaml: string): string {
  const out: string[] = [];
  let inTarget = false;
  for (const raw of yaml.split("\n")) {
    const line = raw ?? "";
    if (line.startsWith("  - id: ")) {
      inTarget = line.startsWith("  - id: " + PROCEDURE_ID);
      out.push(line);
      continue;
    }
    if (line.startsWith("status: ")) {
      const rest = line.slice("status: ".length);
      const hash = rest.indexOf("#");
      const comment = hash === -1 ? "" : rest.slice(hash);
      out.push("status: draft" + (comment === "" ? "" : " " + comment));
      continue;
    }
    if (inTarget && line.startsWith("    status: ")) {
      out.push("    status: draft");
      continue;
    }
    if (inTarget && line.startsWith("    executable: ")) {
      out.push("    executable: false");
      continue;
    }
    if (inTarget && /^ {4}blocked_by:/.test(line)) {
      out.push("    blocked_by:");
      out.push("      - \"" + BLOCKED_BY_HYPOTHESIS + "\"");
      continue;
    }
    out.push(line);
  }
  return out.join("\n");
}

// Degrada SOLO en memoria el status del Procedure estructurado a draft (línea "status:" de primer nivel).
function degradeProcedure(yaml: string): string {
  const lines = yaml.split("\n");
  let found = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (!line.startsWith("status: ")) continue;
    found += 1;
    const rest = line.slice("status: ".length);
    const hash = rest.indexOf("#");
    const comment = hash === -1 ? "" : rest.slice(hash);
    lines[i] = "status: draft" + (comment === "" ? "" : " " + comment);
  }
  assert.equal(found, 1, "el Procedure estructurado debe declarar exactamente una línea status de primer nivel");
  return lines.join("\n");
}

// Fuerza en memoria el status de la spec de puntos de soporte (solo su propia línea "status:").
// Es idempotente: sirve igual antes y después de la promoción del Archivista, de modo que el
// diferencial verified/unverified de la prueba (4) no depende del estado del pack en disco.
function setSupportSpecStatus(yaml: string, status: "verified" | "unverified"): string {
  const lines = yaml.split("\n");
  const start = lines.findIndex((line) => (line ?? "").trim() === "- id: " + SUPPORT_SPEC_ID);
  assert.notEqual(start, -1, VEHICLE_FILE + " debe declarar la spec " + SUPPORT_SPEC_ID);
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (/^ {2}- id: /.test(line) || /^[^ \t#-]/.test(line)) {
      end = i;
      break;
    }
  }
  let found = 0;
  for (let i = start + 1; i < end; i++) {
    const line = lines[i] ?? "";
    if (/^ {2,}status: /.test(line)) {
      lines[i] = "    status: " + status;
      found += 1;
      break;
    }
  }
  assert.equal(found, 1, "la copia en memoria debe localizar la línea status de la spec de puntos de soporte");
  return lines.join("\n");
}

function issuesForSpec(issues: ReadonlyArray<{ code: string; message: string }>, code: string): ReadonlyArray<{ code: string; message: string }> {
  return issues.filter((issue) => issue.code === code && issue.message.includes(SUPPORT_SPEC_ID));
}

// Archivos de procedimientos NO ejecutables declarados en el manifiesto (status distinto de validated o
// executable distinto de true, p. ej. los borradores draft de la segunda vertical GT-173). El compilador
// emite avisos E-SPEC-UNVERIFIED para sus specs unverified; el procedimiento ejecutable siempre emite error.
function nonExecutableProcedureFiles(bundle: PackBundle): ReadonlySet<string> {
  const entries = (bundle.manifest.procedures ?? []) as ReadonlyArray<BundleManifestEntry>;
  const files = new Set<string>();
  for (const entry of entries) {
    if (entry.status === "validated" && entry.executable === true) continue;
    if (typeof entry.document === "string" && /\.ya?ml$/i.test(entry.document)) files.add(entry.document);
  }
  return files;
}

// Garantiza que ningún aviso E-SPEC-UNVERIFIED pertenece al procedimiento ejecutable y que todos los
// avisos restantes provienen de archivos de procedimientos no ejecutables declarados en el manifiesto.
function assertUnverifiedWarningsOnlyFromNonExecutable(report: CompileResult["report"], bundle: PackBundle, context: string): void {
  const drafts = nonExecutableProcedureFiles(bundle);
  for (const warning of report.warnings) {
    if (warning.code !== "E-SPEC-UNVERIFIED") continue;
    assert.equal(
      warning.file === PROCEDURE_FILE,
      false,
      context + ": el procedimiento ejecutable " + PROCEDURE_ID + " no puede emitir E-SPEC-UNVERIFIED como aviso: " + warning.message,
    );
    assert.equal(
      drafts.has(warning.file),
      true,
      context + ": aviso E-SPEC-UNVERIFIED en un archivo que no es de un procedimiento no ejecutable del manifiesto (" + warning.file + "): " + warning.message,
    );
  }
}

// ---------------------------------------------------------------------------
// 1. Contrato de la sesión tras la promoción: arranca sin activar el estado protegido; y con una copia
//    degradada a draft en memoria, el bloqueo fail-closed sigue intacto.
test("GT86 real (1): tras la promoción, la sesión de maint.oil_and_filter arranca sin activar el estado protegido; con una copia degradada a draft en memoria vuelve a bloquearse", () => {
  const state = gateState();
  const created = newSession();
  assert.equal(created.status, "ready");
  assert.equal(created.domainStates[PROTECTED], false);

  // Contrato vigente tras la promoción controlada (2026-12-17): si el pack volviera a draft, esta
  // prueba falla por diseño: es la señal que debe saltar, no un falso positivo.
  assert.equal(state.packStatus, "validated", "el pack GT86 está promovido a validated; si vuelve a draft, esta prueba debe fallar");
  assert.equal(state.procedureStatus, "validated");
  assert.equal(state.entryStatus, "validated");
  assert.equal(state.executable, true);
  assert.deepEqual(state.blockedBy, [], "un procedimiento validated y ejecutable no puede conservar blocked_by (esquema v0.2)");
  assert.equal(state.sessionExecutable, true);

  const started = applyAction(created, { type: "start_session" });
  assert.equal(started.feedback.outcome, "accepted");
  assert.equal(started.feedback.code, "session_started");
  assert.equal(started.nextState.status, "in_progress");
  assert.equal(started.nextState.domainStates[PROTECTED], false, "iniciar la sesión nunca puede activar el estado protegido");
  assert.equal(started.nextState.events.some((e) => e.type === "EffectsApplied"), false);
  // La spec de puntos de soporte que sostiene la elevación debe estar verified para que la sesión arranque.
  const spec = started.nextState.plan.specs.find((s) => s.id === SUPPORT_SPEC_ID);
  assert.equal(spec?.status, "verified");

  // La garantía de bloqueo no depende del estado en disco: con una copia en memoria degradada a draft
  // (pack, entrada de manifiesto y procedimiento), start_session vuelve a rechazarse.
  const draft = cloneBundle(gt86().bundle);
  (draft as unknown as { status: string }).status = "draft";
  const entries = (draft.manifest.procedures ?? []) as unknown as Array<Record<string, unknown>>;
  const entry = entries.find((e) => e["id"] === PROCEDURE_ID);
  assert.ok(entry !== undefined, "la copia debe conservar la entrada de manifiesto del procedimiento");
  if (entry === undefined) throw new Error("sin entrada de manifiesto en la copia");
  entry["status"] = "draft";
  entry["executable"] = false;
  mutableProcedure(draft).status = "draft";

  const draftSession = sessionFor(draft);
  const rejected = applyAction(draftSession, { type: "start_session" });
  assert.equal(rejected.feedback.outcome, "rejected");
  assert.equal(rejected.feedback.code, "action_not_accepted");
  assert.ok(rejected.feedback.message.includes("no se puede iniciar la sesión"));
  assert.ok(rejected.feedback.message.includes("draft"));
  assert.ok((rejected.feedback.how_to_fix ?? "").length > 0, "el bloqueo debe indicar cómo resolverlo");
  assert.deepEqual(rejected.events.map((e) => e.type), ["ActionRejected"]);
  assert.equal(rejected.nextState.status, "ready");
  assert.equal(rejected.nextState.blocking, null);
  assert.equal(rejected.nextState.domainStates[PROTECTED], false);
  assert.equal(rejected.nextState.steps.every((s) => s.status === "locked"), true);
  assert.equal(rejected.nextState.events.some((e) => e.type === "EffectsApplied"), false);
});

// ---------------------------------------------------------------------------
// 2. Ni por acción directa: la API no tiene puerta trasera para activar el estado protegido.
// ---------------------------------------------------------------------------
test("GT86 real (2): ninguna acción directa sobre la sesión sin iniciar activa ni desactiva el estado protegido", () => {
  const created = newSession();
  const attempts: Action[] = [
    { type: "place_tool", target: "lift.support_points", tool: "tool.jack_stands", parameters: { support_points: SUPPORT_REF } },
    { type: "lower_vehicle", target: "lift.support_points", tool: "tool.jack_stands", parameters: { support_points: SUPPORT_REF } },
    { type: "start_engine", target: "engine.oil_circuit", parameters: {} },
    { type: "verify", target: "lift.support_points", parameters: {} },
    { type: "set_state", target: PROTECTED, parameters: { state: PROTECTED, value: true } },
  ];
  // La sesión está en ready (nunca se inicia): el rechazo no depende del status del pack, así que la
  // garantía se mantiene igual hoy (draft) y si el pack llega a ser ejecutable.
  for (const action of attempts) {
    const result = applyAction(created, action);
    assert.equal(result.feedback.outcome, "rejected", "la acción " + action.type + " debe rechazarse");
    assert.equal(result.feedback.code, "action_not_accepted");
    assert.equal(result.nextState.status, "ready");
    assert.equal(result.nextState.domainStates[PROTECTED], false);
    assert.equal(result.events.some((e) => e.type === "EffectsApplied"), false);
  }

  // El estado protegido se declara como tal, booleano e inicialmente inactivo en el plan de sesión.
  const decl = created.plan.states.find((s) => s.id === PROTECTED);
  assert.ok(decl !== undefined, "el pack debe declarar el estado " + PROTECTED);
  if (decl === undefined) throw new Error("sin declaración del estado protegido");
  assert.equal(decl.type, "boolean");
  assert.equal(decl.protected, true);
  assert.equal(decl.initial, false);
});

// ---------------------------------------------------------------------------
// 3. Contrato de la spec de puntos de soporte tras la promoción autorizada por QA (2026-12-17).
// ---------------------------------------------------------------------------
test("GT86 real (3): la spec de puntos de soporte está verified, con fuente S-020 y aplicabilidad, y mantiene la descripción corregida del gato delantero sin coordenadas ni freno/palanca", () => {
  const { result, bundle } = gt86();
  const spec = bundle.specs.find((s) => s.id === SUPPORT_SPEC_ID);
  assert.ok(spec !== undefined, "el pack debe declarar la spec de puntos de soporte " + SUPPORT_SPEC_ID);
  if (spec === undefined) throw new Error("sin spec de puntos de soporte");

  // Estado y trazabilidad tras la promoción (dictamen favorable con CP-01…CP-06).
  assert.equal(spec.status, "verified", "la spec debe estar promoted a verified; si vuelve a unverified, esta prueba debe fallar");
  assert.equal(spec.approximation, undefined, "es una spec verificada con fuente, no una aproximación ADR-0014");
  assert.ok(spec.source_refs.includes("S-020"), "la spec debe citar la fuente de alcance acotado S-020: " + spec.source_refs.join(", "));
  assert.equal(spec.conditions.applies_to_unit, true, "la spec debe declarar applies_to_unit: true");
  for (const key of ["year", "market", "transmission", "engine"] as const) {
    const value = spec.conditions[key];
    assert.equal(typeof value, "string", "conditions." + key + " debe ser texto");
    assert.ok(String(value).length > 0, "conditions." + key + " no puede quedar vacío");
  }

  // Contenido operativo (campo "value", que es lo que el motor resuelve y el usuario lee como posición).
  const value = String(spec.value);
  assert.ok(value.includes("travesaño delantero"), "la posición delantera debe describirse sobre el travesaño delantero: " + value);
  assert.ok(value.includes("por delante de las ruedas delanteras"), "debe precisar «por delante de las ruedas delanteras»");
  assert.ok(value.includes("delante del eje delantero"), "debe precisar «delante del eje delantero»");
  assert.equal(value.includes("travesaño central"), false, "P1-01 no puede reaparecer: «travesaño central»");
  assert.equal(value.includes("bajo el eje delantero"), false, "P1-01 no puede reaparecer: «bajo el eje delantero»");
  assert.equal(/freno/i.test(value), false, "C-03: la descripción de posiciones no puede mencionar el freno");
  assert.equal(/palanca/i.test(value), false, "C-03: la descripción de posiciones no puede mencionar la palanca");
  assert.equal(
    /\d[\d.,]*\s*(milímetros|milimetros|centímetros|centimetros|metros|mm|cm|m|px)\b/i.test(value),
    false,
    "C-02: la spec no puede declarar distancias ni coordenadas: " + value,
  );
  assert.equal(/coordenadas?\s*[:=]/i.test(value), false, "C-02: la spec no puede declarar coordenadas explícitas");

  // La etiqueta visible tampoco puede reintroducir la posición errónea.
  const label = String(spec.label);
  assert.equal(label.includes("travesaño central"), false, "la etiqueta no puede decir «travesaño central»");
  assert.equal(label.includes("bajo el eje delantero"), false, "la etiqueta no puede decir «bajo el eje delantero»");

  // Tras la promoción el compilador no puede dejar ningún aviso de spec sin verificar de la spec de
  // puntos de soporte. Los borradores no ejecutables del manifiesto (draft / executable: false) pueden
  // emitir avisos E-SPEC-UNVERIFIED de sus propias specs, pero ninguno puede venir del procedimiento
  // ejecutable (en un ejecutable ese código es siempre error).
  assert.equal(issuesForSpec(result.report.warnings, "E-SPEC-UNVERIFIED").length, 0, "no debe quedar ningún aviso E-SPEC-UNVERIFIED de la spec de puntos de soporte");
  assertUnverifiedWarningsOnlyFromNonExecutable(result.report, bundle, "pack real");
  assert.equal(result.report.errors.length, 0);

  // La spec sigue entrando en el plan de sesión porque el procedimiento la referencia.
  const created = newSession();
  const planSpec = created.plan.specs.find((s) => s.id === SUPPORT_SPEC_ID);
  assert.ok(planSpec !== undefined, "el plan de sesión debe incluir la spec de puntos de soporte");
  assert.equal(planSpec?.status, "verified");
});

// ---------------------------------------------------------------------------
// 4. Copias hipotéticas en memoria: con el procedimiento ejecutable, la spec decide.
// ---------------------------------------------------------------------------
test("GT86 real (4): copias hipotéticas en memoria — con el procedimiento validated y executable, la spec de puntos de soporte decide: verified compila y arranca sin activar el estado protegido; degradada a unverified NO compila (E-SPEC-UNVERIFIED) y no existe bundle; con blocked_by no vacío en estado validado la puerta sigue cerrada (E-SCHEMA)", () => {
  const onDisk = gt86().result;
  const files = readPackFiles(PACK_DIR);

  // Control: la copia en memoria sin tocar compila exactamente igual que el pack en disco.
  const faithful = compilePackFromFiles(files);
  assert.equal(faithful.ok, true);
  assert.equal(faithful.report.pack_hash, onDisk.report.pack_hash);
  assert.deepEqual(faithful.files, onDisk.files);

  const vehicleYaml = decode(files[VEHICLE_FILE]);
  const promotedBase: Record<string, Uint8Array | string> = { ...files };
  promotedBase[PROCEDURE_FILE] = promoteProcedure(decode(files[PROCEDURE_FILE]));

  // (a) Puerta abierta en memoria: manifiesto y procedimiento promovidos, blocked_by vaciado y spec
  //     verificada. Debe compilar sin ningún aviso de spec sin verificar.
  const openFiles: Record<string, Uint8Array | string> = {
    ...promotedBase,
    "pack.yaml": promotePackManifest(decode(files["pack.yaml"]), "empty"),
    [VEHICLE_FILE]: setSupportSpecStatus(vehicleYaml, "verified"),
  };
  const open = compilePackFromFiles(openFiles);
  assert.equal(issuesForSpec(open.report.errors, "E-SPEC-UNVERIFIED").length, 0, "con la spec verified no puede haber errores E-SPEC-UNVERIFIED");
  assert.equal(issuesForSpec(open.report.warnings, "E-SPEC-UNVERIFIED").length, 0, "con la spec verified no puede haber avisos E-SPEC-UNVERIFIED");
  assert.equal(open.ok, true, "con la spec verified y blocked_by vaciado el pack compila (sonda QA 2026-12-17 §9): " + JSON.stringify(open.report.errors));
  assert.ok(open.bundle !== null, "la copia promovida debe producir bundle");
  if (open.bundle === null) throw new Error("sin bundle promovido");
  // Los eventuales avisos E-SPEC-UNVERIFIED solo pueden venir de procedimientos no ejecutables del manifiesto.
  assertUnverifiedWarningsOnlyFromNonExecutable(open.report, onDisk.bundle, "copia abierta");

  // Y el motor arranca la sesión sin activar el estado protegido: iniciarla no es elevar.
  const promotedBundle = open.bundle as unknown as PackBundle;
  const created = createSession(promotedBundle, PROCEDURE_ID, "learn", promotedBundle.unit_profile);
  assert.equal(isSessionRejection(created), false, "el bundle promovido declara el Procedure");
  if (isSessionRejection(created)) throw new Error("sesión rechazada: " + created.code);
  const started = applyAction(created, { type: "start_session" });
  assert.equal(started.feedback.outcome, "accepted", "con la spec verified la sesión debe poder iniciarse: " + started.feedback.message);
  assert.equal(started.nextState.domainStates[PROTECTED], false, "iniciar la sesión nunca activa el estado protegido");
  assert.equal(started.nextState.events.some((e) => e.type === "EffectsApplied"), false);

  // (b) Misma copia con la spec degradada a unverified: el compilador debe fallar (regla checkSpecRef,
  //     severidad error cuando el procedimiento es ejecutable) y no debe quedar como simple aviso.
  const degradedFiles: Record<string, Uint8Array | string> = {
    ...promotedBase,
    "pack.yaml": promotePackManifest(decode(files["pack.yaml"]), "empty"),
    [VEHICLE_FILE]: setSupportSpecStatus(vehicleYaml, "unverified"),
  };
  const degraded = compilePackFromFiles(degradedFiles);
  assert.equal(degraded.ok, false, "un procedimiento ejecutable con una spec de puntos de soporte sin verificar no puede compilar");
  assert.equal(degraded.bundle, null, "sin bundle no hay sesión posible: no existe puerta trasera para activar el estado protegido");
  const asErrors = degraded.report.errors.filter((e) => e.code === "E-SPEC-UNVERIFIED" && e.message.includes(SUPPORT_SPEC_ID));
  assert.ok(asErrors.length >= 1, "la spec degradada debe producir al menos un error E-SPEC-UNVERIFIED");
  for (const issue of asErrors) {
    assert.equal(issue.severity, "error");
    assert.equal(issue.file, PROCEDURE_FILE);
  }
  // El procedimiento ejecutable no puede dejar la spec degradada como simple aviso (ya es error arriba).
  // Los avisos E-SPEC-UNVERIFIED que queden deben venir únicamente de procedimientos no ejecutables del
  // manifiesto (borradores que también referencian la spec de puntos de soporte), nunca del ejecutable.
  assertUnverifiedWarningsOnlyFromNonExecutable(degraded.report, onDisk.bundle, "copia degradada");
  const degradedDraftFiles = nonExecutableProcedureFiles(onDisk.bundle);
  const degradedSupportWarnings = issuesForSpec(degraded.report.warnings, "E-SPEC-UNVERIFIED");
  for (const warning of degradedSupportWarnings) {
    assert.notEqual(warning.file, PROCEDURE_FILE, "un procedimiento ejecutable no puede dejar la spec sin verificar como simple aviso");
    assert.equal(degradedDraftFiles.has(warning.file), true, "el aviso de la spec degradada debe venir de un procedimiento no ejecutable del manifiesto: " + warning.file);
  }

  // (c) Con la spec verified pero un blocked_by no vacío en estado validado, la puerta sigue cerrada por
  //     el esquema: la promoción de la spec no habilita por sí sola validated / executable (QA 2026-12-17 §9).
  const blockedFiles: Record<string, Uint8Array | string> = {
    ...promotedBase,
    "pack.yaml": promotePackManifest(decode(files["pack.yaml"]), "inject"),
    [VEHICLE_FILE]: setSupportSpecStatus(vehicleYaml, "verified"),
  };
  const blocked = compilePackFromFiles(blockedFiles);
  assert.equal(blocked.ok, false, "con blocked_by no vacío el manifiesto no puede ser validated/executable");
  assert.ok(
    blocked.report.errors.some((e) => e.code === "E-SCHEMA" && e.path.includes("blocked_by")),
    "el compilador debe señalar blocked_by: " + JSON.stringify(blocked.report.errors),
  );
  assert.equal(issuesForSpec(blocked.report.warnings, "E-SPEC-UNVERIFIED").length, 0, "con la spec verified no puede quedar ningún aviso de spec sin verificar");
  assert.equal(issuesForSpec(blocked.report.errors, "E-SPEC-UNVERIFIED").length, 0);
  assertUnverifiedWarningsOnlyFromNonExecutable(blocked.report, onDisk.bundle, "copia con blocked_by");

  // El pack en disco sigue intacto: ninguna de las copias anteriores escribe nada.
  const after = compilePack(createNodeAdapter(PACK_DIR));
  assert.equal(after.report.pack_hash, onDisk.report.pack_hash);
});

// ---------------------------------------------------------------------------
// 5. Paso de activación: EPI de seguridad, precondiciones y support_points del namespace reservado.
// ---------------------------------------------------------------------------
test("GT86 real (5): el paso que activa el estado protegido exige EPI de seguridad, precondiciones de preparación y support_points del namespace reservado", () => {
  const { bundle } = gt86();
  const step = activationStep();
  assert.equal(step.action_type, "place_tool");
  assert.equal(step.parameters?.["support_points"], SUPPORT_REF);
  assert.match(String(step.parameters?.["support_points"]), SUPPORT_POINTS_NAMESPACE);

  const safetyTools = safetyToolIds(step);
  assert.ok(safetyTools.length >= 1, "el paso debe exigir una herramienta con safety_equipment: true");

  assert.ok(step.preconditions.length > 0, "la activación de un estado protegido exige precondiciones");
  const declared = new Set(bundle.states.map((s) => s.id));
  const required = [...CORE_PREP_STATES, ...EXTRA_PREP_STATES.filter((id) => declared.has(id))];
  for (const stateId of required) {
    assert.equal(declared.has(stateId), true, "el pack debe declarar el estado de preparación " + stateId);
    assert.equal(requiresStateTrue(step, stateId), true, "la activación debe exigir " + stateId + " == true");
  }

  // Ningún estado referenciado por el paso queda sin declarar (bloquearía fail-closed).
  for (const stateId of step.preconditions) assert.equal(declared.has(stateId), true, "precondición no declarada: " + stateId);
  for (const rule of gateRules(step)) {
    const stateId = rule.split(" ")[0] ?? "";
    assert.equal(declared.has(stateId), true, "regla safety_gate sobre estado no declarado: " + rule);
  }

  // Ningún paso declara el estado protegido con la forma de cadena de v0.1.
  for (const s of procedure().steps) {
    for (const effect of s.effects) {
      if (typeof effect === "string") assert.notEqual(effect, PROTECTED, "efecto de cadena sobre el estado protegido en " + s.id);
    }
  }

  // P1-N1 (condición CP-A de la promoción): el paso de preparación activa los estados auxiliares y no
  // puede exigirse a sí mismo los estados que activa (serían inalcanzables): checks vacíos y
  // safety_gate: false. Los estados siguen exigiéndose donde importa (activación y bajada).
  const prep = preparationStep();
  assert.deepEqual(prep.checks, [], "prepare_vehicle no puede declarar checks (P1-N1)");
  assert.equal(prep.safety_gate, false, "prepare_vehicle no puede declarar safety_gate: true (P1-N1)");
  assert.deepEqual(prep.preconditions, [], "prepare_vehicle no puede declarar precondiciones");
  const activated = effectValues(prep).map((e) => e.state);
  assert.ok(activated.length > 0, "el paso de preparación debe activar los estados auxiliares");
  for (const stateId of activated) {
    assert.equal(requiresStateTrue(prep, stateId), false, "el paso de preparación no puede exigir el estado que activa: " + stateId);
    assert.equal(requiresStateFalse(prep, stateId), false, "el paso de preparación no puede exigir el estado que activa: " + stateId);
    assert.equal(requiresStateTrue(step, stateId), true, "la activación sí debe exigir el estado que prepara: " + stateId);
  }
});

// ---------------------------------------------------------------------------
// 6. Pasos bajo el vehículo: exigen el estado protegido y no lo tocan.
// ---------------------------------------------------------------------------
test("GT86 real (6): todos los pasos bajo el vehículo exigen el estado protegido activo y ninguno lo modifica", () => {
  const proc = procedure();
  const activate = activationStep();
  const lower = loweringStep();
  const from = indexOfStep(activate.id);
  const to = indexOfStep(lower.id);
  assert.ok(from < to, "la activación debe ir antes que la bajada");

  const under = proc.steps.slice(from + 1, to);
  assert.ok(under.length >= 1, "debe haber pasos bajo el vehículo entre la activación y la bajada");
  for (const step of under) {
    assert.equal(requiresStateTrue(step, PROTECTED), true, "el paso bajo el vehículo " + step.id + " debe exigir " + SUPPORTED_RULE);
    assert.equal(effectValues(step).some((e) => e.state === PROTECTED), false, "un paso intermedio no puede tocar el estado protegido: " + step.id);
  }

  // Antes de la activación nadie puede exigir el estado protegido (sería inalcanzable).
  for (const step of proc.steps.slice(0, from)) {
    assert.equal(requiresStateTrue(step, PROTECTED), false, "el paso previo " + step.id + " no debe exigir " + SUPPORTED_RULE);
  }
});

// ---------------------------------------------------------------------------
// 7. Bajada: mismos support_points que la activación y único camino de desactivación.
// ---------------------------------------------------------------------------
test("GT86 real (7): la bajada usa los mismos support_points que la activación y es el único paso que desactiva el estado protegido", () => {
  const proc = procedure();
  const activate = activationStep();
  const lower = loweringStep();

  assert.equal(lower.action_type, "lower_vehicle");
  assert.equal(lower.parameters?.["support_points"], activate.parameters?.["support_points"], "la bajada debe usar los mismos support_points que la activación");
  assert.match(String(lower.parameters?.["support_points"]), SUPPORT_POINTS_NAMESPACE);
  assert.equal(lower.preconditions.includes(PROTECTED), true, "la bajada debe exigir el estado protegido como precondición");

  const safetyTools = safetyToolIds(lower);
  assert.ok(safetyTools.length >= 1, "la bajada debe exigir una herramienta con safety_equipment: true");

  for (const stateId of CORE_PREP_STATES) {
    assert.equal(requiresStateTrue(lower, stateId), true, "la bajada debe exigir " + stateId + " == true");
  }

  const touching = proc.steps.filter((s) => effectValues(s).some((e) => e.state === PROTECTED));
  assert.deepEqual(touching.map((s) => s.id).sort(), [activate.id, lower.id].sort(), "solo la activación y la bajada pueden tener efectos sobre el estado protegido");
});

// ---------------------------------------------------------------------------
// 8. Arranque y pasos tras la bajada: vehículo en el suelo.
// ---------------------------------------------------------------------------
test("GT86 real (8): el arranque y todos los pasos posteriores a la bajada exigen el vehículo en el suelo", () => {
  const proc = procedure();
  const lower = loweringStep();
  const starts = proc.steps.filter((s) => s.action_type === "start_engine");
  assert.ok(starts.length >= 1, "el procedimiento debe declarar al menos un arranque");
  for (const step of starts) {
    assert.equal(requiresStateFalse(step, PROTECTED), true, "el arranque " + step.id + " debe exigir " + GROUND_RULE);
    assert.equal(step.preconditions.includes(PROTECTED), false, "un arranque no puede exigir el estado protegido como precondición");
    for (const stateId of START_PREP_STATES) {
      assert.equal(requiresStateTrue(step, stateId), true, "el arranque " + step.id + " debe exigir " + stateId + " == true");
    }
  }

  const after = proc.steps.slice(indexOfStep(lower.id) + 1);
  assert.ok(after.length >= 1, "debe haber pasos después de la bajada");
  for (const step of after) {
    assert.equal(requiresStateFalse(step, PROTECTED), true, "el paso posterior a la bajada " + step.id + " debe exigir " + GROUND_RULE);
    assert.equal(requiresStateTrue(step, PROTECTED), false, "el paso posterior a la bajada " + step.id + " no puede exigir " + SUPPORTED_RULE);
  }

  assert.equal(finalGateRules(proc).includes(GROUND_RULE), true, "las verificaciones finales deben exigir " + GROUND_RULE);
});

// ---------------------------------------------------------------------------
// 9. Recorrido real de la sesión ejecutable y determinismo del replay.
test("GT86 real (9): con el pack promovido, la sesión real recorre los 23 pasos hasta session_completed y el replay es determinista", () => {
  const { bundle, result } = gt86();
  const state = gateState();
  const proc = procedure();

  // La compilación del pack también es determinista.
  const again = compilePack(createNodeAdapter(PACK_DIR));
  assert.equal(again.report.pack_hash, result.report.pack_hash);

  if (!state.sessionExecutable) {
    // Rama derivada del pack (si algún día volviera a draft / no ejecutable): la sesión se crea, ninguna
    // acción de paso se acepta y el abort cierra la sesión.
    const probe: Action[] = [
      { type: "start_session" },
      { type: "place_tool", target: "lift.support_points", tool: "tool.jack_stands", parameters: { support_points: SUPPORT_REF } },
      { type: "lower_vehicle", target: "lift.support_points", tool: "tool.jack_stands", parameters: { support_points: SUPPORT_REF } },
      { type: "start_engine", target: "engine.oil_circuit", parameters: {} },
      { type: "abort_session", reason: "fin de prueba de gates" },
    ];
    const probeRequest = {
      procedure_id: PROCEDURE_ID,
      mode: "learn" as const,
      unit_profile_snapshot: bundle.unit_profile,
      actions: probe,
    };
    const probeFirst = replay(bundle, probeRequest);
    const probeSecond = replay(bundle, probeRequest);
    assert.deepEqual(probeFirst, probeSecond);
    assert.match(probeFirst.digest, /^[0-9a-f]{64}$/);
    assert.equal(probeFirst.ok, true);
    assert.equal(probeFirst.rejection, null);

    const probeFinal = probeFirst.final_state;
    assert.ok(probeFinal !== null, "la sesión se crea y se aborta; no hay estado final nulo");
    if (probeFinal === null) throw new Error("sin estado final");
    assert.equal(probeFinal.status, "aborted");
    assert.equal(probeFinal.domainStates[PROTECTED], false);
    assert.deepEqual(probeFirst.feedback_log.map((f) => f.feedback.outcome), ["rejected", "rejected", "rejected", "rejected", "accepted"]);
    assert.equal(probeFirst.events.some((e) => e.type === "EffectsApplied"), false);
    return;
  }

  // Rama vigente: la promoción fija 23 pasos no opcionales y la sesión debe recorrerlos todos.
  assert.equal(proc.steps.length, 23, "el procedimiento promovido declara 23 pasos");
  for (const step of proc.steps) {
    assert.notEqual(step.optional, true, "ningún paso del procedimiento promovido puede ser opcional: " + step.id);
  }

  const activate = activationStep();
  const lower = loweringStep();
  const from = indexOfStep(activate.id);
  const to = indexOfStep(lower.id);
  assert.ok(from < to, "la activación debe ir antes que la bajada");

  // Recorrido paso a paso con las acciones que el propio pack declara (sin inventar valores).
  const created = newSession();
  const started = applyAction(created, { type: "start_session" });
  assert.equal(started.feedback.outcome, "accepted");
  assert.equal(started.feedback.code, "session_started");
  assert.equal(started.nextState.status, "in_progress");
  assert.equal(started.nextState.domainStates[PROTECTED], false, "iniciar la sesión nunca activa el estado protegido");
  assert.equal(started.nextState.steps[0]?.status, "active");

  const actions: Action[] = [{ type: "start_session" }];
  let current = started.nextState;
  for (let i = 0; i < proc.steps.length; i++) {
    const step = proc.steps[i] as Step;
    const action = stepAction(step);
    actions.push(action);
    const applied = applyAction(current, action);
    assert.equal(applied.feedback.outcome, "accepted", "el paso " + step.id + " debe aceptarse: " + applied.feedback.message);
    const isLast = i === proc.steps.length - 1;
    assert.equal(applied.feedback.code, isLast ? "session_completed" : "step_activated", "código inesperado en " + step.id);
    assert.deepEqual(
      applied.events.map((e) => e.type),
      isLast ? ["EffectsApplied", "StepCompleted", "SessionCompleted"] : ["EffectsApplied", "StepCompleted", "StepActivated"],
      "eventos inesperados en " + step.id,
    );
    current = applied.nextState;
    // El estado protegido solo puede estar activo entre la activación y la bajada (pasos 19-23 en el suelo).
    assert.equal(current.domainStates[PROTECTED], i >= from && i < to, "estado protegido fuera de rango tras " + step.id);
  }

  assert.equal(current.status, "completed");
  assert.equal(current.blocking, null);
  assert.equal(current.steps.length, proc.steps.length);
  assert.equal(current.steps.every((s) => s.status === "done"), true, "todos los pasos deben quedar hechos");
  assert.equal(current.domainStates[PROTECTED], false, "la sesión termina con el vehículo en el suelo");
  assert.equal(current.finalChecks.length, proc.final_checks.length);
  assert.equal(current.finalChecks.every((c) => c.status === "passed"), true, "todas las verificaciones finales deben pasar");
  assert.equal(current.events.some((e) => e.type === "SessionCompleted"), true);
  assert.equal(current.events.filter((e) => e.type === "EffectsApplied").length, proc.steps.length);
  for (const step of [activate, lower]) {
    for (const toolId of safetyToolIds(step)) {
      assert.equal(current.tools_used.includes(toolId), true, "la sesión debe registrar la herramienta de seguridad " + toolId);
    }
  }

  // Replay: mismo pack + misma unidad + mismas acciones => mismo estado, eventos, informe y digest.
  const request = {
    procedure_id: PROCEDURE_ID,
    mode: "learn" as const,
    unit_profile_snapshot: bundle.unit_profile,
    actions,
  };
  const first = replay(bundle, request);
  const second = replay(bundle, request);
  assert.deepEqual(first, second);
  assert.match(first.digest, /^[0-9a-f]{64}$/);
  assert.equal(first.ok, true);
  assert.equal(first.rejection, null);
  const replayed = first.final_state;
  assert.ok(replayed !== null, "el replay debe producir estado final");
  if (replayed === null) throw new Error("sin estado final en el replay");
  assert.equal(replayed.status, "completed");
  assert.equal(stateDigest(replayed), stateDigest(current), "el replay debe reproducir el mismo estado final que el recorrido paso a paso");
  assert.equal(first.feedback_log[first.feedback_log.length - 1]?.feedback.code, "session_completed");
  assert.ok((first.report_markdown ?? "").length > 0, "la sesión completada debe generar informe");

  // Una secuencia distinta produce otro digest: el digest depende de las acciones.
  const shorter = replay(bundle, { ...request, actions: [{ type: "start_session" }] });
  assert.notEqual(shorter.digest, first.digest);
});

// ---------------------------------------------------------------------------
// 10. Fixture SINTÉTICO v0.2 (no es el pack GT86): puente del gate interno del motor.
// ---------------------------------------------------------------------------
test("fixture v0.2 SINTÉTICO (no es el pack GT86): con un procedimiento validated y executable, una spec de support_points unverified bloquea la sesión y el estado protegido nunca se activa", () => {
  const supportSpecId = REF_SUPPORT.slice("@spec(".length, -1);
  const bundle = makeBundleV02();
  const original = bundle.specs.find((s) => s.id === supportSpecId);
  assert.ok(original !== undefined, "el fixture debe declarar la spec de puntos de apoyo " + supportSpecId);

  // Misma sesión con la spec de puntos de apoyo sin verificar (copia en memoria del fixture).
  const unverified = JSON.parse(JSON.stringify(bundle)) as PackBundle;
  const target = unverified.specs.find((s) => s.id === supportSpecId);
  if (target === undefined) throw new Error("falta la spec en la copia");
  (target as unknown as { status: string }).status = "unverified";

  const created = createSession(unverified, "example.support_service", "learn", makeProfile());
  assert.equal(isSessionRejection(created), false);
  if (isSessionRejection(created)) throw new Error("sesión rechazada: " + created.code);
  const started = applyAction(created, { type: "start_session" });
  assert.equal(started.feedback.outcome, "blocked");
  assert.equal(started.feedback.code, "E-SPEC-UNVERIFIED");
  assert.deepEqual(started.events.map((e) => e.type), ["MissingVerifiedSpec"]);
  assert.equal(started.events[0]?.payload["spec_id"], supportSpecId);
  assert.equal(started.nextState.status, "ready");
  assert.equal(started.nextState.domainStates[PROTECTED], false);

  // Contraste: con la spec verified el mismo fixture sí arranca y el estado protegido solo se
  // activa en el paso de activación (la sesión nunca lo asume ni lo interpola).
  const ok = createSession(bundle, "example.support_service", "learn", makeProfile());
  if (isSessionRejection(ok)) throw new Error("sesión rechazada: " + ok.code);
  const startedOk = applyAction(ok, { type: "start_session" });
  assert.equal(startedOk.feedback.outcome, "accepted");
  assert.equal(startedOk.nextState.domainStates[PROTECTED], false);
  const secured = applyAction(startedOk.nextState, stepSecure());
  assert.equal(secured.feedback.outcome, "accepted");
  assert.equal(secured.nextState.domainStates[PROTECTED], true);
});

// ---------------------------------------------------------------------------

// 11. Orden y omisiones: la sesión ejecutable no permite omitir la preparación ni saltar la elevación.
test("GT86 real (11): la sesión ejecutable no permite omitir la preparación ni saltar la elevación (ningún paso es opcional y el orden es secuencial)", () => {
  const { bundle } = gt86();
  const proc = procedure();
  for (const step of proc.steps) {
    assert.notEqual(step.optional, true, "el paso " + step.id + " no puede ser opcional en el procedimiento promovido");
  }

  // (a) Omitir la preparación: ni ejecutando la acción de la elevación ni con skip_step.
  const activate = activationStep();
  const started = startSessionOn(bundle);
  const wrong = applyAction(started.state, stepAction(activate));
  assert.equal(wrong.feedback.outcome, "rejected");
  assert.equal(wrong.feedback.code, "action_not_accepted");
  assert.equal(wrong.nextState.domainStates[PROTECTED], false);
  assert.equal(wrong.events.some((e) => e.type === "EffectsApplied"), false);
  assert.equal(wrong.nextState.steps[0]?.status, "failed");

  const skipped = applyAction(started.state, { type: "skip_step" });
  assert.equal(skipped.feedback.outcome, "rejected");
  assert.equal(skipped.feedback.code, "step_not_optional");
  assert.equal(skipped.nextState.domainStates[PROTECTED], false);
  assert.equal(skipped.events.some((e) => e.type === "EffectsApplied"), false);
  assert.equal(skipped.nextState.steps[0]?.status, "active", "el paso de preparación sigue siendo el paso activo");
  assert.equal(skipped.nextState.steps[1]?.status, "locked", "la sesión no avanza sin completar la preparación");

  // (b) Saltar la elevación: con una copia en memoria sin el paso de activación, el primer paso bajo el
  //     vehículo bloquea fail-closed y el estado protegido nunca se activa.
  const withoutActivation = cloneBundle(bundle);
  const mutatedSteps = mutableProcedure(withoutActivation).steps;
  const activationIdx = mutatedSteps.findIndex((s) => s.id === activate.id);
  assert.notEqual(activationIdx, -1, "la copia debe declarar el paso de activación");
  mutatedSteps.splice(activationIdx, 1);
  const steps = stepsOf(withoutActivation);
  const prep = steps[0] as Step;
  const firstUnder = steps[1] as Step;
  assert.equal(requiresStateTrue(firstUnder, PROTECTED), true, "el paso siguiente debe exigir el estado protegido");

  const prepStarted = startSessionOn(withoutActivation);
  const prepApplied = applyAction(prepStarted.state, stepAction(prep));
  assert.equal(prepApplied.feedback.outcome, "accepted", prepApplied.feedback.message);
  const blocked = applyAction(prepApplied.nextState, stepAction(firstUnder));
  assert.equal(blocked.feedback.outcome, "blocked");
  assert.equal(blocked.feedback.code, "safety_gate_failed");
  assert.equal(blocked.nextState.status, "blocked");
  assert.equal(blocked.nextState.domainStates[PROTECTED], false, "sin el paso de activación el estado protegido nunca se activa");
  assert.equal(blocked.events.some((e) => e.type === "EffectsApplied"), false);
  assert.deepEqual(blocked.events.map((e) => e.type), ["SafetyBlocked"]);

  // Una sesión bloqueada no vuelve a in_progress: cualquier acción siguiente se rechaza.
  const afterBlocked = applyAction(blocked.nextState, stepAction(firstUnder));
  assert.equal(afterBlocked.feedback.outcome, "rejected");
  assert.equal(afterBlocked.feedback.code, "session_blocked");
  assert.equal(afterBlocked.nextState.domainStates[PROTECTED], false);
});

// 12. Mutaciones hipotéticas del bundle: support_points distintos en la bajada, arranque con el estado
//     protegido activo y gate de preparación sobre sus propios estados.
test("GT86 real (12): mutaciones hipotéticas en memoria — support_points distintos en la bajada, arranque con el estado protegido activo y gate de preparación sobre sus propios estados bloquean fail-closed", () => {
  const { bundle } = gt86();
  const lower = loweringStep();

  // (a) La bajada con otros support_points (copia en memoria con una spec hipotética del namespace
  //     reservado): el motor exige que coincidan con los del paso de activación.
  const other = cloneBundle(bundle);
  const otherSpecId = "lift.support_points.jack_stand_locations_hipotetica";
  const specs = other.specs as unknown as Array<Record<string, unknown>>;
  const original = specs.find((s) => s["id"] === SUPPORT_SPEC_ID);
  assert.ok(original !== undefined, "la copia debe declarar la spec de puntos de soporte");
  if (original === undefined) throw new Error("sin spec de puntos de soporte en la copia");
  const hypothetical = JSON.parse(JSON.stringify(original)) as Record<string, unknown>;
  hypothetical["id"] = otherSpecId;
  specs.push(hypothetical);
  const otherLower = mutableStep(other, lower.id);
  (otherLower.parameters as Record<string, number | boolean | string>)["support_points"] = "@spec(" + otherSpecId + ")";

  const beforeLower = runUntil(other, lower.id);
  assert.equal(beforeLower.domainStates[PROTECTED], true, "antes de la bajada el estado protegido debe estar activo");
  const lowered = applyAction(beforeLower, stepAction(otherLower));
  assert.equal(lowered.feedback.outcome, "blocked");
  assert.equal(lowered.feedback.code, "E-SAFETY-GATE");
  assert.ok(lowered.feedback.message.includes("support_points coincidente con el paso de activación"), lowered.feedback.message);
  assert.equal(lowered.nextState.status, "blocked");
  assert.equal(lowered.nextState.domainStates[PROTECTED], true, "una bajada bloqueada no puede desactivar el estado protegido");
  assert.equal(lowered.events.some((e) => e.type === "EffectsApplied"), false);
  assert.deepEqual(lowered.events.map((e) => e.type), ["SafetyBlocked"]);

  // (b) Si la bajada no desactivara el estado protegido, el arranque está prohibido por el propio motor
  //     (ADR-0012) y el estado protegido sigue activo.
  const noLower = cloneBundle(bundle);
  const startStep = firstStartEngineStep();
  (mutableStep(noLower, lower.id) as unknown as { effects: unknown[] }).effects = [];
  const beforeStart = runUntil(noLower, startStep.id);
  assert.equal(beforeStart.domainStates[PROTECTED], true, "sin desactivación el estado protegido sigue activo");
  const startedEngine = applyAction(beforeStart, stepAction(mutableStep(noLower, startStep.id)));
  assert.equal(startedEngine.feedback.outcome, "blocked");
  assert.equal(startedEngine.feedback.code, "E-SAFETY-GATE");
  assert.ok(startedEngine.feedback.message.includes("prohibido ejecutar start_engine con el estado protegido"), startedEngine.feedback.message);
  assert.equal(startedEngine.nextState.status, "blocked");
  assert.equal(startedEngine.nextState.domainStates[PROTECTED], true, "arrancar con el vehículo sobre soportes no puede desactivar el estado protegido");
  assert.equal(startedEngine.events.some((e) => e.type === "EffectsApplied"), false);

  // (c) Si la preparación volviera a exigir un estado que ella misma activa (regresión de P1-N1), el
  //     paso sería inalcanzable y la sesión bloquearía fail-closed sin aplicar ningún efecto.
  const selfGate = cloneBundle(bundle);
  const prep = mutableStep(selfGate, preparationStep().id);
  (prep as unknown as { checks: unknown[] }).checks = [{ type: "safety_gate", rule: "vehicle.parking_brake_set == true" }];
  const prepStarted = startSessionOn(selfGate);
  const appliedPrep = applyAction(prepStarted.state, stepAction(prep));
  assert.equal(appliedPrep.feedback.outcome, "blocked");
  assert.equal(appliedPrep.feedback.code, "safety_gate_failed");
  assert.equal(appliedPrep.nextState.status, "blocked");
  assert.equal(appliedPrep.nextState.domainStates["vehicle.parking_brake_set"], false, "un paso bloqueado no aplica sus efectos");
  assert.equal(appliedPrep.nextState.domainStates[PROTECTED], false);
  assert.equal(appliedPrep.events.some((e) => e.type === "EffectsApplied"), false);
  assert.deepEqual(appliedPrep.events.map((e) => e.type), ["SafetyBlocked"]);
});

// 13. Gate del motor con el bundle REAL degradado en memoria (la spec de puntos de soporte sin verificar).
test("GT86 real (13): con el bundle real degradado en memoria (spec de puntos de soporte unverified), la sesión no arranca (E-SPEC-UNVERIFIED) y el estado protegido nunca se activa", () => {
  const { bundle } = gt86();
  const degraded = cloneBundle(bundle);
  const spec = degraded.specs.find((s) => s.id === SUPPORT_SPEC_ID);
  assert.ok(spec !== undefined, "la copia debe declarar la spec de puntos de soporte");
  if (spec === undefined) throw new Error("sin spec de puntos de soporte en la copia");
  (spec as unknown as { status: string }).status = "unverified";

  const created = sessionFor(degraded);
  const started = applyAction(created, { type: "start_session" });
  assert.equal(started.feedback.outcome, "blocked");
  assert.equal(started.feedback.code, "E-SPEC-UNVERIFIED");
  assert.deepEqual(started.events.map((e) => e.type), ["MissingVerifiedSpec"]);
  assert.equal(started.events[0]?.payload["spec_id"], SUPPORT_SPEC_ID);
  assert.equal(started.nextState.status, "ready");
  assert.equal(started.nextState.domainStates[PROTECTED], false);
  assert.equal(started.nextState.steps.every((s) => s.status === "locked"), true);

  // Y la elevación tampoco se puede ejecutar: la acción directa sobre la sesión sin iniciar se rechaza.
  const direct = applyAction(created, stepAction(activationStep()));
  assert.equal(direct.feedback.outcome, "rejected");
  assert.equal(direct.feedback.code, "action_not_accepted");
  assert.equal(direct.nextState.domainStates[PROTECTED], false);
  assert.equal(direct.events.some((e) => e.type === "EffectsApplied"), false);
});

// ---------------------------------------------------------------------------

// 14. Robustez de los helpers de promoción en memoria: también funcionan con el pack degradado a draft
//     (round-trip), son idempotentes y no promueven en silencio un Procedure deprecated.
test("GT86 real (14): los helpers de promoción en memoria funcionan con el pack degradado a draft, son idempotentes y no promueven en silencio un Procedure deprecated", () => {
  const files = readPackFiles(PACK_DIR);
  const packYaml = decode(files["pack.yaml"]);
  const procedureYaml = decode(files[PROCEDURE_FILE]);

  // Degradación en memoria (la forma que tenía el pack antes de la promoción) y promoción con los
  // mismos helpers que usa la prueba (4): la copia debe volver a compilar como procedimiento ejecutable.
  const degradedManifest = degradePackManifest(packYaml);
  const degradedProcedure = degradeProcedure(procedureYaml);
  const promotedFiles: Record<string, Uint8Array | string> = {
    ...files,
    "pack.yaml": promotePackManifest(degradedManifest, "empty"),
    [PROCEDURE_FILE]: promoteProcedure(degradedProcedure),
  };
  const promoted = compilePackFromFiles(promotedFiles);
  assert.equal(promoted.ok, true, "la copia degradada y vuelta a promover debe compilar: " + JSON.stringify(promoted.report.errors));
  assert.ok(promoted.bundle !== null, "la copia promovida debe producir bundle");
  if (promoted.bundle === null) throw new Error("sin bundle promovido");
  const promotedBundle = promoted.bundle as unknown as PackBundle;
  assert.equal(promotedBundle.status, "validated");
  const entries = (promotedBundle.manifest.procedures ?? []) as ReadonlyArray<BundleManifestEntry>;
  const entry = entries.find((e) => e.id === PROCEDURE_ID);
  assert.ok(entry !== undefined, "la copia promovida debe conservar la entrada del procedimiento");
  assert.equal(entry?.status, "validated");
  assert.equal(entry?.executable, true);
  assert.deepEqual(entry?.blocked_by ?? [], [], "la copia promovida debe dejar blocked_by vacío");
  assert.equal(issuesForSpec(promoted.report.warnings, "E-SPEC-UNVERIFIED").length, 0);
  assertUnverifiedWarningsOnlyFromNonExecutable(promoted.report, promotedBundle, "copia degradada y promovida");
  assert.equal(promoted.report.errors.length, 0);

  // Idempotencia: promover dos veces es igual que promover una.
  assert.equal(promotePackManifest(degradedManifest, "empty"), promotePackManifest(promotePackManifest(degradedManifest, "empty"), "empty"));
  assert.equal(promoteProcedure(degradedProcedure), promoteProcedure(promoteProcedure(degradedProcedure)));

  // Un Procedure deprecated no se promueve en silencio: la copia hipotética no se construye.
  const deprecated = procedureYaml.replace(/^status: .*$/m, "status: deprecated");
  assert.throws(() => promoteProcedure(deprecated), /draft o review/);

  // El pack en disco sigue intacto.
  const after = compilePack(createNodeAdapter(PACK_DIR));
  assert.equal(after.report.pack_hash, gt86().result.report.pack_hash);
});
