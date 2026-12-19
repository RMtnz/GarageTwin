// Orquestación del compilador: carga -> validación estructural -> validación
// semántica -> construcción del bundle (solo si no hay errores) -> artefactos.

import { canonicalPrettyJson } from "./canonical.ts";
import { sha256HexFromBytes } from "./sha256.ts";
import { loadPack, scanBundlePrivacy } from "./validate.ts";
import { validateLicenseHashes, validateSemantics } from "./semantics.ts";
import { buildArtifacts, buildBundle, buildReport } from "./build.ts";
import { createMemoryAdapter } from "./memory-input.ts";
import type { CompiledBundle, CompileOptions, CompileResult, PackInputAdapter, ValidationIssue } from "./types.ts";

export function compilePack(adapter: PackInputAdapter, options: CompileOptions = {}): CompileResult {
  const loaded = loadPack(adapter);
  const issues: ValidationIssue[] = loaded.issues.slice();
  const summary = validateSemantics(loaded.model, adapter, options, issues);
  validateLicenseHashes(loaded.model, adapter, sha256HexFromBytes, issues);
  const hasErrors = (): boolean => issues.some((i) => i.severity === "error");

  let bundle: CompiledBundle | null = null;
  if (!hasErrors()) {
    const candidate = buildBundle(loaded.model, summary);
    const canonicalText = canonicalPrettyJson(candidate);
    scanBundlePrivacy(candidate, canonicalText, issues);
    if (!hasErrors()) bundle = candidate;
  }

  const report = buildReport(loaded.model, bundle, issues, options, summary.assetRefs.size, summary.approximations);
  let files: Record<string, string> = {};
  if (bundle !== null) {
    files = buildArtifacts(bundle, loaded.model, summary, report, adapter);
  }
  return {
    ok: !hasErrors() && bundle !== null,
    bundle,
    issues: issues.slice(),
    files: bundle !== null ? files : {},
    report,
  };
}

export function compilePackFromFiles(
  files: Readonly<Record<string, string | Uint8Array>>,
  options: CompileOptions = {},
): CompileResult {
  return compilePack(createMemoryAdapter(files), options);
}
