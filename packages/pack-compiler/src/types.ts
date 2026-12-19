// Contratos de datos del compilador (documentos de autoría v0.1 y bundle compilado).
// Solo tipos e interfaces: se borran al ejecutar (erasableSyntaxOnly).

export type Severity = "error" | "warning";

export interface ValidationIssue {
  readonly severity: Severity;
  readonly code: string;
  readonly file: string;
  readonly path: string;
  readonly message: string;
  readonly hint?: string;
  readonly line?: number;
}

export interface CompileOptions {
  // Activa la validación estricta del módulo 3D (E-VISUAL-3D pasa de aviso a error).
  readonly visual3dActive?: boolean;
}

export interface PackInputAdapter {
  // Rutas relativas a la raíz del pack con separador "/".
  readText(path: string): string | null;
  readBytes(path: string): Uint8Array | null;
  exists(path: string): boolean;
  listFiles(prefix?: string): ReadonlyArray<string>;
}

export type ZipStatus = "verified" | "unverified" | "quarantine" | "deprecated";
export type RiskLevel = "low" | "medium" | "high";
export type ProcedureStatus = "planned" | "draft" | "review" | "validated" | "deprecated";
export type DiagnosticStatus = "planned" | "draft" | "review" | "validated" | "deprecated";
export type PackStatus = "draft" | "review" | "validated" | "deprecated";
export type ActionType =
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

// Bloque opcional de aproximación de identificación (ADR-0014 §2). No eleva el estado
// de verificación: la spec sigue en status unverified y solo puede referenciarse desde
// parts[].spec_refs o consumables[].spec_refs (nunca desde @spec de un paso ni de una medición).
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
  readonly status: ZipStatus;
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

export interface UnitProfile {
  readonly status: "incomplete" | "complete";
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
  readonly private_vin_ref: string | null;
  readonly notes: string;
}

export interface IdentityEngine {
  readonly code: string;
  readonly secondary_code?: string;
  readonly type: string;
  readonly displacement_cc: number;
  readonly source_refs: ReadonlyArray<string>;
  readonly [key: string]: unknown;
}

export interface Identity {
  readonly make: string;
  readonly model: string;
  readonly chassis_code: string;
  readonly generation: string;
  readonly market_scope: string;
  readonly engine: IdentityEngine;
  readonly drivetrain: string;
  readonly transmissions: ReadonlyArray<{ readonly id: string; readonly name: string; readonly source_refs: ReadonlyArray<string> }>;
  readonly source_refs: ReadonlyArray<string>;
  readonly [key: string]: unknown;
}

export interface VehicleDocument {
  readonly schema: string;
  readonly id: string;
  readonly pack_ref: string;
  readonly identity: Identity;
  readonly unit_profile: UnitProfile;
  readonly candidate_specs: ReadonlyArray<Spec>;
  readonly maintenance_context?: {
    readonly europe_schedule_ref: string | null;
    readonly europe_schedule_note: string;
    readonly us_schedule_note: string;
    readonly status: string;
  };
  readonly pending?: ReadonlyArray<string>;
}

export interface SourcesDocument {
  readonly schema: string;
  readonly accessed: string;
  readonly policy: string;
  readonly sources: ReadonlyArray<SourceRecord>;
}

export interface DomainState {
  readonly id: string;
  readonly type: "boolean";
  readonly initial: boolean;
  readonly protected?: boolean;
  readonly description: string;
  readonly source_refs?: ReadonlyArray<string>;
}

export interface DomainStatesDocument {
  readonly schema: string;
  readonly pack_ref: string;
  readonly states: ReadonlyArray<DomainState>;
}

export interface ManifestProcedure {
  readonly id: string;
  readonly title: string;
  readonly status: ProcedureStatus;
  readonly executable: boolean;
  readonly risk: RiskLevel;
  readonly document: string | null;
  readonly blocked_by?: ReadonlyArray<string>;
  readonly note?: string;
}

export interface ManifestDiagnostic {
  readonly id: string;
  readonly title: string;
  readonly status: DiagnosticStatus;
  readonly executable: boolean;
  readonly synthetic: boolean;
  readonly risk: RiskLevel;
  readonly document: string | null;
  readonly blocked_by?: ReadonlyArray<string>;
  readonly note?: string;
}

export interface QualityInfo {
  readonly source_policy: string;
  readonly review_required_by: string;
  readonly last_reviewed: string | null;
  readonly last_review_report: string | null;
  readonly open_blockers: ReadonlyArray<string>;
}

export interface PackManifest {
  readonly schema: string;
  readonly id: string;
  readonly version: string;
  readonly status: PackStatus;
  readonly language: string;
  readonly title: string;
  readonly description: string;
  readonly vehicle_ref: string;
  readonly sources_ref: string;
  readonly applies_to: {
    readonly make: string;
    readonly model: string;
    readonly chassis_code: string;
    readonly generation: string;
    readonly market: string;
    readonly years: string;
    readonly engines: ReadonlyArray<string>;
    readonly transmissions: ReadonlyArray<string>;
  };
  readonly scope: {
    readonly stem: string;
    readonly risk_policy: {
      readonly fail_closed: true;
      readonly simulation_requires_verified_specs: true;
      readonly require_unit_profile_for_critical_conditions: true;
      readonly require_visual_2d_binding: true;
      readonly visual_3d_optional: boolean;
      readonly personal_data_in_pack: false;
      readonly full_manuals_in_pack: false;
    };
  };
  readonly procedures: ReadonlyArray<ManifestProcedure>;
  readonly diagnostics: ReadonlyArray<ManifestDiagnostic>;
  readonly quality: QualityInfo;
}

export interface VisualBinding2d {
  readonly asset: string;
  readonly node_id: string;
}

export interface VisualBinding3d {
  readonly asset: string;
  readonly node_id: string;
  readonly clip?: string;
  readonly illustrative?: boolean;
}

export interface VisualBinding {
  readonly schematic_2d: VisualBinding2d;
  readonly model_3d?: VisualBinding3d;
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

export type ParameterValue = number | boolean | string;

// Efecto de paso en v0.2: una cadena asigna true (igual que v0.1); un objeto
// { state, value } asigna el booleano indicado (ADR-0012).
export interface ValueEffect {
  readonly state: string;
  readonly value: boolean;
}

export type StepEffect = string | ValueEffect;

export interface Step {
  readonly id: string;
  readonly title: string;
  readonly instruction: string;
  readonly action_type: ActionType;
  readonly target: string;
  readonly tool?: string | null;
  readonly parameters?: Readonly<Record<string, ParameterValue>>;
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
  readonly risk: RiskLevel;
  readonly status: ProcedureStatus;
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
  readonly status: DiagnosticStatus;
  readonly synthetic: boolean;
  readonly risk: RiskLevel;
  readonly symptoms: ReadonlyArray<string>;
  readonly dtcs: ReadonlyArray<string>;
  readonly hidden_fault: string;
  readonly tests: ReadonlyArray<DiagnosticItem>;
  readonly data_model: ReadonlyArray<DiagnosticItem>;
  readonly repair_actions: ReadonlyArray<DiagnosticItem>;
  readonly verification: ReadonlyArray<DiagnosticItem>;
}

export interface LicenseEntry {
  readonly asset: string;
  readonly origin: string;
  readonly author: string;
  readonly license: string;
  readonly sha256?: string;
  readonly notes?: string;
}

export interface PersistentNotice {
  readonly declared: boolean;
  readonly text: string | null;
  readonly paragraphs: ReadonlyArray<string>;
  readonly source: string | null;
}

export type ContractVersion = "0.1" | "0.2";

export interface CompiledBundle {
  readonly schema_version: ContractVersion;
  readonly id: string;
  readonly version: string;
  readonly status: PackStatus;
  readonly manifest: PackManifest;
  readonly vehicle: VehicleDocument;
  readonly unit_profile: UnitProfile;
  readonly sources_accessed: string;
  readonly sources: ReadonlyArray<SourceRecord>;
  readonly specs: ReadonlyArray<Spec>;
  readonly states: ReadonlyArray<DomainState>;
  readonly parts: ReadonlyArray<Part>;
  readonly tools: ReadonlyArray<Tool>;
  readonly consumables: ReadonlyArray<Consumable>;
  readonly procedures: ReadonlyArray<Procedure>;
  readonly diagnostics: ReadonlyArray<DiagnosticCase>;
  readonly persistent_notice: PersistentNotice;
  readonly pack_hash: string;
}

export interface AssetManifestEntry {
  readonly asset: string;
  readonly exists: boolean;
  readonly sha256: string | null;
  readonly bytes: number | null;
  readonly license: {
    readonly registered: boolean;
    readonly license: string | null;
    readonly author: string | null;
    readonly origin: string | null;
  };
}

export interface AssetsManifest {
  readonly schema_version: "0.1";
  readonly pack_id: string;
  readonly assets: ReadonlyArray<AssetManifestEntry>;
}

export interface SearchIndexEntry {
  readonly kind: "spec" | "procedure" | "step" | "diagnostic" | "source";
  readonly id: string;
  readonly parent_id: string | null;
  readonly title: string;
  readonly text: string;
}

export interface SearchIndex {
  readonly schema_version: "0.1";
  readonly pack_id: string;
  readonly entries: ReadonlyArray<SearchIndexEntry>;
}

// Sección de auditoría del informe: una entrada por spec con bloque approximation (ADR-0014 §3).
export interface ApproximationReportEntry {
  readonly id: string;
  readonly scope: string;
  readonly basis: string;
  readonly caution: string;
  readonly declared_on: string;
  readonly declared_by: string | null;
  readonly source_refs: ReadonlyArray<string>;
  readonly referenced_by: ReadonlyArray<string>;
}

export interface CompileReport {
  readonly schema_version: ContractVersion;
  readonly ok: boolean;
  readonly pack_id: string | null;
  readonly pack_version: string | null;
  readonly pack_status: string | null;
  readonly pack_hash: string | null;
  readonly visual3d_active: boolean;
  readonly errors: ReadonlyArray<ValidationIssue>;
  readonly warnings: ReadonlyArray<ValidationIssue>;
  readonly approximations: ReadonlyArray<ApproximationReportEntry>;
  readonly counts: {
    readonly sources: number;
    readonly specs: number;
    readonly states: number;
    readonly parts: number;
    readonly tools: number;
    readonly consumables: number;
    readonly procedures: number;
    readonly diagnostics: number;
    readonly assets: number;
    readonly steps: number;
  };
}

export interface CompiledArtifacts {
  readonly bundle: CompiledBundle | null;
  readonly pack_hash: string | null;
  readonly files: Readonly<Record<string, string>>;
  readonly report: CompileReport;
  readonly issues: ReadonlyArray<ValidationIssue>;
  readonly ok: boolean;
}

export interface CompileResult {
  readonly ok: boolean;
  readonly bundle: CompiledBundle | null;
  readonly issues: ReadonlyArray<ValidationIssue>;
  readonly files: Readonly<Record<string, string>>;
  readonly report: CompileReport;
}
