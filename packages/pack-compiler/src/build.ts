// Construcción determinista del bundle compilado y de los artefactos derivados:
// pack.bundle.json, pack.hash, assets.manifest.json, search.index.json y compile.report.json.

import { canonicalJson, canonicalPrettyJson } from "./canonical.ts";
import { sha256HexFromBytes, utf8Encode } from "./sha256.ts";
import { extractPersistentNotice } from "./notice.ts";
import type {
  ApproximationReportEntry,
  AssetManifestEntry,
  AssetsManifest,
  CompiledBundle,
  CompileOptions,
  CompileReport,
  Consumable,
  DiagnosticCase,
  DomainState,
  PackInputAdapter,
  Part,
  Procedure,
  SearchIndex,
  SearchIndexEntry,
  SourceRecord,
  Spec,
  Tool,
  ValidationIssue,
} from "./types.ts";
import type { PackModel } from "./validate.ts";
import type { SemanticSummary } from "./semantics.ts";

function cmp(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function sortRawById<T>(items: ReadonlyArray<T>): T[] {
  return items.slice().sort((a, b) => {
    const ai = typeof a === "object" && a !== null ? String((a as Record<string, unknown>)["id"] ?? "") : "";
    const bi = typeof b === "object" && b !== null ? String((b as Record<string, unknown>)["id"] ?? "") : "";
    return cmp(ai, bi);
  });
}

export function buildBundle(model: PackModel, summary: SemanticSummary): CompiledBundle {
  if (model.manifest === null) throw new Error("No se puede construir el bundle sin pack.yaml");
  if (model.vehicle === null) throw new Error("No se puede construir el bundle sin vehicle.yaml");
  if (model.sources === null) throw new Error("No se puede construir el bundle sin sources.yaml");
  const manifest = model.manifest.doc;
  const sourcesRaw = Array.isArray(model.sources.doc.sources) ? (model.sources.doc.sources as unknown[]) : [];

  const sources = sortRawById(sourcesRaw) as unknown as SourceRecord[];
  const specs = summary.specs.slice().sort((a, b) => cmp(String(a.id), String(b.id))) as unknown as Spec[];
  const statesRaw = Array.isArray(model.states?.doc.states) ? (model.states?.doc.states as unknown[]) : [];
  const states = sortRawById(statesRaw) as unknown as DomainState[];
  const parts = sortRawById(model.parts.map((p) => p.part)) as unknown as Part[];
  const tools = sortRawById(model.tools.map((t) => t.tool)) as unknown as Tool[];
  const consumables = sortRawById(model.consumables.map((c) => c.consumable)) as unknown as Consumable[];
  const procedures = sortRawById(model.procedures.map((p) => p.procedure)) as unknown as Procedure[];
  const diagnostics = sortRawById(model.diagnostics.map((d) => d.diag)) as unknown as DiagnosticCase[];

  const base = {
    schema_version: model.contractVersion,
    id: manifest.id,
    version: manifest.version,
    status: manifest.status,
    manifest,
    vehicle: model.vehicle.doc,
    unit_profile: model.vehicle.doc.unit_profile,
    sources_accessed: model.sources.doc.accessed,
    sources,
    specs,
    states,
    parts,
    tools,
    consumables,
    procedures,
    diagnostics,
    persistent_notice: extractPersistentNotice(model.markdown.get("README.md") ?? null),
  };
  const hash = sha256HexFromBytes(utf8Encode(canonicalJson(base)));
  return { ...base, pack_hash: hash } as unknown as CompiledBundle;
}

export function buildReport(
  model: PackModel,
  bundle: CompiledBundle | null,
  issues: ReadonlyArray<ValidationIssue>,
  options: CompileOptions,
  assetCount: number = 0,
  approximations: ReadonlyArray<ApproximationReportEntry> = [],
): CompileReport {
  const errors = issues.filter((i) => i.severity === "error");
  const warnings = issues.filter((i) => i.severity === "warning");
  const manifest = model.manifest?.doc ?? null;
  let steps = 0;
  const procedures = bundle !== null ? bundle.procedures : (model.procedures.map((p) => p.procedure) as unknown as ReadonlyArray<Procedure>);
  for (const p of procedures) {
    if (Array.isArray(p.steps)) steps += p.steps.length;
  }
  const statesCount = bundle !== null ? bundle.states.length : model.states !== null && Array.isArray(model.states.doc.states) ? model.states.doc.states.length : 0;
  const has3d = options.visual3dActive === true || manifest?.scope?.risk_policy?.visual_3d_optional === false;
  return {
    schema_version: model.contractVersion,
    ok: errors.length === 0 && bundle !== null,
    pack_id: bundle !== null ? bundle.id : manifest !== null ? manifest.id : null,
    pack_version: bundle !== null ? bundle.version : manifest !== null ? manifest.version : null,
    pack_status: bundle !== null ? bundle.status : manifest !== null ? manifest.status : null,
    pack_hash: bundle !== null ? bundle.pack_hash : null,
    visual3d_active: has3d,
    errors,
    warnings,
    // Auditoría de aproximaciones de identificación (ADR-0014 §3): no depende de leer el YAML.
    approximations,
    counts: {
      sources: bundle !== null ? bundle.sources.length : model.sources !== null && Array.isArray(model.sources.doc.sources) ? model.sources.doc.sources.length : 0,
      specs: bundle !== null ? bundle.specs.length : model.vehicle !== null && Array.isArray(model.vehicle.doc.candidate_specs) ? model.vehicle.doc.candidate_specs.length + model.extraSpecs.length : 0,
      states: statesCount,
      parts: bundle !== null ? bundle.parts.length : model.parts.length,
      tools: bundle !== null ? bundle.tools.length : model.tools.length,
      consumables: bundle !== null ? bundle.consumables.length : model.consumables.length,
      procedures: bundle !== null ? bundle.procedures.length : model.procedures.length,
      diagnostics: bundle !== null ? bundle.diagnostics.length : model.diagnostics.length,
      assets: assetCount,
      steps,
    },
  };
}

export function buildAssetsManifest(
  bundle: CompiledBundle,
  model: PackModel,
  summary: SemanticSummary,
  adapter: Pick<PackInputAdapter, "exists" | "readBytes">,
): AssetsManifest {
  const licenseByAsset = new Map<string, { license: string; author: string; origin: string }>();
  for (const item of model.licenseEntries) {
    if (!licenseByAsset.has(item.entry.asset)) {
      licenseByAsset.set(item.entry.asset, {
        license: item.entry.license,
        author: item.entry.author,
        origin: item.entry.origin,
      });
    }
  }
  const assets: AssetManifestEntry[] = [];
  for (const asset of Array.from(summary.assetRefs.keys()).sort(cmp)) {
    const exists = adapter.exists(asset);
    const bytes = exists ? adapter.readBytes(asset) : null;
    const lic = licenseByAsset.get(asset);
    assets.push({
      asset,
      exists,
      sha256: bytes !== null ? sha256HexFromBytes(bytes) : null,
      bytes: bytes !== null ? bytes.length : null,
      license:
        lic !== undefined
          ? { registered: true, license: lic.license, author: lic.author, origin: lic.origin }
          : { registered: false, license: null, author: null, origin: null },
    });
  }
  return { schema_version: "0.1", pack_id: bundle.id, assets };
}

export function buildArtifacts(
  bundle: CompiledBundle,
  model: PackModel,
  summary: SemanticSummary,
  report: CompileReport,
  adapter: Pick<PackInputAdapter, "exists" | "readBytes">,
): Record<string, string> {
  const assetsManifest = buildAssetsManifest(bundle, model, summary, adapter);

  const entries: SearchIndexEntry[] = [];
  for (const s of bundle.sources) {
    entries.push({
      kind: "source",
      id: s.id,
      parent_id: null,
      title: s.title,
      text: s.title + " · " + s.publisher + " · " + s.edition + " · " + s.market,
    });
  }
  for (const s of bundle.specs) {
    entries.push({
      kind: "spec",
      id: s.id,
      parent_id: null,
      title: s.label,
      text: s.label + " · " + String(s.value) + " " + s.unit,
    });
  }
  for (const p of bundle.procedures) {
    entries.push({ kind: "procedure", id: p.id, parent_id: null, title: p.title, text: p.title });
    for (const st of p.steps) {
      entries.push({
        kind: "step",
        id: st.id,
        parent_id: p.id,
        title: st.title,
        text: st.title + " · " + st.instruction,
      });
    }
  }
  for (const d of bundle.diagnostics) {
    entries.push({
      kind: "diagnostic",
      id: d.id,
      parent_id: null,
      title: d.title,
      text: d.title + " · " + d.symptoms.join("; "),
    });
  }
  const rank: Record<string, number> = { spec: 0, procedure: 1, step: 2, diagnostic: 3, source: 4 };
  entries.sort((a, b) => {
    const ra = rank[a.kind] ?? 9;
    const rb = rank[b.kind] ?? 9;
    if (ra !== rb) return ra - rb;
    const byId = cmp(a.id, b.id);
    if (byId !== 0) return byId;
    return cmp(a.parent_id ?? "", b.parent_id ?? "");
  });
  const searchIndex: SearchIndex = { schema_version: "0.1", pack_id: bundle.id, entries };

  const finalReport: CompileReport = {
    ...report,
    counts: { ...report.counts, assets: assetsManifest.assets.length },
  };

  return {
    "pack.bundle.json": canonicalPrettyJson(bundle),
    "pack.hash": bundle.pack_hash + "\n",
    "assets.manifest.json": canonicalPrettyJson(assetsManifest),
    "search.index.json": canonicalPrettyJson(searchIndex),
    "compile.report.json": canonicalPrettyJson(finalReport),
  };
}
