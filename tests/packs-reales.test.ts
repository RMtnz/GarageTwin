// Pruebas con los Vehicle Packs reales del workspace: compilan sin errores de forma
// determinista, el CLI responde y el núcleo rechaza lo que el pack no declara.
// Sin aserciones frágiles sobre recuentos, textos o listas de specs de los packs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { compilePack } from "../packages/pack-compiler/src/index.ts";
import { createNodeAdapter } from "../packages/pack-compiler/src/node-input.ts";
import { createSession, isSessionRejection, renderReport, replay, sanitizeUnitProfileSnapshot } from "../packages/sim-core/src/index.ts";
import type { PackBundle, Procedure, SessionState } from "../packages/sim-core/src/index.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(ROOT, "packages", "pack-compiler", "src", "cli.ts");
const REAL_PACKS = ["vehicle-packs/subaru-brz-zc6-2020", "vehicle-packs/toyota-gt86-zn6"];
const UNKNOWN_PROCEDURE = "procedimiento.inexistente.de.prueba";

for (const rel of REAL_PACKS) {
  const packDir = join(ROOT, ...rel.split("/"));

  test("pack real compila válido y determinista: " + rel, () => {
    assert.equal(existsSync(packDir), true, "no existe el pack " + rel);
    const first = compilePack(createNodeAdapter(packDir));
    assert.equal(first.report.errors.length, 0, "errores de compilación: " + JSON.stringify(first.report.errors));
    assert.equal(first.ok, true);
    assert.ok(first.bundle !== null);
    if (first.bundle === null) return;

    assert.equal(first.report.pack_id, first.bundle.id);
    assert.equal(first.report.pack_status, first.bundle.status);
    assert.match(first.bundle.pack_hash, /^[0-9a-f]{64}$/);
    assert.equal(first.report.pack_hash, first.bundle.pack_hash);
    assert.equal(first.files["pack.hash"], first.bundle.pack_hash + "\n");
    assert.deepEqual(Object.keys(first.files).sort(), [
      "assets.manifest.json",
      "compile.report.json",
      "pack.bundle.json",
      "pack.hash",
      "search.index.json",
    ]);

    // Aviso persistente: o declarado con texto del README, o declarado como ausente; nunca inventado.
    const notice = first.bundle.persistent_notice;
    if (notice.declared) {
      assert.equal(typeof notice.text, "string");
      assert.ok((notice.text ?? "").trim().length > 0);
      assert.ok(notice.paragraphs.length > 0);
      assert.equal(notice.source, "README.md");
    } else {
      assert.equal(notice.text, null);
      assert.deepEqual(notice.paragraphs, []);
      assert.equal(notice.source, null);
    }

    // Misma entrada => mismos artefactos y mismo hash.
    const second = compilePack(createNodeAdapter(packDir));
    assert.equal(second.bundle?.pack_hash, first.bundle.pack_hash);
    assert.deepEqual(second.files, first.files);
    assert.deepEqual(second.report, first.report);

    // El pack.bundle.json es JSON canónico reparseable e idéntico al bundle en memoria.
    const parsed = JSON.parse(first.files["pack.bundle.json"] ?? "null");
    assert.deepEqual(parsed, JSON.parse(JSON.stringify(first.bundle)));
    assert.equal(
      typeof parsed.pack_hash === "string" && parsed.pack_hash === first.bundle.pack_hash,
      true,
    );
  });

  test("pack real en CLI: sale con 0, informe legible y --json parseable: " + rel, () => {
    const human = spawnSync(process.execPath, [CLI, packDir], { cwd: ROOT, encoding: "utf8", timeout: 60000 });
    assert.equal(human.error, undefined);
    assert.equal(human.status, 0, "stderr: " + human.stderr);
    assert.ok(human.stdout.includes("Resultado: VÁLIDO"));
    assert.ok(human.stdout.includes("errores=0"));
    assert.ok(human.stdout.includes("pack_hash: "));

    const json = spawnSync(process.execPath, [CLI, packDir, "--json"], { cwd: ROOT, encoding: "utf8", timeout: 60000 });
    assert.equal(json.error, undefined);
    assert.equal(json.status, 0, "stderr: " + json.stderr);
    const report = JSON.parse(json.stdout) as Record<string, unknown>;
    assert.equal(report["ok"], true);
    assert.deepEqual(report["errors"], []);
    assert.match(String(report["pack_hash"]), /^[0-9a-f]{64}$/);
    assert.equal(report["pack_id"], (compilePack(createNodeAdapter(packDir)).bundle?.id ?? null));
  });

  test("pack real: el núcleo no inventa procedimientos ni sesiones que el pack no declara: " + rel, () => {
    const compiled = compilePack(createNodeAdapter(packDir));
    assert.ok(compiled.bundle !== null);
    if (compiled.bundle === null) return;
    const bundle = compiled.bundle as unknown as PackBundle;

    const created = createSession(bundle, UNKNOWN_PROCEDURE, "learn", compiled.bundle.unit_profile);
    assert.equal(isSessionRejection(created), true);
    if (!isSessionRejection(created)) return;
    assert.equal(created.accepted, false);
    assert.equal(created.code, "procedure_not_found");
    assert.ok(created.detail.includes(UNKNOWN_PROCEDURE));
    assert.ok(created.how_to_fix.length > 0);

    const r = replay(bundle, {
      procedure_id: UNKNOWN_PROCEDURE,
      mode: "learn",
      unit_profile_snapshot: compiled.bundle.unit_profile,
      actions: [{ type: "start_session" }],
    });
    assert.equal(r.ok, false);
    assert.equal(r.rejection?.code, "procedure_not_found");
    assert.equal(r.final_state, null);
    assert.equal(r.report_markdown, null);
    assert.deepEqual(r.events, []);
    assert.deepEqual(r.feedback_log, []);
    assert.match(r.digest, /^[0-9a-f]{64}$/);
  });
}

// ---------------------------------------------------------------------------
// Pack real BRZ 2020 (modelo de trabajo inicial, ADR-0008): el aviso persistente
// íntegro debe estar en el bundle compilado y en el informe generado por sim-core.
// ---------------------------------------------------------------------------
const BRZ_DIR = join(ROOT, "vehicle-packs", "subaru-brz-zc6-2020");
const BRZ_PACK_ID = "subaru-brz-zc6-2020";
const BRZ_NOTICE =
  "Modelo de trabajo inicial Subaru BRZ 2020 (ZC6, EE. UU., 6AT/FA20). No es tu Toyota GT86 2019 ni sustituye al manual de tu coche. Paquete de formación/desarrollo fail-closed: no se declara equivalencia técnica ni aplicabilidad a la unidad real. Uso interno/local; R-1 no es una licencia; sin autorización de comercialización ni redistribución.";
// Forma antigua del aviso (ADR-0007): no debe quedar ni en el bundle, ni en el
// artefacto pack.bundle.json, ni en el bloque del informe.
const BRZ_OLD_NOTICE = "Modelo de referencia provisional Subaru BRZ 2020";

// Normaliza solo espacios y saltos de línea; no se tolera ninguna otra diferencia.
function normalizeWs(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function assertNoOldNotice(normalized: string, where: string): void {
  assert.equal(
    normalized.toLowerCase().includes(normalizeWs(BRZ_OLD_NOTICE).toLowerCase()),
    false,
    where + " conserva el literal antiguo del aviso; texto: " + normalized.slice(0, 500),
  );
}

test("pack real BRZ: el bundle declara el aviso persistente íntegro desde README.md", () => {
  const compiled = compilePack(createNodeAdapter(BRZ_DIR));
  assert.equal(compiled.report.errors.length, 0, "errores: " + JSON.stringify(compiled.report.errors));
  assert.ok(compiled.bundle !== null);
  if (compiled.bundle === null) return;
  assert.equal(compiled.bundle.id, BRZ_PACK_ID);
  const notice = compiled.bundle.persistent_notice;
  assert.equal(notice.declared, true, "el pack BRZ debe declarar aviso persistente");
  assert.equal(notice.source, "README.md");
  assert.ok(notice.paragraphs.length > 0);
  const normalized = normalizeWs(notice.text ?? "");
  assert.equal(
    normalized,
    normalizeWs(BRZ_NOTICE),
    "el aviso del bundle no coincide exactamente con el literal contractual; texto: " + normalized.slice(0, 500),
  );
  assertNoOldNotice(normalized, "el aviso del bundle");
  // El artefacto pack.bundle.json publicado lleva el mismo aviso que el bundle en memoria.
  const artifact = JSON.parse(compiled.files["pack.bundle.json"] ?? "null") as {
    persistent_notice?: { declared?: boolean; source?: string | null; text?: string | null };
  };
  assert.equal(artifact.persistent_notice?.declared, true);
  assert.equal(artifact.persistent_notice?.source, "README.md");
  const artifactNormalized = normalizeWs(artifact.persistent_notice?.text ?? "");
  assert.equal(
    artifactNormalized,
    normalizeWs(BRZ_NOTICE),
    "pack.bundle.json no lleva exactamente el literal contractual; texto: " + artifactNormalized.slice(0, 500),
  );
  assertNoOldNotice(artifactNormalized, "pack.bundle.json");
});

test("pack real BRZ: el informe de sim-core para su pack_id incluye el aviso persistente íntegro", () => {
  const compiled = compilePack(createNodeAdapter(BRZ_DIR));
  assert.equal(compiled.report.errors.length, 0, "errores: " + JSON.stringify(compiled.report.errors));
  assert.ok(compiled.bundle !== null);
  if (compiled.bundle === null) return;
  const bundle = compiled.bundle as unknown as PackBundle;

  // Estado mínimo de SOLO informe construido desde el bundle real: el pack no
  // declara Procedure estructurado y no se simula ninguna sesión ni se inventa
  // un procedimiento del pack. Si el bundle declara algún Procedure, se usa tal cual.
  const placeholderProcedure: Procedure = {
    id: "(sin-procedimiento-estructurado)",
    title: "Informe de pack sin procedimiento estructurado",
    system: "(ninguno)",
    risk: "low",
    status: "draft",
    steps: [],
    prerequisites: [],
    tools: [],
    parts: [],
    consumables: [],
    final_checks: [],
  };
  const firstProcedure = bundle.procedures.length > 0 ? bundle.procedures[0] : undefined;
  const procedure: Procedure = firstProcedure !== undefined ? firstProcedure : placeholderProcedure;
  const steps = procedure.steps.map((step) => ({ id: step.id, status: "locked" as const, attempts: [] }));
  const domainStates: Record<string, boolean> = {};
  for (const decl of bundle.states) domainStates[decl.id] = decl.initial === true;
  const state: SessionState = {
    session: {
      procedure_id: procedure.id,
      pack_id: bundle.id,
      pack_version: bundle.version,
      pack_hash: bundle.pack_hash,
      schema_version: bundle.schema_version,
      mode: "learn",
    },
    plan: {
      procedure,
      manifest_entry: null,
      specs: bundle.specs,
      tools: bundle.tools,
      states: bundle.states,
      persistent_notice: bundle.persistent_notice,
      pack_status: bundle.status,
      visual_3d_optional: true,
    },
    unit_profile_snapshot: sanitizeUnitProfileSnapshot(bundle.unit_profile),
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
  const report = renderReport(state);
  assert.equal(report.notice_included, true);
  assert.equal(report.persistent_notice.declared, true);
  assert.equal(report.persistent_notice.source, "README.md");
  assert.ok(report.markdown.includes("- Pack: " + BRZ_PACK_ID + " · versión " + bundle.version + " · esquema " + bundle.schema_version));

  // Bloque de cita del aviso tal como sale en el informe: se le quita el prefijo
  // '> ' y se normaliza solo el espaciado; debe ser exactamente el aviso contractual.
  const lines = report.markdown.split(/\r?\n/);
  const start = lines.findIndex((line) => line.startsWith("> **Aviso persistente del pack**"));
  assert.notEqual(start, -1, "el informe no incluye el encabezado del aviso persistente");
  assert.ok((lines[start] ?? "").includes("(README.md)"));
  const sessionSection = lines.findIndex((line) => line === "## Sesión");
  assert.ok(sessionSection !== -1 && start < sessionSection, "el aviso debe aparecer antes de la sección Sesión");
  const block: string[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (!line.startsWith(">")) break;
    block.push(line.replace(/^>\s?/, ""));
  }
  const blockText = normalizeWs(block.join(" "));
  assert.equal(
    blockText,
    normalizeWs(BRZ_NOTICE),
    "el informe no contiene exactamente el aviso contractual; bloque: " + blockText.slice(0, 500),
  );
  assertNoOldNotice(blockText, "el bloque del aviso del informe");
});
