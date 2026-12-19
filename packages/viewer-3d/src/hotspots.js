// packages/viewer-3d/src/hotspots.js
// Hotspots del modelo fiel. Se construyen a partir de los marcadores del modelo técnico, que está
// en la misma escala de presentación y con el mismo origen que el modelo de terceros ya colocado.
// Son posiciones APROXIMADAS: el modelo técnico es ilustrativo y la proyección sobre el modelo fiel
// es una calibración de presentación, no una verificación. Aquí no se decide nada del procedimiento.
//
// FUENTE ÚNICA DE LAS ANCLAS: este módulo no repite coordenadas. Las piezas del vano usan tal cual
// la tabla publicada por el vano (BAY_PART_POSITIONS de src/bay.js, derivada de las constantes de
// geometría FILLER/DIPSTICK/FILTER_AXIS/UNION/DRAIN y usada también para enfocar la cámara), y los
// puntos de apoyo usan los mismos SUPPORT_POINTS con los que la escena de taller coloca soportes,
// brazos y gomas (src/workshop.js). Si una pieza se mueve en la geometría, su ancla se mueve con
// ella; las pruebas comparan por igualdad exacta, no por pertenencia a una caja.

import { poseOffset } from "./scene.js";
import { BAY_PART_POSITIONS } from "./bay.js";
import { SUPPORT_POINTS } from "./workshop.js";

export const HOTSPOT_STATES = Object.freeze(["idle", "available", "active", "done", "blocked"]);

// Correspondencia con los node_id del esquema 2D del pack GT86 (assets/gt86-lubrication-2d.svg).
// Es una correspondencia de presentación para enlazar la pieza con su nodo 2D; no decide reglas.
const NODE_BY_MARKER = Object.freeze({
  tapa_llenado: "oil_filler_cap",
  filtro_aceite: "oil_filter",
  union_filtro: "oil_filter_union",
  carter: "oil_pan",
  tapon_vaciado: "oil_drain_plug",
  varilla_nivel: "oil_level_dipstick",
});

const APPROXIMATE_NOTE =
  "Posición aproximada: procede del modelo técnico (ilustrativo) y se proyecta sobre el modelo fiel con la misma escala de presentación. No es una posición verificada.";

// Anclas de los puntos de apoyo: derivadas de SUPPORT_POINTS (mismos puntos que los soportes del
// taller). Claves = id del marcador (apoyo_del_der, …).
const SUPPORT_ANCHORS = Object.freeze(
  Object.fromEntries(SUPPORT_POINTS.map((p) => [p.anchor, Object.freeze([p.x, p.y, p.z])])),
);

// Posición base de presentación de un marcador: piezas del vano → BAY_PART_POSITIONS; apoyos →
// SUPPORT_POINTS; el resto (cárter, etc.) conserva la posición de su marcador técnico.
//  - Tapa de llenado: bancada izquierda (−Z), frente del motor. Varilla: derecha (+Z), delantera.
//  - Filtro / unión: eje y hexágono de la pieza que pinta el vano y que se puede pulsar.
//  - Apoyos: borde inferior del faldón del GLB fiel (medido: |z| ≈ 0,845 m, y ≈ 0,18/0,20 m,
//    entre los pasos de rueda x ≈ ±0,79 m).
function presentationBase(markerId) {
  if (Object.prototype.hasOwnProperty.call(BAY_PART_POSITIONS, markerId)) return BAY_PART_POSITIONS[markerId];
  if (Object.prototype.hasOwnProperty.call(SUPPORT_ANCHORS, markerId)) return SUPPORT_ANCHORS[markerId];
  return null;
}

// La varilla de nivel no tiene marcador en el modelo técnico: se añade con la posición de su pieza
// en el vano y marcada como aproximada, para no presentarla como verificada. Su ancla se calibró
// visualmente con las fotos privadas de la unidad (presentación, GT-151; no se versionan).
const EXTRA = [
  {
    id: "varilla_nivel",
    label: "Varilla de nivel",
    focusDistance: 1.5,
    group: "lubricacion",
    note: "Posición aproximada: calibración visual con las fotos privadas de la unidad (presentación, GT-151). El pack GT86 no tiene una posición verificada de la varilla; no es una cota de taller.",
  },
];

export function buildHotspots(scene, options = {}) {
  const offset = poseOffset(scene, "suelo");
  const out = [];
  for (const marker of scene.markers) {
    if (options.only !== undefined && options.only !== null && !options.only.includes(marker.id)) continue;
    const support = marker.id.indexOf("apoyo_") === 0;
    const base = presentationBase(marker.id) ?? marker.position;
    out.push({
      id: marker.id,
      label: marker.label,
      nodeId: NODE_BY_MARKER[marker.id] ?? null,
      group: marker.zone === "bajos_lubricacion" ? "lubricacion" : "otros",
      position: [base[0] + offset[0], base[1] + offset[1], base[2] + offset[2]],
      focusDistance: marker.focusDistance ?? 2.0,
      approximate: true,
      support,
      note: support
        ? "Punto de apoyo ilustrativo: estas coordenadas no proceden del pack ni están verificadas (el pack describe las posiciones sin coordenadas). No usar como guía."
        : APPROXIMATE_NOTE,
    });
  }
  for (const extra of EXTRA) {
    if (options.only !== undefined && options.only !== null && !options.only.includes(extra.id)) continue;
    const base = BAY_PART_POSITIONS[extra.id];
    out.push({
      id: extra.id,
      label: extra.label,
      nodeId: NODE_BY_MARKER[extra.id] ?? null,
      group: extra.group,
      position: [base[0] + offset[0], base[1] + offset[1], base[2] + offset[2]],
      focusDistance: extra.focusDistance,
      approximate: true,
      support: false,
      note: extra.note,
    });
  }
  return out;
}

export function hotspotById(hotspots, id) {
  if (!Array.isArray(hotspots)) return null;
  return hotspots.find((h) => h.id === id) ?? null;
}

// Aplica un estado de sesión ya decidido fuera (paso activo, completado, bloqueado). No valida nada:
// solo pinta lo que recibe.
export function applyHotspotStates(hotspots, states) {
  const map = states !== null && typeof states === "object" ? states : {};
  return hotspots.map((h) => ({
    ...h,
    state: HOTSPOT_STATES.includes(map[h.id]) ? map[h.id] : "idle",
  }));
}

// ¿Queda oculto un punto de apoyo por la carrocería desde la cámara? Los cuatro puntos de apoyo
// están en los faldones (|z| ≈ 0,845 m). Visto desde un lado, los del lado opuesto quedan detrás
// del coche: se ocultan para que el marcador no flote sobre la chapa (solo presentación).
export function supportHiddenByBody(position, eye) {
  if (!Array.isArray(position) || !Array.isArray(eye)) return false;
  const ez = eye[2];
  if (!(Math.abs(ez) > 0.9)) return false;
  return position[2] * ez < 0;
}
