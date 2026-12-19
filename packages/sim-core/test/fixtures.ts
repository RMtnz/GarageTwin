// Bundle de ejemplo sintético para las pruebas de @garage-twin/sim-core.
// Datos ficticios del namespace example.*; sin marcas ni valores de vehículos reales.

import type {
  Action,
  Check,
  DomainStateDecl,
  PackBundle,
  Procedure,
  Spec,
  Step,
  Tool,
  UnitProfileSnapshot,
} from "../src/index.ts";

export function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export const REF_SUPPORT = "@spec(lift.support_points.front)";
export const REF_TORQUE = "@spec(example.axle.torque)";
export const REF_VOLUME = "@spec(example.case.volume)";
export const REF_GRADE = "@spec(example.fluid.grade)";
export const REF_QUALITY = "@spec(example.fluid.quality)";

const TOOLS: Tool[] = [
  { id: "tool.example_stand", name: "Soportes de gato de ejemplo", type: "example_safety", size: "3 toneladas de ejemplo", calibrated: false, safety_equipment: true },
  { id: "tool.example_torque_wrench", name: "Llave dinamométrica de ejemplo", type: "example_tool", size: null, calibrated: true, safety_equipment: false },
  { id: "tool.example_wrench", name: "Llave de vaso de ejemplo", type: "example_tool", size: "17 mm de ejemplo", calibrated: false, safety_equipment: false },
];

const STATES: DomainStateDecl[] = [
  { id: "example.drain_plug.installed", type: "boolean", initial: false, description: "El tapón de vaciado de ejemplo está instalado con junta nueva." },
  { id: "example.drain_plug.torqued", type: "boolean", initial: false, description: "El tapón de vaciado de ejemplo está apretado al par verificado." },
  { id: "example.fluid_drained", type: "boolean", initial: false, description: "El fluido usado de ejemplo se ha vaciado." },
  { id: "example.fluid_filled", type: "boolean", initial: false, description: "El fluido nuevo de ejemplo se ha llenado." },
  { id: "example.leak_checked", type: "boolean", initial: false, description: "Se ha comprobado que no hay fugas en la zona del tapón de ejemplo." },
  { id: "example.parking_brake_set", type: "boolean", initial: true, description: "Freno de estacionamiento de ejemplo aplicado antes de elevar; estado inicial verdadero." },
  { id: "lift.support_points.front", type: "boolean", initial: false, description: "Estado de ejemplo no usado por el procedimiento (solo rellena el catálogo)." },
  { id: "vehicle.supported_on_jack_stands", type: "boolean", initial: false, protected: true, description: "Estado protegido de ejemplo: el vehículo está apoyado sobre soportes de gato en los puntos de apoyo verificados." },
];

const CONDITIONS = { year: "2030", market: "Mercado Ejemplo", transmission: "6AT", engine: "EX20", applies_to_unit: true };

const SPECS: Spec[] = [
  {
    id: "example.axle.torque",
    label: "Par de apriete de ejemplo del tapón de vaciado",
    value: 25,
    unit: "N*m",
    tolerance: { kind: "symmetric", value: 2.5 },
    status: "verified",
    origin: "Ejemplo sintético (S-001 §2)",
    conditions: { ...CONDITIONS },
    source_refs: ["S-001"],
  },
  {
    id: "example.case.volume",
    label: "Volumen de ejemplo del cárter",
    value: 4.5,
    unit: "L",
    tolerance: { kind: "range", min: 4.4, max: 4.6 },
    status: "verified",
    origin: "Ejemplo sintético (S-001 §3)",
    conditions: { ...CONDITIONS },
    source_refs: ["S-001"],
  },
  {
    id: "example.fluid.grade",
    label: "Grado del fluido de ejemplo",
    value: "SAE 5W-30 de ejemplo",
    unit: "SAE",
    status: "verified",
    origin: "Ejemplo sintético (S-001 §4)",
    conditions: { ...CONDITIONS },
    source_refs: ["S-001"],
  },
  {
    id: "example.fluid.quality",
    label: "Calidad del fluido de ejemplo",
    value: "Calidad de ejemplo API/ILSAC",
    unit: "API/ILSAC",
    status: "verified",
    origin: "Ejemplo sintético (S-001 §5)",
    conditions: { ...CONDITIONS },
    source_refs: ["S-001"],
  },
  {
    id: "lift.support_points.front",
    label: "Puntos de apoyo delanteros de ejemplo para soportes de gato",
    value: "Punto de apoyo delantero de ejemplo en el larguero reforzado",
    unit: "condición de seguridad",
    status: "verified",
    origin: "Ejemplo sintético (S-002 §1)",
    conditions: { ...CONDITIONS },
    source_refs: ["S-002"],
  },
];

const STEPS: Step[] = [
  {
    id: "example.step.secure_vehicle",
    title: "Apoyar el vehículo en los soportes de gato",
    instruction: "Coloca los soportes de gato de ejemplo en los puntos de apoyo delanteros verificados.",
    action_type: "place_tool",
    target: "example.support_points",
    tool: "tool.example_stand",
    parameters: { support_points: REF_SUPPORT },
    preconditions: ["example.parking_brake_set"],
    effects: ["vehicle.supported_on_jack_stands"],
    checks: [
      { type: "tool_required", tool: "tool.example_stand" },
      { type: "safety_gate", rule: "example.parking_brake_set == true" },
    ],
    hints: ["Usa siempre soportes de gato de ejemplo en los puntos de apoyo verificados."],
    safety_gate: true,
    visual_bindings: { schematic_2d: { asset: "assets/example-support.svg", node_id: "example_support_points" } },
  },
  {
    id: "example.step.drain_fluid",
    title: "Vaciar el fluido usado de ejemplo",
    instruction: "Coloca la bandeja de ejemplo y vacía el fluido por el tapón de vaciado.",
    action_type: "drain",
    target: "example.drain_plug",
    tool: "tool.example_wrench",
    parameters: { volume: REF_VOLUME },
    preconditions: ["vehicle.supported_on_jack_stands"],
    effects: ["example.fluid_drained"],
    checks: [{ type: "safety_gate", rule: "vehicle.supported_on_jack_stands == true" }],
    hints: ["Trabaja siempre con el vehículo apoyado sobre soportes de gato de ejemplo."],
    safety_gate: true,
    visual_bindings: { schematic_2d: { asset: "assets/example-support.svg", node_id: "example_drain_plug" } },
  },
  {
    id: "example.step.lubricate_gasket",
    title: "Lubricar la junta nueva de ejemplo",
    instruction: "Aplica una película fina del fluido de ejemplo sobre la junta nueva.",
    action_type: "lubricate",
    target: "example.drain_plug",
    tool: null,
    parameters: { grade: REF_GRADE },
    preconditions: ["vehicle.supported_on_jack_stands", "example.fluid_drained"],
    effects: [],
    checks: [],
    hints: ["Paso opcional de ejemplo: puede omitirse con skip_step."],
    safety_gate: false,
    optional: true,
    visual_bindings: { schematic_2d: { asset: "assets/example-support.svg", node_id: "example_drain_plug" } },
  },
  {
    id: "example.step.install_plug",
    title: "Instalar el tapón de vaciado de ejemplo con junta nueva",
    instruction: "Coloca la junta nueva de ejemplo y enrosca el tapón de vaciado a mano.",
    action_type: "install",
    target: "example.drain_plug",
    tool: "tool.example_wrench",
    parameters: { threads: 4 },
    preconditions: ["vehicle.supported_on_jack_stands", "example.fluid_drained"],
    effects: ["example.drain_plug.installed"],
    checks: [{ type: "safety_gate", rule: "vehicle.supported_on_jack_stands == true" }],
    hints: ["Sustituye siempre la junta de ejemplo; no la reutilices."],
    safety_gate: true,
    visual_bindings: { schematic_2d: { asset: "assets/example-support.svg", node_id: "example_drain_plug" } },
  },
  {
    id: "example.step.torque_plug",
    title: "Apretar el tapón de vaciado de ejemplo al par verificado",
    instruction: "Usa la llave dinamométrica de ejemplo y aprieta al par indicado en la especificación.",
    action_type: "torque",
    target: "example.drain_plug",
    tool: "tool.example_torque_wrench",
    parameters: { torque: REF_TORQUE },
    preconditions: ["vehicle.supported_on_jack_stands", "example.drain_plug.installed"],
    effects: ["example.drain_plug.torqued"],
    checks: [
      { type: "safety_gate", rule: "vehicle.supported_on_jack_stands == true" },
      { type: "measurement", spec: REF_TORQUE },
    ],
    hints: ["Registra la lectura de la llave dinamométrica de ejemplo en N*m."],
    safety_gate: true,
    visual_bindings: { schematic_2d: { asset: "assets/example-support.svg", node_id: "example_drain_plug" } },
  },
  {
    id: "example.step.fill_fluid",
    title: "Llenar el fluido nuevo de ejemplo",
    instruction: "Añade el fluido de ejemplo por la boca de llenado hasta la cantidad verificada.",
    action_type: "fill",
    target: "example.fill_port",
    tool: null,
    parameters: { volume: REF_VOLUME, grade: REF_GRADE, quality: REF_QUALITY },
    preconditions: ["vehicle.supported_on_jack_stands", "example.drain_plug.torqued"],
    effects: ["example.fluid_filled"],
    checks: [{ type: "safety_gate", rule: "vehicle.supported_on_jack_stands == true" }],
    hints: ["Comprueba el volumen y la calidad del fluido de ejemplo."],
    safety_gate: true,
    visual_bindings: { schematic_2d: { asset: "assets/example-support.svg", node_id: "example_fill_port" } },
  },
  {
    id: "example.step.inspect_leak",
    title: "Comprobar fugas y cerrar la verificación de ejemplo",
    instruction: "Inspecciona visualmente la zona del tapón de ejemplo y confirma que no hay fugas.",
    action_type: "inspect",
    target: "example.drain_plug",
    tool: null,
    parameters: {},
    preconditions: ["vehicle.supported_on_jack_stands", "example.drain_plug.torqued", "example.fluid_filled"],
    effects: ["example.leak_checked"],
    checks: [{ type: "safety_gate", rule: "vehicle.supported_on_jack_stands == true" }],
    hints: ["No arranques el motor con el vehículo sostenido solo por el gato de ejemplo."],
    safety_gate: true,
    visual_bindings: { schematic_2d: { asset: "assets/example-support.svg", node_id: "example_drain_plug" } },
  },
];

const FINAL_CHECKS: Check[] = [
  { type: "state", state: "example.leak_checked", equals: true },
  { type: "state", state: "example.fluid_filled", equals: true },
  { type: "safety_gate", rule: "vehicle.supported_on_jack_stands == true" },
  { type: "measurement", spec: REF_TORQUE },
];

const PROCEDURE: Procedure = {
  id: "example.support_service",
  title: "Servicio de ejemplo con soporte elevado",
  system: "example_system",
  risk: "high",
  status: "validated",
  prerequisites: ["example.parking_brake_set"],
  tools: ["tool.example_stand", "tool.example_wrench", "tool.example_torque_wrench"],
  parts: ["example.vehicle", "example.support_points", "example.drain_plug", "example.fill_port"],
  consumables: ["consumable.example_joint", "consumable.example_fluid"],
  final_checks: FINAL_CHECKS,
  steps: STEPS,
};

export const NOTICE_TEXT = "Aviso persistente de ejemplo: contenido sintético solo para pruebas del compilador y del motor; no usar como guía de taller real.";

export function makeBundle(): PackBundle {
  return cloneJson({
    schema_version: "0.1",
    id: "example-demo",
    version: "0.1.0",
    status: "validated",
    manifest: {
      schema: "garage-twin/vehicle-pack@0.1",
      id: "example-demo",
      version: "0.1.0",
      status: "validated",
      procedures: [
        {
          id: "example.support_service",
          title: "Servicio de ejemplo con soporte elevado",
          status: "validated",
          executable: true,
          risk: "high",
          document: "procedures/example-support.yaml",
        },
      ],
      diagnostics: [],
      scope: { risk_policy: { visual_3d_optional: true } },
    },
    vehicle: { id: "example-demo", schema: "garage-twin/vehicle@0.1" },
    unit_profile: {
      status: "complete",
      year: 2030,
      first_registration: null,
      market: "Mercado Ejemplo",
      trim: null,
      transmission: "6AT",
      engine_code: "EX20",
      mileage_km: null,
      modifications: [],
      tire_size: null,
      wheel_size: null,
      owner_manual_edition: null,
      maintenance_history_available: null,
      obd_adapter: null,
      private_vin_ref: null,
      notes: "Unidad de ejemplo.",
    },
    sources_accessed: "2030-01-15",
    sources: [
      {
        id: "S-001",
        type: "maintenance_guide",
        title: "Guía de servicio de ejemplo (EX-100)",
        publisher: "Editorial de Ejemplo",
        edition: "1.ª edición de ejemplo",
        market: "Mercado Ejemplo",
        language: "es",
        url: "https://example.invalid/guia-servicio-ejemplo",
        accessed: "2030-01-15",
        review_level: "metadata_and_snippets",
        full_text_reviewed: false,
        status: "located",
        applies_to_unit: true,
        notes: "Fuente sintética de ejemplo.",
      },
      {
        id: "S-002",
        type: "service_manual",
        title: "Manual de servicio de ejemplo (EX-200)",
        publisher: "Editorial de Ejemplo",
        edition: "2.ª edición de ejemplo",
        market: "Mercado Ejemplo",
        language: "es",
        locator: "Biblioteca de ejemplo, estante 2, doc. EX-200",
        review_level: "metadata_and_snippets",
        full_text_reviewed: false,
        status: "located",
        applies_to_unit: true,
        notes: "Manual sintético de ejemplo.",
      },
    ],
    specs: SPECS,
    states: STATES,
    parts: [
      { id: "example.vehicle", name: "Vehículo de ejemplo", system: "example_system", parent: null, replaceable: false, spec_refs: [] },
      { id: "example.support_points", name: "Puntos de apoyo de ejemplo", system: "example_system", parent: "example.vehicle", replaceable: false, spec_refs: ["lift.support_points.front"] },
      { id: "example.drain_plug", name: "Tapón de vaciado de ejemplo", system: "example_system", parent: "example.vehicle", replaceable: true, spec_refs: ["example.axle.torque"] },
      { id: "example.fill_port", name: "Boca de llenado de ejemplo", system: "example_system", parent: "example.vehicle", replaceable: false, spec_refs: ["example.case.volume"] },
    ],
    tools: TOOLS,
    consumables: [
      { id: "consumable.example_joint", name: "Junta de ejemplo", system: "example_system", spec_refs: [] },
      { id: "consumable.example_fluid", name: "Fluido de ejemplo", system: "example_system", spec_refs: ["example.fluid.grade", "example.fluid.quality"] },
    ],
    procedures: [PROCEDURE],
    diagnostics: [],
    persistent_notice: { declared: true, text: NOTICE_TEXT, paragraphs: [NOTICE_TEXT], source: "README.md" },
    pack_hash: "0000000000000000000000000000000000000000000000000000000000000000",
  }) as unknown as PackBundle;
}

export const UNIT_PROFILE: UnitProfileSnapshot = {
  status: "complete",
  year: 2030,
  first_registration: null,
  market: "Mercado Ejemplo",
  trim: null,
  transmission: "6AT",
  engine_code: "EX20",
  mileage_km: null,
  modifications: [],
  tire_size: null,
  wheel_size: null,
  owner_manual_edition: null,
  maintenance_history_available: null,
  obd_adapter: null,
  notes: "Unidad de ejemplo.",
};

export function makeProfile(overrides: Partial<UnitProfileSnapshot> = {}): UnitProfileSnapshot {
  return { ...UNIT_PROFILE, ...overrides };
}

export function stepSecure(): Action {
  return { type: "place_tool", target: "example.support_points", tool: "tool.example_stand", parameters: { support_points: REF_SUPPORT } };
}

export function stepDrain(): Action {
  return { type: "drain", target: "example.drain_plug", tool: "tool.example_wrench", parameters: { volume: REF_VOLUME } };
}

export function stepLubricate(): Action {
  return { type: "lubricate", target: "example.drain_plug", parameters: { grade: REF_GRADE } };
}

export function stepInstall(threads: number = 4): Action {
  return { type: "install", target: "example.drain_plug", tool: "tool.example_wrench", parameters: { threads } };
}

export function stepTorque(value: number = 25, unit: string = "N*m", torqueParam: unknown = REF_TORQUE): Action {
  return {
    type: "torque",
    target: "example.drain_plug",
    tool: "tool.example_torque_wrench",
    parameters: { torque: torqueParam },
    measurement: { value, unit },
  };
}

export function stepFill(): Action {
  return { type: "fill", target: "example.fill_port", parameters: { volume: REF_VOLUME, grade: REF_GRADE, quality: REF_QUALITY } };
}

export function stepInspect(): Action {
  return { type: "inspect", target: "example.drain_plug", parameters: {} };
}

export function happyPathActions(options: { skipOptional?: boolean; torqueValue?: number; torqueUnit?: string } = {}): Action[] {
  const actions: Action[] = [
    { type: "start_session" },
    stepSecure(),
    stepDrain(),
  ];
  if (options.skipOptional === true) actions.push({ type: "skip_step" });
  else actions.push(stepLubricate());
  actions.push(stepInstall());
  actions.push(stepTorque(options.torqueValue ?? 25, options.torqueUnit ?? "N*m"));
  actions.push(stepFill());
  actions.push(stepInspect());
  return actions;
}
