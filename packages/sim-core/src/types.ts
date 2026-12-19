// Tipos del núcleo determinista @garage-twin/sim-core (ADR-0003).
// El paquete no depende de React, DOM, Three.js, Tauri, red, reloj ni aleatoriedad.

export type SessionMode = "learn" | "exam";
export type SessionStatus = "ready" | "in_progress" | "blocked" | "completed" | "aborted";
export type StepStatus = "locked" | "available" | "active" | "done" | "skipped" | "failed";

export type DomainActionType =
  | "place_tool"
  | "remove"
  | "install"
  | "loosen"
  | "torque"
  | "measure"
  | "inspect"
  | "fill"
  | "drain"
  | "clean"
  | "lubricate"
  | "verify"
  | "start_engine"
  | "stop_engine"
  | "lower_vehicle";

export type ControlActionType = "start_session" | "skip_step" | "abort_session";
export type ActionType = DomainActionType | ControlActionType;

export interface MeasurementInput {
  readonly value: number;
  readonly unit: string;
}

export interface Action {
  readonly type: ActionType | string;
  readonly target?: string | null;
  readonly tool?: string | null;
  readonly parameters?: Readonly<Record<string, unknown>>;
  readonly measurement?: MeasurementInput | null;
  readonly reason?: string | null;
}

export interface RangeTolerance {
  readonly kind: "range";
  readonly min: number;
  readonly max: number;
  readonly unit?: string;
}

export interface SymmetricTolerance {
  readonly kind: "symmetric";
  readonly value: number;
  readonly unit?: string;
}

export type Tolerance = RangeTolerance | SymmetricTolerance;

export interface SpecConditions {
  readonly year: string;
  readonly market: string;
  readonly transmission: string;
  readonly engine: string;
  readonly applies_to_unit?: boolean;
  readonly tire?: string;
  readonly reservation?: string;
  readonly note?: string;
}

// Bloque opcional de aproximación de identificación (ADR-0014 §2). No eleva el estado de
// verificación: la spec sigue en status unverified y el bloque solo declara alcance y cautela.
export interface SpecApproximation {
  readonly scope: "identification";
  readonly basis: string;
  readonly caution: string;
  readonly declared_on: string;
  readonly declared_by?: string;
}

export interface Spec {
  readonly id: string;
  readonly label: string;
  readonly value: number | string;
  readonly unit: string;
  readonly tolerance?: Tolerance;
  readonly conditions: SpecConditions;
  readonly source_refs: ReadonlyArray<string>;
  readonly status: "verified" | "unverified" | "quarantine" | "deprecated";
  readonly origin?: string;
  readonly reason_not_usable?: string;
  readonly approximation?: SpecApproximation;
}

export interface SourceRecord {
  readonly id: string;
  readonly type: string;
  readonly title: string;
  readonly publisher: string;
  readonly edition: string;
  readonly market: string;
  readonly language: string;
  readonly url?: string;
  readonly locator?: string;
  readonly accessed?: string;
  readonly review_level: string;
  readonly full_text_reviewed: boolean;
  readonly status: string;
  readonly applies_to_unit: boolean | string | null;
  readonly notes: string;
}

export interface DomainStateDecl {
  readonly id: string;
  readonly type: "boolean";
  readonly initial: boolean;
  readonly protected?: boolean;
  readonly description: string;
  readonly source_refs?: ReadonlyArray<string>;
}

export interface VisualBinding {
  readonly schematic_2d: { readonly asset: string; readonly node_id: string };
  readonly model_3d?: { readonly asset: string; readonly node_id: string; readonly clip?: string; readonly illustrative?: boolean };
}

export interface Part {
  readonly id: string;
  readonly name: string;
  readonly system: string;
  readonly parent?: string | null;
  readonly replaceable: boolean;
  readonly spec_refs: ReadonlyArray<string>;
  readonly visual_bindings?: VisualBinding;
}

export interface Tool {
  readonly id: string;
  readonly name: string;
  readonly type: string;
  readonly size?: string | null;
  readonly calibrated?: boolean;
  readonly safety_equipment: boolean;
}

export interface Consumable {
  readonly id: string;
  readonly name: string;
  readonly system?: string;
  readonly spec_refs: ReadonlyArray<string>;
  readonly visual_bindings?: VisualBinding;
}

export interface SafetyGateCheck {
  readonly type: "safety_gate";
  readonly rule: string;
}

export interface ToolRequiredCheck {
  readonly type: "tool_required";
  readonly tool: string;
}

export interface StateCheck {
  readonly type: "state";
  readonly state: string;
  readonly equals: boolean | number | string;
}

export interface MeasurementCheck {
  readonly type: "measurement";
  readonly spec: string;
}

export type Check = SafetyGateCheck | ToolRequiredCheck | StateCheck | MeasurementCheck;

// Efecto de paso (v0.2, ADR-0012): cadena = estado que asigna true; objeto = asigna value.
export interface ValueEffect {
  readonly state: string;
  readonly value: boolean;
}

export type StepEffect = string | ValueEffect;

export interface Step {
  readonly id: string;
  readonly title: string;
  readonly instruction: string;
  readonly action_type: DomainActionType;
  readonly target: string;
  readonly tool?: string | null;
  readonly parameters?: Readonly<Record<string, number | boolean | string>>;
  readonly preconditions: ReadonlyArray<string>;
  readonly effects: ReadonlyArray<StepEffect>;
  readonly checks: ReadonlyArray<Check>;
  readonly hints: ReadonlyArray<string>;
  readonly safety_gate?: boolean;
  readonly optional?: boolean;
  readonly visual_bindings: VisualBinding;
}

export interface Procedure {
  readonly id: string;
  readonly title: string;
  readonly system: string;
  readonly risk: "low" | "medium" | "high";
  readonly status: "planned" | "draft" | "review" | "validated" | "deprecated";
  readonly steps: ReadonlyArray<Step>;
  readonly prerequisites: ReadonlyArray<string>;
  readonly tools: ReadonlyArray<string>;
  readonly parts: ReadonlyArray<string>;
  readonly consumables: ReadonlyArray<string>;
  readonly final_checks: ReadonlyArray<Check>;
}

export interface DiagnosticItem {
  readonly id: string;
  readonly title: string;
  readonly detail?: string;
  readonly expected?: string;
  readonly data_refs?: ReadonlyArray<string>;
}

export interface DiagnosticCase {
  readonly id: string;
  readonly title: string;
  readonly status: string;
  readonly synthetic: boolean;
  readonly risk: string;
  readonly symptoms: ReadonlyArray<string>;
  readonly dtcs: ReadonlyArray<string>;
  readonly hidden_fault: string;
  readonly tests: ReadonlyArray<DiagnosticItem>;
  readonly data_model: ReadonlyArray<DiagnosticItem>;
  readonly repair_actions: ReadonlyArray<DiagnosticItem>;
  readonly verification: ReadonlyArray<DiagnosticItem>;
}

export interface PersistentNotice {
  readonly declared: boolean;
  readonly text: string | null;
  readonly paragraphs: ReadonlyArray<string>;
  readonly source: string | null;
}

export interface ManifestProcedureEntry {
  readonly id: string;
  readonly title?: string;
  readonly status: string;
  readonly executable: boolean;
  readonly risk?: string;
  readonly document?: string | null;
  readonly blocked_by?: ReadonlyArray<string>;
  readonly note?: string;
}

export interface ManifestDiagnosticEntry {
  readonly id: string;
  readonly title?: string;
  readonly status: string;
  readonly executable: boolean;
  readonly synthetic?: boolean;
  readonly risk?: string;
  readonly document?: string | null;
  readonly blocked_by?: ReadonlyArray<string>;
  readonly note?: string;
}

export interface PackManifestLike {
  readonly schema?: string;
  readonly id?: string;
  readonly version?: string;
  readonly status?: string;
  readonly procedures?: ReadonlyArray<ManifestProcedureEntry>;
  readonly diagnostics?: ReadonlyArray<ManifestDiagnosticEntry>;
  readonly scope?: { readonly risk_policy?: { readonly visual_3d_optional?: boolean } };
  readonly [key: string]: unknown;
}

// Bundle compilado por @garage-twin/pack-compiler (contrato estructural mínimo).
export interface PackBundle {
  readonly schema_version: string;
  readonly id: string;
  readonly version: string;
  readonly status: string;
  readonly manifest: PackManifestLike;
  readonly vehicle?: unknown;
  readonly unit_profile?: unknown;
  readonly sources_accessed?: string;
  readonly sources: ReadonlyArray<SourceRecord>;
  readonly specs: ReadonlyArray<Spec>;
  readonly states: ReadonlyArray<DomainStateDecl>;
  readonly parts: ReadonlyArray<Part>;
  readonly tools: ReadonlyArray<Tool>;
  readonly consumables: ReadonlyArray<Consumable>;
  readonly procedures: ReadonlyArray<Procedure>;
  readonly diagnostics: ReadonlyArray<DiagnosticCase>;
  readonly persistent_notice: PersistentNotice;
  readonly pack_hash: string;
  readonly [key: string]: unknown;
}

// Snapshot de perfil de unidad de la sesión: SIN VIN, matrícula ni datos privados.
export interface UnitProfileSnapshot {
  readonly status: "incomplete" | "complete" | null;
  readonly year: number | null;
  readonly first_registration: string | null;
  readonly market: string | null;
  readonly trim: string | null;
  readonly transmission: string | null;
  readonly engine_code: string | null;
  readonly mileage_km: number | null;
  readonly modifications: ReadonlyArray<string>;
  readonly tire_size: string | null;
  readonly wheel_size: string | null;
  readonly owner_manual_edition: string | null;
  readonly maintenance_history_available: boolean | null;
  readonly obd_adapter: string | null;
  readonly notes: string | null;
}

export interface PlanManifestEntry {
  readonly id: string;
  readonly status: string;
  readonly executable: boolean;
  readonly risk: string;
}

// Proyección de catálogo para presentación (ADR-0014 §4): aditiva y no normativa.
// No participa en la validez de ninguna acción, no entra en resolveSpecRef y no altera
// eventos ni replay; es el mecanismo por el que una aproximación llega a la UI.
export interface CatalogSpecProjection {
  readonly spec_id: string;
  readonly resolved: boolean;
  readonly label: string | null;
  readonly value: number | string | null;
  readonly unit: string | null;
  readonly status: string | null;
  readonly approximate: boolean;
  readonly caution: string | null;
}

export interface CatalogItemProjection {
  readonly id: string;
  readonly name: string;
  readonly system: string | null;
  readonly replaceable: boolean | null;
  readonly specs: ReadonlyArray<CatalogSpecProjection>;
  readonly approximate: boolean;
}

export interface SessionPlan {
  readonly procedure: Procedure;
  readonly manifest_entry: PlanManifestEntry | null;
  readonly specs: ReadonlyArray<Spec>;
  readonly tools: ReadonlyArray<Tool>;
  readonly states: ReadonlyArray<DomainStateDecl>;
  readonly parts: ReadonlyArray<CatalogItemProjection>;
  readonly consumables: ReadonlyArray<CatalogItemProjection>;
  readonly persistent_notice: PersistentNotice;
  readonly pack_status: string;
  readonly visual_3d_optional: boolean;
}

export interface SessionEvent {
  readonly seq: number;
  readonly type: string;
  readonly payload: Readonly<Record<string, unknown>>;
}

export interface StepAttempt {
  readonly attempt: number;
  readonly action_type: string;
  readonly outcome: "done" | "failed";
  readonly code: string | null;
}

export interface StepRuntime {
  readonly id: string;
  readonly status: StepStatus;
  readonly attempts: ReadonlyArray<StepAttempt>;
}

export interface MeasurementRecord {
  readonly step_id: string | null;
  readonly spec_id: string | null;
  readonly value_original: number;
  readonly unit_original: string;
  readonly value_normalized: number | null;
  readonly unit_normalized: string | null;
  readonly status: "recorded" | "within_tolerance" | "out_of_tolerance" | "rejected_unit";
  readonly tolerance: Tolerance | null;
  readonly event_seq: number;
}

export interface BlockingInfo {
  readonly kind: "safety" | "spec";
  readonly code: string;
  readonly step_id: string | null;
  readonly detail: string;
}

export interface FinalCheckResult {
  readonly index: number;
  readonly type: string;
  readonly status: "passed" | "failed";
  readonly detail: string;
}

export interface SessionState {
  readonly session: {
    readonly procedure_id: string;
    readonly pack_id: string;
    readonly pack_version: string;
    readonly pack_hash: string;
    readonly schema_version: string;
    readonly mode: SessionMode;
  };
  readonly plan: SessionPlan;
  readonly unit_profile_snapshot: UnitProfileSnapshot;
  readonly status: SessionStatus;
  readonly steps: ReadonlyArray<StepRuntime>;
  readonly domainStates: Readonly<Record<string, boolean>>;
  readonly measurements: ReadonlyArray<MeasurementRecord>;
  readonly blocking: BlockingInfo | null;
  readonly finalChecks: ReadonlyArray<FinalCheckResult>;
  readonly tools_used: ReadonlyArray<string>;
  readonly abort_reason: string | null;
  readonly events: ReadonlyArray<SessionEvent>;
  readonly seq: number;
}

export interface SessionRejection {
  readonly accepted: false;
  readonly code: "mode_not_supported" | "procedure_not_found" | "bundle_invalid";
  readonly detail: string;
  readonly how_to_fix: string;
}

export interface Feedback {
  readonly outcome: "accepted" | "rejected" | "blocked" | "info";
  readonly code: string;
  readonly message: string;
  readonly how_to_fix: string | null;
}

export interface Progress {
  readonly status: SessionStatus;
  readonly total_steps: number;
  readonly done: number;
  readonly skipped: number;
  readonly required_remaining: number;
  readonly current_step_id: string | null;
}

export interface ApplyResult {
  readonly nextState: SessionState;
  readonly events: ReadonlyArray<SessionEvent>;
  readonly feedback: Feedback;
  readonly progress: Progress;
}

export interface ChecklistItem {
  readonly id: string;
  readonly title: string;
  readonly status: StepStatus;
  readonly optional: boolean;
  readonly done: boolean;
}

export interface ReportDocument {
  readonly markdown: string;
  readonly persistent_notice: PersistentNotice;
  readonly notice_included: boolean;
  readonly checklist: ReadonlyArray<ChecklistItem>;
}
