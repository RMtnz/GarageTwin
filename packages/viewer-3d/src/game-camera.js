// packages/viewer-3d/src/game-camera.js
// Presets de cámara del modo juego (presentación). No contienen datos técnicos del vehículo ni
// reglas del procedimiento: son encuadres pensados para que el paso activo se lea de un vistazo.
//  - «General»: coche entero en la nave, en la zona libre del HUD (a la derecha de la tarjeta de
//    paso y por encima del cinturón de herramientas).
//  - «Motor»: vano completo desde arriba-delante, con el capó abierto y las piezas visibles.
//  - «Bajos»: cárter, tapón, filtro y unión desde abajo, con el coche elevado (o en el suelo).
//  - «Perfil»: lateral 3/4 para ver elevador, soportes y puntos de apoyo del faldón.
//  - «Motor en marcha»: 3/4 delantero algo más abierto para arrancar/parar y revisar fugas.
// El target está en coordenadas del coche en el suelo; el visor suma la altura del elevador si
// procede (withLift). Son valores de PRESENTACIÓN: no son cotas ni una referencia de taller.
//
// El HUD del modo juego ocupa la esquina inferior izquierda (tarjeta de paso, ~480 px) y una
// franja inferior (cinturón + línea de seguridad). Para que el sujeto no quede debajo, cada
// preset puede declarar un desplazamiento de encuadre shiftX/shiftY en coordenadas NDC
// (+x = mover el sujeto a la derecha, +y = hacia arriba), expresado como fracción de la mitad
// del viewport de referencia 16:9 (1280×720). Se aplica trasladando a la vez objetivo y ojo
// (misma orientación y distancia): la órbita y el zoom manuales siguen funcionando igual.

import { DEG, DEFAULT_FOV_Y, cameraBasis, cameraEye, cameraForBounds, createCamera } from "./math3d.js";
import { GT86_BAY_SCENE } from "./scenes/gt86-bay.js";

// Viewport de referencia del HUD del modo juego (16:9). El desplazamiento es una fracción de su
// media anchura/altura: a otros tamaños el sujeto se mueve proporcionalmente.
export const GAME_HUD_REFERENCE = Object.freeze({ width: 1280, height: 720 });

// Fuente única: los cinco presets de la escena GT86 (GT-152/F1). Aquí solo se congelan con la
// misma forma que consumían el visor y las pruebas (target congelado; zoom/shiftX/shiftY solo si
// la especificación los declara). General: 3/4 delantero derecho; Motor: vano desde arriba-delante;
// Bajos: cárter y tapón desde abajo; Perfil: coche entero con elevador y soportes; Motor en marcha:
// 3/4 delantero abierto. Son valores de PRESENTACIÓN, no cotas.
export const GAME_CAMERA_PRESETS = Object.freeze(
  GT86_BAY_SCENE.presets.map((preset) =>
    Object.freeze({
      id: preset.id,
      key: preset.key,
      label: preset.label,
      target: Object.freeze(preset.target.slice()),
      yaw: preset.yaw,
      pitch: preset.pitch,
      distance: preset.distance,
      ...(preset.zoom !== undefined ? { zoom: preset.zoom } : {}),
      ...(preset.shiftX !== undefined ? { shiftX: preset.shiftX } : {}),
      ...(preset.shiftY !== undefined ? { shiftY: preset.shiftY } : {}),
    }),
  ),
);

export function gamePresetById(id) {
  return GAME_CAMERA_PRESETS.find((p) => p.id === id) ?? null;
}

export function gamePresetByKey(key) {
  return GAME_CAMERA_PRESETS.find((p) => p.key === key) ?? null;
}

// Desplaza objetivo y ojo en el plano de la pantalla para recolocar el sujeto en el encuadre sin
// cambiar orientación ni distancia. shiftX/shiftY en fracciones de la media anchura/altura NDC.
export function applyGameShift(cam, preset) {
  if (cam === null || cam === undefined) return cam;
  const sx = preset !== null && preset !== undefined && Number.isFinite(preset.shiftX) ? preset.shiftX : 0;
  const sy = preset !== null && preset !== undefined && Number.isFinite(preset.shiftY) ? preset.shiftY : 0;
  if (sx === 0 && sy === 0) return cam;
  const basis = cameraBasis(cam);
  const aspect = GAME_HUD_REFERENCE.width / GAME_HUD_REFERENCE.height;
  const halfH = cam.distance * Math.tan(cam.fovY / 2);
  const halfW = halfH * aspect;
  const dx = -basis.right[0] * sx * halfW - basis.up[0] * sy * halfH;
  const dy = -basis.right[1] * sx * halfW - basis.up[1] * sy * halfH;
  const dz = -basis.right[2] * sx * halfW - basis.up[2] * sy * halfH;
  return { ...cam, target: [cam.target[0] + dx, cam.target[1] + dy, cam.target[2] + dz] };
}

// Cámara de un preset de juego. Si el preset no tiene distancia propia («General»), encuadra la
// caja envolvente del modelo fiel con el margen indicado (el mismo criterio que la vista general).
// El desplazamiento de encuadre del HUD se aplica siempre al final.
export function gamePresetCamera(preset, bounds, opts = {}) {
  if (preset === null || preset === undefined) return null;
  if (preset.distance === null && bounds !== null && bounds !== undefined) {
    const framed = cameraForBounds(bounds, { yaw: preset.yaw, pitch: preset.pitch, margin: opts.margin ?? 1.25, fovY: DEFAULT_FOV_Y });
    // «zoom» acerca el encuadre de caja envolvente sin cambiar la orientación (solo presentación).
    const zoom = Number.isFinite(preset.zoom) && preset.zoom > 0 ? preset.zoom : 1;
    return applyGameShift(zoom === 1 ? framed : { ...framed, distance: framed.distance / zoom }, preset);
  }
  return applyGameShift(
    createCamera({
      target: preset.target.slice(),
      yaw: preset.yaw,
      pitch: preset.pitch,
      distance: preset.distance ?? 5.8,
      fovY: DEFAULT_FOV_Y,
    }),
    preset,
  );
}


// --- Límites de cámara del modo juego (solo presentación) ------------------------------------
// El gesto de arrastre/rueda del visor no puede meter la cámara dentro de la carrocería, del capó
// abierto ni del parabrisas, ni alejarla tanto que se pierda el coche. Cada preset declara su
// rango de giro respecto a su yaw, de inclinación y de distancia (absoluta o relativa a la
// distancia base del preset). Son valores de PRESENTACIÓN, no cotas del vehículo.
export const GAME_CAMERA_LIMITS = Object.freeze({
  // General y Perfil encuadran el coche entero: permiten acercar hasta ~0,6× la distancia base.
  juego_general: Object.freeze({ zoomMin: 0.6, zoomMax: 1.5, pitchMin: 6 * DEG, pitchMax: 58 * DEG, yawSpan: 70 * DEG }),
  // Motor: distancia mínima/máxima absolutas (la base es 2,8 m, GT-162) y giro acotado alrededor de 26°.
  juego_motor: Object.freeze({ minDistance: 1.95, maxDistance: 4.6, pitchMin: 27 * DEG, pitchMax: 68 * DEG, yawSpan: 55 * DEG }),
  // Bajos: cámara por debajo del suelo, más cerca; sin subir por encima de -6° para no cruzar el piso.
  juego_bajos: Object.freeze({ minDistance: 1.35, maxDistance: 3.0, pitchMin: -45 * DEG, pitchMax: -6 * DEG, yawSpan: 60 * DEG }),
  juego_perfil: Object.freeze({ zoomMin: 0.6, zoomMax: 1.5, pitchMin: -10 * DEG, pitchMax: 55 * DEG, yawSpan: 80 * DEG }),
  juego_marcha: Object.freeze({ zoomMin: 0.6, zoomMax: 1.5, pitchMin: 4 * DEG, pitchMax: 55 * DEG, yawSpan: 75 * DEG }),
});

// Límites efectivos { minYaw, maxYaw, minPitch, maxPitch, minDistance, maxDistance } para una
// cámara base de preset (la que devuelve gamePresetCamera, ya con elevación aplicada).
export function gameCameraLimitsFor(presetOrId, baseCamera) {
  const preset = typeof presetOrId === "string" ? gamePresetById(presetOrId) : presetOrId;
  if (preset === null || preset === undefined || baseCamera === null || baseCamera === undefined) return null;
  const def = GAME_CAMERA_LIMITS[preset.id] ?? GAME_CAMERA_LIMITS.juego_general;
  const base = Number.isFinite(baseCamera.distance) && baseCamera.distance > 0 ? baseCamera.distance : 5;
  const minDistance = Number.isFinite(def.minDistance) ? def.minDistance : base * (def.zoomMin ?? 0.6);
  const maxDistance = Number.isFinite(def.maxDistance) ? def.maxDistance : base * (def.zoomMax ?? 1.5);
  return {
    minYaw: baseCamera.yaw - def.yawSpan,
    maxYaw: baseCamera.yaw + def.yawSpan,
    minPitch: def.pitchMin,
    maxPitch: def.pitchMax,
    minDistance: Math.min(minDistance, maxDistance),
    maxDistance: Math.max(minDistance, maxDistance),
  };
}

// Volúmenes de exclusión del ojo (coordenadas locales del coche, sin elevación): la caja de la
// carrocería (de los bajos al techo, con margen) y, con el capó abierto, la losa del capó girado
// alrededor de su bisagra (mismo ángulo de apertura que usa el visor: 55°).
export const GAME_KEEP_OUT = Object.freeze({
  body: Object.freeze({ min: Object.freeze([-2.2, 0.16, -1.0]), max: Object.freeze([2.22, 1.42, 1.0]) }),
  hood: Object.freeze({ pivot: Object.freeze([0.685, 0.87]), angle: (55 * Math.PI) / 180, uMin: -0.08, uMax: 1.36, vMin: -0.1, vMax: 0.1, halfWidth: 0.82 }),
});

// Salida de un rayo origen+d·dir de una caja AABB (distancia t del punto de salida) o null.
function rayExitAabb(origin, dir, min, max) {
  let tmax = Infinity;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(dir[i]) < 1e-9) {
      if (origin[i] < min[i] || origin[i] > max[i]) return null;
      continue;
    }
    const t1 = (min[i] - origin[i]) / dir[i];
    const t2 = (max[i] - origin[i]) / dir[i];
    const hi = Math.max(t1, t2);
    if (hi < tmax) tmax = hi;
  }
  return Number.isFinite(tmax) ? tmax : null;
}

function insideHoodSlab(p) {
  const h = GAME_KEEP_OUT.hood;
  const dx = p[0] - h.pivot[0];
  const dy = p[1] - h.pivot[1];
  const c = Math.cos(h.angle);
  const s = Math.sin(h.angle);
  const u = dx * c + dy * s;
  const v = -dx * s + dy * c;
  return u >= h.uMin && u <= h.uMax && v >= h.vMin && v <= h.vMax && Math.abs(p[2]) <= h.halfWidth;
}

// Si el ojo de la cámara cae dentro de la carrocería o del capó abierto, aleja la cámara a lo
// largo de la recta objetivo→ojo lo justo para salir (sin pasar del máximo). Si no cabe, devuelve
// la cámara tal cual (el visor mantendrá la última posición válida). Determinista y pura.
export function clearGameCamera(cam, limits, opts = {}) {
  if (cam === null || cam === undefined) return cam;
  const lift = typeof opts.lift === "number" && Number.isFinite(opts.lift) ? opts.lift : 0;
  const hoodOpen = opts.hoodOpen === true;
  let distance = cam.distance;
  const maxDistance = limits && Number.isFinite(limits.maxDistance) ? limits.maxDistance : distance;
  for (let iter = 0; iter < 4; iter++) {
    const probe = cameraEye({ ...cam, distance });
    const local = [probe[0], probe[1] - lift, probe[2]];
    const inBody = local[0] >= GAME_KEEP_OUT.body.min[0] && local[0] <= GAME_KEEP_OUT.body.max[0] && local[1] >= GAME_KEEP_OUT.body.min[1] && local[1] <= GAME_KEEP_OUT.body.max[1] && local[2] >= GAME_KEEP_OUT.body.min[2] && local[2] <= GAME_KEEP_OUT.body.max[2];
    const inHood = hoodOpen && insideHoodSlab(local);
    if (!inBody && !inHood) break;
    // Dirección unitaria objetivo→ojo.
    const len = Math.hypot(probe[0] - cam.target[0], probe[1] - cam.target[1], probe[2] - cam.target[2]) || 1;
    const unit = [(probe[0] - cam.target[0]) / len, (probe[1] - cam.target[1]) / len, (probe[2] - cam.target[2]) / len];
    let need = distance;
    if (inBody) {
      const originLocal = [cam.target[0], cam.target[1] - lift, cam.target[2]];
      const tExit = rayExitAabb(originLocal, unit, GAME_KEEP_OUT.body.min, GAME_KEEP_OUT.body.max);
      if (tExit !== null) need = Math.max(need, tExit + 0.03);
    }
    if (hoodOpen && (inHood || need > distance)) {
      // Muestreo corto a lo largo del rayo para salir también de la losa del capó.
      let t = Math.min(need, maxDistance);
      let guard = 0;
      while (guard < 40) {
        const pt = [cam.target[0] + unit[0] * t, cam.target[1] - lift + unit[1] * t, cam.target[2] + unit[2] * t];
        const badBody = pt[0] >= GAME_KEEP_OUT.body.min[0] && pt[0] <= GAME_KEEP_OUT.body.max[0] && pt[1] >= GAME_KEEP_OUT.body.min[1] && pt[1] <= GAME_KEEP_OUT.body.max[1] && pt[2] >= GAME_KEEP_OUT.body.min[2] && pt[2] <= GAME_KEEP_OUT.body.max[2];
        if (!badBody && !insideHoodSlab(pt)) break;
        t += 0.1;
        guard += 1;
      }
      need = Math.max(need, Math.min(t, maxDistance));
    }
    if (need <= distance + 1e-6) break;
    distance = Math.min(need, maxDistance);
  }
  return distance === cam.distance ? cam : { ...cam, distance };
}
