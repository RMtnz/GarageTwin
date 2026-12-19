// packages/viewer-3d/src/scenes/vehicle-template.js
// Plantilla de escena de PRESENTACIÓN multi-vehículo neutral (GT-153 · F2 de ADR-0015).
//
// - Plantilla genérica reutilizable: zonas, materiales, ranuras de anclaje, presets de cámara y
//   builders procedurales propios de presentación. NO contiene datos de ningún vehículo
//   concreto: ni geometría, ni anclas, ni presets, ni etiquetas de modelos reales.
// - La F2 proyecta piezas candidatas de cualquier vehículo como bloques ilustrativos; el mapa
//   de builders específicos (buildersFieles) está vacío, de modo que toda pieza proyectada se
//   marca como aproximada y nunca se presenta geometría de otro vehículo como propia.
// - Solo presentación: sin reglas de dominio, sin datos del pack, sin red, sin reloj ni azar.
//   La etiqueta visible de la propuesta es VEHICLE_PROPOSAL_LABEL (generado asistido — ilustrativo).

import { addBox, buildGeometry, createBuilder } from "../geometry.js";

export const VEHICLE_TEMPLATE_ID = "plantilla-vehiculo-generica";
export const VEHICLE_TEMPLATE_VERSION = "0.1";
export const VEHICLE_PROPOSAL_LABEL = "generado asistido — ilustrativo";
export const VEHICLE_TEMPLATE_TRIANGLE_BUDGET = 60000;

export const VEHICLE_TEMPLATE_LICENSE =
  "Geometría procedural genérica original e ilustrativa de GarageTwin (bloques de presentación de la plantilla multi-vehículo); no procede de terceros, de fabricantes ni de videojuegos; uso interno; sin licencia pública elegida. Contiene solo presentación: no incluye datos del pack ni valores de seguridad.";

export const VEHICLE_TEMPLATE_NOTICE =
  VEHICLE_PROPOSAL_LABEL +
  ": escena de presentación construida con la plantilla multi-vehículo neutral de GarageTwin (zonas, materiales y anclas genéricos; sin geometría específica del vehículo, sin escala). Ilustrativa y aproximada; pendiente de revisión humana.";

// Zonas genéricas de presentación (catálogo cerrado: toda zona de las entradas debe figurar aquí).
export const VEHICLE_TEMPLATE_ZONES = Object.freeze([
  Object.freeze({ id: "carroceria", label: "Carrocería (ilustrativa)" }),
  Object.freeze({ id: "vano", label: "Vano motor (ilustrativo)" }),
  Object.freeze({ id: "bajos", label: "Bajos (ilustrativos)" }),
  Object.freeze({ id: "ruedas", label: "Ruedas y frenos (ilustrativo)" }),
]);
export const VEHICLE_TEMPLATE_ZONE_IDS = Object.freeze(VEHICLE_TEMPLATE_ZONES.map((zona) => zona.id));

// Ranuras de presentación por zona: rejilla determinista de posiciones genéricas (metros de escena,
// sin relación con cotas de ningún vehículo real). indice 0..n: columna = indice % columnas,
// fila = floor(indice / columnas).
export const VEHICLE_TEMPLATE_SLOTS = Object.freeze({
  carroceria: Object.freeze({ origin: Object.freeze([-1.6, 1.55, -0.75]), dx: 0.5, dz: 0.75, columnas: 2 }),
  vano: Object.freeze({ origin: Object.freeze([0.35, 1.55, -0.6]), dx: 0.4, dz: 0.6, columnas: 2 }),
  bajos: Object.freeze({ origin: Object.freeze([-0.8, 0.06, -0.6]), dx: 0.4, dz: 0.6, columnas: 2 }),
  ruedas: Object.freeze({ origin: Object.freeze([-1.6, 0.45, -1.15]), dx: 0.55, dz: 2.3, columnas: 2 }),
});

function redondear(valor) {
  const r = Math.round(valor * 10000) / 10000;
  return r === 0 ? 0 : r;
}

// Ancla de presentación para la pieza número `indice` (0-based) de una zona declarada.
// Devuelve [x, y, z] o null si la zona no existe o el índice no es un entero >= 0.
export function anclaSlotPlantilla(zonaId, indice) {
  if (typeof zonaId !== "string" || !Object.prototype.hasOwnProperty.call(VEHICLE_TEMPLATE_SLOTS, zonaId)) return null;
  if (!Number.isInteger(indice) || indice < 0) return null;
  const slot = VEHICLE_TEMPLATE_SLOTS[zonaId];
  const columna = indice % slot.columnas;
  const fila = Math.floor(indice / slot.columnas);
  return [
    redondear(slot.origin[0] + fila * slot.dx),
    redondear(slot.origin[1]),
    redondear(slot.origin[2] + columna * slot.dz),
  ];
}

// Materiales de escena genéricos (color lineal, metallic, roughness, superficie: solo presentación).
export const VEHICLE_TEMPLATE_MATERIALS = Object.freeze({
  silueta: Object.freeze({ name: "plantillaSilueta", color: Object.freeze([0.42, 0.45, 0.5]), metallic: 0.35, roughness: 0.55, surface: 1 }),
  carroceria: Object.freeze({ name: "plantillaCarroceria", color: Object.freeze([0.55, 0.6, 0.68]), metallic: 0.3, roughness: 0.5, surface: 1 }),
  vano: Object.freeze({ name: "plantillaVano", color: Object.freeze([0.4, 0.5, 0.62]), metallic: 0.25, roughness: 0.55, surface: 1 }),
  bajos: Object.freeze({ name: "plantillaBajos", color: Object.freeze([0.32, 0.34, 0.38]), metallic: 0.3, roughness: 0.6, surface: 1 }),
  ruedas: Object.freeze({ name: "plantillaRuedas", color: Object.freeze([0.15, 0.16, 0.18]), metallic: 0.05, roughness: 0.85, surface: 3 }),
});

// Presets de cámara genéricos (radianes, metros de escena; orientación orbital del visor).
export const VEHICLE_TEMPLATE_PRESETS = Object.freeze([
  Object.freeze({ id: "plantilla_general", key: "general", label: "General (ilustrativa)", target: Object.freeze([0, 0.55, 0]), yaw: 0.9, pitch: 0.38, distance: 5.2, shiftX: 0, shiftY: 0 }),
  Object.freeze({ id: "plantilla_planta", key: "planta", label: "Planta (ilustrativa)", target: Object.freeze([0, 0.55, 0]), yaw: 0, pitch: 1.45, distance: 5.2, shiftX: 0, shiftY: 0 }),
  Object.freeze({ id: "plantilla_perfil", key: "perfil", label: "Perfil (ilustrativo)", target: Object.freeze([0, 0.55, 0]), yaw: 1.5707963267948966, pitch: 0.12, distance: 5.2, shiftX: 0, shiftY: 0 }),
]);
export const VEHICLE_TEMPLATE_PRESET_IDS = Object.freeze(VEHICLE_TEMPLATE_PRESETS.map((preset) => preset.id));

// Mapa de builders específicos por pieza: VACÍO en la plantilla neutral. Si en el futuro una
// plantilla concreta aporta geometría específica registrada, se añade aquí id -> nombre de builder.
export const VEHICLE_TEMPLATE_FAITHFUL_BUILDERS = Object.freeze({});

// Geometría genérica mínima: silueta (dos bloques) y bloque de pieza candidata. Los materiales
// de color/PBR los aplica el constructor de escena a partir de la especificación.
function construirGeometriaSilueta() {
  const constructor = createBuilder();
  addBox(constructor, [0, 0.58, 0], [4.0, 0.62, 1.6]);
  addBox(constructor, [-0.15, 1.0, 0], [1.8, 0.42, 1.38]);
  return buildGeometry(constructor, { smooth: false, ao: false });
}

function construirGeometriaBloque(posicion) {
  const constructor = createBuilder();
  addBox(constructor, posicion, [0.28, 0.28, 0.28]);
  return buildGeometry(constructor, { smooth: false, ao: false });
}

function piezaGenerica(id, geometry) {
  return {
    id,
    label: "",
    geometry,
    color: [0.5, 0.5, 0.5],
    metallic: 0.2,
    roughness: 0.6,
    surface: 0,
    alpha: 1,
    cull: false,
    hideBelowGround: false,
    lifted: true,
    pickId: null,
  };
}

// Builders registrados de la plantilla (nombres referenciados por las escenas propuestas).
// Firma del constructor de escena: (estadoVisual, partSpec, ctx) -> pieza.
export const VEHICLE_TEMPLATE_BUILDERS = Object.freeze({
  plantillaCarroceria: (estado, partSpec) => piezaGenerica(partSpec.id, construirGeometriaSilueta()),
  plantillaPieza: (estado, partSpec, ctx) => {
    const anchors = ctx !== null && ctx !== undefined && ctx.spec !== null && ctx.spec !== undefined && ctx.spec.anchors !== null && ctx.spec.anchors !== undefined ? ctx.spec.anchors : {};
    const nombreAncla = partSpec.anchor;
    const ancla = nombreAncla !== null && nombreAncla !== undefined && Object.prototype.hasOwnProperty.call(anchors, nombreAncla) ? anchors[nombreAncla] : null;
    const posicion = Array.isArray(ancla) && ancla.length === 3 ? [ancla[0], ancla[1], ancla[2]] : [0, 1, 0];
    return piezaGenerica(partSpec.id, construirGeometriaBloque(posicion));
  },
});

export const VEHICLE_TEMPLATE = Object.freeze({
  id: VEHICLE_TEMPLATE_ID,
  version: VEHICLE_TEMPLATE_VERSION,
  label: VEHICLE_PROPOSAL_LABEL,
  license: VEHICLE_TEMPLATE_LICENSE,
  notice: VEHICLE_TEMPLATE_NOTICE,
  triangleBudget: VEHICLE_TEMPLATE_TRIANGLE_BUDGET,
  zones: VEHICLE_TEMPLATE_ZONES,
  zoneIds: VEHICLE_TEMPLATE_ZONE_IDS,
  slots: VEHICLE_TEMPLATE_SLOTS,
  materials: VEHICLE_TEMPLATE_MATERIALS,
  presets: VEHICLE_TEMPLATE_PRESETS,
  presetIds: VEHICLE_TEMPLATE_PRESET_IDS,
  builders: VEHICLE_TEMPLATE_BUILDERS,
  buildersFieles: VEHICLE_TEMPLATE_FAITHFUL_BUILDERS,
});
