// Carga de un Vehicle Pack desde un adaptador de entrada inyectado y validación
// estructural contra vehicle-pack.v0.1.schema.json. Lógica pura: no toca disco.
// Los códigos estructurales se mapean a los códigos E-* del contrato cuando
// corresponde (E-UNIT, E-STATE-TYPE, E-SAFETY-GATE, E-VISUAL-2D/3D, E-PRIVACY).

import { parseYaml, YamlError } from "./yaml.ts";
import type { YamlDocument } from "./yaml.ts";
import { validateAgainstSchema } from "./json-schema.ts";
import type { JsonSchemaNode, SchemaIssue } from "./json-schema.ts";
import { VEHICLE_PACK_SCHEMA_V01 } from "./schema-v01.ts";
import { VEHICLE_PACK_SCHEMA_V02 } from "./schema-v02.ts";
import type {
  CompiledBundle,
  CompileOptions,
  ContractVersion,
  Consumable,
  DiagnosticCase,
  DomainStatesDocument,
  LicenseEntry,
  PackInputAdapter,
  PackManifest,
  Part,
  Procedure,
  Severity,
  SourceRecord,
  SourcesDocument,
  Spec,
  Tool,
  ValidationIssue,
  VehicleDocument,
} from "./types.ts";
import { isRecord } from "./util.ts";

export interface ParsedYaml {
  readonly file: string;
  readonly text: string;
  readonly doc: YamlDocument;
  readonly value: unknown;
}

export interface PackModel {
  readonly contractVersion: ContractVersion;
  readonly files: ReadonlyArray<string>;
  readonly markdown: ReadonlyMap<string, string>;
  readonly yamlFiles: ReadonlyArray<ParsedYaml>;
  readonly manifest: { readonly doc: PackManifest; readonly file: string; readonly parsed: ParsedYaml } | null;
  readonly vehicle: { readonly doc: VehicleDocument; readonly file: string } | null;
  readonly sources: { readonly doc: SourcesDocument; readonly file: string } | null;
  readonly states: { readonly doc: DomainStatesDocument; readonly file: string } | null;
  readonly extraSpecs: ReadonlyArray<{ readonly spec: Spec; readonly file: string; readonly index: number }>;
  readonly parts: ReadonlyArray<{ readonly part: Part; readonly file: string; readonly index: number }>;
  readonly tools: ReadonlyArray<{ readonly tool: Tool; readonly file: string; readonly index: number }>;
  readonly consumables: ReadonlyArray<{ readonly consumable: Consumable; readonly file: string; readonly index: number }>;
  readonly procedures: ReadonlyArray<{ readonly procedure: Procedure; readonly file: string; readonly index: number }>;
  readonly diagnostics: ReadonlyArray<{ readonly diag: DiagnosticCase; readonly file: string; readonly index: number }>;
  readonly licenseEntries: ReadonlyArray<{ readonly entry: LicenseEntry; readonly indexPath: ReadonlyArray<string | number> }>;
  readonly licenseFile: string | null;
}

export interface LoadResult {
  readonly model: PackModel;
  readonly issues: ValidationIssue[];
}

function schemaRootFor(version: ContractVersion): JsonSchemaNode {
  return version === "0.2" ? VEHICLE_PACK_SCHEMA_V02 : VEHICLE_PACK_SCHEMA_V01;
}

function defNode(version: ContractVersion, name: string): JsonSchemaNode {
  const root = schemaRootFor(version) as Record<string, unknown>;
  const defs = root["$defs"] as Record<string, JsonSchemaNode>;
  const node = defs[name];
  if (node === undefined) throw new Error("Definición de esquema desconocida: " + name);
  return node;
}

export function pointerOf(path: ReadonlyArray<string | number>): string {
  if (path.length === 0) return "#";
  return "#/" + path.map((p) => String(p).replace(/~/g, "~0").replace(/\//g, "~1")).join("/");
}

export function makeIssue(
  severity: Severity,
  code: string,
  file: string,
  path: ReadonlyArray<string | number>,
  message: string,
  options?: { hint?: string; line?: number },
): ValidationIssue {
  const base: { severity: Severity; code: string; file: string; path: string; message: string; hint?: string; line?: number } = {
    severity,
    code,
    file,
    path: pointerOf(path),
    message,
  };
  if (options?.hint !== undefined) base.hint = options.hint;
  if (options?.line !== undefined) base.line = options.line;
  return base;
}

function lineFor(parsed: ParsedYaml | undefined, path: ReadonlyArray<string | number>): number | undefined {
  if (parsed === undefined) return undefined;
  let current = path.slice();
  for (;;) {
    const line = parsed.doc.lineOf(current);
    if (line !== undefined) return line;
    if (current.length === 0) return undefined;
    current = current.slice(0, current.length - 1);
  }
}

function mapStructuralCode(docKind: string, pathStr: string): string {
  // El bloque approximation tiene código propio y accionable (ADR-0014 §2/§3): cualquier
  // defecto estructural del bloque (campo obligatorio ausente, scope distinto, fecha no ISO,
  // propiedad desconocida) se reporta como E-APPROX-FIELDS.
  if (pathStr.includes("/approximation")) return "E-APPROX-FIELDS";
  if (docKind === "states" && pathStr.startsWith("#/states/")) return "E-STATE-TYPE";
  if (docKind === "procedure" && /\/effects(\/|$)/.test(pathStr)) return "E-STATE-TYPE";
  if (pathStr.includes("/parameters/support_points")) return "E-SAFETY-GATE";
  if (pathStr.endsWith("/unit")) return "E-UNIT";
  if (pathStr.includes("/schematic_2d")) return "E-VISUAL-2D";
  if (pathStr.endsWith("/visual_bindings")) return "E-VISUAL-2D";
  if (pathStr.includes("/model_3d")) return "E-VISUAL-3D";
  if (pathStr.endsWith("/private_vin_ref")) return "E-PRIVACY";
  if ((pathStr.includes("/checks/") || pathStr.includes("/final_checks/")) && pathStr.endsWith("/rule")) return "E-SAFETY-GATE";
  return "E-SCHEMA";
}

function hintForCode(code: string): string | undefined {
  if (code === "E-APPROX-FIELDS") return "El bloque approximation requiere scope: identification, basis, caution y declared_on (fecha ISO AAAA-MM-DD) no vacíos, sin propiedades extra; la spec debe seguir en status: unverified (ADR-0014 §2).";
  if (code === "E-UNIT") return "Usa una unidad del registro v0.1 (enum unit del esquema).";
  if (code === "E-SAFETY-GATE") return "support_points debe ser @spec(lift.support_points.<…>); las reglas siguen <estado> == true|false.";
  if (code === "E-VISUAL-2D") return "Cada paso necesita schematic_2d con un SVG existente y su node_id presente en el SVG.";
  if (code === "E-VISUAL-3D") return "Revisa el binding 3D (asset .glb, node_id y clip) o retíralo.";
  if (code === "E-STATE-TYPE") return "En v0.1 los estados son booleanos: type boolean, initial booleano, protected booleano; el literal debe ser true o false. En v0.2 un efecto es un id de estado (asigna true) o { state, value } con value booleano.";
  if (code === "E-PRIVACY") return "private_vin_ref solo admite null o local:<id>; no incluyas VIN ni datos privados.";
  return undefined;
}

interface StructuralContext {
  readonly docKind: string;
  readonly file: string;
  readonly parsed: ParsedYaml | undefined;
  readonly issues: ValidationIssue[];
  readonly prefix: ReadonlyArray<string | number>;
  readonly contractVersion: ContractVersion;
}

function runSchema(ctx: StructuralContext, defName: string, value: unknown, prefix?: ReadonlyArray<string | number>): boolean {
  const basePrefix = prefix ?? ctx.prefix;
  const rawIssues: SchemaIssue[] = validateAgainstSchema(schemaRootFor(ctx.contractVersion), defNode(ctx.contractVersion, defName), value);
  for (const si of rawIssues) {
    const fullPath = [...basePrefix, ...si.path];
    const pathStr = pointerOf(fullPath);
    const code = mapStructuralCode(ctx.docKind, pathStr);
    const hint = hintForCode(code);
    ctx.issues.push(
      makeIssue("error", code, ctx.file, fullPath, si.message, {
        line: lineFor(ctx.parsed, fullPath),
        ...(hint !== undefined ? { hint } : {}),
      }),
    );
  }
  return rawIssues.length === 0;
}

const VIN_TOKEN = /^[A-HJ-NPR-Z0-9]{17}$/i;

export function findVinLikeTokens(text: string): number[] {
  const lines: number[] = [];
  const rows = text.split(/\r?\n/);
  for (let i = 0; i < rows.length; i++) {
    const tokens = (rows[i] ?? "").split(/[^A-Za-z0-9]+/);
    for (const token of tokens) {
      if (token.length === 17 && VIN_TOKEN.test(token)) {
        lines.push(i + 1);
        break;
      }
    }
  }
  return lines;
}

function scanPrivacy(file: string, text: string, issues: ValidationIssue[]): void {
  for (const line of findVinLikeTokens(text)) {
    issues.push(
      makeIssue("error", "E-PRIVACY", file, [], "posible VIN (token de 17 caracteres con forma de VIN) en la línea " + String(line), {
        line,
        hint: "Elimina el dato del pack; los datos privados viven solo en el almacén local.",
      }),
    );
  }
}

interface EntityWrapperSpec {
  readonly dir: string;
  readonly def: string;
  readonly wrapperKey: string;
}

function splitWrapper(value: unknown, wrapperKey: string): { items: unknown[]; paths: Array<Array<string | number>> } | null {
  if (isRecord(value) && Array.isArray(value[wrapperKey]) && Object.keys(value).length === 1) {
    return {
      items: value[wrapperKey] as unknown[],
      paths: (value[wrapperKey] as unknown[]).map((_, i) => [wrapperKey, i]),
    };
  }
  return null;
}

const LICENSE_ASSET_PATTERN = /^assets\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9][A-Za-z0-9._-]*\.(svg|glb)$/;

function validateLicenseRegistry(
  file: string,
  parsed: ParsedYaml,
  issues: ValidationIssue[],
): Array<{ entry: LicenseEntry; indexPath: ReadonlyArray<string | number> }> {
  const out: Array<{ entry: LicenseEntry; indexPath: ReadonlyArray<string | number> }> = [];
  const value = parsed.value;
  if (!isRecord(value) || !Array.isArray(value["assets"])) {
    issues.push(makeIssue("error", "E-LICENSE", file, ["assets"], "el registro de licencias debe ser un objeto con lista 'assets'"));
    return out;
  }
  const list = value["assets"] as unknown[];
  for (let i = 0; i < list.length; i++) {
    const raw = list[i];
    const base: Array<string | number> = ["assets", i];
    if (!isRecord(raw)) {
      issues.push(makeIssue("error", "E-LICENSE", file, base, "entrada de licencia debe ser un objeto"));
      continue;
    }
    let ok = true;
    if (typeof raw["asset"] !== "string" || !LICENSE_ASSET_PATTERN.test(raw["asset"])) {
      issues.push(makeIssue("error", "E-LICENSE", file, [...base, "asset"], "asset debe ser una ruta assets/….svg o assets/….glb"));
      ok = false;
    }
    for (const key of ["origin", "author", "license"]) {
      if (typeof raw[key] !== "string" || (raw[key] as string).trim() === "") {
        issues.push(makeIssue("error", "E-LICENSE", file, [...base, key], "falta '" + key + "' no vacío en la entrada de licencia"));
        ok = false;
      }
    }
    if (raw["sha256"] !== undefined && (typeof raw["sha256"] !== "string" || !/^[0-9a-fA-F]{64}$/.test(raw["sha256"]))) {
      issues.push(makeIssue("error", "E-LICENSE", file, [...base, "sha256"], "sha256 debe ser un hexadecimal de 64 caracteres"));
      ok = false;
    }
    if (raw["notes"] !== undefined && (typeof raw["notes"] !== "string" || raw["notes"].trim() === "")) {
      issues.push(makeIssue("error", "E-LICENSE", file, [...base, "notes"], "notes debe ser texto no vacío si se declara"));
      ok = false;
    }
    if (ok) {
      const entry: { asset: string; origin: string; author: string; license: string; sha256?: string; notes?: string } = {
        asset: raw["asset"] as string,
        origin: raw["origin"] as string,
        author: raw["author"] as string,
        license: raw["license"] as string,
      };
      if (typeof raw["sha256"] === "string") entry.sha256 = raw["sha256"];
      if (typeof raw["notes"] === "string") entry.notes = raw["notes"];
      out.push({ entry, indexPath: base });
    }
  }
  return out;
}

export function loadPack(adapter: PackInputAdapter): LoadResult {
  const issues: ValidationIssue[] = [];
  const rawFiles = Array.from(new Set(adapter.listFiles().map((f) => f.replace(/\\/g, "/").replace(/^\.\//, "")))).sort();
  const yamlParsed = new Map<string, ParsedYaml>();
  const markdown = new Map<string, string>();

  for (const file of rawFiles) {
    const lower = file.toLowerCase();
    if (lower.endsWith(".yaml") || lower.endsWith(".yml")) {
      const text = adapter.readText(file);
      if (text === null) {
        issues.push(makeIssue("error", "E-REF", file, [], "no se pudo leer el archivo YAML listado por el adaptador"));
        continue;
      }
      scanPrivacy(file, text, issues);
      try {
        const doc = parseYaml(text, file);
        yamlParsed.set(file, { file, text, doc, value: doc.value });
      } catch (err) {
        if (err instanceof YamlError) {
          issues.push(makeIssue("error", "E-SCHEMA", file, [], "YAML no válido: " + err.message, { line: err.line }));
        } else {
          issues.push(makeIssue("error", "E-SCHEMA", file, [], "YAML no válido: " + String(err)));
        }
      }
    } else if (lower.endsWith(".md")) {
      const text = adapter.readText(file);
      if (text !== null) {
        markdown.set(file, text);
        scanPrivacy(file, text, issues);
      }
    }
  }

  const yamlFiles = Array.from(yamlParsed.values()).sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));

  // Versión de contrato del pack: la fija la etiqueta `schema` de pack.yaml.
  // Solo `garage-twin/vehicle-pack@0.2` activa el contrato v0.2; cualquier otro
  // valor (incluido @0.1, ausente o desconocido) se valida con el esquema v0.1,
  // que rechaza las etiquetas no reconocidas con E-SCHEMA.
  const packParsedForVersion = yamlParsed.get("pack.yaml");
  const manifestSchemaLabel =
    packParsedForVersion !== undefined && isRecord(packParsedForVersion.value) && typeof packParsedForVersion.value["schema"] === "string"
      ? (packParsedForVersion.value["schema"] as string)
      : null;
  const contractVersion: ContractVersion = manifestSchemaLabel === "garage-twin/vehicle-pack@0.2" ? "0.2" : "0.1";
  const expectedLabel = (doc: "vehicle" | "sources" | "states"): string => "garage-twin/" + doc + "@" + contractVersion;

  const ctxFor = (docKind: string, file: string, prefix: ReadonlyArray<string | number> = []): StructuralContext => ({
    docKind,
    file,
    parsed: yamlParsed.get(file),
    issues,
    prefix,
    contractVersion,
  });

  const checkContractLabel = (doc: "vehicle" | "sources" | "states", file: string, parsed: ParsedYaml): void => {
    if (!isRecord(parsed.value)) return;
    const actual = parsed.value["schema"];
    const expected = expectedLabel(doc);
    if (typeof actual === "string" && actual !== expected) {
      issues.push(
        makeIssue("error", "E-SCHEMA", file, ["schema"], "el documento declara schema '" + actual + "' pero el pack usa el contrato " + contractVersion + " (se esperaba '" + expected + "')", {
          line: lineFor(parsed, ["schema"]),
          hint: "Todos los documentos raíz del pack deben declarar la misma versión de esquema; migra el pack completo o mantén las etiquetas @0.1.",
        }),
      );
    }
  };

  // 1. Manifiesto.
  let manifest: { doc: PackManifest; file: string; parsed: ParsedYaml } | null = null;
  const packParsed = yamlParsed.get("pack.yaml");
  if (packParsed === undefined) {
    if (!adapter.exists("pack.yaml")) {
      issues.push(makeIssue("error", "E-REF", "pack.yaml", [], "falta pack.yaml (manifiesto del Vehicle Pack)"));
    }
  } else {
    runSchema(ctxFor("pack", "pack.yaml"), "packDocument", packParsed.value);
    if (isRecord(packParsed.value)) {
      manifest = { doc: packParsed.value as unknown as PackManifest, file: "pack.yaml", parsed: packParsed };
    }
  }

  // 2. vehicle.yaml y sources.yaml referenciados por el manifiesto.
  let vehicle: { doc: VehicleDocument; file: string } | null = null;
  let sources: { doc: SourcesDocument; file: string } | null = null;

  const vehicleFile = manifest !== null && typeof manifest.doc.vehicle_ref === "string" && manifest.doc.vehicle_ref.trim() !== "" ? manifest.doc.vehicle_ref : "vehicle.yaml";
  if (!yamlParsed.has(vehicleFile)) {
    const exists = adapter.exists(vehicleFile);
    if (!exists || yamlParsed.has(vehicleFile) === false) {
      // Solo emite E-REF si el archivo no existe o no se pudo parsear como YAML.
      if (!adapter.exists(vehicleFile)) {
        issues.push(makeIssue("error", "E-REF", vehicleFile, [], "vehicle_ref apunta a un archivo inexistente: " + vehicleFile));
      }
    }
  } else {
    const vp = yamlParsed.get(vehicleFile) as ParsedYaml;
    checkContractLabel("vehicle", vehicleFile, vp);
    runSchema(ctxFor("vehicle", vehicleFile), "vehicleDocument", vp.value);
    if (isRecord(vp.value)) vehicle = { doc: vp.value as unknown as VehicleDocument, file: vehicleFile };
  }

  const sourcesFile = manifest !== null && typeof manifest.doc.sources_ref === "string" && manifest.doc.sources_ref.trim() !== "" ? manifest.doc.sources_ref : "sources.yaml";
  if (!yamlParsed.has(sourcesFile)) {
    if (!adapter.exists(sourcesFile)) {
      issues.push(makeIssue("error", "E-REF", sourcesFile, [], "sources_ref apunta a un archivo inexistente: " + sourcesFile));
    }
  } else {
    const sp = yamlParsed.get(sourcesFile) as ParsedYaml;
    checkContractLabel("sources", sourcesFile, sp);
    runSchema(ctxFor("sources", sourcesFile), "sourcesDocument", sp.value);
    if (isRecord(sp.value)) sources = { doc: sp.value as unknown as SourcesDocument, file: sourcesFile };
  }

  if (manifest !== null && vehicle !== null && manifest.doc.id !== vehicle.doc.id) {
    issues.push(makeIssue("error", "E-REF", vehicle.file, ["id"], "vehicle.yaml id ('" + String(vehicle.doc.id) + "') no coincide con pack.yaml id ('" + String(manifest.doc.id) + "')"));
  }

  // 3. states.yaml (opcional).
  let states: { doc: DomainStatesDocument; file: string } | null = null;
  const statesParsed = yamlParsed.get("states.yaml");
  if (statesParsed !== undefined) {
    checkContractLabel("states", "states.yaml", statesParsed);
    runSchema(ctxFor("states", "states.yaml"), "domainStatesDocument", statesParsed.value);
    if (isRecord(statesParsed.value)) states = { doc: statesParsed.value as unknown as DomainStatesDocument, file: "states.yaml" };
  }

  // 4. Registro de licencias (opcional).
  let licenseEntries: Array<{ entry: LicenseEntry; indexPath: ReadonlyArray<string | number> }> = [];
  let licenseFile: string | null = null;
  const licenseParsed = yamlParsed.get("assets/licenses.yaml");
  if (licenseParsed !== undefined) {
    licenseFile = "assets/licenses.yaml";
    licenseEntries = validateLicenseRegistry(licenseFile, licenseParsed, issues);
  }

  // 5. Entidades en subdirectorios.
  const entitySpecs: ReadonlyArray<EntityWrapperSpec> = [
    { dir: "specs/", def: "Spec", wrapperKey: "specs" },
    { dir: "parts/", def: "Part", wrapperKey: "parts" },
    { dir: "tools/", def: "Tool", wrapperKey: "tools" },
    { dir: "consumables/", def: "Consumable", wrapperKey: "consumables" },
    { dir: "procedures/", def: "Procedure", wrapperKey: "procedures" },
    { dir: "diagnostics/", def: "DiagnosticCase", wrapperKey: "diagnostics" },
  ];
  const extraSpecs: Array<{ spec: Spec; file: string; index: number }> = [];
  const parts: Array<{ part: Part; file: string; index: number }> = [];
  const tools: Array<{ tool: Tool; file: string; index: number }> = [];
  const consumables: Array<{ consumable: Consumable; file: string; index: number }> = [];
  const proceduresOut: Array<{ procedure: Procedure; file: string; index: number }> = [];
  const diagnosticsOut: Array<{ diag: DiagnosticCase; file: string; index: number }> = [];

  for (const parsed of yamlFiles) {
    const file = parsed.file;
    if (["pack.yaml", vehicleFile, sourcesFile, "states.yaml", "assets/licenses.yaml"].includes(file)) continue;
    let matched: EntityWrapperSpec | undefined;
    for (const cand of entitySpecs) {
      if (file.startsWith(cand.dir)) { matched = cand; break; }
    }
    if (matched === undefined) continue;
    const docKind = matched.wrapperKey.slice(0, -1);
    const wrapped = splitWrapper(parsed.value, matched.wrapperKey);
    if (wrapped !== null) {
      for (let i = 0; i < wrapped.items.length; i++) {
        const itemPath = wrapped.paths[i] as Array<string | number>;
        const ctx = ctxFor(docKind, file, itemPath);
        runSchema(ctx, matched.def, wrapped.items[i], itemPath);
        collectEntity(matched.wrapperKey, wrapped.items[i], file, i, extraSpecs, parts, tools, consumables, proceduresOut, diagnosticsOut);
      }
    } else {
      const ctx = ctxFor(docKind, file);
      runSchema(ctx, matched.def, parsed.value, []);
      collectEntity(matched.wrapperKey, parsed.value, file, 0, extraSpecs, parts, tools, consumables, proceduresOut, diagnosticsOut);
    }
  }

  const model: PackModel = {
    contractVersion,
    files: rawFiles,
    markdown,
    yamlFiles,
    manifest,
    vehicle,
    sources,
    states,
    extraSpecs,
    parts,
    tools,
    consumables,
    procedures: proceduresOut,
    diagnostics: diagnosticsOut,
    licenseEntries,
    licenseFile,
  };
  return { model, issues };
}

function collectEntity(
  wrapperKey: string,
  raw: unknown,
  file: string,
  index: number,
  extraSpecs: Array<{ spec: Spec; file: string; index: number }>,
  parts: Array<{ part: Part; file: string; index: number }>,
  toolsOut: Array<{ tool: Tool; file: string; index: number }>,
  consumables: Array<{ consumable: Consumable; file: string; index: number }>,
  proceduresOut: Array<{ procedure: Procedure; file: string; index: number }>,
  diagnosticsOut: Array<{ diag: DiagnosticCase; file: string; index: number }>,
): void {
  if (!isRecord(raw)) return;
  if (wrapperKey === "specs") extraSpecs.push({ spec: raw as unknown as Spec, file, index });
  else if (wrapperKey === "parts") parts.push({ part: raw as unknown as Part, file, index });
  else if (wrapperKey === "tools") toolsOut.push({ tool: raw as unknown as Tool, file, index });
  else if (wrapperKey === "consumables") consumables.push({ consumable: raw as unknown as Consumable, file, index });
  else if (wrapperKey === "procedures") proceduresOut.push({ procedure: raw as unknown as Procedure, file, index });
  else if (wrapperKey === "diagnostics") diagnosticsOut.push({ diag: raw as unknown as DiagnosticCase, file, index });
}

export function scanBundlePrivacy(bundle: CompiledBundle, canonicalJsonText: string, issues: ValidationIssue[]): void {
  // El bundle ya se validó; se escanea su forma serializada canónica por si alguna
  // concatenación generada produjera un token con forma de VIN.
  for (const line of findVinLikeTokens(canonicalJsonText)) {
    issues.push(
      makeIssue("error", "E-PRIVACY", "pack.bundle.json", [], "posible VIN (token de 17 caracteres con forma de VIN) en el bundle compilado (línea " + String(line) + ")", {
        line,
      }),
    );
  }
  void bundle;
}
