// Validación semántica del Vehicle Pack v0.1: reglas de los códigos E-* de
// docs/schemas/README.md §7.1 más los códigos estructurales propios.
// Lógica pura: solo lee a través del PackInputAdapter inyectado.

import type {
  ApproximationReportEntry,
  CompileOptions,
  Consumable,
  DiagnosticCase,
  DomainState,
  LicenseEntry,
  PackInputAdapter,
  Part,
  Procedure,
  RiskLevel,
  Severity,
  SourceRecord,
  Spec,
  Step,
  Tool,
  ValidationIssue,
} from "./types.ts";
import type { PackModel } from "./validate.ts";
import { makeIssue, pointerOf } from "./validate.ts";
import {
  SUPPORT_POINTS_NAMESPACE,
  evaluateConditions,
  isRecord,
  missingCriticalProfileFields,
  nonEmptyString,
  parseSpecRef,
} from "./util.ts";
import { compareRational, getUnit, isKnownUnit, isTextualUnit, toRational } from "./units.ts";

export interface AssetRefInfo {
  readonly kinds: Set<string>;
  readonly referencedBy: string[];
}

export interface SemanticSummary {
  readonly specs: ReadonlyArray<Spec>;
  readonly stateCatalog: ReadonlyMap<string, DomainState>;
  readonly assetRefs: ReadonlyMap<string, AssetRefInfo>;
  readonly executableProcedureIds: ReadonlyArray<string>;
  readonly approximations: ReadonlyArray<ApproximationReportEntry>;
}

const ASSET_2D_PATTERN = /^assets\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9][A-Za-z0-9._-]*\.svg$/;
const ASSET_3D_PATTERN = /^assets\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9][A-Za-z0-9._-]*\.glb$/;
const RULE_PATTERN = /^([a-z][a-z0-9_-]*(?:\.[a-z0-9][a-z0-9_-]*)+)\s*==\s*(.+)$/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const SUPPORT_POINTS_ID = /^lift\.support_points\./;

// ¿La spec declara bloque approximation? (ADR-0014 §2). El bloque puede ser inválido:
// la forma la valida el esquema y la reporta como E-APPROX-FIELDS; aquí solo se detecta.
function approximationBlockOf(spec: unknown): Record<string, unknown> | null {
  if (!isRecord(spec)) return null;
  const raw = spec["approximation"];
  return isRecord(raw) ? raw : null;
}

function hasApproximation(spec: unknown): boolean {
  if (!isRecord(spec)) return false;
  const raw = spec["approximation"];
  return raw !== undefined && raw !== null;
}

interface NormalizedStepEffect {
  readonly state: string;
  readonly value: boolean;
  readonly explicitValue: boolean;
}

// Efecto v0.2: cadena = estado que asigna true; objeto { state, value } = asigna value.
function normalizeStepEffects(rawEffects: ReadonlyArray<unknown>): NormalizedStepEffect[] {
  const out: NormalizedStepEffect[] = [];
  for (const raw of rawEffects) {
    if (typeof raw === "string") {
      out.push({ state: raw, value: true, explicitValue: false });
    } else if (isRecord(raw) && typeof raw["state"] === "string" && typeof raw["value"] === "boolean") {
      out.push({ state: raw["state"] as string, value: raw["value"] as boolean, explicitValue: true });
    }
  }
  return out;
}

function ruleOutcome(rule: unknown): { stateId: string; expected: boolean } | null {
  if (typeof rule !== "string") return null;
  const m = RULE_PATTERN.exec(rule);
  if (m === null) return null;
  const literal = (m[2] as string).trim();
  if (literal !== "true" && literal !== "false") return null;
  return { stateId: m[1] as string, expected: literal === "true" };
}

interface ProtectedGateInfo {
  readonly hasPositive: boolean;
  readonly hasNegative: boolean;
}

// Gate efectivo sobre un estado: safety_gate (rule) o check state booleano.
function protectedGateInfo(checks: ReadonlyArray<unknown>, stateId: string): ProtectedGateInfo {
  let hasPositive = false;
  let hasNegative = false;
  for (const chk of checks) {
    if (!isRecord(chk)) continue;
    if (chk["type"] === "safety_gate") {
      const r = ruleOutcome(chk["rule"]);
      if (r !== null && r.stateId === stateId) {
        if (r.expected) hasPositive = true;
        else hasNegative = true;
      }
    } else if (chk["type"] === "state") {
      if (chk["state"] === stateId && typeof chk["equals"] === "boolean") {
        if (chk["equals"] === true) hasPositive = true;
        else hasNegative = true;
      }
    }
  }
  return { hasPositive, hasNegative };
}

function collectReferencedStates(steps: ReadonlyArray<unknown>, finalChecks: ReadonlyArray<unknown>): Set<string> {
  const ids = new Set<string>();
  const addChecks = (checks: unknown): void => {
    if (!Array.isArray(checks)) return;
    for (const chk of checks) {
      if (!isRecord(chk)) continue;
      if (chk["type"] === "safety_gate") {
        const r = ruleOutcome(chk["rule"]);
        if (r !== null) ids.add(r.stateId);
      } else if (chk["type"] === "state" && typeof chk["state"] === "string") {
        ids.add(chk["state"]);
      }
    }
  };
  for (const raw of steps) {
    if (!isRecord(raw)) continue;
    for (const ef of normalizeStepEffects(Array.isArray(raw["effects"]) ? (raw["effects"] as unknown[]) : [])) ids.add(ef.state);
    if (Array.isArray(raw["preconditions"])) {
      for (const pre of raw["preconditions"]) if (typeof pre === "string") ids.add(pre);
    }
    addChecks(raw["checks"]);
  }
  addChecks(finalChecks);
  return ids;
}

function pathInFile(model: PackModel, file: string, wrapperKey: string, index: number, rel: ReadonlyArray<string | number>): Array<string | number> {
  const parsed = model.yamlFiles.find((p) => p.file === file);
  if (parsed !== undefined && isRecord(parsed.value) && Array.isArray(parsed.value[wrapperKey]) && Object.keys(parsed.value).length === 1) {
    return [wrapperKey, index, ...rel];
  }
  return [...rel];
}

function lineAt(model: PackModel, file: string, path: ReadonlyArray<string | number>): number | undefined {
  const parsed = model.yamlFiles.find((p) => p.file === file);
  if (parsed === undefined) return undefined;
  let cur = path.slice();
  for (;;) {
    const line = parsed.doc.lineOf(cur);
    if (line !== undefined) return line;
    if (cur.length === 0) return undefined;
    cur = cur.slice(0, cur.length - 1);
  }
}

function bytesToLatin1(bytes: Uint8Array): string {
  let out = "";
  const chunk = 8192;
  for (let i = 0; i < bytes.length; i += chunk) {
    const end = Math.min(bytes.length, i + chunk);
    let part = "";
    for (let j = i; j < end; j++) part += String.fromCharCode(bytes[j] as number);
    out += part;
  }
  return out;
}

export function validateSemantics(
  model: PackModel,
  adapter: PackInputAdapter,
  options: CompileOptions,
  issues: ValidationIssue[],
): SemanticSummary {
  const add = (
    severity: Severity,
    code: string,
    file: string,
    path: ReadonlyArray<string | number>,
    message: string,
    hint?: string,
  ): void => {
    const line = lineAt(model, file, path);
    const opts: { hint?: string; line?: number } = {};
    if (hint !== undefined) opts.hint = hint;
    if (line !== undefined) opts.line = line;
    issues.push(makeIssue(severity, code, file, path, message, opts));
  };
  const alreadyAt = (file: string, path: ReadonlyArray<string | number>): boolean => {
    const ptr = pointerOf(path);
    return issues.some((i) => i.file === file && i.path === ptr);
  };
  const err = (code: string, file: string, path: ReadonlyArray<string | number>, message: string, hint?: string): void => add("error", code, file, path, message, hint);
  const warn = (code: string, file: string, path: ReadonlyArray<string | number>, message: string, hint?: string): void => add("warning", code, file, path, message, hint);

  const manifest = model.manifest?.doc ?? null;
  const manifestFile = model.manifest?.file ?? "pack.yaml";
  const sourcesDoc = model.sources?.doc ?? null;
  const sourcesFile = model.sources?.file ?? "sources.yaml";
  const vehicle = model.vehicle?.doc ?? null;
  const vehicleFile = model.vehicle?.file ?? "vehicle.yaml";
  const profile = vehicle !== null && isRecord(vehicle.unit_profile) ? vehicle.unit_profile : null;
  const visual3dActive = options.visual3dActive === true;

  // ---------- A. Fuentes ----------
  const sourceOrder = Array.isArray(sourcesDoc?.sources) ? (sourcesDoc?.sources as unknown[]) : [];
  const sourceMap = new Map<string, { rec: SourceRecord; index: number }>();
  for (let i = 0; i < sourceOrder.length; i++) {
    const raw = sourceOrder[i];
    if (!isRecord(raw)) continue;
    const rec = raw as unknown as SourceRecord;
    if (typeof rec.id !== "string") continue;
    if (sourceMap.has(rec.id)) {
      err("E-DUP", sourcesFile, ["sources", i, "id"], "ID de fuente duplicado: '" + rec.id + "' (ya definido en la posición " + String(sourceMap.get(rec.id)?.index) + ")");
      continue;
    }
    sourceMap.set(rec.id, { rec, index: i });
  }

  // ---------- B. Specs ----------
  interface SpecEntry {
    readonly spec: Spec;
    readonly file: string;
    readonly path: Array<string | number>;
  }
  const specEntries: SpecEntry[] = [];
  if (vehicle !== null && Array.isArray(vehicle.candidate_specs)) {
    const candidates = vehicle.candidate_specs as unknown[];
    for (let i = 0; i < candidates.length; i++) {
      const raw = candidates[i];
      if (!isRecord(raw)) continue;
      specEntries.push({ spec: raw as unknown as Spec, file: vehicleFile, path: ["candidate_specs", i] });
    }
  }
  for (const extra of model.extraSpecs) {
    specEntries.push({ spec: extra.spec, file: extra.file, path: pathInFile(model, extra.file, "specs", extra.index, []) });
  }
  const specById = new Map<string, SpecEntry>();
  for (const entry of specEntries) {
    const spec = entry.spec;
    if (typeof spec.id !== "string") continue;
    const prev = specById.get(spec.id);
    if (prev !== undefined) {
      err("E-DUP", entry.file, [...entry.path, "id"], "ID de spec duplicado: '" + spec.id + "' (ya definido en " + prev.file + " " + pointerOf(prev.path) + ")");
      continue;
    }
    specById.set(spec.id, entry);
  }

  if (vehicle !== null && profile !== null) {
    const missing = missingCriticalProfileFields(profile);
    for (const field of missing) {
      warn(
        "E-UNIT",
        vehicleFile,
        ["unit_profile", field],
        "perfil de unidad de referencia incompleto: '" + field + "' es null; las specs verified no pueden confirmarse aplicables a la unidad hasta completarlo",
        "Completa el perfil de unidad de referencia o no uses specs verificadas en pasos ejecutables.",
      );
    }
  }

  const verifiedSourceChecked = new Set<string>();
  for (const entry of specEntries) {
    const spec = entry.spec;
    const base = entry.path;
    // Unidad y valor.
    const unitInfo = typeof spec.unit === "string" ? getUnit(spec.unit) : undefined;
    if (typeof spec.unit === "string" && unitInfo === undefined && !alreadyAt(entry.file, [...base, "unit"])) {
      err("E-UNIT", entry.file, [...base, "unit"], "unidad desconocida fuera del registro v0.1: '" + spec.unit + "'");
    }
    if (typeof spec.value === "number" && unitInfo !== undefined && unitInfo.kind === "textual") {
      err("E-UNIT", entry.file, [...base, "value"], "spec con valor numérico y unidad textual '" + spec.unit + "' no es medible");
    }
    if (spec.tolerance !== undefined) {
      if (typeof spec.value !== "number") {
        err("E-UNIT", entry.file, [...base, "tolerance"], "tolerance solo es válida en specs con valor numérico");
      } else if (isRecord(spec.tolerance)) {
        const tol = spec.tolerance as unknown as Record<string, unknown>;
        const tolUnitRaw = typeof tol["unit"] === "string" ? (tol["unit"] as string) : spec.unit;
        const tolUnit = typeof tolUnitRaw === "string" ? getUnit(tolUnitRaw) : undefined;
        const tolPath: Array<string | number> = [...base, "tolerance"];
        if (tolUnit === undefined) {
          if (!alreadyAt(entry.file, [...tolPath, "unit"])) err("E-UNIT", entry.file, [...tolPath, "unit"], "tolerance.unit fuera del registro v0.1: '" + String(tolUnitRaw) + "'");
        } else if (tolUnit.kind !== "numeric") {
          err("E-UNIT", entry.file, tolPath, "tolerance no puede usar la unidad textual '" + tolUnitRaw + "'");
        } else if (unitInfo !== undefined && unitInfo.kind === "numeric" && tolUnit.dimension !== unitInfo.dimension) {
          err("E-UNIT", entry.file, tolPath, "tolerance.unit '" + tolUnitRaw + "' tiene dimensión " + tolUnit.dimension + " incompatible con la unidad de la spec '" + spec.unit + "' (" + unitInfo.dimension + ")");
        }
        if (tol["kind"] === "range") {
          const min = tol["min"];
          const max = tol["max"];
          if (typeof min === "number" && typeof max === "number") {
            const rMin = toRational(min);
            const rMax = toRational(max);
            if (rMin !== null && rMax !== null && compareRational(rMin, rMax) > 0) {
              err("E-UNIT", entry.file, tolPath, "tolerance.kind range con min > max (" + String(min) + " > " + String(max) + "); la tolerancia es inválida");
            }
          }
        }
      }
    }
    // source_refs existen.
    const refs = Array.isArray(spec.source_refs) ? spec.source_refs : [];
    for (const ref of refs) {
      if (typeof ref !== "string") continue;
      if (!sourceMap.has(ref)) {
        err("E-REF", entry.file, [...base, "source_refs"], "spec '" + String(spec.id) + "' referencia una fuente no registrada: '" + ref + "'");
      }
    }
    // Aproximaciones de identificación (ADR-0014 §2 y §3): bloque opcional, spec siempre unverified,
    // sin tolerancia, con fuentes, unidad textual y valor no numérico.
    const rawApproximation = (spec as unknown as Record<string, unknown>)["approximation"];
    if (rawApproximation !== undefined) {
      const approxPath: Array<string | number> = [...base, "approximation"];
      if (!isRecord(rawApproximation)) {
        if (!alreadyAt(entry.file, approxPath)) {
          err(
            "E-APPROX-FIELDS",
            entry.file,
            approxPath,
            "spec '" + String(spec.id) + "': approximation debe ser un objeto con scope, basis, caution y declared_on",
            "Declara el bloque completo según ADR-0014 §2 o retíralo.",
          );
        }
      } else {
        const scope = rawApproximation["scope"];
        if (scope !== "identification" && !alreadyAt(entry.file, [...approxPath, "scope"])) {
          err(
            "E-APPROX-FIELDS",
            entry.file,
            [...approxPath, "scope"],
            "spec '" + String(spec.id) + "': approximation.scope debe ser 'identification' (se encontró " + JSON.stringify(scope ?? null) + ")",
            "El único alcance admitido es un dato de identificación no crítico para la seguridad (ADR-0014 §1.1 y §1.3).",
          );
        }
        for (const field of ["basis", "caution", "declared_on"] as const) {
          const value = rawApproximation[field];
          if (!nonEmptyString(value) && !alreadyAt(entry.file, [...approxPath, field])) {
            err(
              "E-APPROX-FIELDS",
              entry.file,
              [...approxPath, field],
              "spec '" + String(spec.id) + "': approximation." + field + " es obligatorio y no puede estar vacío",
              "Declara " + field + " con texto no vacío: es la trazabilidad y la cautela visible de la aproximación (ADR-0014 §2).",
            );
          }
        }
        const declaredOn = rawApproximation["declared_on"];
        if (typeof declaredOn === "string" && declaredOn.trim() !== "" && !ISO_DATE_PATTERN.test(declaredOn) && !alreadyAt(entry.file, [...approxPath, "declared_on"])) {
          err(
            "E-APPROX-FIELDS",
            entry.file,
            [...approxPath, "declared_on"],
            "spec '" + String(spec.id) + "': approximation.declared_on debe ser una fecha ISO AAAA-MM-DD (se encontró '" + declaredOn + "')",
          );
        }
        const declaredBy = rawApproximation["declared_by"];
        if (declaredBy !== undefined && !nonEmptyString(declaredBy) && !alreadyAt(entry.file, [...approxPath, "declared_by"])) {
          err(
            "E-APPROX-FIELDS",
            entry.file,
            [...approxPath, "declared_by"],
            "spec '" + String(spec.id) + "': approximation.declared_by es opcional, pero si se declara debe ser texto no vacío",
          );
        }
      }
      if (spec.status !== "unverified") {
        err(
          "E-APPROX-FIELDS",
          entry.file,
          [...base, "status"],
          "spec '" + String(spec.id) + "': una aproximación debe declararse con status: unverified (se encontró '" + String(spec.status) + "')",
          "Una aproximación no es una verificación: no eleva el estado de ningún dato (ADR-0014 §1.4).",
        );
      }
      if (spec.tolerance !== undefined) {
        err(
          "E-APPROX-FIELDS",
          entry.file,
          [...base, "tolerance"],
          "spec '" + String(spec.id) + "': una aproximación de identificación no puede declarar tolerance",
          "Las mediciones y tolerancias son valores de seguridad y exigen una spec verified y aplicable (ADR-0014 §1.3).",
        );
      }
      if (refs.length === 0) {
        err(
          "E-APPROX-FIELDS",
          entry.file,
          [...base, "source_refs"],
          "spec '" + String(spec.id) + "': una aproximación debe declarar source_refs no vacío (la mejor evidencia disponible)",
          "Registra la fuente en sources.yaml y cítala en source_refs (ADR-0014 §1.1).",
        );
      }
      if (typeof spec.unit === "string" && !isTextualUnit(spec.unit) && !alreadyAt(entry.file, [...base, "unit"])) {
        err(
          "E-APPROX-FIELDS",
          entry.file,
          [...base, "unit"],
          "spec '" + String(spec.id) + "': la unidad de una aproximación debe ser textual de identificación (se encontró '" + spec.unit + "')",
          "Las aproximaciones solo se admiten en datos de identificación (números de pieza y descriptivos asimilables); nunca en pares, capacidades, holguras ni secuencias (ADR-0014 §1.1 y §1.3).",
        );
      }
      if (typeof spec.value === "number") {
        err(
          "E-APPROX-FIELDS",
          entry.file,
          [...base, "value"],
          "spec '" + String(spec.id) + "': una aproximación de identificación no puede tener valor numérico",
          "Un valor numérico es un dato de servicio o de seguridad y exige una spec verified y aplicable (ADR-0014 §1.3).",
        );
      }
      // Defensa en profundidad: el namespace reservado de puntos de soporte nunca admite aproximaciones.
      if (typeof spec.id === "string" && SUPPORT_POINTS_ID.test(spec.id)) {
        err(
          "E-APPROX-CONTEXT",
          entry.file,
          approxPath,
          "spec '" + spec.id + "': el namespace reservado lift.support_points.* no admite aproximaciones",
          "Los puntos de soporte son un valor de seguridad: exigen una spec verified y aplicable a la unidad (ADR-0014 §1.3).",
        );
      }
    }
    if (spec.status === "verified") {
      if (refs.length === 0) {
        err("E-SOURCE", entry.file, [...base, "source_refs"], "spec verified sin source_refs: '" + String(spec.id) + "'");
      }
      const recordLocal = (fieldPath: Array<string | number>, message: string): void => {
        if (!alreadyAt(sourcesFile, fieldPath)) err("E-SOURCE", sourcesFile, fieldPath, message);
      };
      for (const ref of refs) {
        if (typeof ref !== "string") continue;
        const found = sourceMap.get(ref);
        if (found === undefined) continue;
        const rec = found.rec;
        if (verifiedSourceChecked.has(ref)) continue;
        verifiedSourceChecked.add(ref);
        if (rec.status !== "located") {
          recordLocal(["sources", found.index, "status"], "la fuente '" + ref + "' no está located (status: " + String(rec.status) + "); no puede respaldar una spec verified");
        }
        if (rec.applies_to_unit !== true) {
          recordLocal(["sources", found.index, "applies_to_unit"], "la fuente '" + ref + "' no tiene applies_to_unit: true; no puede respaldar una spec verified");
        }
        for (const field of ["publisher", "edition", "market", "notes"] as const) {
          if (!nonEmptyString(rec[field])) {
            recordLocal(["sources", found.index, field], "la fuente '" + ref + "' citada por una spec verified no tiene '" + field + "'");
          }
        }
        if (!nonEmptyString(rec.url) && !nonEmptyString(rec.locator)) {
          recordLocal(["sources", found.index], "la fuente '" + ref + "' no tiene url ni locator");
        }
        if (!nonEmptyString(rec.accessed) && !nonEmptyString(sourcesDoc?.accessed)) {
          recordLocal(["sources", found.index], "el registro de fuentes no tiene 'accessed'");
        }
      }
      // Aplicabilidad a la unidad de referencia del pack: aviso a nivel de pack (el error
      // solo se produce si un procedimiento ejecutable usa la spec).
      const failures = evaluateConditions(spec.conditions, profile ?? {});
      for (const failure of failures) {
        if (failure.code === "E-UNIT") continue; // ya se avisó una vez a nivel de perfil
        warn(
          "E-SPEC-COND",
          entry.file,
          [...base, "conditions"],
          "spec verified '" + String(spec.id) + "' no aplica a la unidad de referencia del pack: " + failure.message + " (solo es error si un procedimiento ejecutable la usa)",
        );
      }
    }
  }

  // ---------- C. Estados ----------
  const stateCatalog = new Map<string, DomainState>();
  const stateOrder = Array.isArray(model.states?.doc.states) ? (model.states?.doc.states as unknown[]) : [];
  for (let i = 0; i < stateOrder.length; i++) {
    const raw = stateOrder[i];
    if (!isRecord(raw)) continue;
    const decl = raw as unknown as DomainState;
    const base: Array<string | number> = ["states", i];
    if (typeof decl.id !== "string") continue;
    if (stateCatalog.has(decl.id)) {
      err("E-DUP", "states.yaml", [...base, "id"], "ID de estado duplicado: '" + decl.id + "'");
      continue;
    }
    stateCatalog.set(decl.id, decl);
    if (decl.type !== "boolean") err("E-STATE-TYPE", "states.yaml", [...base, "type"], "estado '" + decl.id + "': type debe ser boolean en v0.1");
    if (typeof decl.initial !== "boolean") err("E-STATE-TYPE", "states.yaml", [...base, "initial"], "estado '" + decl.id + "': initial debe ser booleano");
    if (Object.prototype.hasOwnProperty.call(raw, "values")) err("E-STATE-TYPE", "states.yaml", [...base, "values"], "estado '" + decl.id + "': 'values' no está admitido en v0.1 (solo booleanos)");
    if (decl.id === "vehicle.supported_on_jack_stands") {
      if (decl.type !== "boolean" || decl.initial !== false || decl.protected !== true) {
        err("E-STATE-TYPE", "states.yaml", base, "vehicle.supported_on_jack_stands debe declararse con type: boolean, initial: false y protected: true");
      }
    }
    if (Object.prototype.hasOwnProperty.call(raw, "protected") && typeof (raw as Record<string, unknown>)["protected"] !== "boolean") {
      err("E-STATE-TYPE", "states.yaml", [...base, "protected"], "estado '" + decl.id + "': protected debe ser booleano");
    }
    const srefs = Array.isArray(decl.source_refs) ? decl.source_refs : [];
    for (const ref of srefs) {
      if (typeof ref === "string" && !sourceMap.has(ref)) {
        err("E-REF", "states.yaml", [...base, "source_refs"], "estado '" + decl.id + "' referencia una fuente no registrada: '" + ref + "'");
      }
    }
  }

  const requireState = (stateId: string, file: string, path: ReadonlyArray<string | number>, context: string): DomainState | null => {
    const decl = stateCatalog.get(stateId);
    if (decl === undefined) {
      const suffix = model.states === null ? " (no existe states.yaml)" : "";
      err("E-STATE-UNDECLARED", file, path, "estado no declarado en states.yaml: '" + stateId + "'" + suffix + " — " + context, "Declara el estado en states.yaml (type boolean, initial booleano, description) o corrige el ID.");
      return null;
    }
    return decl;
  };

  // ---------- F. Visual bindings y assets ----------
  const assetRefs = new Map<string, { kinds: Set<string>; referencedBy: string[] }>();
  const recordAssetRef = (asset: string, kind: string, subject: string): void => {
    let info = assetRefs.get(asset);
    if (info === undefined) {
      info = { kinds: new Set<string>(), referencedBy: [] };
      assetRefs.set(asset, info);
    }
    info.kinds.add(kind);
    if (!info.referencedBy.includes(subject)) info.referencedBy.push(subject);
  };

  const checkVisual = (raw: unknown, file: string, path: Array<string | number>, subject: string): void => {
    if (!isRecord(raw)) return;
    const b2 = raw["schematic_2d"];
    if (!isRecord(b2)) {
      if (!alreadyAt(file, [...path, "schematic_2d"])) {
        err("E-VISUAL-2D", file, path, subject + ": falta visual_bindings.schematic_2d (binding 2D obligatorio)");
      }
    } else if (typeof b2["asset"] === "string" && typeof b2["node_id"] === "string") {
      const asset = b2["asset"] as string;
      const nodeId = b2["node_id"] as string;
      recordAssetRef(asset, "2d", subject + " [" + file + " " + pointerOf(path) + "]");
      if (!ASSET_2D_PATTERN.test(asset)) {
        if (!alreadyAt(file, [...path, "schematic_2d", "asset"])) err("E-VISUAL-2D", file, [...path, "schematic_2d", "asset"], subject + ": asset 2D inválido '" + asset + "' (debe ser assets/….svg)");
      } else if (!adapter.exists(asset)) {
        err("E-VISUAL-2D", file, [...path, "schematic_2d", "asset"], subject + ": asset 2D inexistente '" + asset + "'", "Crea el SVG en assets/ o corrige la ruta.");
      } else {
        const svg = adapter.readText(asset);
        if (svg === null) {
          err("E-VISUAL-2D", file, [...path, "schematic_2d", "asset"], subject + ": no se pudo leer el SVG '" + asset + "'");
        } else {
          const escaped = nodeId.replace(/[.*+?^$()|[\]\\{}]/g, "\\$&");
          const re = new RegExp("id\\s*=\\s*[\"']" + escaped + "[\"']");
          if (!re.test(svg)) {
            err("E-VISUAL-2D", file, [...path, "schematic_2d", "node_id"], subject + ": node_id '" + nodeId + "' no existe en '" + asset + "'", "Añade el id al SVG o corrige node_id.");
          }
        }
      }
    }
    const b3 = raw["model_3d"];
    if (isRecord(b3) && typeof b3["asset"] === "string" && typeof b3["node_id"] === "string") {
      const asset3 = b3["asset"] as string;
      const node3 = b3["node_id"] as string;
      recordAssetRef(asset3, "3d", subject + " [" + file + " " + pointerOf(path) + "]");
      const active3d = visual3dActive || manifest?.scope?.risk_policy?.visual_3d_optional === false;
      if (!active3d) {
        warn(
          "E-VISUAL-3D",
          file,
          [...path, "model_3d"],
          subject + ": binding 3D declarado (" + asset3 + ") con el módulo 3D inactivo; se ignora y se usa el 2D (aviso en modo 2D)",
        );
      } else if (!ASSET_3D_PATTERN.test(asset3)) {
        err("E-VISUAL-3D", file, [...path, "model_3d", "asset"], subject + ": asset 3D inválido '" + asset3 + "' (debe ser assets/….glb)");
      } else if (!adapter.exists(asset3)) {
        err("E-VISUAL-3D", file, [...path, "model_3d", "asset"], subject + ": asset 3D inexistente '" + asset3 + "'");
      } else {
        const bytes = adapter.readBytes(asset3);
        const text = bytes === null ? "" : bytesToLatin1(bytes);
        if (!text.includes(node3)) {
          err("E-VISUAL-3D", file, [...path, "model_3d", "node_id"], subject + ": node_id '" + node3 + "' no encontrado en '" + asset3 + "'");
        }
        const clip = b3["clip"];
        if (typeof clip === "string" && clip.length > 0 && !text.includes(clip)) {
          err("E-VISUAL-3D", file, [...path, "model_3d", "clip"], subject + ": clip '" + clip + "' no encontrado en '" + asset3 + "'");
        }
      }
    }
  };

  // ---------- D. Catálogo: parts / tools / consumables ----------
  // Referencias de catálogo a specs (único contexto donde una aproximación es admisible).
  const catalogRefsBySpec = new Map<string, string[]>();
  const recordCatalogRef = (specId: string, subject: string): void => {
    const list = catalogRefsBySpec.get(specId);
    if (list === undefined) {
      catalogRefsBySpec.set(specId, [subject]);
      return;
    }
    if (!list.includes(subject)) list.push(subject);
  };
  const partMap = new Map<string, Part>();
  for (const item of model.parts) {
    const part = item.part;
    if (typeof part.id !== "string") continue;
    if (partMap.has(part.id)) {
      err("E-DUP", item.file, [...pathInFile(model, item.file, "parts", item.index, []), "id"], "ID de pieza duplicado: '" + part.id + "'");
      continue;
    }
    partMap.set(part.id, part);
  }
  const toolMap = new Map<string, Tool>();
  for (const item of model.tools) {
    const tool = item.tool;
    if (typeof tool.id !== "string") continue;
    if (toolMap.has(tool.id)) {
      err("E-DUP", item.file, [...pathInFile(model, item.file, "tools", item.index, []), "id"], "ID de herramienta duplicado: '" + tool.id + "'");
      continue;
    }
    toolMap.set(tool.id, tool);
  }
  const consumableMap = new Map<string, Consumable>();
  for (const item of model.consumables) {
    const consumable = item.consumable;
    if (typeof consumable.id !== "string") continue;
    if (consumableMap.has(consumable.id)) {
      err("E-DUP", item.file, [...pathInFile(model, item.file, "consumables", item.index, []), "id"], "ID de consumible duplicado: '" + consumable.id + "'");
      continue;
    }
    consumableMap.set(consumable.id, consumable);
  }
  for (const item of model.parts) {
    const part = item.part;
    if (typeof part.id !== "string") continue;
    const base = pathInFile(model, item.file, "parts", item.index, []);
    if (typeof part.parent === "string") {
      if (part.parent === part.id) {
        err("E-REF", item.file, [...base, "parent"], "pieza '" + part.id + "' es su propia pieza padre");
      } else if (!partMap.has(part.parent)) {
        err("E-REF", item.file, [...base, "parent"], "pieza '" + part.id + "' referencia una pieza padre inexistente: '" + part.parent + "'");
      } else {
        const visited = new Set<string>([part.id]);
        let cursor: string | null | undefined = part.parent;
        let depth = 0;
        while (typeof cursor === "string" && depth < 64) {
          if (visited.has(cursor)) {
            err("E-REF", item.file, [...base, "parent"], "ciclo en la jerarquía de piezas detectado en '" + part.id + "'");
            break;
          }
          visited.add(cursor);
          cursor = partMap.get(cursor)?.parent;
          depth++;
        }
      }
    }
    for (const ref of Array.isArray(part.spec_refs) ? part.spec_refs : []) {
      if (typeof ref !== "string") continue;
      recordCatalogRef(ref, "parts[" + part.id + "]");
      if (!specById.has(ref)) {
        err("E-REF", item.file, [...base, "spec_refs"], "pieza '" + part.id + "' referencia una spec inexistente: '" + ref + "'");
      }
    }
    if (part.visual_bindings !== undefined) checkVisual(part.visual_bindings, item.file, [...base, "visual_bindings"], "pieza '" + part.id + "'");
  }
  for (const item of model.consumables) {
    const consumable = item.consumable;
    if (typeof consumable.id !== "string") continue;
    const base = pathInFile(model, item.file, "consumables", item.index, []);
    for (const ref of Array.isArray(consumable.spec_refs) ? consumable.spec_refs : []) {
      if (typeof ref !== "string") continue;
      recordCatalogRef(ref, "consumables[" + consumable.id + "]");
      if (!specById.has(ref)) {
        err("E-REF", item.file, [...base, "spec_refs"], "consumible '" + consumable.id + "' referencia una spec inexistente: '" + ref + "'");
      }
    }
    if (consumable.visual_bindings !== undefined) checkVisual(consumable.visual_bindings, item.file, [...base, "visual_bindings"], "consumible '" + consumable.id + "'");
  }

  // ---------- E. Procedimientos ----------
  const manifestProcById = new Map<string, { entry: NonNullable<typeof manifest>["procedures"][number]; index: number }>();
  if (manifest !== null && Array.isArray(manifest.procedures)) {
    const list = manifest.procedures as unknown[];
    for (let i = 0; i < list.length; i++) {
      const raw = list[i];
      if (!isRecord(raw)) continue;
      const entry = raw as unknown as NonNullable<typeof manifest>["procedures"][number];
      if (typeof entry.id !== "string") continue;
      if (manifestProcById.has(entry.id)) {
        err("E-DUP", manifestFile, ["procedures", i, "id"], "ID de procedimiento duplicado en pack.yaml: '" + entry.id + "' (ya definido en la posición " + String(manifestProcById.get(entry.id)?.index) + ")");
        continue;
      }
      manifestProcById.set(entry.id, { entry, index: i });
    }
  }
  const manifestDiagById = new Map<string, { entry: NonNullable<typeof manifest>["diagnostics"][number]; index: number }>();
  if (manifest !== null && Array.isArray(manifest.diagnostics)) {
    const list = manifest.diagnostics as unknown[];
    for (let i = 0; i < list.length; i++) {
      const raw = list[i];
      if (!isRecord(raw)) continue;
      const entry = raw as unknown as NonNullable<typeof manifest>["diagnostics"][number];
      if (typeof entry.id !== "string") continue;
      if (manifestDiagById.has(entry.id)) {
        err("E-DUP", manifestFile, ["diagnostics", i, "id"], "ID de diagnóstico duplicado en pack.yaml: '" + entry.id + "'");
        continue;
      }
      manifestDiagById.set(entry.id, { entry, index: i });
    }
  }

  // Referencias documentales del manifiesto.
  if (manifest !== null) {
    for (let i = 0; i < (manifest.procedures as unknown[]).length; i++) {
      const raw = (manifest.procedures as unknown[])[i];
      if (!isRecord(raw)) continue;
      const entry = raw as unknown as { id?: unknown; executable?: unknown; document?: unknown };
      const id = typeof entry.id === "string" ? entry.id : "(sin id)";
      if (typeof entry.document === "string") {
        if (!adapter.exists(entry.document)) {
          err("E-REF", manifestFile, ["procedures", i, "document"], "documento inexistente para el procedimiento '" + id + "': " + entry.document);
        }
      }
      if (entry.executable === true) {
        const structured = model.procedures.filter((p) => p.procedure.id === id);
        if (structured.length === 0) {
          err("E-MANIFEST", manifestFile, ["procedures", i, "executable"], "procedimiento '" + id + "' marcado executable: true en pack.yaml sin Procedure estructurado en procedures/*.yaml");
        } else if (typeof entry.document === "string" && /\.ya?ml$/i.test(entry.document) && !structured.some((p) => p.file === entry.document)) {
          err("E-MANIFEST", manifestFile, ["procedures", i, "document"], "document apunta a '" + entry.document + "' pero el Procedure ejecutable '" + id + "' se define en " + structured.map((p) => p.file).join(", "));
        }
      }
    }
    for (let i = 0; i < (manifest.diagnostics as unknown[]).length; i++) {
      const raw = (manifest.diagnostics as unknown[])[i];
      if (!isRecord(raw)) continue;
      const entry = raw as unknown as { id?: unknown; executable?: unknown; document?: unknown };
      const id = typeof entry.id === "string" ? entry.id : "(sin id)";
      if (typeof entry.document === "string") {
        if (!adapter.exists(entry.document)) {
          err("E-REF", manifestFile, ["diagnostics", i, "document"], "documento inexistente para el diagnóstico '" + id + "': " + entry.document);
        }
      }
      if (entry.executable === true) {
        const structured = model.diagnostics.filter((d) => d.diag.id === id);
        if (structured.length === 0) {
          err("E-MANIFEST", manifestFile, ["diagnostics", i, "executable"], "diagnóstico '" + id + "' marcado executable: true en pack.yaml sin DiagnosticCase estructurado en diagnostics/*.yaml");
        } else if (typeof entry.document === "string" && /\.ya?ml$/i.test(entry.document) && !structured.some((d) => d.file === entry.document)) {
          err("E-MANIFEST", manifestFile, ["diagnostics", i, "document"], "document apunta a '" + entry.document + "' pero el DiagnosticCase '" + id + "' se define en " + structured.map((d) => d.file).join(", "));
        }
      }
    }
  }

  // Referencia a spec desde un procedimiento (error si es ejecutable; aviso si no).
  const checkSpecRef = (
    refValue: string,
    file: string,
    path: ReadonlyArray<string | number>,
    ctx: { executable: boolean; measurement: boolean; where: string },
  ): void => {
    const id = parseSpecRef(refValue);
    if (id === null) {
      err("E-REF", file, path, ctx.where + ": referencia @spec mal formada: '" + refValue + "'");
      return;
    }
    const found = specById.get(id);
    if (found === undefined) {
      err("E-REF", file, path, ctx.where + ": spec inexistente '" + id + "'");
      return;
    }
    const spec = found.spec;
    // Una aproximación de identificación nunca respalda un parámetro de paso ni una medición:
    // error siempre, con independencia de si el procedimiento es ejecutable (ADR-0014 §3).
    if (hasApproximation(spec)) {
      err(
        "E-APPROX-CONTEXT",
        file,
        path,
        ctx.where + ": la spec '" + id + "' es una aproximación de identificación y no puede respaldar un parámetro de paso ni una medición",
        "Usa una spec verified y aplicable, o deja el dato en el catálogo de piezas (parts[].spec_refs / consumables[].spec_refs).",
      );
    }
    const severity: Severity = ctx.executable ? "error" : "warning";
    if (spec.status !== "verified") {
      add(
        severity,
        "E-SPEC-UNVERIFIED",
        file,
        path,
        ctx.where + ": la spec '" + id + "' no está verified (status: " + String(spec.status) + ")",
        "Obtén fuente y verifica la spec antes de usar un procedimiento ejecutable; o no la uses en este paso.",
      );
      return;
    }
    const failures = evaluateConditions(spec.conditions, profile ?? {});
    if (failures.length > 0) {
      const failure = failures[0] as { code: string; message: string };
      add(
        severity,
        failure.code,
        file,
        path,
        ctx.where + ": la spec '" + id + "' no es aplicable a la unidad de referencia: " + failure.message,
        failure.code === "E-UNIT" ? "Completa el perfil de unidad de referencia (year, market, transmission, engine_code)." : "Usa una spec aplicable a la unidad de referencia.",
      );
    }
    if (ctx.measurement && spec.tolerance === undefined) {
      add(
        severity,
        "E-SPEC-UNVERIFIED",
        file,
        path,
        ctx.where + ": la spec '" + id + "' usada en una comprobación de medición no declara tolerance explícita",
        "Añade tolerance (symmetric o range) con fuente; sin tolerancia el motor bloquea la medición (tolerance_missing).",
      );
    }
  };

  const checkCheck = (
    raw: unknown,
    file: string,
    path: Array<string | number>,
    executable: boolean,
    where: string,
  ): void => {
    if (!isRecord(raw)) return;
    const type = raw["type"];
    if (type === "safety_gate") {
      const rule = raw["rule"];
      if (typeof rule !== "string") return; // estructural
      const m = RULE_PATTERN.exec(rule);
      if (m === null) {
        if (!alreadyAt(file, path)) err("E-SAFETY-GATE", file, path, where + ": regla safety_gate con gramática inválida: '" + rule + "'", "La regla debe ser <estado> == true|false.");
        return;
      }
      const stateId = m[1] as string;
      const literal = (m[2] as string).trim();
      requireState(stateId, file, path, where + " (regla safety_gate)");
      if (literal !== "true" && literal !== "false") {
        err("E-STATE-TYPE", file, path, where + ": literal '" + literal + "' incompatible con el estado booleano '" + stateId + "' en la regla safety_gate", "En v0.1 los estados son booleanos: el literal debe ser true o false.");
      }
    } else if (type === "state") {
      const stateId = raw["state"];
      const equals = raw["equals"];
      if (typeof stateId === "string") requireState(stateId, file, path, where + " (check state)");
      if (typeof equals !== "boolean") {
        err("E-STATE-TYPE", file, path, where + ": check.state.equals debe ser booleano (true/false) para el estado '" + String(stateId) + "'", "En v0.1 los estados son booleanos.");
      }
    } else if (type === "tool_required") {
      const toolId = raw["tool"];
      if (typeof toolId === "string" && !toolMap.has(toolId)) {
        err("E-REF", file, path, where + ": check tool_required referencia una herramienta no declarada: '" + toolId + "'");
      }
    } else if (type === "measurement") {
      const spec = raw["spec"];
      if (typeof spec === "string") {
        if (parseSpecRef(spec) === null) {
          if (!alreadyAt(file, path)) err("E-REF", file, path, where + ": check measurement con referencia mal formada: '" + spec + "'");
        } else {
          checkSpecRef(spec, file, path, { executable, measurement: true, where: where + " (check measurement)" });
        }
      }
    }
  };

  // Fases del estado protegido y gate de arranque en el suelo (solo contrato v0.2, ADR-0012).
  const validateProtectedPhasesV02 = (
    procedure: Procedure,
    file: string,
    base: ReadonlyArray<string | number>,
    steps: ReadonlyArray<unknown>,
  ): void => {
    const finalChecksRaw = Array.isArray(procedure.final_checks) ? (procedure.final_checks as unknown[]) : [];
    const referenced = collectReferencedStates(steps, finalChecksRaw);
    for (const decl of stateCatalog.values()) {
      if (decl.protected !== true) continue;
      const pid = decl.id;
      if (!referenced.has(pid)) continue;
      let active = decl.initial === true;
      let wasDeactivated = false;
      let activationSupportPoints: string | null = null;
      for (let si = 0; si < steps.length; si++) {
        const rawStep = steps[si];
        if (!isRecord(rawStep)) continue;
        const step = rawStep as unknown as Step;
        const stepId = typeof step.id === "string" ? step.id : "(sin id)";
        const stepPath: Array<string | number> = [...base, "steps", si];
        const rawEffects = Array.isArray(step.effects) ? (step.effects as unknown[]) : [];
        const effs = normalizeStepEffects(rawEffects).filter((e) => e.state === pid);
        const preconditions = Array.isArray(step.preconditions) ? step.preconditions : [];
        const checks = Array.isArray(step.checks) ? (step.checks as unknown[]) : [];
        const params: Record<string, unknown> = isRecord(step.parameters) ? (step.parameters as Record<string, unknown>) : {};
        const pre = preconditions.includes(pid);
        const gates = protectedGateInfo(checks, pid);
        const activates = effs.some((e) => e.value === true);
        const deactivates = effs.some((e) => e.value === false);
        const activeBefore = active;
        if (activeBefore) {
          if (!pre && !deactivates) {
            err("E-SAFETY-GATE", file, [...stepPath, "preconditions"], "paso '" + stepId + "': mientras el estado protegido '" + pid + "' está activo falta la precondición '" + pid + "'");
          }
          if (gates.hasNegative) {
            err("E-SAFETY-GATE", file, [...stepPath, "checks"], "paso '" + stepId + "': gate que exige '" + pid + " == false' mientras el estado protegido está activo (contradictorio)", "Mueve el gate de «vehículo en el suelo» a los pasos posteriores a la bajada/retirada (lower_vehicle).");
          }
        } else {
          if (pre) {
            err("E-SAFETY-GATE", file, [...stepPath, "preconditions"], "paso '" + stepId + "': la precondición del estado protegido '" + pid + "' solo puede exigirse mientras está activo (intervalo activación→desactivación); este paso se ejecuta con '" + pid + "' inactivo");
          }
          if (gates.hasPositive) {
            err("E-SAFETY-GATE", file, [...stepPath, "checks"], "paso '" + stepId + "': gate que exige '" + pid + " == true' con el estado protegido inactivo (contradictorio)");
          }
          if (wasDeactivated && !gates.hasNegative) {
            err("E-SAFETY-GATE", file, [...stepPath, "checks"], "paso '" + stepId + "': paso posterior a la bajada/retirada (estado protegido '" + pid + "' inactivo) sin gate ejecutable que exija '" + pid + " == false'", "Añade un check safety_gate con regla \"" + pid + " == false\" o un check state con equals: false.");
          }
        }
        if (activates) {
          if (activeBefore) {
            err("E-SAFETY-GATE", file, [...stepPath, "effects"], "paso '" + stepId + "': activa el estado protegido '" + pid + "' cuando ya está activo; falta la bajada/retirada que lo desactive antes de reactivarlo");
          } else {
            const sp = params["support_points"];
            activationSupportPoints = typeof sp === "string" ? sp : null;
            active = true;
          }
        }
        if (deactivates) {
          if (!activeBefore) {
            err("E-SAFETY-GATE", file, [...stepPath, "effects"], "paso '" + stepId + "': desactiva el estado protegido '" + pid + "' cuando no está activo (no hay activación previa vigente)");
          } else {
            const sp = params["support_points"];
            if (typeof sp === "string" && activationSupportPoints !== null && sp !== activationSupportPoints) {
              err("E-SAFETY-GATE", file, [...stepPath, "parameters", "support_points"], "paso '" + stepId + "': parameters.support_points de la bajada/retirada ('" + sp + "') debe coincidir con el de la activación vigente ('" + activationSupportPoints + "')", "Usa en la bajada los mismos puntos de apoyo verificados que en la activación.");
            }
            active = false;
            wasDeactivated = true;
            activationSupportPoints = null;
          }
        }
      }
    }
    // Gate ejecutable «vehículo en el suelo» y prohibición de arrancar con el estado protegido activo.
    for (let si = 0; si < steps.length; si++) {
      const rawStep = steps[si];
      if (!isRecord(rawStep)) continue;
      const step = rawStep as unknown as Step;
      if (step.action_type !== "start_engine") continue;
      const stepId = typeof step.id === "string" ? step.id : "(sin id)";
      const stepPath: Array<string | number> = [...base, "steps", si];
      const pid = "vehicle.supported_on_jack_stands";
      const preconditions = Array.isArray(step.preconditions) ? step.preconditions : [];
      const checks = Array.isArray(step.checks) ? (step.checks as unknown[]) : [];
      if (stateCatalog.has(pid)) {
        const gates = protectedGateInfo(checks, pid);
        if (!gates.hasNegative) {
          err("E-SAFETY-GATE", file, [...stepPath, "checks"], "paso start_engine '" + stepId + "': falta el gate ejecutable «vehículo en el suelo» que exija '" + pid + " == false'", "Añade un check safety_gate con regla \"" + pid + " == false\" (o un check state con equals: false).");
        }
        if (gates.hasPositive) {
          err("E-SAFETY-GATE", file, [...stepPath, "checks"], "paso start_engine '" + stepId + "': prohibido exigir '" + pid + " == true' en un arranque");
        }
      } else {
        requireState(pid, file, [...stepPath, "checks"], "paso start_engine '" + stepId + "' (gate vehículo en el suelo)");
        err("E-SAFETY-GATE", file, [...stepPath, "checks"], "paso start_engine '" + stepId + "': falta el gate ejecutable «vehículo en el suelo» sobre '" + pid + "' (estado no declarado en states.yaml)");
      }
      if (preconditions.includes(pid)) {
        err("E-SAFETY-GATE", file, [...stepPath, "preconditions"], "paso start_engine '" + stepId + "': no puede exigir la precondición del estado protegido '" + pid + "' (prohibido arrancar con el vehículo sobre soportes de gato)");
      }
    }
  };

  let executableProcedureIds: string[] = [];
  const stepIdsSeen = new Map<string, string>();
  const procedureIdsSeen = new Map<string, string>();

  for (const item of model.procedures) {
    const procedure = item.procedure as Procedure;
    const file = item.file;
    const base = pathInFile(model, file, "procedures", item.index, []);
    if (typeof procedure.id !== "string") continue;
    if (procedureIdsSeen.has(procedure.id)) {
      err("E-DUP", file, [...base, "id"], "ID de procedimiento duplicado: '" + procedure.id + "' (ya definido en " + String(procedureIdsSeen.get(procedure.id)) + ")");
      continue;
    }
    procedureIdsSeen.set(procedure.id, file);
    const manifestHit = manifestProcById.get(procedure.id);
    const mEntry = manifestHit?.entry;
    const executable = mEntry !== undefined && mEntry.executable === true;
    if (mEntry === undefined) {
      err("E-MANIFEST", file, base, "Procedure estructurado '" + procedure.id + "' sin entrada correspondiente en pack.yaml (procedures[])");
    } else {
      if (procedure.title !== mEntry.title) {
        err("E-MANIFEST", file, [...base, "title"], "el título del Procedure '" + procedure.id + "' no coincide con pack.yaml");
      }
      if (procedure.status !== mEntry.status) {
        err("E-MANIFEST", file, [...base, "status"], "el status del Procedure '" + procedure.id + "' ('" + String(procedure.status) + "') no coincide con pack.yaml ('" + String(mEntry.status) + "')");
      }
      if (procedure.risk !== mEntry.risk) {
        err("E-MANIFEST", file, [...base, "risk"], "el risk del Procedure '" + procedure.id + "' no coincide con pack.yaml");
      }
      if (executable && procedure.status !== "validated") {
        err("E-MANIFEST", file, [...base, "status"], "procedimiento ejecutable '" + procedure.id + "' debe tener status validated");
      }
      if (executable) executableProcedureIds.push(procedure.id);
    }

    // Referencias de procedimiento.
    for (const ref of Array.isArray(procedure.tools) ? procedure.tools : []) {
      if (typeof ref === "string" && !toolMap.has(ref)) err("E-REF", file, [...base, "tools"], "procedimiento '" + procedure.id + "' referencia una herramienta inexistente: '" + ref + "'");
    }
    for (const ref of Array.isArray(procedure.parts) ? procedure.parts : []) {
      if (typeof ref === "string" && !partMap.has(ref)) err("E-REF", file, [...base, "parts"], "procedimiento '" + procedure.id + "' referencia una pieza inexistente: '" + ref + "'");
    }
    for (const ref of Array.isArray(procedure.consumables) ? procedure.consumables : []) {
      if (typeof ref === "string" && !consumableMap.has(ref)) err("E-REF", file, [...base, "consumables"], "procedimiento '" + procedure.id + "' referencia un consumible inexistente: '" + ref + "'");
    }
    for (const ref of Array.isArray(procedure.prerequisites) ? procedure.prerequisites : []) {
      if (typeof ref === "string") requireState(ref, file, [...base, "prerequisites"], "procedimiento '" + procedure.id + "' (prerequisites)");
    }

    const steps = Array.isArray(procedure.steps) ? (procedure.steps as unknown[]) : [];
    let firstSupportActivation = -1;
    let hasSafetyGateCheck = false;
    for (let si = 0; si < steps.length; si++) {
      const rawStep = steps[si];
      if (!isRecord(rawStep)) continue;
      const step = rawStep as unknown as Step;
      const stepPath: Array<string | number> = [...base, "steps", si];
      const stepId = typeof step.id === "string" ? step.id : "(sin id)";
      if (typeof step.id === "string") {
        if (stepIdsSeen.has(step.id)) {
          err("E-DUP", file, [...stepPath, "id"], "ID de paso duplicado: '" + step.id + "' (ya definido en " + String(stepIdsSeen.get(step.id)) + ")");
        } else {
          stepIdsSeen.set(step.id, file);
        }
      }
      if (typeof step.target === "string" && !partMap.has(step.target)) {
        err("E-REF", file, [...stepPath, "target"], "paso '" + stepId + "': target no es una pieza declarada: '" + step.target + "'");
      }
      if (typeof step.tool === "string" && !toolMap.has(step.tool)) {
        err("E-REF", file, [...stepPath, "tool"], "paso '" + stepId + "': tool no es una herramienta declarada: '" + step.tool + "'");
      }
      const preconditions = Array.isArray(step.preconditions) ? step.preconditions : [];
      for (const ref of preconditions) {
        if (typeof ref === "string") requireState(ref, file, [...stepPath, "preconditions"], "paso '" + stepId + "' (preconditions)");
      }
      const effects = Array.isArray(step.effects) ? (step.effects as unknown[]) : [];
      const normalizedEffects = normalizeStepEffects(effects);
      const protectedEffects: Array<{ id: string; decl: DomainState | null; value: boolean }> = [];
      for (const ref of effects) {
        if (typeof ref === "string") {
          const decl = requireState(ref, file, [...stepPath, "effects"], "paso '" + stepId + "' (effects)");
          if (decl !== null && decl.protected === true) protectedEffects.push({ id: ref, decl, value: true });
        } else if (model.contractVersion === "0.2" && isRecord(ref) && typeof ref["state"] === "string" && typeof ref["value"] === "boolean") {
          const sid = ref["state"] as string;
          const decl = requireState(sid, file, [...stepPath, "effects"], "paso '" + stepId + "' (effects)");
          if (decl !== null && decl.protected === true) protectedEffects.push({ id: sid, decl, value: ref["value"] as boolean });
        }
      }
      if (model.contractVersion === "0.2") {
        const seenStates = new Set<string>();
        const reportedDup = new Set<string>();
        for (const ef of normalizedEffects) {
          if (seenStates.has(ef.state)) {
            if (!reportedDup.has(ef.state)) {
              reportedDup.add(ef.state);
              err("E-DUP", file, [...stepPath, "effects"], "paso '" + stepId + "': estado duplicado en effects ('" + ef.state + "')", "Declara cada estado una sola vez en effects del paso con un único valor booleano.");
            }
          } else {
            seenStates.add(ef.state);
          }
        }
      }
      const params: Record<string, unknown> = isRecord(step.parameters) ? (step.parameters as Record<string, unknown>) : {};
      const paramKeys = Object.keys(params);
      for (const key of paramKeys) {
        const val = params[key];
        const pPath: Array<string | number> = [...stepPath, "parameters", key];
        if (key === "support_points") {
          if (!(typeof val === "string" && SUPPORT_POINTS_NAMESPACE.test(val)) && !alreadyAt(file, pPath)) {
            err("E-SAFETY-GATE", file, pPath, "paso '" + stepId + "': parameters.support_points debe ser @spec(lift.support_points.<…>) (namespace reservado)", "Usa una spec verified y aplicable del namespace lift.support_points.*.");
          }
          if (typeof val === "string" && SUPPORT_POINTS_NAMESPACE.test(val)) {
            checkSpecRef(val, file, pPath, { executable, measurement: false, where: "paso '" + stepId + "' (support_points)" });
          }
        } else if (typeof val === "string" && val.startsWith("@spec(")) {
          checkSpecRef(val, file, pPath, { executable, measurement: false, where: "paso '" + stepId + "' (parameters." + key + ")" });
        }
      }
      // Parámetros críticos por acción.
      if (step.action_type === "torque") {
        if (!Object.prototype.hasOwnProperty.call(params, "torque")) {
          err("E-REF", file, [...stepPath, "parameters"], "paso torque '" + stepId + "': falta parameters.torque (debe ser @spec(id) verificada)");
        } else if (!(typeof params["torque"] === "string" && parseSpecRef(params["torque"] as string) !== null)) {
          const p = [...stepPath, "parameters", "torque"];
          if (!alreadyAt(file, p)) err("E-SPEC-UNVERIFIED", file, p, "paso torque '" + stepId + "': valor literal en parameters.torque no permitido; usa @spec(id) de una spec verified");
        }
      }
      if (step.action_type === "fill") {
        if (!Object.prototype.hasOwnProperty.call(params, "volume")) {
          err("E-REF", file, [...stepPath, "parameters"], "paso fill '" + stepId + "': falta parameters.volume (debe ser @spec(id) verificada)");
        } else if (!(typeof params["volume"] === "string" && parseSpecRef(params["volume"] as string) !== null)) {
          const p = [...stepPath, "parameters", "volume"];
          if (!alreadyAt(file, p)) err("E-SPEC-UNVERIFIED", file, p, "paso fill '" + stepId + "': valor literal en parameters.volume no permitido; usa @spec(id) de una spec verified");
        }
      }
      if (step.action_type === "drain" && Object.prototype.hasOwnProperty.call(params, "volume")) {
        if (!(typeof params["volume"] === "string" && parseSpecRef(params["volume"] as string) !== null)) {
          const p = [...stepPath, "parameters", "volume"];
          if (!alreadyAt(file, p)) err("E-SPEC-UNVERIFIED", file, p, "paso drain '" + stepId + "': valor literal en parameters.volume no permitido; usa @spec(id) de una spec verified");
        }
      }
      const checks = Array.isArray(step.checks) ? (step.checks as unknown[]) : [];
      let hasMeasurementCheck = false;
      for (let ci = 0; ci < checks.length; ci++) {
        const chk = checks[ci];
        if (isRecord(chk)) {
          if (chk["type"] === "measurement") hasMeasurementCheck = true;
          if (chk["type"] === "safety_gate") hasSafetyGateCheck = true;
        }
        checkCheck(chk, file, [...stepPath, "checks", ci], executable, "paso '" + stepId + "'");
      }
      if (step.action_type === "measure" && !hasMeasurementCheck) {
        err("E-REF", file, [...stepPath, "checks"], "paso measure '" + stepId + "': falta un check measurement con @spec(id)");
      }
      if (step.safety_gate === true) {
        const hasGate = checks.some((c) => isRecord(c) && (c["type"] === "safety_gate" || c["type"] === "tool_required"));
        if (!hasGate) {
          err("E-SAFETY-GATE", file, stepPath, "paso '" + stepId + "': safety_gate: true sin ningún check safety_gate ni tool_required", "Añade un check safety_gate o tool_required.");
        }
      }
      const hasSafetyTool = checks.some((c) => {
        if (!isRecord(c) || c["type"] !== "tool_required" || typeof c["tool"] !== "string") return false;
        const tool = toolMap.get(c["tool"] as string);
        return tool !== undefined && tool.safety_equipment === true;
      });
      // Efecto de activación sobre estado protegido: reglas de la sección 7 del ADR-0003.
      const activationProtected = protectedEffects.filter((p) => p.value === true);
      const deactivationProtected = protectedEffects.filter((p) => p.value === false);
      if (activationProtected.length > 0) {
        const ids = activationProtected.map((p) => p.id).join(", ");
        // v0.1: la activación exige procedimiento validated y executable: true también en compilación (ADR-0003 §7; v0.1 intacto).
        // v0.2 (corrección P1-01, ADR-0012 §4.1): el compilador valida todos los requisitos de seguridad con
        // independencia del estado del procedimiento (también draft/no ejecutable); validated + executable: true
        // se exige en la ejecución en sim-core (defensa en profundidad y rechazo de sesión) y para la promoción.
        if (model.contractVersion === "0.1" && !(procedure.status === "validated" && executable)) {
          err("E-SAFETY-GATE", file, stepPath, "paso '" + stepId + "': efecto sobre estado protegido (" + ids + ") en un procedimiento que no es validated y executable: true");
        }
        const sp = params["support_points"];
        if (!(typeof sp === "string" && SUPPORT_POINTS_NAMESPACE.test(sp))) {
          const p = [...stepPath, "parameters", "support_points"];
          if (!alreadyAt(file, p)) {
            err("E-SAFETY-GATE", file, p, "paso '" + stepId + "': efecto sobre estado protegido (" + ids + ") sin parameters.support_points en el namespace reservado lift.support_points.*");
          }
        }
        if (!hasSafetyTool) {
          err("E-SAFETY-GATE", file, stepPath, "paso '" + stepId + "': efecto sobre estado protegido (" + ids + ") sin check tool_required de una herramienta con safety_equipment: true");
        }
        if (preconditions.length === 0) {
          err("E-SAFETY-GATE", file, [...stepPath, "preconditions"], "paso '" + stepId + "': efecto sobre estado protegido (" + ids + ") sin precondiciones declaradas");
        }
      }
      // Efecto de desactivación (solo v0.2): mismos requisitos de seguridad que la
      // activación más acción lower_vehicle y precondición del propio estado protegido (ADR-0012).
      if (model.contractVersion === "0.2" && deactivationProtected.length > 0) {
        const ids = deactivationProtected.map((p) => p.id).join(", ");
        // v0.2 (corrección P1-01, ADR-0012 §4.1): el compilador exige todos los requisitos de seguridad
        // también en procedimientos draft/no ejecutables; validated + executable: true se reserva a la
        // ejecución en sim-core (defensa en profundidad y rechazo de sesión draft) y a la promoción.
        if (step.action_type !== "lower_vehicle") {
          err("E-SAFETY-GATE", file, [...stepPath, "action_type"], "paso '" + stepId + "': la desactivación del estado protegido (" + ids + ") exige action_type: lower_vehicle (bajada/retirada de soportes); se encontró '" + String(step.action_type) + "'", "Modela la bajada/retirada como un paso action_type: lower_vehicle con los mismos requisitos de seguridad que la activación.");
        }
        const sp = params["support_points"];
        if (!(typeof sp === "string" && SUPPORT_POINTS_NAMESPACE.test(sp))) {
          const p = [...stepPath, "parameters", "support_points"];
          if (!alreadyAt(file, p)) {
            err("E-SAFETY-GATE", file, p, "paso '" + stepId + "': desactivación del estado protegido (" + ids + ") sin parameters.support_points en el namespace reservado lift.support_points.*");
          }
        }
        if (!hasSafetyTool) {
          err("E-SAFETY-GATE", file, stepPath, "paso '" + stepId + "': desactivación del estado protegido (" + ids + ") sin check tool_required de una herramienta con safety_equipment: true");
        }
        if (preconditions.length === 0) {
          err("E-SAFETY-GATE", file, [...stepPath, "preconditions"], "paso '" + stepId + "': desactivación del estado protegido (" + ids + ") sin precondiciones declaradas");
        }
        for (const entry of deactivationProtected) {
          if (!preconditions.includes(entry.id)) {
            err("E-SAFETY-GATE", file, [...stepPath, "preconditions"], "paso '" + stepId + "': la desactivación del estado protegido '" + entry.id + "' exige la precondición '" + entry.id + "' (solo se puede bajar/retirar lo que está apoyado)");
          }
        }
      }
      if (step.visual_bindings !== undefined) {
        checkVisual(step.visual_bindings, file, [...stepPath, "visual_bindings"], "paso '" + stepId + "'");
      }
      if (model.contractVersion === "0.1" && effects.includes("vehicle.supported_on_jack_stands") && firstSupportActivation === -1) {
        firstSupportActivation = si;
      }
      if (step.action_type === "drain" && !preconditions.includes("vehicle.supported_on_jack_stands")) {
        err("E-SAFETY-GATE", file, [...stepPath, "preconditions"], "paso drain '" + stepId + "': paso bajo el vehículo sin la precondición de soporte 'vehicle.supported_on_jack_stands'", "Añade la precondición de estado protegido antes de trabajar bajo el vehículo.");
      }
    }
    // Pasos posteriores a la colocación de soportes: deben exigir el estado protegido.
    // En v0.1 el estado protegido no puede desactivarse y la precondición se exige hasta el final;
    // en v0.2 rige el modelo de fases activación→desactivación (validateProtectedPhasesV02).
    if (model.contractVersion === "0.1" && firstSupportActivation !== -1) {
      for (let si = firstSupportActivation + 1; si < steps.length; si++) {
        const rawStep = steps[si];
        if (!isRecord(rawStep)) continue;
        const step = rawStep as unknown as Step;
        const pre = Array.isArray(step.preconditions) ? step.preconditions : [];
        if (!pre.includes("vehicle.supported_on_jack_stands")) {
          err(
            "E-SAFETY-GATE",
            file,
            [...base, "steps", si, "preconditions"],
            "paso '" + String(step.id) + "': posterior a la colocación de soportes sin la precondición 'vehicle.supported_on_jack_stands'",
          );
        }
      }
    }
    // Verificación final y riesgo alto.
    const finalChecks = Array.isArray(procedure.final_checks) ? (procedure.final_checks as unknown[]) : [];
    for (let fi = 0; fi < finalChecks.length; fi++) {
      const chk = finalChecks[fi];
      if (isRecord(chk) && chk["type"] === "safety_gate") hasSafetyGateCheck = true;
      checkCheck(chk, file, [...base, "final_checks", fi], executable, "procedimiento '" + procedure.id + "' (final_checks)");
    }
    if (procedure.risk === "high") {
      const toolList = Array.isArray(procedure.tools) ? procedure.tools : [];
      if (toolList.length === 0) {
        err("E-SAFETY-GATE", file, [...base, "tools"], "procedimiento de riesgo alto '" + procedure.id + "' sin herramientas declaradas");
      }
      const hasSafetyEquipment = toolList.some((id) => typeof id === "string" && toolMap.get(id)?.safety_equipment === true);
      if (!hasSafetyEquipment) {
        err("E-SAFETY-GATE", file, [...base, "tools"], "procedimiento de riesgo alto '" + procedure.id + "' sin EPI: ninguna herramienta con safety_equipment: true");
      }
      if (!hasSafetyGateCheck) {
        err("E-SAFETY-GATE", file, base, "procedimiento de riesgo alto '" + procedure.id + "' sin ningún check safety_gate");
      }
      if (finalChecks.length === 0) {
        err("E-SAFETY-GATE", file, [...base, "final_checks"], "procedimiento de riesgo alto '" + procedure.id + "' sin final_checks (verificación final)");
      }
    }
    if (model.contractVersion === "0.2") {
      validateProtectedPhasesV02(procedure, file, base, steps);
    }
  }

  // ---------- F. Diagnósticos estructurados ----------
  const diagIdsSeen = new Map<string, string>();
  for (const item of model.diagnostics) {
    const diag = item.diag as DiagnosticCase;
    const file = item.file;
    const base = pathInFile(model, file, "diagnostics", item.index, []);
    if (typeof diag.id !== "string") continue;
    if (diagIdsSeen.has(diag.id)) {
      err("E-DUP", file, [...base, "id"], "ID de diagnóstico duplicado: '" + diag.id + "'");
      continue;
    }
    diagIdsSeen.set(diag.id, file);
    const mEntry = manifestDiagById.get(diag.id);
    if (mEntry === undefined) {
      err("E-MANIFEST", file, base, "DiagnosticCase estructurado '" + diag.id + "' sin entrada correspondiente en pack.yaml (diagnostics[])");
    } else {
      const e = mEntry.entry;
      if (diag.title !== e.title) err("E-MANIFEST", file, [...base, "title"], "el título del DiagnosticCase '" + diag.id + "' no coincide con pack.yaml");
      if (diag.status !== e.status) err("E-MANIFEST", file, [...base, "status"], "el status del DiagnosticCase '" + diag.id + "' no coincide con pack.yaml");
      if (diag.risk !== e.risk) err("E-MANIFEST", file, [...base, "risk"], "el risk del DiagnosticCase '" + diag.id + "' no coincide con pack.yaml");
      if (diag.synthetic !== e.synthetic) err("E-MANIFEST", file, [...base, "synthetic"], "el campo synthetic del DiagnosticCase '" + diag.id + "' no coincide con pack.yaml");
    }
    const itemIds = new Map<string, number>();
    const sections: ReadonlyArray<readonly [string, unknown]> = [
      ["tests", diag.tests],
      ["data_model", diag.data_model],
      ["repair_actions", diag.repair_actions],
      ["verification", diag.verification],
    ];
    for (const section of sections) {
      const list = Array.isArray(section[1]) ? (section[1] as unknown[]) : [];
      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        if (!isRecord(it) || typeof it["id"] !== "string") continue;
        if (itemIds.has(it["id"] as string)) {
          err("E-DUP", file, [...base, section[0], i, "id"], "ID de elemento de diagnóstico duplicado: '" + String(it["id"]) + "'");
        } else {
          itemIds.set(it["id"] as string, i);
        }
      }
    }
  }

  // ---------- G. Licencias de assets ----------
  const licenseByAsset = new Map<string, { entry: LicenseEntry; path: Array<string | number> }>();
  for (const item of model.licenseEntries) {
    if (licenseByAsset.has(item.entry.asset)) {
      err("E-LICENSE", "assets/licenses.yaml", item.indexPath, "asset registrado dos veces en licencias: '" + item.entry.asset + "'");
      continue;
    }
    licenseByAsset.set(item.entry.asset, { entry: item.entry, path: [...item.indexPath] });
  }
  for (const [asset, info] of Array.from(assetRefs.entries()).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))) {
    const exists = adapter.exists(asset);
    const lic = licenseByAsset.get(asset);
    if (exists) {
      if (lic === undefined) {
        err(
          "E-LICENSE",
          "assets/licenses.yaml",
          ["assets"],
          "asset sin licencia registrada: '" + asset + "' (referenciado en " + info.referencedBy.join("; ") + ")",
          "Registra origen, autor y licencia del asset en assets/licenses.yaml.",
        );
      } else if (typeof lic.entry.sha256 === "string") {
        const bytes = adapter.readBytes(asset);
        if (bytes !== null) {
          // La comprobación de hash se hace en el compilador (necesita sha256); aquí solo se anota.
          void bytes;
        }
      }
    }
    for (const kind of info.kinds) {
      if (kind === "3d" && info.kinds.size === 1 && !visual3dActive) {
        // Ya se emitió el aviso E-VISUAL-3D en el binding.
        void kind;
      }
    }
  }
  for (const [asset, lic] of Array.from(licenseByAsset.entries()).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))) {
    if (!assetRefs.has(asset) && !adapter.exists(asset)) {
      warn("E-LICENSE", "assets/licenses.yaml", lic.path, "asset registrado en licencias que no existe en el pack: '" + asset + "'");
    }
  }

  const specsSummary: Spec[] = [];
  for (const entry of specEntries) {
    const first = typeof entry.spec.id === "string" ? specById.get(entry.spec.id) : undefined;
    if (first === entry) specsSummary.push(entry.spec);
  }

  // Sección de auditoría: una entrada por spec con bloque approximation (ADR-0014 §3).
  const approximations: ApproximationReportEntry[] = [];
  for (const entry of specEntries) {
    const spec = entry.spec;
    if (typeof spec.id !== "string") continue;
    if (specById.get(spec.id) !== entry) continue; // ID duplicado: solo cuenta la primera definición
    const approx = approximationBlockOf(spec);
    if (approx === null) continue;
    const text = (key: string): string => (typeof approx[key] === "string" ? (approx[key] as string) : "");
    approximations.push({
      id: spec.id,
      scope: text("scope"),
      basis: text("basis"),
      caution: text("caution"),
      declared_on: text("declared_on"),
      declared_by: typeof approx["declared_by"] === "string" ? (approx["declared_by"] as string) : null,
      source_refs: (Array.isArray(spec.source_refs) ? spec.source_refs : []).filter((r): r is string => typeof r === "string"),
      referenced_by: (catalogRefsBySpec.get(spec.id) ?? []).slice().sort(),
    });
  }
  approximations.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  return {
    specs: specsSummary,
    stateCatalog,
    assetRefs,
    executableProcedureIds,
    approximations,
  };
}

export function validateLicenseHashes(model: PackModel, adapter: PackInputAdapter, sha256HexFromBytes: (b: Uint8Array) => string, issues: ValidationIssue[]): void {
  const seen = new Set<string>();
  for (const item of model.licenseEntries) {
    const entry = item.entry;
    if (seen.has(entry.asset)) continue;
    seen.add(entry.asset);
    if (typeof entry.sha256 !== "string") continue;
    if (!adapter.exists(entry.asset)) continue;
    const bytes = adapter.readBytes(entry.asset);
    if (bytes === null) continue;
    const actual = sha256HexFromBytes(bytes);
    if (actual !== entry.sha256.toLowerCase()) {
      issues.push(
        makeIssue("error", "E-LICENSE", "assets/licenses.yaml", item.indexPath, "sha256 registrado para '" + entry.asset + "' no coincide con el archivo (registrado " + entry.sha256.toLowerCase() + ", real " + actual + ")"),
      );
    }
  }
  void model;
}
