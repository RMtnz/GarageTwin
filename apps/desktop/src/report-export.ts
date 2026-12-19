// apps/desktop/src/report-export.ts
// Exportación determinista de informe/checklist de sesión (Markdown y JSON).
// El cuerpo del informe lo produce @garage-twin/sim-core (renderReport); esta capa solo
// añade un anexo de presentación con (a) las cautelas que la UI debe mantener visibles y
// (b) la trazabilidad de las especificaciones usadas: estado de verificación, valor, reservas
// y fuente (id, título, edición, mercado, localizador, nivel de revisión), para que el
// documento se entienda sin abrir la aplicación.
// Sin reloj, sin red, sin datos de host: la misma sesión produce byte a byte el mismo export.
// No se exportan rutas locales privadas del usuario (localizadores que son rutas de archivo).

import { canonicalPrettyJson, computeProgress, renderReport, stateDigest } from "../../../packages/sim-core/src/index.ts";
import type { SessionState, SourceRecord, Spec, Step } from "../../../packages/sim-core/src/index.ts";

export interface PresentationCaution {
  readonly id: string;
  readonly step_id: string;
  readonly step_number: number | null;
  readonly title: string;
  readonly text: string;
  readonly origin: string;
}

// Cautelas de la capa de presentación. Se aplican solo si el procedimiento de la sesión
// contiene el paso referenciado; no son reglas de dominio ni modifican el pack.
// El título base no lleva número de paso: el número se calcula con la posición real del
// step_id en el procedimiento compilado de la sesión, de modo que nunca queda desalineado.
const CAUTION_TEMPLATES: ReadonlyArray<Omit<PresentationCaution, "step_number" | "title"> & { readonly base_title: string }> = Object.freeze([
  Object.freeze({
    id: "step18-lower-vehicle-modeled-transition",
    step_id: "maint.oil_and_filter.lower_vehicle_and_remove_jack_stands",
    base_title: "Cautela · bajada del vehículo y retirada de los soportes de gato (`lower_vehicle`)",
    text:
      "Este paso (action_type: lower_vehicle) es una transición modelada del contrato v0.2 (ADR-0012), " +
      "no una maniobra de taller verificada. El pack no contiene una maniobra verificada de bajada del " +
      "vehículo con gato: S-011 p. 4 omite la elevación y S-012 p. 462 solo advierte (prohíbe arrancar o " +
      "hacer funcionar el motor con el vehículo sostenido por el gato). No debe leerse como técnica de " +
      "taller verificada ni como guía para la unidad real.",
    origin: "capa de presentación apps/desktop (texto de cautela; no procede de sim-core ni del pack)",
  }),
]);

export function cautionsForState(state: SessionState): PresentationCaution[] {
  const steps = Array.isArray(state.plan.procedure.steps) ? state.plan.procedure.steps : [];
  const out: PresentationCaution[] = [];
  for (const caution of CAUTION_TEMPLATES) {
    const index = steps.findIndex((step) => String(step.id) === caution.step_id);
    if (index === -1) continue;
    const number = index + 1;
    out.push({
      id: caution.id,
      step_id: caution.step_id,
      step_number: number,
      title: caution.base_title + " · paso " + String(number),
      text: caution.text,
      origin: caution.origin,
    });
  }
  return out;
}

// ---------------------------------------------------------------- trazabilidad de specs

export interface SpecSourceTrace {
  readonly source_id: string;
  readonly title: string | null;
  readonly edition: string | null;
  readonly market: string | null;
  readonly locator: string | null;
  readonly locator_note: string | null;
  readonly review_level: string | null;
  readonly full_text_reviewed: boolean | null;
  readonly status: string | null;
}

export interface SpecApproximationTrace {
  readonly scope: string | null;
  readonly basis: string | null;
  readonly caution: string | null;
  readonly declared_on: string | null;
  readonly declared_by: string | null;
}

export interface SpecTrace {
  readonly spec_id: string;
  readonly label: string;
  readonly status: string;
  readonly value_text: string;
  readonly tolerance_text: string;
  readonly conditions_text: string;
  readonly reservation: string | null;
  readonly note: string | null;
  readonly origin: string | null;
  readonly source_refs: ReadonlyArray<string>;
  readonly sources: ReadonlyArray<SpecSourceTrace>;
  // Solo presentes si la spec declara bloque approximation (ADR-0014 §5): el export del pack
  // sin aproximaciones no cambia ni un byte.
  readonly approximate?: true;
  readonly approximation?: SpecApproximationTrace;
}

// ---------------------------------------------------------------- aproximaciones (ADR-0014 §5)

export interface ApproximationReference {
  readonly kind: "pieza" | "consumible";
  readonly item_id: string;
  readonly item_name: string;
}

export interface ApproximationTrace {
  readonly spec_id: string;
  readonly label: string;
  readonly status: string;
  readonly value_text: string;
  readonly scope: string | null;
  readonly basis: string | null;
  readonly caution: string;
  readonly caution_declared: boolean;
  readonly declared_on: string | null;
  readonly declared_by: string | null;
  readonly source_refs: ReadonlyArray<string>;
  readonly sources: ReadonlyArray<SpecSourceTrace>;
  readonly referenced_by: ReadonlyArray<ApproximationReference>;
}

export interface ApproximationChecklistLine {
  readonly kind: "pieza" | "consumible" | "sin pieza asociada";
  readonly item_id: string | null;
  readonly item_name: string | null;
  readonly spec_id: string;
  readonly label: string;
  readonly value_text: string;
  readonly status: string;
  readonly caution: string;
  readonly reference_label: "referencia orientativa";
  readonly is_purchase_instruction: false;
  readonly note: string;
}

// Textos de la capa de presentación (no proceden del pack ni del núcleo).
export const APPROXIMATION_CHIP = "Aprox.";
export const APPROXIMATION_WORKSHOP_WARNING =
  "No usar en el taller real: confirma con el catálogo oficial antes de comprar o instalar.";
export const APPROXIMATION_REFERENCE_NOTE =
  "Referencia orientativa (Aprox.): no es una instrucción de compra ni de instalación.";
const APPROXIMATION_FALLBACK_CAUTION =
  "Aproximación no verificada: usable en simulación con aviso; no usar en el taller real; confirmar con el catálogo oficial antes de comprar o instalar.";

export interface StepSpecUsage {
  readonly index: number;
  readonly step_id: string;
  readonly title: string;
  readonly spec_ids: ReadonlyArray<string>;
}

const PRIVATE_PATH_NOTE = "localizador omitido: es una ruta local privada del usuario y no se exporta";

function isPrivatePath(value: string): boolean {
  if (/^[A-Za-z]:[\\/]/.test(value)) return true;
  if (value.indexOf("\\") !== -1) return true;
  if (value.charAt(0) === "/" || value.charAt(0) === "~") return true;
  return /(^|[\s(])\/Users\//.test(value) || /(^|[\s(])\/home\//.test(value);
}

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function rawRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function approximationBlockOf(spec: unknown): Record<string, unknown> | null {
  const record = rawRecord(spec);
  if (record === null) return null;
  return rawRecord(record["approximation"]);
}

function specRefOf(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = /^@spec\(([^()]+)\)$/.exec(value);
  return match === null ? null : (match[1] as string);
}

function specsUsedByStep(step: Step): string[] {
  const ids: string[] = [];
  const parameters = step.parameters === undefined ? {} : step.parameters;
  for (const key of Object.keys(parameters)) {
    const id = specRefOf((parameters as Record<string, unknown>)[key]);
    if (id !== null && ids.indexOf(id) === -1) ids.push(id);
  }
  for (const check of Array.isArray(step.checks) ? step.checks : []) {
    if (check.type === "measurement") {
      const id = specRefOf(check.spec) ?? text(check.spec);
      if (id !== null && ids.indexOf(id) === -1) ids.push(id);
    }
  }
  return ids;
}

function valueText(spec: Spec): string {
  return String(spec.value) + (spec.unit ? " " + spec.unit : "");
}

function toleranceText(spec: Spec): string {
  const tolerance = spec.tolerance;
  if (tolerance === undefined || tolerance === null) return "sin tolerancia declarada";
  const unit = tolerance.unit ? " " + tolerance.unit : "";
  return tolerance.kind === "symmetric"
    ? "± " + String(tolerance.value) + unit
    : "[" + String(tolerance.min) + ", " + String(tolerance.max) + "]" + unit;
}

function conditionsText(spec: Spec): string {
  const conditions = spec.conditions === undefined || spec.conditions === null ? ({} as Record<string, unknown>) : (spec.conditions as unknown as Record<string, unknown>);
  const parts = [
    conditions["year"] ? "año " + String(conditions["year"]) : null,
    conditions["market"] ? "mercado " + String(conditions["market"]) : null,
    conditions["transmission"] ? "transmisión " + String(conditions["transmission"]) : null,
    conditions["engine"] ? "motor " + String(conditions["engine"]) : null,
    conditions["tire"] ? "neumático " + String(conditions["tire"]) : null,
    conditions["applies_to_unit"] === true ? "aplica a la unidad" : "no aplica a la unidad",
  ].filter((item): item is string => item !== null);
  return parts.join(" · ");
}

function sourceTrace(sourceId: string, sources: ReadonlyArray<SourceRecord>): SpecSourceTrace {
  const found = sources.find((item) => String(item.id) === sourceId);
  if (found === undefined) {
    return {
      source_id: sourceId,
      title: null,
      edition: null,
      market: null,
      locator: null,
      locator_note: "fuente no encontrada en el catálogo cargado",
      review_level: null,
      full_text_reviewed: null,
      status: null,
    };
  }
  const locator = text(found.locator);
  const privatePath = locator !== null && isPrivatePath(locator);
  return {
    source_id: sourceId,
    title: text(found.title),
    edition: text(found.edition),
    market: text(found.market),
    locator: privatePath ? null : locator,
    locator_note: privatePath ? PRIVATE_PATH_NOTE : null,
    review_level: text(found.review_level),
    full_text_reviewed: typeof found.full_text_reviewed === "boolean" ? found.full_text_reviewed : null,
    status: text(found.status),
  };
}

export function buildSpecTrace(state: SessionState, sources: ReadonlyArray<SourceRecord> = []): SpecTrace[] {
  const specs: ReadonlyArray<Spec> = Array.isArray(state.plan.specs) ? state.plan.specs : [];
  return specs.map((spec) => {
    const refs = Array.isArray(spec.source_refs) ? spec.source_refs.map((id) => String(id)) : [];
    const conditions = spec.conditions as unknown as Record<string, unknown> | undefined;
    const approx = approximationBlockOf(spec);
    return {
      spec_id: String(spec.id),
      label: String(spec.label),
      status: String(spec.status),
      value_text: valueText(spec),
      tolerance_text: toleranceText(spec),
      conditions_text: conditionsText(spec),
      reservation: conditions === undefined ? null : text(conditions["reservation"]),
      note: conditions === undefined ? null : text(conditions["note"]),
      origin: text(spec.origin),
      source_refs: refs,
      sources: refs.map((id) => sourceTrace(id, sources)),
      // Claves condicionales: solo aparecen si la spec declara aproximación.
      ...(approx === null
        ? {}
        : {
            approximate: true as const,
            approximation: {
              scope: text(approx["scope"]),
              basis: text(approx["basis"]),
              caution: text(approx["caution"]),
              declared_on: text(approx["declared_on"]),
              declared_by: text(approx["declared_by"]),
            },
          }),
    };
  });
}

// Piezas y consumibles del plan de la sesión (proyección del núcleo), en orden determinista:
// primero las piezas y después los consumibles; cada lista ya viene ordenada por id.
function planCatalogItems(state: SessionState): Array<{ kind: "pieza" | "consumible"; item: { id: unknown; name: unknown; specs: unknown } }> {
  const parts = Array.isArray(state.plan.parts) ? (state.plan.parts as unknown[]) : [];
  const consumables = Array.isArray(state.plan.consumables) ? (state.plan.consumables as unknown[]) : [];
  const out: Array<{ kind: "pieza" | "consumible"; item: { id: unknown; name: unknown; specs: unknown } }> = [];
  for (const item of parts) {
    const record = rawRecord(item);
    if (record !== null) out.push({ kind: "pieza", item: record as { id: unknown; name: unknown; specs: unknown } });
  }
  for (const item of consumables) {
    const record = rawRecord(item);
    if (record !== null) out.push({ kind: "consumible", item: record as { id: unknown; name: unknown; specs: unknown } });
  }
  return out;
}

function projectionValueText(value: unknown, unit: unknown): string {
  if (typeof value !== "number" && typeof value !== "string") return "sin valor declarado";
  const unitText = text(unit);
  return String(value) + (unitText === null ? "" : " " + unitText);
}

// Anexo «Aproximaciones»: una entrada por spec con bloque approximation (catálogo del pack) o
// marcada como aproximada en la proyección de piezas/consumibles del plan de la sesión.
// Orden por spec_id; sin reloj ni datos de host: la misma sesión produce el mismo anexo.
export function buildApproximations(
  state: SessionState,
  specs: ReadonlyArray<Spec> = [],
  sources: ReadonlyArray<SourceRecord> = [],
): ApproximationTrace[] {
  const items = planCatalogItems(state);
  const catalogById = new Map<string, Record<string, unknown>>();
  const register = (raw: unknown): void => {
    const record = rawRecord(raw);
    if (record === null || typeof record["id"] !== "string") return;
    const id = record["id"] as string;
    if (!catalogById.has(id)) catalogById.set(id, record);
  };
  for (const spec of Array.isArray(specs) ? specs : []) register(spec);
  for (const spec of Array.isArray(state.plan.specs) ? state.plan.specs : []) register(spec);

  const projectionById = new Map<string, Record<string, unknown>>();
  for (const entry of items) {
    const list = Array.isArray(entry.item.specs) ? (entry.item.specs as unknown[]) : [];
    for (const rawSpec of list) {
      const record = rawRecord(rawSpec);
      if (record === null || typeof record["spec_id"] !== "string") continue;
      if (!projectionById.has(record["spec_id"] as string)) projectionById.set(record["spec_id"] as string, record);
    }
  }

  const ids = new Set<string>();
  for (const [id, record] of catalogById) if (approximationBlockOf(record) !== null) ids.add(id);
  for (const [id, record] of projectionById) if (record["approximate"] === true) ids.add(id);

  return Array.from(ids)
    .sort()
    .map((id) => {
      const catalog = catalogById.get(id) ?? null;
      const projection = projectionById.get(id) ?? null;
      const approx = approximationBlockOf(catalog);
      const refs = catalog !== null && Array.isArray(catalog["source_refs"])
        ? (catalog["source_refs"] as unknown[]).filter((ref): ref is string => typeof ref === "string")
        : [];
      const cautionFromPack = approx === null ? null : text(approx["caution"]);
      const cautionFromProjection = projection === null ? null : text(projection["caution"]);
      const caution = cautionFromPack ?? cautionFromProjection ?? APPROXIMATION_FALLBACK_CAUTION;
      const referencedBy: ApproximationReference[] = [];
      for (const entry of items) {
        const list = Array.isArray(entry.item.specs) ? (entry.item.specs as unknown[]) : [];
        const uses = list.some((rawSpec) => {
          const record = rawRecord(rawSpec);
          return record !== null && record["spec_id"] === id;
        });
        if (uses) {
          referencedBy.push({
            kind: entry.kind,
            item_id: String(entry.item.id),
            item_name: typeof entry.item.name === "string" ? (entry.item.name as string) : "",
          });
        }
      }
      return {
        spec_id: id,
        label: (catalog === null ? null : text(catalog["label"])) ?? (projection === null ? null : text(projection["label"])) ?? id,
        status: (catalog === null ? null : text(catalog["status"])) ?? (projection === null ? null : text(projection["status"])) ?? "no declarado",
        value_text: catalog !== null
          ? projectionValueText(catalog["value"], catalog["unit"])
          : projectionValueText(projection === null ? null : projection["value"], projection === null ? null : projection["unit"]),
        scope: approx === null ? null : text(approx["scope"]),
        basis: approx === null ? null : text(approx["basis"]),
        caution,
        caution_declared: cautionFromPack !== null || cautionFromProjection !== null,
        declared_on: approx === null ? null : text(approx["declared_on"]),
        declared_by: approx === null ? null : text(approx["declared_by"]),
        source_refs: refs,
        sources: refs.map((ref) => sourceTrace(ref, sources)),
        referenced_by: referencedBy,
      };
    });
}

// Una línea de referencia orientativa por (pieza o consumible, aproximación). Nunca es una
// instrucción de compra ni de instalación: la marca `is_purchase_instruction` es siempre false.
export function buildApproximationChecklist(approximations: ReadonlyArray<ApproximationTrace>): ApproximationChecklistLine[] {
  const out: ApproximationChecklistLine[] = [];
  for (const approx of approximations) {
    const note = APPROXIMATION_REFERENCE_NOTE + " " + APPROXIMATION_WORKSHOP_WARNING;
    if (approx.referenced_by.length === 0) {
      out.push({
        kind: "sin pieza asociada",
        item_id: null,
        item_name: null,
        spec_id: approx.spec_id,
        label: approx.label,
        value_text: approx.value_text,
        status: approx.status,
        caution: approx.caution,
        reference_label: "referencia orientativa",
        is_purchase_instruction: false,
        note,
      });
      continue;
    }
    for (const ref of approx.referenced_by) {
      out.push({
        kind: ref.kind,
        item_id: ref.item_id,
        item_name: ref.item_name,
        spec_id: approx.spec_id,
        label: approx.label,
        value_text: approx.value_text,
        status: approx.status,
        caution: approx.caution,
        reference_label: "referencia orientativa",
        is_purchase_instruction: false,
        note,
      });
    }
  }
  return out;
}

export function buildStepSpecUsage(state: SessionState): StepSpecUsage[] {
  const steps: ReadonlyArray<Step> = Array.isArray(state.plan.procedure.steps) ? state.plan.procedure.steps : [];
  return steps.map((step, index) => ({
    index: index + 1,
    step_id: String(step.id),
    title: String(step.title),
    spec_ids: specsUsedByStep(step),
  }));
}

function sourceLine(source: SpecSourceTrace): string {
  const parts: string[] = [source.source_id];
  if (source.title !== null) parts.push(source.title);
  if (source.edition !== null) parts.push("edición: " + source.edition);
  if (source.market !== null) parts.push("mercado: " + source.market);
  parts.push(source.locator !== null ? "localizador: " + source.locator : "localizador: " + (source.locator_note ?? "no declarado"));
  parts.push("revisión: " + (source.review_level ?? "no declarada"));
  parts.push("texto completo revisado: " + (source.full_text_reviewed === null ? "no declarado" : source.full_text_reviewed ? "sí" : "no"));
  if (source.status !== null) parts.push("estado de la fuente: " + source.status);
  return parts.join(" · ");
}

// ---------------------------------------------------------------- export

export interface ReportExport {
  readonly markdown: string;
  readonly json: string;
  readonly report_markdown: string;
  readonly state_digest: string;
  readonly cautions: ReadonlyArray<PresentationCaution>;
  readonly spec_traceability: ReadonlyArray<SpecTrace>;
  readonly approximations: ReadonlyArray<ApproximationTrace>;
  readonly approximation_checklist_reference: ReadonlyArray<ApproximationChecklistLine>;
}

// `catalogSpecs` son las specs del bundle del pack de la sesión: el plan de sim-core solo lleva
// las specs que usa el procedimiento, y el bloque `approximation` (basis, caution, declared_on)
// vive en el catálogo. Es opcional: sin él, el anexo se apoya solo en la proyección del plan.
export function buildReportExport(
  state: SessionState,
  sources: ReadonlyArray<SourceRecord> = [],
  catalogSpecs: ReadonlyArray<Spec> = [],
): ReportExport {
  const report = renderReport(state);
  const cautions = cautionsForState(state);
  const digest = stateDigest(state);
  const progress = computeProgress(state);
  const specTrace = buildSpecTrace(state, sources);
  const stepUsage = buildStepSpecUsage(state);
  const approximations = buildApproximations(state, catalogSpecs, sources);
  const approximationChecklist = buildApproximationChecklist(approximations);
  const hasApproximations = approximations.length > 0;

  const lines: string[] = [];
  lines.push("");
  lines.push("## Anexo de la capa de presentación (apps/desktop)");
  lines.push("");
  lines.push(
    "Este anexo lo añade la capa de presentación local. No procede de sim-core ni del pack y no cambia ninguna regla de dominio, ningún gate ni ningún estado.",
  );
  lines.push("");
  lines.push("- Digest determinista del estado de sesión: " + digest);
  lines.push("- Progreso: " + String(progress.done) + " hechos · " + String(progress.skipped) + " omitidos · " + String(progress.required_remaining) + " obligatorios pendientes de " + String(progress.total_steps) + " pasos.");
  lines.push("");
  lines.push("### Cautelas de presentación");
  lines.push("");
  if (cautions.length === 0) {
    lines.push("Sin cautelas de presentación aplicables a este procedimiento.");
    lines.push("");
  } else {
    for (const caution of cautions) {
      lines.push("#### " + caution.title + " (paso: " + caution.step_id + ")");
      lines.push("");
      lines.push("> " + caution.text);
      lines.push(">");
      lines.push("> Origen: " + caution.origin + ".");
      lines.push("");
    }
  }

  lines.push("### Trazabilidad de las especificaciones usadas (estado y fuente)");
  lines.push("");
  lines.push(
    "Cada especificación que usa el procedimiento aparece aquí con su estado de verificación, su valor, sus condiciones, sus reservas y la fuente de la que procede (id, título, edición, mercado, localizador, nivel de revisión y si el texto completo se ha revisado). El documento se entiende sin abrir la aplicación. Los localizadores que son rutas locales privadas del usuario no se exportan.",
  );
  lines.push("");
  if (specTrace.length === 0) {
    lines.push("El procedimiento no referencia especificaciones.");
    lines.push("");
  } else {
    for (let i = 0; i < specTrace.length; i += 1) {
      const spec = specTrace[i] as SpecTrace;
      lines.push("#### " + String(i + 1) + ". `" + spec.spec_id + "` · " + spec.status + (spec.approximate === true ? " · " + APPROXIMATION_CHIP : ""));
      lines.push("");
      lines.push("- Etiqueta: " + spec.label);
      lines.push("- Estado de verificación: " + spec.status);
      if (spec.approximate === true && spec.approximation !== undefined) {
        lines.push("- " + APPROXIMATION_CHIP + " · aproximación de identificación no verificada (alcance: " + (spec.approximation.scope ?? "no declarado") + ")");
        lines.push("- Base (basis): " + (spec.approximation.basis ?? "no declarada"));
        lines.push("- Cautela: " + (spec.approximation.caution ?? APPROXIMATION_FALLBACK_CAUTION));
        lines.push("- Declarada el: " + (spec.approximation.declared_on ?? "no declarada") + (spec.approximation.declared_by === null ? "" : " · por: " + spec.approximation.declared_by));
        lines.push("- " + APPROXIMATION_REFERENCE_NOTE + " " + APPROXIMATION_WORKSHOP_WARNING);
      }
      lines.push("- Valor: " + spec.value_text);
      lines.push("- Tolerancia: " + spec.tolerance_text);
      lines.push("- Condiciones: " + spec.conditions_text);
      if (spec.reservation !== null) lines.push("- Reserva: " + spec.reservation);
      if (spec.note !== null) lines.push("- Nota: " + spec.note);
      if (spec.origin !== null) lines.push("- Origen del valor en el pack: " + spec.origin);
      if (spec.sources.length === 0) {
        lines.push("- Fuentes: la spec no declara `source_refs`.");
      } else {
        lines.push("- Fuentes:");
        for (const source of spec.sources) lines.push("  - " + sourceLine(source));
      }
      lines.push("");
    }
  }

  const stepsWithSpecs = stepUsage.filter((item) => item.spec_ids.length > 0);
  lines.push("### Pasos que usan especificaciones");
  lines.push("");
  if (stepsWithSpecs.length === 0) {
    lines.push("Ningún paso declara parámetros ni comprobaciones de medición ligadas a una spec.");
    lines.push("");
  } else {
    lines.push("| Paso | step_id | Especificaciones |");
    lines.push("|---|---|---|");
    for (const item of stepsWithSpecs) {
      lines.push("| " + String(item.index) + " | `" + item.step_id + "` | " + item.spec_ids.map((id) => "`" + id + "`").join(", ") + " |");
    }
    lines.push("");
  }

  if (hasApproximations) {
    lines.push("### Aproximaciones de identificación (" + APPROXIMATION_CHIP + ")");
    lines.push("");
    lines.push(
      "Estas piezas y consumibles llevan datos de identificación **aproximados y no verificados**. Son **referencia orientativa** para la simulación: **no son una instrucción de compra ni de instalación**. " +
        APPROXIMATION_WORKSHOP_WARNING,
    );
    lines.push("");
    for (let i = 0; i < approximations.length; i += 1) {
      const approx = approximations[i] as ApproximationTrace;
      lines.push("#### " + String(i + 1) + ". `" + approx.spec_id + "` · " + APPROXIMATION_CHIP + " · " + approx.status);
      lines.push("");
      lines.push("- Etiqueta: " + approx.label);
      lines.push("- Estado de verificación: " + approx.status);
      lines.push("- Valor: " + approx.value_text);
      lines.push("- Alcance: " + (approx.scope ?? "no declarado"));
      lines.push("- Base (basis): " + (approx.basis ?? "no declarada"));
      lines.push(
        "- Cautela: " + approx.caution + (approx.caution_declared ? "" : " (el pack no declara cautela; texto de aviso de la capa de presentación)"),
      );
      lines.push("- Declarada el: " + (approx.declared_on ?? "no declarada") + (approx.declared_by === null ? "" : " · por: " + approx.declared_by));
      lines.push(
        "- Referenciada por: " +
          (approx.referenced_by.length === 0
            ? "ninguna pieza ni consumible del plan de la sesión"
            : approx.referenced_by.map((ref) => ref.kind + " `" + ref.item_id + "` — " + ref.item_name).join("; ")),
      );
      if (approx.sources.length === 0) {
        lines.push("- Fuentes (origen): la spec no declara `source_refs`.");
      } else {
        lines.push("- Fuentes (origen):");
        for (const source of approx.sources) lines.push("  - " + sourceLine(source));
      }
      lines.push("");
    }

    lines.push("### Checklist · referencia orientativa de aproximaciones (nunca instrucción de compra)");
    lines.push("");
    lines.push(
      "Estas líneas **no son tareas de taller**: son referencia orientativa. No comprar ni instalar sin confirmar con el catálogo oficial.",
    );
    lines.push("");
    for (const line of approximationChecklist) {
      const item = line.item_id === null ? "sin pieza asociada en el plan" : line.kind + " `" + line.item_id + "` — " + (line.item_name ?? "");
      lines.push(
        "- Referencia orientativa · " + APPROXIMATION_CHIP + " · " + item + " · `" + line.spec_id + "` = " + line.value_text + " · " + line.status +
          " · cautela: " + line.caution + " · " + APPROXIMATION_WORKSHOP_WARNING,
      );
    }
    lines.push("");
  }

  lines.push("### Cómo leer este informe");
  lines.push("");
  lines.push("- Es un informe de sesión del simulador: describe lo que se ha ejecutado en la sesión, no una intervención en un vehículo real.");
  if (hasApproximations) {
    lines.push(
      "- Las aproximaciones de identificación (chip «" + APPROXIMATION_CHIP + "») no están verificadas: son referencia orientativa y nunca una instrucción de compra o de instalación.",
    );
  }
  lines.push("- El aviso persistente del pack (si el pack lo declara) aparece al principio del informe y sigue vigente.");
  lines.push("- El estado de verificación, las reservas y la fuente de cada especificación usada están en el anexo anterior; una spec `unverified` no se usa en la sesión.");
  lines.push("- El informe no lleva marcas de tiempo de host: la misma sesión produce siempre el mismo documento.");
  lines.push("");

  const markdown = report.markdown + lines.join("\n");

  const exportDoc = {
    export_kind: "garage-twin.session-report",
    export_version: "2",
    generated_by: "apps/desktop (capa de presentación local; sin marcas de tiempo de host)",
    state_digest: digest,
    session: state.session,
    status: state.status,
    progress,
    persistent_notice: report.persistent_notice,
    notice_included: report.notice_included,
    presentation_cautions: cautions,
    spec_traceability: specTrace,
    step_spec_usage: stepUsage,
    // Claves condicionales: sin aproximaciones el JSON exportado no cambia ni un byte.
    ...(hasApproximations
      ? { approximations, approximation_checklist_reference: approximationChecklist }
      : {}),
    procedure: {
      id: state.plan.procedure.id,
      title: state.plan.procedure.title,
      system: state.plan.procedure.system,
      risk: state.plan.procedure.risk,
      status: state.plan.procedure.status,
    },
    manifest_entry: state.plan.manifest_entry,
    pack_status: state.plan.pack_status,
    checklist: report.checklist,
    steps: state.steps.map((rt, i) => {
      const def = state.plan.procedure.steps[i];
      return {
        index: i + 1,
        id: rt.id,
        title: def === undefined ? null : def.title,
        status: rt.status,
        optional: def === undefined ? false : def.optional === true,
        attempts: rt.attempts,
      };
    }),
    measurements: state.measurements,
    final_checks: state.finalChecks,
    domain_states: state.domainStates,
    tools_used: state.tools_used,
    blocking: state.blocking,
    abort_reason: state.abort_reason,
    report_markdown: report.markdown,
  };

  return {
    markdown,
    json: canonicalPrettyJson(exportDoc),
    report_markdown: report.markdown,
    state_digest: digest,
    cautions,
    spec_traceability: specTrace,
    approximations,
    approximation_checklist_reference: approximationChecklist,
  };
}
