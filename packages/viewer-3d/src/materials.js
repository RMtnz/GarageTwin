// packages/viewer-3d/src/materials.js
// Aspecto por nombre de material del modelo fiel de terceros.
// El GLB no trae texturas: cada malla se dibuja con un color base y parámetros de luz.
// Este módulo solo decide cómo se pinta (presentación); no contiene datos técnicos del vehículo.
// La asignación es heurística por nombre de material y NO está verificada contra el coche real:
// sirve para que el modelo se lea como coche (pintura, cristal, goma, llanta, pilotos), no como dato.

export const PAINT_PRESETS = Object.freeze({
  perla: Object.freeze({ id: "perla", label: "Blanco perla", color: Object.freeze([0.93, 0.93, 0.9]) }),
  azul: Object.freeze({ id: "azul", label: "Azul", color: Object.freeze([0.07, 0.22, 0.5]) }),
  rojo: Object.freeze({ id: "rojo", label: "Rojo", color: Object.freeze([0.58, 0.06, 0.07]) }),
  grafito: Object.freeze({ id: "grafito", label: "Grafito", color: Object.freeze([0.15, 0.16, 0.18]) }),
});

export const DEFAULT_PAINT = "perla";

const KINDS = Object.freeze({
  paint: { metallic: 0.55, roughness: 0.2 },
  glass: { metallic: 0.0, roughness: 0.05, opacity: 0.42 },
  lampGlass: { metallic: 0.1, roughness: 0.12, opacity: 0.72, emissive: [0.5, 0.03, 0.02] },
  tire: { metallic: 0.0, roughness: 0.92 },
  rim: { metallic: 0.85, roughness: 0.26 },
  chrome: { metallic: 1.0, roughness: 0.1 },
  lamp: { metallic: 0.1, roughness: 0.18, emissive: [0.85, 0.06, 0.04] },
  trim: { metallic: 0.05, roughness: 0.7 },
  plastic: { metallic: 0.0, roughness: 0.8 },
  default: { metallic: 0.0, roughness: 0.6 },
});

// Reglas por nombre. El orden importa: las específicas van primero.
const RULES = [
  { kind: "glass", test: /^glass\.002$/i, color: [0.03, 0.04, 0.06] },
  { kind: "lampGlass", test: /^r_glass/i, color: [0.5, 0.04, 0.03] },
  { kind: "lampGlass", test: /^glass\.001$/i, color: [0.5, 0.04, 0.03] },
  { kind: "paint", test: /^body/i },
  { kind: "tire", test: /^gum/i, color: [0.035, 0.035, 0.04] },
  { kind: "rim", test: /^silver/i, color: [0.74, 0.76, 0.79] },
  { kind: "chrome", test: /chrome/i, color: [0.9, 0.91, 0.93] },
  { kind: "lamp", test: /^red/i, color: [0.6, 0.03, 0.03] },
  { kind: "trim", test: /^black/i, color: [0.03, 0.03, 0.035] },
  { kind: "chrome", test: /^logo/i, color: [0.86, 0.87, 0.89] },
  { kind: "plastic", test: /^material/i, color: [0.19, 0.19, 0.2] },
];

export function materialKind(name) {
  const rule = RULES.find((r) => r.test.test(typeof name === "string" ? name : ""));
  return rule === undefined ? "default" : rule.kind;
}

// Devuelve el aspecto con el que se dibuja una malla: color, opacidad, metal y rugosidad.
// options.paint elige el color de la carrocería (PAINT_PRESETS).
export function appearanceFor(material, options = {}) {
  const name = material && typeof material.name === "string" ? material.name : "";
  const baseColor = material && Array.isArray(material.baseColorFactor) ? material.baseColorFactor : [1, 1, 1, 1];
  const rule = RULES.find((r) => r.test.test(name));
  const kind = rule === undefined ? "default" : rule.kind;
  const params = KINDS[kind] ?? KINDS.default;
  let color = rule !== undefined && rule.color !== undefined ? rule.color.slice() : baseColor.slice(0, 3);
  if (kind === "paint") {
    const preset = PAINT_PRESETS[options.paint] ?? PAINT_PRESETS[DEFAULT_PAINT];
    color = preset.color.slice();
  }
  const opacity = params.opacity ?? 1;
  return {
    kind,
    color,
    opacity,
    metallic: params.metallic,
    roughness: params.roughness,
    emissive: (params.emissive ?? [0, 0, 0]).slice(),
    transparent: opacity < 1,
  };
}
