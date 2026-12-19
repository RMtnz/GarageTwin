// Bundle de ejemplo del contrato v0.2 (ADR-0012) para las pruebas de @garage-twin/sim-core.
// Parte del bundle sintético v0.1 (fixtures.ts) y añade: efectos con valor,
// acción lower_vehicle, paso start_engine con gate «vehículo en el suelo» y
// gate negativo propagado tras la bajada/retirada.

import type { Action, PackBundle, Step } from "../src/index.ts";
import {
  REF_SUPPORT,
  cloneJson,
  makeBundle,
  stepDrain,
  stepFill,
  stepInspect,
  stepInstall,
  stepLubricate,
  stepSecure,
  stepTorque,
} from "./fixtures.ts";

function sortById(list: Array<Record<string, unknown>>): void {
  list.sort((a, b) => {
    const ai = String(a["id"]);
    const bi = String(b["id"]);
    return ai < bi ? -1 : ai > bi ? 1 : 0;
  });
}

export function makeBundleV02(): PackBundle {
  const b = cloneJson(makeBundle()) as unknown as Record<string, unknown>;
  b["schema_version"] = "0.2";
  const manifest = b["manifest"] as Record<string, unknown>;
  manifest["schema"] = "garage-twin/vehicle-pack@0.2";
  const vehicle = b["vehicle"] as Record<string, unknown>;
  vehicle["schema"] = "garage-twin/vehicle@0.2";

  const states = b["states"] as Array<Record<string, unknown>>;
  states.push({
    id: "example.engine_running",
    type: "boolean",
    initial: false,
    description: "El motor de ejemplo está en marcha con el vehículo en el suelo.",
  });
  sortById(states);

  const parts = b["parts"] as Array<Record<string, unknown>>;
  parts.push({
    id: "example.engine",
    name: "Motor de ejemplo",
    system: "example_system",
    parent: "example.vehicle",
    replaceable: false,
    spec_refs: [],
  });
  sortById(parts);

  const proc = (b["procedures"] as Array<Record<string, unknown>>)[0];
  if (proc === undefined) throw new Error("falta el procedimiento en el bundle v0.1 de partida");
  const orig = proc["steps"] as Array<Record<string, unknown>>;
  const secure = cloneJson(orig[0] as Record<string, unknown>);
  secure["effects"] = [{ state: "vehicle.supported_on_jack_stands", value: true }];
  const inspect = cloneJson(orig[6] as Record<string, unknown>);
  inspect["preconditions"] = ["example.drain_plug.torqued", "example.fluid_filled"];
  inspect["checks"] = [{ type: "safety_gate", rule: "vehicle.supported_on_jack_stands == false" }];

  const lower: Step = {
    id: "example.step.lower_vehicle",
    title: "Bajar el vehículo y retirar los soportes de gato",
    instruction: "Retira los soportes de gato de ejemplo de los puntos de apoyo delanteros verificados y baja el vehículo al suelo.",
    action_type: "lower_vehicle",
    target: "example.support_points",
    tool: "tool.example_stand",
    parameters: { support_points: REF_SUPPORT },
    preconditions: ["vehicle.supported_on_jack_stands", "example.parking_brake_set"],
    effects: [{ state: "vehicle.supported_on_jack_stands", value: false }],
    checks: [
      { type: "tool_required", tool: "tool.example_stand" },
      { type: "safety_gate", rule: "example.parking_brake_set == true" },
    ],
    hints: ["Baja el vehículo solo con los mismos puntos de apoyo verificados y el freno de estacionamiento aplicado."],
    safety_gate: true,
    visual_bindings: { schematic_2d: { asset: "assets/example-support.svg", node_id: "example_support_points" } },
  };
  const startEngine: Step = {
    id: "example.step.start_engine",
    title: "Arrancar el motor de ejemplo con el vehículo en el suelo",
    instruction: "Comprueba que el vehículo está en el suelo y arranca el motor de ejemplo.",
    action_type: "start_engine",
    target: "example.engine",
    tool: null,
    parameters: {},
    preconditions: ["example.drain_plug.torqued", "example.fluid_filled"],
    effects: [{ state: "example.engine_running", value: true }],
    checks: [
      { type: "safety_gate", rule: "vehicle.supported_on_jack_stands == false" },
      { type: "safety_gate", rule: "example.parking_brake_set == true" },
    ],
    hints: ["Nunca arranques el motor con el vehículo sobre soportes de gato."],
    safety_gate: true,
    visual_bindings: { schematic_2d: { asset: "assets/example-support.svg", node_id: "example_drain_plug" } },
  };

  proc["steps"] = [
    secure,
    orig[1],
    orig[2],
    orig[3],
    orig[4],
    orig[5],
    lower as unknown as Record<string, unknown>,
    startEngine as unknown as Record<string, unknown>,
    inspect,
  ];
  proc["parts"] = [...(proc["parts"] as Array<string>), "example.engine"];
  proc["final_checks"] = [
    { type: "state", state: "example.leak_checked", equals: true },
    { type: "state", state: "example.fluid_filled", equals: true },
    { type: "safety_gate", rule: "vehicle.supported_on_jack_stands == false" },
    { type: "measurement", spec: "@spec(example.axle.torque)" },
  ];
  return b as unknown as PackBundle;
}

export function stepLower(): Action {
  return {
    type: "lower_vehicle",
    target: "example.support_points",
    tool: "tool.example_stand",
    parameters: { support_points: REF_SUPPORT },
  };
}

export function stepStartEngine(): Action {
  return { type: "start_engine", target: "example.engine", parameters: {} };
}

export function happyPathV02Actions(options: { skipOptional?: boolean } = {}): Action[] {
  const actions: Action[] = [{ type: "start_session" }, stepSecure(), stepDrain()];
  if (options.skipOptional === true) actions.push({ type: "skip_step" });
  else actions.push(stepLubricate());
  actions.push(stepInstall());
  actions.push(stepTorque(25, "N*m"));
  actions.push(stepFill());
  actions.push(stepLower());
  actions.push(stepStartEngine());
  actions.push(stepInspect());
  return actions;
}
