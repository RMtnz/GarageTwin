// packages/viewer-3d/test/game-camera.test.ts
// Pruebas de los presets de cámara del modo juego, del encuadre en la zona libre del HUD y de la
// legibilidad del vano motor (materiales realistas, luz propia y piezas clave distinguibles).
// Lógica pura: no dibujan píxeles.

import { test } from "node:test";
import assert from "node:assert/strict";
import { FAITHFUL_CAMERA_LIMITS, VIEW_PRESETS } from "../src/presets.js";
import { GAME_CAMERA_LIMITS, GAME_CAMERA_PRESETS, GAME_HUD_REFERENCE, GAME_KEEP_OUT, applyGameShift, clearGameCamera, gameCameraLimitsFor, gamePresetById, gamePresetByKey, gamePresetCamera } from "../src/game-camera.js";
import { BAY_PICK_IDS, BAY_PART_POSITIONS, buildBay } from "../src/bay.js";
import { cameraEye, cameraFit, cameraOrbit, cameraViewProj, cameraZoom, projectToScreen } from "../src/math3d.js";

const BOUNDS = { min: [-2.12, 0, -0.97], max: [2.15, 1.36, 0.97] };
const VIEWPORT = { width: GAME_HUD_REFERENCE.width, height: GAME_HUD_REFERENCE.height };
// Zona libre del HUD del modo juego a 1280×720: a la derecha de la tarjeta de paso (x ≤ 492) y por
// encima de la barra inferior (cinturón + línea de seguridad, y ≥ 620).
const FREE = { x0: 500, x1: 1265, y0: 60, y1: 612 };

function screenBox(cam: any, points: number[][]): { x0: number; x1: number; y0: number; y1: number } {
  const aspect = VIEWPORT.width / VIEWPORT.height;
  const fit = cameraFit(cam, aspect);
  const viewProj = cameraViewProj(fit, aspect);
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const p of points) {
    const s = projectToScreen(viewProj, p, VIEWPORT);
    assert.equal(s.visible, true, "punto visible en pantalla: " + JSON.stringify(p));
    x0 = Math.min(x0, s.x);
    x1 = Math.max(x1, s.x);
    y0 = Math.min(y0, s.y);
    y1 = Math.max(y1, s.y);
  }
  return { x0, x1, y0, y1 };
}

function insideFree(box: { x0: number; x1: number; y0: number; y1: number }): boolean {
  return box.x0 >= FREE.x0 && box.x1 <= FREE.x1 && box.y0 >= FREE.y0 && box.y1 <= FREE.y1;
}

// Silueta aproximada del GT86 (no los vértices de la caja envolvente, que incluyen esquinas que
// el coche no ocupa): techo, capó, parachoques, aletas, faldones y espejos.
function carHull(): number[][] {
  const out: number[][] = [];
  for (const z of [-0.86, 0.86]) {
    out.push([2.1, 0.42, z * 0.85], [2.08, 0.68, z * 0.8], [1.7, 0.8, z * 0.82], [0.7, 0.9, z * 0.8], [-0.3, 1.25, z * 0.62], [-1.2, 1.1, z * 0.66], [-2.05, 0.95, z * 0.72], [-2.12, 0.55, z * 0.8], [0, 0.11, z], [0.9, 0.2, z]);
  }
  out.push([0, 1.345, 0], [0.55, 0.95, 0.95], [0.55, 0.95, -0.95], [1.2, 0.78, 0], [-1.3, 1.0, 0], [2.12, 0.45, 0], [-2.12, 0.6, 0]);
  return out;
}

function partPoints(parts: any[], ids: string[], step = 9 * 11): number[][] {
  const out: number[][] = [];
  for (const part of parts) {
    if (!ids.includes(part.id)) continue;
    const p = part.geometry.positions;
    for (let i = 0; i < p.length; i += step) out.push([p[i], p[i + 1], p[i + 2]]);
  }
  return out;
}

test("cámara de juego: cinco presets válidos, con ids propios y encuadres coherentes", () => {
  assert.equal(GAME_CAMERA_PRESETS.length, 5);
  assert.deepEqual(GAME_CAMERA_PRESETS.map((p) => p.key), ["general", "motor", "bajos", "perfil", "marcha"]);
  for (const preset of GAME_CAMERA_PRESETS) {
    assert.ok(preset.id.startsWith("juego_"), preset.key + " usa el prefijo juego_");
    assert.ok(typeof preset.label === "string" && preset.label.length > 0, preset.key + " tiene etiqueta");
    assert.equal(gamePresetById(preset.id)?.key, preset.key);
    assert.equal(gamePresetByKey(preset.key)?.id, preset.id);
    assert.equal(VIEW_PRESETS.some((v) => v.id === preset.id), false, "no colisiona con los ocho presets del modelo fiel");
    const cam = gamePresetCamera(preset, BOUNDS, { margin: 1.12 });
    assert.ok(cam.pitch >= FAITHFUL_CAMERA_LIMITS.minPitch && cam.pitch <= FAITHFUL_CAMERA_LIMITS.maxPitch, preset.key + " · cabeceo en límites");
    assert.ok(cam.distance >= FAITHFUL_CAMERA_LIMITS.minDistance && cam.distance <= FAITHFUL_CAMERA_LIMITS.maxDistance, preset.key + " · distancia en límites");
    assert.ok(cam.target.length === 3 && cam.target.every((v) => Number.isFinite(v)), preset.key + " · objetivo finito");
  }
  assert.equal(gamePresetByKey("general").distance, null, "General encuadra la caja envolvente del modelo");
  const general = gamePresetCamera(gamePresetByKey("general"), BOUNDS, { margin: 1.12 });
  assert.ok(general.distance > 4 && general.pitch > 0, "General encuadra el coche completo desde arriba");
  assert.ok(gamePresetByKey("motor").pitch > 0 && gamePresetByKey("motor").distance <= 3.3, "Motor mira desde arriba-delante y cerca del vano");
  assert.ok(gamePresetByKey("bajos").pitch < 0, "Bajos es un contrapicado");
  assert.ok(gamePresetByKey("perfil").distance >= 4.5, "Perfil encuadra el coche entero con el elevador");
  assert.equal(gamePresetCamera(null, BOUNDS), null);
  assert.equal(gamePresetById("no_existe"), null);
});

test("cámara de juego (GT-140): el sujeto queda en la zona libre del HUD a 1280×720", () => {
  // El encuadre de juego desplaza objetivo y ojo (applyGameShift) para dejar libre la esquina de la
  // tarjeta de paso y la franja inferior del cinturón. Aquí se comprueba con la caja envolvente
  // del coche y con la geometría real del vano.
  const camOf = (key: string, lift: number) => {
    const base = gamePresetCamera(gamePresetByKey(key), BOUNDS, { margin: 1.12 });
    return { ...base, target: [base.target[0], base.target[1] + lift, base.target[2]] };
  };
  const hull = carHull();
  // Coche completo: General y Perfil (en el suelo) y Marcha.
  for (const key of ["general", "perfil", "marcha"]) {
    const box = screenBox(camOf(key, 0), hull);
    assert.ok(insideFree(box), key + " deja el coche entero en la zona libre: " + JSON.stringify(box));
  }
  // Perfil con el coche elevado (paso 17): el coche sube con el elevador y sigue en la zona libre.
  const liftedBox = screenBox(camOf("perfil", 0.45), hull.map((p) => [p[0], p[1] + 0.45, p[2]]));
  assert.ok(insideFree(liftedBox), "perfil con el coche elevado: " + JSON.stringify(liftedBox));
  // Motor: el vano completo (sin la tela del piso) cabe en la zona libre.
  const motorBay = buildBay({ known: true, lifted: true, liftY: 0.45, activePart: "tapa_llenado" });
  const motorBox = screenBox(camOf("motor", 0.45), partPoints(motorBay.parts, motorBay.parts.filter((p) => !p.hideBelowGround).map((p) => p.id)));
  assert.ok(insideFree(motorBox), "Motor deja el vano entero en la zona libre: " + JSON.stringify(motorBox));
  // Bajos: cárter, tapón y llave dinamométrica en la zona libre.
  const bajosBay = buildBay({ known: true, lifted: true, liftY: 0.45, plugInstalled: true, gasketNew: true, activePart: "tapon_vaciado", tool: { kind: "llave_dinamometrica", part: "tapon_vaciado" } });
  const bajosBox = screenBox(camOf("bajos", 0.45), partPoints(bajosBay.parts, ["bay_carter", "bay_tapon_vaciado", "bay_tapon_junta", "bay_herramienta_llave_dinamometrica"]));
  assert.ok(insideFree(bajosBox), "Bajos deja el cárter y la llave en la zona libre: " + JSON.stringify(bajosBox));
  // La cámara de Bajos queda por debajo del suelo (oculta la cavidad del vano) y la de Motor no.
  for (const [key, lift] of [["bajos", 0.45], ["bajos", 0], ["motor", 0.45]]) {
    const cam = camOf(key as string, lift);
    const eyeY = cam.target[1] + cam.distance * Math.sin(cam.pitch);
    if (key === "bajos") assert.ok(eyeY <= 0.03, "Bajos mira desde abajo del suelo: " + eyeY.toFixed(2));
    else assert.ok(eyeY > 0.03, "Motor mira desde arriba: " + eyeY.toFixed(2));
  }
  // El desplazamiento de encuadre existe y mueve el objetivo en sentido contrario al del sujeto.
  const preset = gamePresetByKey("bajos");
  const plain = { target: preset.target.slice(), yaw: preset.yaw, pitch: preset.pitch, distance: preset.distance, fovY: 40 * Math.PI / 180 };
  const shifted = applyGameShift(plain, preset);
  assert.notDeepEqual(shifted.target, plain.target);
  assert.equal(shifted.distance, plain.distance, "el desplazamiento no cambia la distancia");
  assert.equal(applyGameShift(plain, { shiftX: 0, shiftY: 0 }), plain, "sin desplazamiento no se toca la cámara");
});

test("vano legible (GT-140): materiales realistas por pieza, luz propia y piezas clave distinguibles", () => {
  const bay = buildBay({ known: true, activePart: "tapa_llenado" });
  const byId = (id: string, parts: any[] = bay.parts) => parts.find((p) => p.id === id);
  const lum = (rgb: number[]) => 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
  // Todas las piezas del vano existen, son de vano (reciben la luz de taller) y no son negros puros.
  for (const id of ["bay_vano", "bay_juntas", "bay_piso", "bay_motor", "bay_motor_tapas", "bay_motor_admision", "bay_motor_frente", "bay_carter", "bay_carter_tornillos", "bay_filtro_aceite", "bay_tapa_llenado", "bay_varilla_nivel", "bay_union_filtro", "bay_radiador", "bay_bateria", "bay_caja_aire", "bay_deposito", "bay_mangueras", "bay_torretas", "bay_motor_poleas", "bay_motor_correa"]) {
    const part = byId(id);
    assert.ok(part !== undefined, "existe " + id);
    assert.equal(part.bay, true, id + " es pieza de vano (recibe la luz extra con el capó abierto)");
    if (id !== "bay_tapon_vaciado") assert.ok(lum(part.color) >= 0.04, id + " no es un negro puro: " + JSON.stringify(part.color));
  }
  // La cavidad y el radiador se ocultan en la vista de bajos para dejar ver el motor desde abajo.
  for (const id of ["bay_vano", "bay_juntas", "bay_piso", "bay_radiador"]) assert.equal(byId(id).hideBelowGround, true, id + " se oculta con la cámara bajo el suelo");
  assert.ok(byId("bay_vano").emissive[0] > 0 && byId("bay_piso").emissive[0] > 0, "la cavidad lleva relleno emisivo suave: nunca negro sobre negro");
  assert.ok(byId("bay_tapa_llenado").emissive[0] > 0, "la pieza activa lleva un brillo cálido");
  // Materiales realistas: aluminio claro en la tapa de distribución, plástico negro en tapas e
  // admisión, acero oscuro en el cárter, goma negra en manguitos, acero brillante en la tornillería.
  const alu = byId("bay_motor_frente").color;
  assert.ok(lum(alu) > 0.55 && Math.abs(alu[0] - alu[2]) < 0.1, "tapa de distribución de aluminio: " + JSON.stringify(alu));
  const cover = byId("bay_motor_tapas").color;
  assert.ok(lum(cover) < 0.15 && lum(cover) >= 0.06, "tapa de balancines de plástico negro: " + JSON.stringify(cover));
  const admision = byId("bay_motor_admision").color;
  assert.ok(lum(admision) < 0.15 && lum(admision) >= 0.05, "colector de admisión de plástico negro: " + JSON.stringify(admision));
  const pan = byId("bay_carter").color;
  assert.ok(lum(pan) > 0.2 && lum(pan) < 0.4 && Math.abs(pan[0] - pan[2]) < 0.08, "cárter de acero oscuro (ni blanco ni negro): " + JSON.stringify(pan));
  const hose = byId("bay_mangueras").color;
  assert.ok(lum(hose) < 0.15, "manguitos de goma negra: " + JSON.stringify(hose));
  const tornillo = byId("bay_carter_tornillos").color;
  assert.ok(lum(tornillo) > 0.3 && Math.abs(tornillo[0] - tornillo[2]) < 0.12, "tornillería de acero: " + JSON.stringify(tornillo));
  assert.ok(byId("bay_carter").metallic >= 0.45 && byId("bay_carter").roughness <= 0.5, "cárter metálico con brillo moderado");
  // Colores inconfundibles de las piezas clave (las que se pulsan).
  const tapa = byId("bay_tapa_llenado").color;
  assert.ok(lum(tapa) > 0.7 && tapa[0] > tapa[2] + 0.5, "tapa de llenado amarilla: " + JSON.stringify(tapa));
  const filtro = byId("bay_filtro_aceite").color;
  assert.ok(filtro[2] > filtro[0] + 0.2, "filtro azul: " + JSON.stringify(filtro));
  const filtroNuevo = byId("bay_filtro_aceite", buildBay({ known: true, filterNew: true }).parts).color;
  assert.ok(filtroNuevo[2] > filtro[2] && filtroNuevo[2] >= 0.9, "filtro nuevo azul vivo");
  const goma = byId("bay_filtro_goma", buildBay({ known: true, filterNew: true }).parts).color;
  assert.ok(goma[1] > goma[0] && goma[1] > goma[2], "goma lubricada verde: " + JSON.stringify(goma));
  const junta = byId("bay_tapon_junta", buildBay({ known: true, plugInstalled: true, gasketNew: true }).parts).color;
  assert.ok(junta[0] > 0.8 && junta[0] > junta[2] + 0.4, "junta nueva cobriza (pieza propia): " + JSON.stringify(junta));
  const tapon = byId("bay_tapon_vaciado", buildBay({ known: true, plugInstalled: true, gasketNew: true }).parts).color;
  assert.ok(tapon[0] < 0.95 && Math.abs(tapon[0] - tapon[2]) < 0.15, "tapón de acero (no se pinta entero de cobre): " + JSON.stringify(tapon));
  // El tirador de la varilla es amarillo y el cuello rojo.
  assert.ok(lum(byId("bay_varilla_nivel").color) > 0.7, "tirador amarillo");
  const collar = byId("bay_varilla_collar").color;
  assert.ok(collar[0] > 0.7 && collar[1] < 0.35, "cuello rojo: " + JSON.stringify(collar));
  for (const id of BAY_PICK_IDS) assert.ok(bay.parts.some((p) => p.pickId === id), "se puede pulsar " + id);
});

test("vano: el filtro y la unión quedan a la vista desde el encuadre Motor y el cárter desde Bajos", () => {
  const lift = 0.45;
  const bay = buildBay({ known: true, lifted: true, liftY: lift });
  const byId = (id: string) => bay.parts.find((p) => p.id === id);
  // El filtro está delante de la unión (más cerca del frente del coche) y ambos por delante del motor.
  assert.ok(byId("bay_filtro_aceite").geometry.aabb.max[0] > byId("bay_union_filtro").geometry.aabb.max[0], "filtro delante de la unión");
  assert.ok(byId("bay_union_filtro").geometry.aabb.min[0] >= 1.38 && byId("bay_filtro_aceite").geometry.aabb.max[0] < 1.72, "conjunto filtro/unión en el frente del motor");
  // La caja de aire (GT-151) está en la zona delantera IZQUIERDA, por fuera del filtro y la unión
  // (frente del motor, lado izquierdo pero más hacia el centro): no los tapa desde arriba-delante.
  const caja = byId("bay_caja_aire").geometry.aabb;
  const union = byId("bay_union_filtro").geometry.aabb;
  assert.ok(caja.max[2] < union.min[2] - 0.05, "la caja de aire queda por fuera (izquierda) del filtro y la unión: " + caja.max[2].toFixed(3) + " < " + union.min[2].toFixed(3));
  // El cárter cuelga por debajo del bloque: visible desde abajo.
  assert.ok(byId("bay_carter").geometry.aabb.min[1] < byId("bay_motor").geometry.aabb.min[1], "el cárter queda por debajo del bloque");
  // Las anclas de foco de las piezas pulsables están dentro de su pieza (sin elevar).
  const ground = buildBay({ known: true });
  const pulled = buildBay({ known: true, dipstickPulled: true });
  for (const [pick, partId] of [["tapa_llenado", "bay_tapa_llenado"], ["varilla_nivel", "bay_varilla_nivel"], ["filtro_aceite", "bay_filtro_aceite"], ["union_filtro", "bay_union_filtro"], ["carter", "bay_carter"], ["tapon_vaciado", "bay_tapon_vaciado"]]) {
    const p = BAY_PART_POSITIONS[pick];
    const source = pick === "varilla_nivel" ? pulled : ground;
    const b = source.parts.find((part) => part.id === partId).geometry.aabb;
    assert.ok(p[0] >= b.min[0] - 0.02 && p[0] <= b.max[0] + 0.02 && p[1] >= b.min[1] - 0.02 && p[1] <= b.max[1] + 0.02 && p[2] >= b.min[2] - 0.02 && p[2] <= b.max[2] + 0.02, pick + " dentro de " + partId);
  }
});

// --- Corrección visual (cuarta pasada): límites de cámara del modo juego ----------------------
function insideBodyBox(p: number[]): boolean {
  const b = GAME_KEEP_OUT.body;
  return p[0] >= b.min[0] && p[0] <= b.max[0] && p[1] >= b.min[1] && p[1] <= b.max[1] && p[2] >= b.min[2] && p[2] <= b.max[2];
}

test("cámara de juego: cada preset limita órbita y zoom, y con zoom máximo el ojo queda fuera de la carrocería", () => {
  assert.deepEqual(Object.keys(GAME_CAMERA_LIMITS).sort(), GAME_CAMERA_PRESETS.map((p) => p.id).sort(), "hay límites para los 5 presets");
  const lift = 0.45;
  for (const preset of GAME_CAMERA_PRESETS) {
    const base0 = gamePresetCamera(preset, BOUNDS, { margin: 1.12 });
    const base = { ...base0, target: [base0.target[0], base0.target[1] + lift, base0.target[2]] };
    const limits = gameCameraLimitsFor(preset, base);
    assert.ok(limits !== null, preset.id + " tiene límites");
    assert.ok(limits.minDistance < limits.maxDistance && limits.minPitch < limits.maxPitch && limits.minYaw < limits.maxYaw, preset.id + " rango válido");
    // El encuadre base del preset ya cumple sus propios límites.
    assert.ok(base.distance >= limits.minDistance - 1e-9 && base.distance <= limits.maxDistance + 1e-9, preset.id + " distancia base dentro de límites");
    assert.ok(base.pitch >= limits.minPitch - 1e-9 && base.pitch <= limits.maxPitch + 1e-9, preset.id + " pitch base dentro de límites");
    const hoodOpen = preset.id === "juego_motor";
    // Extremos de giro (±500° → tope) y zoom máximo (rueda hacia dentro hasta el tope) y mínimo.
    for (const dYaw of [-500, 0, 500]) for (const dPitch of [-90, 90]) for (const zoomSteps of [0, 1]) {
      let cam = cameraOrbit(base, dYaw, dPitch, limits);
      for (let i = 0; i < 40; i++) cam = zoomSteps === 1 ? cameraZoom(cam, 0.5, limits) : cameraZoom(cam, 1.5, limits);
      cam = clearGameCamera(cam, limits, { lift, hoodOpen });
      assert.ok(cam.distance >= limits.minDistance - 1e-6 && cam.distance <= limits.maxDistance + 1e-6, preset.id + " distancia acotada: " + cam.distance);
      assert.ok(cam.pitch >= limits.minPitch - 1e-9 && cam.pitch <= limits.maxPitch + 1e-9, preset.id + " pitch acotado: " + cam.pitch);
      assert.ok(cam.yaw >= limits.minYaw - 1e-9 && cam.yaw <= limits.maxYaw + 1e-9, preset.id + " yaw acotado: " + cam.yaw);
      const eye = cameraEye(cam);
      const local = [eye[0], eye[1] - lift, eye[2]];
      assert.equal(insideBodyBox(local), false, preset.id + " ojo fuera de la carrocería (" + local.map((v) => v.toFixed(2)).join(",") + ")");
    }
  }
});

test("cámara de juego: el zoom máximo de Motor queda en 1,95 m y no entra en el capó abierto", () => {
  const preset = gamePresetById("juego_motor");
  const base = gamePresetCamera(preset, BOUNDS, { margin: 1.12 });
  const limits = gameCameraLimitsFor(preset, base);
  assert.equal(preset.distance, 2.8);
  assert.ok(limits.minDistance >= 1.9 && limits.minDistance < 2.2, "distancia mínima de Motor: " + limits.minDistance);
  let cam = base;
  for (let i = 0; i < 40; i++) cam = cameraZoom(cam, 0.5, limits);
  cam = clearGameCamera(cam, limits, { lift: 0, hoodOpen: true });
  assert.ok(Math.abs(cam.distance - limits.minDistance) < 1e-6, "queda en el tope de zoom: " + cam.distance);
  // Con el capó abierto (bisagra 55°), el ojo queda por encima/por delante de la losa del capó.
  const eye = cameraEye(cam);
  const h = GAME_KEEP_OUT.hood;
  const dx = eye[0] - h.pivot[0];
  const dy = eye[1] - h.pivot[1];
  const u = dx * Math.cos(h.angle) + dy * Math.sin(h.angle);
  const v = -dx * Math.sin(h.angle) + dy * Math.cos(h.angle);
  const insideHood = u >= h.uMin && u <= h.uMax && v >= h.vMin && v <= h.vMax && Math.abs(eye[2]) <= h.halfWidth;
  assert.equal(insideHood, false, "ojo fuera de la losa del capó abierto");
  // El caso del informe (0,75 m, dentro de la carrocería) se aleja hasta salir y nunca pasa del máximo.
  const inside = { ...base, distance: 0.75 };
  const eye0 = cameraEye(inside);
  assert.equal(insideBodyBox(eye0), true, "el caso de partida está dentro de la carrocería");
  const cleared = clearGameCamera(inside, limits, { lift: 0, hoodOpen: true });
  assert.ok(cleared.distance > inside.distance, "se aleja");
  assert.ok(cleared.distance <= limits.maxDistance + 1e-9, "no pasa del máximo");
  assert.equal(insideBodyBox(cameraEye(cleared)), false, "ojo despejado");
  // Una cámara que ya está fuera no se toca.
  assert.equal(clearGameCamera(base, limits, { lift: 0, hoodOpen: true }), base);
});
