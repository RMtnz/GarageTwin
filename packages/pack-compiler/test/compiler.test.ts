// Pruebas del compilador: fixture válido, bundle determinista, artefactos y aviso persistente.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  compilePack,
  compilePackFromFiles,
  extractPersistentNotice,
  canonicalJson,
  canonicalPrettyJson,
  sha256Hex,
  sha256HexFromBytes,
  utf8Encode,
} from "../src/index.ts";
import { createNodeAdapter } from "../src/node-input.ts";
import {
  FIXTURE_DIR,
  FIXTURE_FILES,
  loadFixtureFiles,
  replaceOnce,
  withoutFile,
} from "./helpers.ts";

const NOTICE = "Aviso persistente de ejemplo: contenido sintético solo para pruebas del compilador y del motor; no usar como guía de taller real.";

test("el pack de ejemplo compila sin errores ni avisos y con los recuentos esperados", () => {
  const result = compilePack(createNodeAdapter(FIXTURE_DIR));
  assert.equal(result.ok, true);
  assert.deepEqual(result.issues, []);
  assert.ok(result.bundle !== null);
  assert.equal(result.report.ok, true);
  assert.equal(result.report.schema_version, "0.1");
  assert.equal(result.report.pack_id, "example-demo");
  assert.equal(result.report.pack_version, "0.1.0");
  assert.equal(result.report.pack_status, "validated");
  assert.equal(result.report.visual3d_active, false);
  assert.deepEqual(result.report.errors, []);
  assert.deepEqual(result.report.warnings, []);
  assert.deepEqual(result.report.counts, {
    sources: 2,
    specs: 6,
    states: 7,
    parts: 4,
    tools: 3,
    consumables: 2,
    procedures: 1,
    diagnostics: 1,
    assets: 1,
    steps: 7,
  });
  assert.match(result.report.pack_hash ?? "", /^[0-9a-f]{64}$/);
  assert.equal(result.report.pack_hash, result.bundle?.pack_hash);
});

test("bundle determinista: entidades ordenadas por id, hash verificable y memoria igual a disco", () => {
  const result = compilePackFromFiles(loadFixtureFiles());
  const bundle = result.bundle;
  assert.ok(bundle !== null);
  if (bundle === null) throw new Error("se esperaba bundle");
  assert.equal(bundle.schema_version, "0.1");
  assert.equal(bundle.id, "example-demo");
  assert.equal(bundle.version, "0.1.0");
  assert.equal(bundle.status, "validated");
  assert.equal(bundle.sources_accessed, "2030-01-15");
  assert.deepEqual(bundle.sources.map((s) => s.id), ["S-001", "S-002"]);
  assert.deepEqual(bundle.specs.map((s) => s.id), [
    "example.axle.torque",
    "example.case.volume",
    "example.fluid.grade",
    "example.fluid.quality",
    "example.part.pending",
    "lift.support_points.front",
  ]);
  assert.deepEqual(bundle.states.map((s) => s.id), [
    "example.drain_plug.installed",
    "example.drain_plug.torqued",
    "example.fluid_drained",
    "example.fluid_filled",
    "example.leak_checked",
    "example.parking_brake_set",
    "vehicle.supported_on_jack_stands",
  ]);
  assert.deepEqual(bundle.parts.map((p) => p.id), [
    "example.drain_plug",
    "example.fill_port",
    "example.support_points",
    "example.vehicle",
  ]);
  assert.deepEqual(bundle.tools.map((t) => t.id), [
    "tool.example_stand",
    "tool.example_torque_wrench",
    "tool.example_wrench",
  ]);
  assert.deepEqual(bundle.consumables.map((c) => c.id), [
    "consumable.example_fluid",
    "consumable.example_joint",
  ]);
  assert.deepEqual(bundle.procedures.map((p) => p.id), ["example.support_service"]);
  assert.deepEqual(bundle.diagnostics.map((d) => d.id), ["diag.example_bench_check"]);

  // El hash se puede recalcular con la serialización canónica sin pack_hash.
  const record = bundle as unknown as Record<string, unknown>;
  const withoutHash: Record<string, unknown> = {};
  for (const key of Object.keys(record)) {
    if (key !== "pack_hash") withoutHash[key] = record[key];
  }
  assert.equal(sha256Hex(canonicalJson(withoutHash)), bundle.pack_hash);

  assert.deepEqual(bundle.persistent_notice, {
    declared: true,
    text: NOTICE,
    paragraphs: [NOTICE],
    source: "README.md",
  });

  // Memoria y disco producen exactamente el mismo bundle y artefactos.
  const disk = compilePack(createNodeAdapter(FIXTURE_DIR));
  assert.equal(disk.ok, true);
  assert.equal(disk.bundle?.pack_hash, bundle.pack_hash);
  assert.deepEqual(disk.bundle, bundle);
  assert.deepEqual(disk.files, result.files);

  // Dos compilaciones consecutivas son idénticas byte a byte.
  const again = compilePackFromFiles(loadFixtureFiles());
  assert.deepEqual(again.files, result.files);

  const names = Object.keys(result.files).sort();
  assert.deepEqual(names, [
    "assets.manifest.json",
    "compile.report.json",
    "pack.bundle.json",
    "pack.hash",
    "search.index.json",
  ]);
  for (const name of names) {
    const content = result.files[name];
    assert.ok(content !== undefined, name);
    assert.ok(content.endsWith("\n"), "sin salto final: " + name);
  }
  assert.equal(result.files["pack.hash"], bundle.pack_hash + "\n");
  assert.equal(result.files["pack.bundle.json"], canonicalPrettyJson(bundle));
  assert.deepEqual(JSON.parse(result.files["pack.bundle.json"] ?? "null"), JSON.parse(canonicalJson(bundle)));
});

test("artefactos: manifiesto de assets con licencia y hash, índice de búsqueda e informe", () => {
  const files = loadFixtureFiles();
  const result = compilePackFromFiles(files);
  const svg = files["assets/example-support.svg"];
  assert.ok(svg !== undefined);
  if (svg === undefined) throw new Error("falta el SVG del fixture");

  const assets = JSON.parse(result.files["assets.manifest.json"] ?? "null") as {
    schema_version: string;
    pack_id: string;
    assets: Array<Record<string, unknown>>;
  };
  assert.equal(assets.schema_version, "0.1");
  assert.equal(assets.pack_id, "example-demo");
  assert.equal(assets.assets.length, 1);
  const entry = assets.assets[0];
  assert.ok(entry !== undefined);
  assert.equal(entry?.["asset"], "assets/example-support.svg");
  assert.equal(entry?.["exists"], true);
  assert.equal(entry?.["bytes"], utf8Encode(svg).length);
  assert.equal(entry?.["sha256"], sha256HexFromBytes(utf8Encode(svg)));
  assert.equal(entry?.["sha256"], sha256Hex(svg));
  assert.deepEqual(entry?.["license"], {
    registered: true,
    license: "CC0-1.0 (ejemplo)",
    author: "Equipo de ejemplo",
    origin: "Dibujo propio de ejemplo para pruebas del compilador",
  });

  const index = JSON.parse(result.files["search.index.json"] ?? "null") as {
    schema_version: string;
    pack_id: string;
    entries: Array<{ kind: string; id: string; parent_id: string | null; title: string; text: string }>;
  };
  assert.equal(index.schema_version, "0.1");
  assert.equal(index.pack_id, "example-demo");
  assert.equal(index.entries.length, 17);
  assert.equal(index.entries[0]?.kind, "spec");
  assert.equal(index.entries[0]?.id, "example.axle.torque");
  assert.equal(index.entries[5]?.id, "lift.support_points.front");
  assert.equal(index.entries[6]?.kind, "procedure");
  assert.equal(index.entries[6]?.id, "example.support_service");
  const stepEntries = index.entries.filter((e) => e.kind === "step");
  assert.equal(stepEntries.length, 7);
  assert.equal(stepEntries[0]?.id, "example.step.drain_fluid");
  assert.equal(stepEntries[0]?.parent_id, "example.support_service");
  assert.equal(stepEntries.some((e) => e.id === "example.step.secure_vehicle"), true);
  assert.equal(index.entries.filter((e) => e.kind === "diagnostic").length, 1);
  assert.equal(index.entries.filter((e) => e.kind === "source").length, 2);
  assert.equal(stepEntries.find((e) => e.id === "example.step.secure_vehicle")?.parent_id, "example.support_service");

  const report = JSON.parse(result.files["compile.report.json"] ?? "null") as Record<string, unknown>;
  assert.equal(report["ok"], true);
  assert.equal(report["pack_id"], "example-demo");
  assert.equal(report["pack_version"], "0.1.0");
  assert.equal(report["pack_status"], "validated");
  assert.equal(report["pack_hash"], result.bundle?.pack_hash);
  assert.equal(report["visual3d_active"], false);
  assert.deepEqual(report["errors"], []);
  assert.deepEqual(report["warnings"], []);
  assert.deepEqual(report["counts"], {
    sources: 2,
    specs: 6,
    states: 7,
    parts: 4,
    tools: 3,
    consumables: 2,
    procedures: 1,
    diagnostics: 1,
    assets: 1,
    steps: 7,
  });
});

test("extractPersistentNotice: primer bloque de cita antes del primer encabezado de nivel 2", () => {
  const notice = extractPersistentNotice([
    "# Titulo",
    "",
    "> Linea uno",
    "> linea dos",
    ">",
    "> Segundo parrafo.",
    "",
    "## Seccion",
    "",
    "> ignorado",
  ].join("\n"));
  assert.deepEqual(notice, {
    declared: true,
    text: "Linea uno linea dos\n\nSegundo parrafo.",
    paragraphs: ["Linea uno linea dos", "Segundo parrafo."],
    source: "README.md",
  });

  // La cita solo cuenta antes del primer ##.
  assert.deepEqual(extractPersistentNotice("## Seccion\n\n> cita tardia\n"), {
    declared: false,
    text: null,
    paragraphs: [],
    source: null,
  });
  // Un ### no cierra la zona de cabecera.
  const withH3 = extractPersistentNotice("### Sub\n\n>cita pegada\n");
  assert.equal(withH3.declared, true);
  assert.equal(withH3.text, "cita pegada");
  // Sin cita o con cita vacía no se inventa aviso.
  assert.equal(extractPersistentNotice("# Titulo\n\nTexto normal.\n").declared, false);
  assert.equal(extractPersistentNotice("> \n").declared, false);
  assert.equal(extractPersistentNotice("").declared, false);
  assert.equal(extractPersistentNotice(null).declared, false);
  assert.equal(extractPersistentNotice(undefined).declared, false);
});

test("aviso persistente ausente en el pack: el bundle lo declara como no declarado", () => {
  const result = compilePackFromFiles(withoutFile(loadFixtureFiles(), "README.md"));
  assert.equal(result.ok, true);
  assert.deepEqual(result.issues, []);
  assert.deepEqual(result.bundle?.persistent_notice, {
    declared: false,
    text: null,
    paragraphs: [],
    source: null,
  });
});

test("cambiar el contenido del pack cambia el pack_hash del bundle", () => {
  const base = compilePackFromFiles(loadFixtureFiles());
  const modified = replaceOnce(
    loadFixtureFiles(),
    "vehicle.yaml",
    "notes: \"Unidad de ejemplo para pruebas del compilador y del motor; sin datos personales.\"",
    "notes: \"Unidad de ejemplo modificada para comprobar el hash del bundle.\"",
  );
  const changed = compilePackFromFiles(modified);
  assert.equal(changed.ok, true);
  assert.ok(changed.bundle !== null);
  assert.notEqual(changed.bundle?.pack_hash, base.bundle?.pack_hash);
  assert.equal(changed.files["pack.hash"], (changed.bundle?.pack_hash ?? "") + "\n");
});

test("los archivos de fixture esperados existen en disco", () => {
  const files = loadFixtureFiles();
  assert.deepEqual(Object.keys(files).sort(), FIXTURE_FILES.slice().sort());
});
