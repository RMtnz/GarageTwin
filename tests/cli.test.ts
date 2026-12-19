// Pruebas del CLI de @garage-twin/pack-compiler: códigos de salida, --json, --out y errores de uso.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(ROOT, "packages", "pack-compiler", "src", "cli.ts");
const FIXTURE = join(ROOT, "packages", "pack-compiler", "test", "fixtures", "example-pack");
const FIXTURE_V02 = join(ROOT, "packages", "pack-compiler", "test", "fixtures", "example-pack-v02");
const ARTIFACT_NAMES = [
  "assets.manifest.json",
  "compile.report.json",
  "pack.bundle.json",
  "pack.hash",
  "search.index.json",
];

function runCli(args: string[]): { status: number | null; stdout: string; stderr: string } {
  const res = spawnSync(process.execPath, [CLI, ...args], { cwd: ROOT, encoding: "utf8", timeout: 60000 });
  assert.equal(res.error, undefined, "error al lanzar Node");
  return { status: res.status, stdout: res.stdout ?? "", stderr: res.stderr ?? "" };
}

test("CLI: fixture válido sale con 0 e informe legible; --json devuelve el informe canónico", () => {
  const human = runCli([FIXTURE]);
  assert.equal(human.status, 0, human.stderr);
  assert.ok(human.stdout.includes("GarageTwin · pack-compiler (contrato v0.1)"));
  assert.ok(human.stdout.includes("Manifiesto: example-demo · versión 0.1.0 · estado validated"));
  assert.ok(human.stdout.includes("Resultado: VÁLIDO · errores=0 · avisos=0 · modo 2D"));
  assert.ok(human.stdout.includes("Recuentos: fuentes=2 · specs=6 · estados=7 · piezas=4 · herramientas=3 · consumibles=2 · procedimientos=1 · pasos=7 · diagnósticos=1 · assets=1"));
  const hashMatch = /pack_hash: ([0-9a-f]{64})/.exec(human.stdout);
  assert.ok(hashMatch !== null, "falta pack_hash en la salida");

  const json = runCli([FIXTURE, "--json"]);
  assert.equal(json.status, 0, json.stderr);
  const report = JSON.parse(json.stdout) as Record<string, unknown>;
  assert.equal(report["ok"], true);
  assert.equal(report["pack_id"], "example-demo");
  assert.equal(report["pack_hash"], hashMatch?.[1]);
  assert.deepEqual(report["errors"], []);
  assert.deepEqual(report["warnings"], []);
  assert.equal(report["visual3d_active"], false);
  assert.equal((report["counts"] as Record<string, unknown>)["specs"], 6);
  // La salida JSON es canónica: termina en salto de línea y es reparseable sin pérdida.
  assert.equal(json.stdout.endsWith("\n"), true);
  assert.equal(json.stdout, JSON.stringify(report, null, 2) + "\n");

  const strict3d = runCli([FIXTURE, "--3d"]);
  assert.equal(strict3d.status, 0, strict3d.stderr);
  assert.ok(strict3d.stdout.includes("Resultado: VÁLIDO · errores=0 · avisos=0 · 3D activo"));
  assert.equal(strict3d.stdout.includes("modo 2D"), false);
});

test("CLI: --help y errores de uso salen con 2 (o 0 en --help) y mensaje accionable", () => {
  const help = runCli(["--help"]);
  assert.equal(help.status, 0);
  assert.ok(help.stdout.includes("Uso:"));
  assert.ok(help.stdout.includes("--out <dir>"));
  assert.ok(help.stdout.includes("Códigos de salida: 0 = sin errores; 1 = errores de validación; 2 = uso o E/S."));

  const noArgs = runCli([]);
  assert.equal(noArgs.status, 2);
  assert.ok(noArgs.stderr.includes("falta <pack-dir>"));

  const missingOut = runCli([FIXTURE, "--out"]);
  assert.equal(missingOut.status, 2);
  assert.ok(missingOut.stderr.includes("falta el directorio después de --out"));

  const unknown = runCli([FIXTURE, "--desconocida"]);
  assert.equal(unknown.status, 2);
  assert.ok(unknown.stderr.includes("opción desconocida: --desconocida"));

  const missingDir = runCli([join(ROOT, "pack-que-no-existe")]);
  assert.equal(missingDir.status, 2);
  assert.ok(missingDir.stderr.includes("el pack no existe"));
});

test("CLI: --out escribe los cinco artefactos y dos ejecuciones son idénticas byte a byte", () => {
  const outDir = mkdtempSync(join(tmpdir(), "garage-twin-out-"));
  try {
    const firstRun = runCli([FIXTURE, "--out", outDir]);
    assert.equal(firstRun.status, 0, firstRun.stderr);
    assert.ok(firstRun.stdout.includes("Artefactos escritos en " + outDir));
    assert.deepEqual(readdirSync(outDir).sort(), ARTIFACT_NAMES);

    const first: Record<string, string> = {};
    for (const name of ARTIFACT_NAMES) first[name] = readFileSync(join(outDir, name), "utf8");
    const packHashFile = first["pack.hash"] ?? "";
    const hash = packHashFile.trim();
    assert.match(hash, /^[0-9a-f]{64}$/);
    assert.equal(packHashFile, hash + "\n");

    const bundle = JSON.parse(first["pack.bundle.json"] ?? "null") as Record<string, unknown>;
    assert.equal(bundle["pack_hash"], hash);
    assert.equal(bundle["id"], "example-demo");
    const report = JSON.parse(first["compile.report.json"] ?? "null") as Record<string, unknown>;
    assert.equal(report["ok"], true);
    assert.equal(report["pack_hash"], hash);
    assert.equal(report["visual3d_active"], false);
    const assets = JSON.parse(first["assets.manifest.json"] ?? "null") as { assets: Array<Record<string, unknown>> };
    assert.equal(assets.assets.length, 1);
    assert.equal(assets.assets[0]?.["asset"], "assets/example-support.svg");
    const index = JSON.parse(first["search.index.json"] ?? "null") as { entries: unknown[] };
    assert.equal(index.entries.length, 17);

    const secondRun = runCli([FIXTURE, "--out", outDir]);
    assert.equal(secondRun.status, 0, secondRun.stderr);
    for (const name of ARTIFACT_NAMES) {
      assert.equal(readFileSync(join(outDir, name), "utf8"), first[name], "artefacto no determinista: " + name);
    }
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
});

test("CLI: --out dentro del pack se rechaza con código 2 y no escribe nada", () => {
  const inside = join(FIXTURE, "salida-temporal");
  const res = runCli([FIXTURE, "--out", inside]);
  assert.equal(res.status, 2);
  assert.ok(res.stderr.includes("no puede estar dentro del pack"));
  assert.equal(existsSync(inside), false);
  assert.equal(existsSync(join(FIXTURE, "pack.bundle.json")), false);
  assert.equal(existsSync(join(FIXTURE, "pack.hash")), false);
});

test("CLI: pack con errores de validación sale con 1, los muestra y no escribe artefactos", () => {
  const base = mkdtempSync(join(tmpdir(), "garage-twin-cli-"));
  try {
    const packDir = join(base, "pack");
    cpSync(FIXTURE, packDir, { recursive: true });
    const vehiclePath = join(packDir, "vehicle.yaml");
    const original = readFileSync(vehiclePath, "utf8");
    const mutated = original.replace("    tolerance:\n      kind: symmetric\n      value: 2.5\n", "");
    assert.notEqual(mutated, original, "la mutación debe cambiar vehicle.yaml");
    writeFileSync(vehiclePath, mutated, "utf8");

    const res = runCli([packDir]);
    assert.equal(res.status, 1);
    assert.ok(res.stdout.includes("Resultado: CON ERRORES"));
    assert.ok(res.stdout.includes("[error] E-SPEC-UNVERIFIED"));
    assert.ok(res.stdout.includes("· errores="));
    assert.equal(res.stdout.includes("pack_hash: "), false);

    const outDir = join(base, "out");
    const resOut = runCli([packDir, "--out", outDir]);
    assert.equal(resOut.status, 1);
    assert.ok(resOut.stdout.includes("No se escriben artefactos"));
    assert.equal(existsSync(join(outDir, "pack.bundle.json")), false);
    assert.equal(existsSync(join(outDir, "pack.hash")), false);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test(
  "CLI: --out dentro del pack con otra caja en Windows se rechaza con código 2 y no escribe nada",
  { skip: process.platform !== "win32" },
  () => {
    const base = mkdtempSync(join(tmpdir(), "garage-twin-case-"));
    try {
      const packDir = join(base, "pack");
      cpSync(FIXTURE, packDir, { recursive: true });
      const upperPack = packDir.toUpperCase();
      assert.notEqual(upperPack, packDir, "la variante de caja debe ser distinta en texto");

      // (1) --out con otra caja apuntando al mismo directorio real dentro del pack.
      const outInside = join(upperPack, "out");
      const res1 = runCli([packDir, "--out", outInside]);
      assert.equal(res1.status, 2, "stderr: " + res1.stderr);
      assert.ok(res1.stderr.includes("no puede estar dentro del pack"));
      assert.equal(existsSync(join(packDir, "out")), false);
      assert.equal(existsSync(join(packDir, "pack.bundle.json")), false);

      // (2) el pack se pasa con otra caja y --out con la caja original.
      const res2 = runCli([upperPack, "--out", join(packDir, "out2")]);
      assert.equal(res2.status, 2, "stderr: " + res2.stderr);
      assert.ok(res2.stderr.includes("no puede estar dentro del pack"));
      assert.equal(existsSync(join(packDir, "out2")), false);

      // (3) ancestro existente dentro del pack (con otra caja) y subdirectorio nuevo.
      mkdirSync(join(packDir, "sub"));
      const res3 = runCli([packDir, "--out", join(join(packDir, "sub").toUpperCase(), "nuevo")]);
      assert.equal(res3.status, 2, "stderr: " + res3.stderr);
      assert.ok(res3.stderr.includes("no puede estar dentro del pack"));
      assert.equal(existsSync(join(packDir, "sub", "nuevo")), false);

      // (4) control: una salida fuera del pack con otra caja sí se permite.
      const outside = join(base.toUpperCase(), "out");
      const res4 = runCli([upperPack, "--out", outside]);
      assert.equal(res4.status, 0, "stderr: " + res4.stderr);
      assert.deepEqual(readdirSync(join(base, "out")).sort(), ARTIFACT_NAMES);
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  },
);

test("CLI: pack v0.2 muestra el contrato detectado (v0.2) y conserva informe, JSON y artefactos", () => {
  const help = runCli(["--help"]);
  assert.equal(help.status, 0);
  assert.ok(help.stdout.includes("GarageTwin · pack-compiler (contratos v0.1/v0.2)"));

  const human = runCli([FIXTURE_V02]);
  assert.equal(human.status, 0, human.stderr);
  assert.ok(human.stdout.includes("GarageTwin · pack-compiler (contrato v0.2)"));
  assert.equal(human.stdout.includes("pack-compiler (contrato v0.1)"), false);
  assert.ok(human.stdout.includes("Manifiesto: example-demo · versión 0.1.0 · estado validated"));
  assert.ok(human.stdout.includes("Resultado: VÁLIDO · errores=0 · avisos=0 · modo 2D"));
  assert.ok(human.stdout.includes("· pasos=9 · diagnósticos=1 · assets=1"));
  const hashMatch = /pack_hash: ([0-9a-f]{64})/.exec(human.stdout);
  assert.ok(hashMatch !== null, "falta pack_hash en la salida v0.2");

  const json = runCli([FIXTURE_V02, "--json"]);
  assert.equal(json.status, 0, json.stderr);
  const report = JSON.parse(json.stdout) as Record<string, unknown>;
  assert.equal(report["ok"], true);
  assert.equal(report["schema_version"], "0.2");
  assert.equal(report["pack_hash"], hashMatch?.[1]);
  assert.deepEqual(report["errors"], []);
  assert.deepEqual(report["warnings"], []);

  // La cabecera es solo texto de consola: no altera --json ni los artefactos.
  const outDir = mkdtempSync(join(tmpdir(), "garage-twin-out-v02-"));
  try {
    const out = runCli([FIXTURE_V02, "--out", outDir]);
    assert.equal(out.status, 0, out.stderr);
    assert.ok(out.stdout.includes("GarageTwin · pack-compiler (contrato v0.2)"));
    assert.deepEqual(readdirSync(outDir).sort(), ARTIFACT_NAMES);
    const bundleText = readFileSync(join(outDir, "pack.bundle.json"), "utf8");
    const bundle = JSON.parse(bundleText) as Record<string, unknown>;
    assert.equal(bundle["schema_version"], "0.2");
    assert.equal(bundle["pack_hash"], hashMatch?.[1]);
    const reportFile = JSON.parse(readFileSync(join(outDir, "compile.report.json"), "utf8")) as Record<string, unknown>;
    assert.equal(reportFile["schema_version"], "0.2");
    const again = runCli([FIXTURE_V02, "--out", outDir]);
    assert.equal(again.status, 0, again.stderr);
    assert.equal(readFileSync(join(outDir, "pack.bundle.json"), "utf8"), bundleText);
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
});
