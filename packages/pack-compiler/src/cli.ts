#!/usr/bin/env node
// CLI de @garage-twin/pack-compiler.
// Uso: node packages/pack-compiler/src/cli.ts <pack-dir> [--out <dir>] [--json] [--3d]
// Códigos de salida: 0 = sin errores; 1 = errores de validación; 2 = uso o E/S.

import { existsSync, mkdirSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { compilePack } from "./compiler.ts";
import { createNodeAdapter } from "./node-input.ts";
import { canonicalPrettyJson } from "./canonical.ts";
import type { ValidationIssue } from "./types.ts";

interface CliArgs {
  packDir: string | null;
  outDir: string | null;
  json: boolean;
  visual3d: boolean;
  help: boolean;
}

function parseArgs(argv: ReadonlyArray<string>): CliArgs {
  const args: CliArgs = { packDir: null, outDir: null, json: false, visual3d: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] as string;
    if (a === "--help" || a === "-h") args.help = true;
    else if (a === "--json") args.json = true;
    else if (a === "--3d") args.visual3d = true;
    else if (a === "--out") {
      const next = argv[i + 1];
      if (next === undefined) throw new Error("falta el directorio después de --out");
      args.outDir = next;
      i++;
    } else if (a.startsWith("--out=")) {
      args.outDir = a.slice("--out=".length);
    } else if (a.startsWith("--")) {
      throw new Error("opción desconocida: " + a);
    } else if (args.packDir === null) {
      args.packDir = a;
    } else {
      throw new Error("argumento inesperado: " + a);
    }
  }
  return args;
}

function usage(): string {
  return [
    "GarageTwin · pack-compiler (contratos v0.1/v0.2)",
    "",
    "Uso:",
    "  node packages/pack-compiler/src/cli.ts <pack-dir> [--out <dir>] [--json] [--3d]",
    "",
    "Opciones:",
    "  --out <dir>   Valida y, si no hay errores, escribe los artefactos deterministas:",
    "                pack.bundle.json, pack.hash, assets.manifest.json,",
    "                search.index.json y compile.report.json.",
    "                El directorio de salida no puede estar dentro del pack.",
    "  --json        Imprime solo el informe de compilación en JSON canónico.",
    "  --3d          Activa la validación estricta del módulo 3D (E-VISUAL-3D pasa a error).",
    "  -h, --help    Muestra esta ayuda.",
    "",
    "Códigos de salida: 0 = sin errores; 1 = errores de validación; 2 = uso o E/S.",
    "",
  ].join("\n");
}

function formatIssue(issue: ValidationIssue): string {
  const loc = issue.file + issue.path + (issue.line !== undefined ? ":" + String(issue.line) : "");
  const tag = issue.severity === "error" ? "[error]" : "[aviso]";
  const line = "  " + tag + " " + issue.code + " " + loc + " — " + issue.message;
  return issue.hint !== undefined ? line + "\n        pista: " + issue.hint : line;
}

// Resuelve la ruta real de una ruta que puede no existir todavía: parte del
// ancestro existente más cercano (realpathSync.native resuelve enlaces
// simbólicos, mayúsculas reales en Windows y nombres cortos 8.3) y le vuelve
// a añadir los segmentos pendientes. Si no se puede resolver nada, devuelve
// la ruta original.
function resolveRealPath(target: string): string {
  let current = target;
  const tail: string[] = [];
  for (;;) {
    try {
      const real = realpathSync.native(current);
      return tail.length === 0 ? real : join(real, ...tail.slice().reverse());
    } catch {
      const parent = dirname(current);
      if (parent === current) return target;
      tail.push(current.slice(parent.length).replace(/^[\\/]+/, ""));
      current = parent;
    }
  }
}

// true si `candidate` es `base` o cae dentro de `base`. En Windows la
// comparación es insensible a mayúsculas/minúsculas, porque el sistema de
// archivos lo es (una ruta con otra caja apunta al mismo directorio).
function isSameOrInside(base: string, candidate: string): boolean {
  const fold = (p: string): string => (process.platform === "win32" ? p.toLowerCase() : p);
  const rel = relative(fold(base), fold(candidate));
  if (rel === "") return true;
  if (isAbsolute(rel)) return false;
  return rel !== ".." && !rel.startsWith(".." + sep);
}

function main(argv: ReadonlyArray<string>): number {
  let args: CliArgs;
  try {
    args = parseArgs(argv);
  } catch (err) {
    process.stderr.write("Error de uso: " + (err instanceof Error ? err.message : String(err)) + "\n\n" + usage());
    return 2;
  }
  if (args.help) {
    process.stdout.write(usage());
    return 0;
  }
  if (args.packDir === null) {
    process.stderr.write("Error de uso: falta <pack-dir>.\n\n" + usage());
    return 2;
  }
  const packAbs = resolve(args.packDir);
  let packStat;
  try {
    packStat = statSync(packAbs);
  } catch {
    process.stderr.write("Error de E/S: el pack no existe: " + packAbs + "\n");
    return 2;
  }
  if (!packStat.isDirectory()) {
    process.stderr.write("Error de E/S: el pack no es un directorio: " + packAbs + "\n");
    return 2;
  }

  // Ruta real del pack para la guardia de --out (resuelve la caja real en
  // Windows, enlaces simbólicos y nombres cortos).
  let packReal = packAbs;
  try {
    packReal = realpathSync.native(packAbs);
  } catch {
    packReal = packAbs;
  }

  let outAbs: string | null = null;
  if (args.outDir !== null) {
    outAbs = resolve(args.outDir);
    const outReal = resolveRealPath(outAbs);
    if (isSameOrInside(packReal, outReal)) {
      process.stderr.write("Error de uso: --out no puede estar dentro del pack (" + outAbs + ")\n");
      return 2;
    }
    if (existsSync(outAbs)) {
      let st;
      try {
        st = statSync(outAbs);
      } catch {
        process.stderr.write("Error de E/S: no se puede inspeccionar --out: " + outAbs + "\n");
        return 2;
      }
      if (!st.isDirectory()) {
        process.stderr.write("Error de E/S: --out existe y no es un directorio: " + outAbs + "\n");
        return 2;
      }
    }
  }

  const adapter = createNodeAdapter(packAbs);
  const result = compilePack(adapter, { visual3dActive: args.visual3d });
  const report = result.report;

  if (args.json) {
    process.stdout.write(canonicalPrettyJson(report));
  } else {
    const lines: string[] = [];
    // La cabecera muestra el contrato detectado por la etiqueta de pack.yaml (v0.1 o v0.2);
    // no forma parte de los artefactos ni del pack_hash (corrección P3-03).
    lines.push("GarageTwin · pack-compiler (contrato v" + report.schema_version + ")");
    lines.push("Pack: " + packAbs);
    lines.push(
      "Manifiesto: " +
        (report.pack_id !== null ? String(report.pack_id) : "(no disponible)") +
        " · versión " +
        (report.pack_version !== null ? String(report.pack_version) : "(no disponible)") +
        " · estado " +
        (report.pack_status !== null ? String(report.pack_status) : "(no disponible)"),
    );
    lines.push("");
    for (const issue of result.issues) lines.push(formatIssue(issue));
    if (result.issues.length > 0) lines.push("");
    const c = report.counts;
    lines.push(
      "Recuentos: fuentes=" +
        String(c.sources) +
        " · specs=" +
        String(c.specs) +
        " · estados=" +
        String(c.states) +
        " · piezas=" +
        String(c.parts) +
        " · herramientas=" +
        String(c.tools) +
        " · consumibles=" +
        String(c.consumables) +
        " · procedimientos=" +
        String(c.procedures) +
        " · pasos=" +
        String(c.steps) +
        " · diagnósticos=" +
        String(c.diagnostics) +
        " · assets=" +
        String(c.assets),
    );
    if (report.approximations.length > 0) {
      lines.push("Aproximaciones de identificación (no verificadas; usables en simulación con aviso): " + String(report.approximations.length));
      for (const a of report.approximations) {
        lines.push(
          "  · " +
            a.id +
            " — declarada el " +
            a.declared_on +
            (a.declared_by !== null ? " por " + a.declared_by : "") +
            " · referenciada por: " +
            (a.referenced_by.length > 0 ? a.referenced_by.join(", ") : "(sin referencias de catálogo)"),
        );
      }
    }
    lines.push(
      "Resultado: " +
        (report.ok ? "VÁLIDO" : "CON ERRORES") +
        " · errores=" +
        String(report.errors.length) +
        " · avisos=" +
        String(report.warnings.length) +
        (report.visual3d_active ? " · 3D activo" : " · modo 2D"),
    );
    if (report.ok && report.pack_hash !== null) lines.push("pack_hash: " + report.pack_hash);
    if (outAbs !== null && !report.ok) lines.push("No se escriben artefactos: el pack tiene errores.");
    process.stdout.write(lines.join("\n") + "\n");
  }

  if (!report.ok) return 1;
  if (outAbs === null) return 0;

  try {
    if (!existsSync(outAbs)) mkdirSync(outAbs, { recursive: true });
    const names = Object.keys(result.files).sort();
    for (const name of names) {
      const content = result.files[name];
      if (content === undefined) continue;
      writeFileSync(join(outAbs, name), content, { encoding: "utf8" });
    }
    if (!args.json) {
      process.stdout.write("Artefactos escritos en " + outAbs + ": " + names.join(", ") + "\n");
    }
  } catch (err) {
    process.stderr.write("Error de E/S al escribir artefactos: " + (err instanceof Error ? err.message : String(err)) + "\n");
    return 2;
  }
  return 0;
}

process.exitCode = main(process.argv.slice(2));
