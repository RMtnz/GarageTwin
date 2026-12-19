// packages/viewer-3d/src/presets.js
// Presets de cámara del modelo fiel. Son posiciones de cámara de presentación: no describen
// cómo se realiza ningún trabajo ni contienen datos técnicos del vehículo.
// «distance: null» significa «encuadra el modelo completo» (se calcula con su caja envolvente).

import { DEG, DEFAULT_FOV_Y, cameraForBounds, createCamera } from "./math3d.js";

export const VIEW_PRESETS = Object.freeze([
  Object.freeze({ id: "general", label: "General 3/4", target: [0, 0.62, 0], yaw: 35 * DEG, pitch: 16 * DEG, distance: null }),
  Object.freeze({ id: "frontal", label: "Frontal", target: [0, 0.6, 0], yaw: 90 * DEG, pitch: 7 * DEG, distance: 5.4 }),
  Object.freeze({ id: "trasera", label: "Trasera", target: [0, 0.6, 0], yaw: -90 * DEG, pitch: 9 * DEG, distance: 5.4 }),
  Object.freeze({ id: "lateral", label: "Lateral", target: [0, 0.6, 0], yaw: 0 * DEG, pitch: 6 * DEG, distance: 5.8 }),
  Object.freeze({ id: "hueco_motor", label: "Hueco motor", target: [1.15, 0.72, 0], yaw: 62 * DEG, pitch: 34 * DEG, distance: 3.2 }),
  Object.freeze({ id: "bajos", label: "Bajos y lubricación", target: [1.1, 0.25, 0], yaw: 38 * DEG, pitch: -16 * DEG, distance: 3.4 }),
  Object.freeze({ id: "ruedas", label: "Ruedas y frenos", target: [1.25, 0.33, 0.78], yaw: 62 * DEG, pitch: 8 * DEG, distance: 2.5 }),
  Object.freeze({ id: "interior", label: "Interior", target: [-0.1, 0.78, 0], yaw: 18 * DEG, pitch: 20 * DEG, distance: 2.8 }),
]);

// Límites de cámara del modelo fiel: más amables que los del modelo técnico (no se puede atravesar
// el suelo ni alejarse tanto como para perder el coche).
export const FAITHFUL_CAMERA_LIMITS = Object.freeze({
  minPitch: -25 * DEG,
  maxPitch: 80 * DEG,
  minDistance: 1.2,
  maxDistance: 12,
});

export function presetById(id) {
  return VIEW_PRESETS.find((p) => p.id === id) ?? null;
}

// «opts.margin» permite a quien integra el visor acercar el encuadre de la vista general (solo
// presentación de cámara: 1 = la caja envolvente justa; por defecto 1,25).
export function presetCamera(preset, bounds, opts = {}) {
  if (preset === null || preset === undefined) return null;
  if (preset.distance === null && bounds !== null && bounds !== undefined) {
    return cameraForBounds(bounds, { yaw: preset.yaw, pitch: preset.pitch, margin: opts.margin ?? 1.25, fovY: DEFAULT_FOV_Y });
  }
  return createCamera({
    target: preset.target.slice(),
    yaw: preset.yaw,
    pitch: preset.pitch,
    distance: preset.distance ?? 6,
    fovY: DEFAULT_FOV_Y,
  });
}
