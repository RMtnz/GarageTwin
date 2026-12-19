// Informe determinista derivado del estado y del registro de eventos (ADR-0003 §8).
// No usa reloj, red ni datos de host. El aviso persistente del pack solo se incluye
// si el bundle lo declara (persistent_notice.declared); nunca se inventa uno.

import type { ChecklistItem, PersistentNotice, ReportDocument, SessionEvent, SessionState, StepStatus, Tolerance } from "./types.ts";

function emptyNotice(): PersistentNotice {
  return { declared: false, text: null, paragraphs: [], source: null };
}

function cell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\r?\n/g, " ").trim();
}

function toleranceText(tolerance: Tolerance | null): string {
  if (tolerance === null) return "—";
  const unit = tolerance.unit !== undefined ? " " + tolerance.unit : "";
  if (tolerance.kind === "symmetric") return "± " + String(tolerance.value) + unit;
  return "[" + String(tolerance.min) + ", " + String(tolerance.max) + "]" + unit;
}

function describeEvent(event: SessionEvent): string {
  return JSON.stringify(event.payload).replace(/\|/g, "\\|");
}

function listText(values: ReadonlyArray<string>): string {
  if (values.length === 0) return "—";
  return values.join("; ");
}

export function renderReport(state: SessionState): ReportDocument {
  const procedure = state.plan.procedure;
  const notice: PersistentNotice = state.plan.persistent_notice !== undefined && state.plan.persistent_notice !== null ? state.plan.persistent_notice : emptyNotice();
  const noticeIncluded = notice.declared === true && typeof notice.text === "string" && notice.text.trim() !== "";
  const checklist: ChecklistItem[] = [];
  const procSteps = Array.isArray(procedure.steps) ? procedure.steps : [];
  for (let i = 0; i < state.steps.length; i++) {
    const rt = state.steps[i];
    const def = procSteps[i];
    if (rt === undefined || def === undefined) continue;
    checklist.push({
      id: rt.id,
      title: def.title,
      status: rt.status,
      optional: def.optional === true,
      done: rt.status === "done",
    });
  }

  const lines: string[] = [];
  lines.push("# Informe de sesión · " + procedure.title + " (" + procedure.id + ")");
  lines.push("");
  if (noticeIncluded && notice.text !== null) {
    lines.push("> **Aviso persistente del pack**" + (notice.source !== null ? " (" + notice.source + ")" : "") + ":");
    for (const paragraph of notice.text.split(/\r?\n/)) {
      for (const row of paragraph.split(/\n/)) {
        lines.push("> " + row);
      }
      lines.push(">");
    }
    if (lines[lines.length - 1] === ">") lines.pop();
    lines.push("");
  }

  lines.push("## Sesión");
  lines.push("");
  lines.push("- Pack: " + state.session.pack_id + " · versión " + state.session.pack_version + " · esquema " + state.session.schema_version);
  lines.push("- pack_hash: " + state.session.pack_hash);
  lines.push("- Procedimiento: " + procedure.id + " — " + procedure.title + " (sistema " + procedure.system + ", riesgo " + procedure.risk + ")");
  lines.push("- Modo: " + state.session.mode + " · Estado de sesión: " + state.status);
  if (state.abort_reason !== null) lines.push("- Motivo de aborto: " + state.abort_reason);
  if (state.blocking !== null) lines.push("- Bloqueo: " + state.blocking.code + " (" + state.blocking.kind + ", paso " + (state.blocking.step_id ?? "—") + ") — " + state.blocking.detail);
  lines.push("");

  lines.push("## Perfil de unidad (snapshot sin datos privados)");
  lines.push("");
  lines.push("| Campo | Valor |");
  lines.push("|---|---|");
  const p = state.unit_profile_snapshot;
  const profileRows: ReadonlyArray<readonly [string, string]> = [
    ["status", p.status ?? "—"],
    ["year", p.year !== null ? String(p.year) : "—"],
    ["first_registration", p.first_registration ?? "—"],
    ["market", p.market ?? "—"],
    ["trim", p.trim ?? "—"],
    ["transmission", p.transmission ?? "—"],
    ["engine_code", p.engine_code ?? "—"],
    ["mileage_km", p.mileage_km !== null ? String(p.mileage_km) : "—"],
    ["modifications", listText(p.modifications)],
    ["tire_size", p.tire_size ?? "—"],
    ["wheel_size", p.wheel_size ?? "—"],
    ["owner_manual_edition", p.owner_manual_edition ?? "—"],
    ["maintenance_history_available", p.maintenance_history_available === null ? "—" : String(p.maintenance_history_available)],
    ["obd_adapter", p.obd_adapter ?? "—"],
    ["notes", p.notes ?? "—"],
  ];
  for (const row of profileRows) lines.push("| " + row[0] + " | " + cell(row[1]) + " |");
  lines.push("");

  lines.push("## Pasos");
  lines.push("");
  lines.push("| # | Paso | Título | Estado | Opcional | Intentos |");
  lines.push("|---|---|---|---|---|---|");
  for (let i = 0; i < state.steps.length; i++) {
    const rt = state.steps[i];
    const def = procSteps[i];
    if (rt === undefined || def === undefined) continue;
    lines.push("| " + String(i + 1) + " | " + cell(rt.id) + " | " + cell(def.title) + " | " + rt.status + " | " + (def.optional === true ? "sí" : "no") + " | " + String(rt.attempts.length) + " |");
  }
  lines.push("");

  lines.push("## Checklist de taller");
  lines.push("");
  if (checklist.length === 0) {
    lines.push("- (sin pasos)");
  } else {
    for (const item of checklist) {
      const mark = item.done ? "x" : " ";
      const suffix = item.status === "done" ? "hecho" : item.status === "skipped" ? "omitido" : item.status === "failed" ? "fallido" : item.status;
      lines.push("- [" + mark + "] " + item.id + " — " + item.title + " (" + suffix + (item.optional ? ", opcional" : "") + ")");
    }
  }
  lines.push("");

  lines.push("## Mediciones");
  lines.push("");
  if (state.measurements.length === 0) {
    lines.push("Sin mediciones registradas.");
  } else {
    lines.push("| Paso | Spec | Valor original | Valor normalizado | Estado | Tolerancia |");
    lines.push("|---|---|---|---|---|---|");
    for (const m of state.measurements) {
      const original = String(m.value_original) + " " + m.unit_original;
      const normalized = m.value_normalized !== null ? String(m.value_normalized) + " " + (m.unit_normalized ?? "") : "—";
      lines.push("| " + cell(m.step_id ?? "—") + " | " + cell(m.spec_id ?? "—") + " | " + cell(original) + " | " + cell(normalized) + " | " + m.status + " | " + cell(toleranceText(m.tolerance)) + " |");
    }
  }
  lines.push("");

  lines.push("## Cambios de estado de dominio");
  lines.push("");
  const changeRows: string[] = [];
  for (const event of state.events) {
    if (event.type !== "EffectsApplied") continue;
    const payload = event.payload as Record<string, unknown>;
    const changes = Array.isArray(payload["changes"]) ? (payload["changes"] as Array<Record<string, unknown>>) : [];
    if (changes.length === 0) {
      changeRows.push("| " + String(event.seq) + " | " + cell(String(payload["step_id"] ?? "—")) + " | (sin cambios) |");
    } else {
      for (const ch of changes) {
        changeRows.push("| " + String(event.seq) + " | " + cell(String(payload["step_id"] ?? "—")) + " | " + cell(String(ch["state_id"])) + ": " + String(ch["from"]) + " → " + String(ch["to"]) + " |");
      }
    }
  }
  if (changeRows.length === 0) {
    lines.push("Sin cambios de estado de dominio.");
  } else {
    lines.push("| seq | Paso | Cambio |");
    lines.push("|---|---|---|");
    for (const row of changeRows) lines.push(row);
  }
  lines.push("");

  lines.push("## Verificación final");
  lines.push("");
  if (state.finalChecks.length === 0) {
    lines.push("Sin verificación final evaluada.");
  } else {
    lines.push("| # | Tipo | Resultado | Detalle |");
    lines.push("|---|---|---|---|");
    for (const fc of state.finalChecks) {
      lines.push("| " + String(fc.index + 1) + " | " + cell(fc.type) + " | " + fc.status + " | " + cell(fc.detail) + " |");
    }
  }
  lines.push("");

  lines.push("## Registro de eventos (append-only)");
  lines.push("");
  if (state.events.length === 0) {
    lines.push("Sin eventos registrados.");
  } else {
    lines.push("| seq | Tipo | Detalle |");
    lines.push("|---|---|---|");
    for (const event of state.events) {
      lines.push("| " + String(event.seq) + " | " + event.type + " | " + describeEvent(event) + " |");
    }
  }
  lines.push("");
  lines.push("_Informe determinista derivado del estado y del registro de eventos; sin marcas de tiempo de host._");
  lines.push("");

  return {
    markdown: lines.join("\n"),
    persistent_notice: notice,
    notice_included: noticeIncluded,
    checklist,
  };
}

export function stepStatusLabel(status: StepStatus): string {
  if (status === "done") return "hecho";
  if (status === "skipped") return "omitido";
  if (status === "failed") return "fallido";
  if (status === "active") return "activo";
  if (status === "available") return "disponible";
  return "bloqueado";
}
