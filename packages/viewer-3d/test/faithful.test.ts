// packages/viewer-3d/test/faithful.test.ts
// Pruebas de la lógica pura del modelo fiel: aspecto por material, hotspots y presets de cámara.
// No dibujan nada: comprueban que las decisiones de presentación son deterministas y coherentes.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createGt86Scene } from "../src/gt86-model.js";
import { BAY_DRAIN, BAY_PART_POSITIONS } from "../src/bay.js";
import { DEFAULT_PAINT, PAINT_PRESETS, appearanceFor, materialKind } from "../src/materials.js";
import { HOTSPOT_STATES, applyHotspotStates, buildHotspots, hotspotById } from "../src/hotspots.js";
import { FAITHFUL_CAMERA_LIMITS, VIEW_PRESETS, presetById, presetCamera } from "../src/presets.js";
import { DEG } from "../src/math3d.js";

const MATERIALS = [
  "body.001", "glass.001", "Glass.002", "r_glass.001", "gum.002", "silver.002",
  "red.001", "black.001", "chrome.002", "Car_chrome.001", "logo", "Material.006",
];

test("cada material del GLB tiene un aspecto asignado por nombre", () => {
  for (const name of MATERIALS) {
    const look = appearanceFor({ name, baseColorFactor: [0.3, 0.3, 0.3, 1], alphaMode: "OPAQUE" });
    assert.equal(look.color.length, 3, name + " tiene color");
    assert.ok(look.metallic >= 0 && look.metallic <= 1, name + " · metal en rango");
    assert.ok(look.roughness >= 0 && look.roughness <= 1, name + " · rugosidad en rango");
    assert.ok(look.opacity > 0 && look.opacity <= 1, name + " · opacidad en rango");
  }
  assert.equal(materialKind("body.001"), "paint");
  assert.equal(materialKind("Glass.002"), "glass");
  assert.equal(materialKind("glass.001"), "lampGlass");
  assert.equal(materialKind("gum.002"), "tire");
  assert.equal(materialKind("silver.002"), "rim");
  assert.equal(materialKind("chrome.002"), "chrome");
  assert.equal(materialKind("red.001"), "lamp");
  assert.equal(materialKind("black.001"), "trim");
  assert.equal(materialKind("no_existe"), "default", "un material desconocido cae al aspecto por defecto");
});

test("la carrocería usa el color elegido y los cristales son translúcidos", () => {
  const body = { name: "body.001", baseColorFactor: [0.31, 0.31, 0.31, 1], alphaMode: "OPAQUE" };
  assert.deepEqual(appearanceFor(body, { paint: "azul" }).color, PAINT_PRESETS.azul.color.slice());
  assert.deepEqual(appearanceFor(body, {}).color, PAINT_PRESETS[DEFAULT_PAINT].color.slice());
  const glass = appearanceFor({ name: "Glass.002", baseColorFactor: [0, 0, 0, 0.95], alphaMode: "BLEND" });
  assert.equal(glass.transparent, true);
  assert.ok(glass.opacity < 0.6, "el cristal deja ver el interior");
  const tire = appearanceFor({ name: "gum.002", baseColorFactor: [0, 0, 0, 1], alphaMode: "OPAQUE" });
  assert.equal(tire.transparent, false);
  assert.ok(tire.roughness > 0.8, "la goma es mate");
  const lamp = appearanceFor({ name: "red.001", baseColorFactor: [0.68, 0, 0, 1], alphaMode: "OPAQUE" });
  assert.ok(lamp.emissive[0] > 0.5, "los pilotos rojos son emisivos");
});

test("los hotspots salen de los marcadores del modelo técnico, en pose de suelo, y son aproximados", () => {
  const scene = createGt86Scene();
  const hotspots = buildHotspots(scene);
  const ids = hotspots.map((h) => h.id);
  assert.equal(new Set(ids).size, ids.length, "no hay hotspots repetidos");
  for (const id of ["tapa_llenado", "filtro_aceite", "union_filtro", "tapon_vaciado", "carter", "varilla_nivel"]) {
    assert.ok(ids.includes(id), "falta el hotspot " + id);
  }
  assert.ok(hotspots.some((h) => h.support), "hay hotspots de punto de apoyo");
  for (const h of hotspots) {
    assert.equal(h.approximate, true, h.id + " está marcado como aproximado");
    assert.ok(h.note.length > 0, h.id + " lleva nota");
    assert.equal(h.position.length, 3);
  }
  const filler = hotspotById(hotspots, "tapa_llenado");
  assert.equal(filler?.nodeId, "oil_filler_cap", "enlaza con el node_id del esquema 2D");
  const drain = hotspotById(hotspots, "tapon_vaciado");
  assert.equal(drain?.nodeId, "oil_drain_plug");
  const support = hotspots.find((h) => h.support);
  assert.equal(support?.nodeId, null, "los puntos de apoyo no tienen nodo 2D");
  assert.match(String(support?.note), /no verificadas|No usar como guía/i);
  // La varilla no tiene marcador en el modelo técnico: su posición sigue siendo aproximada
  // (calibración visual con fotos privadas de la unidad, GT-151) y lo dice la nota, sin presentarla
  // como verificada ni como cota de taller.
  const dipstick = hotspotById(hotspots, "varilla_nivel");
  assert.match(String(dipstick?.note), /aproximada/i);
  assert.match(String(dipstick?.note), /fotos privadas/i);
  assert.match(String(dipstick?.note), /no tiene una posición verificada|no es una cota de taller/i);
  // Pose de suelo y fuente única (P2-01): el hotspot del tapón usa la tabla del vano, sin
  // literales propios en hotspots.js ni la elevación de la zona técnica.
  const marker = scene.markers.find((m) => m.id === "tapon_vaciado");
  assert.deepEqual(drain?.position, BAY_PART_POSITIONS.tapon_vaciado, "el tapón usa BAY_PART_POSITIONS.tapon_vaciado");
  assert.deepEqual(BAY_PART_POSITIONS.tapon_vaciado, [BAY_DRAIN.x, 0.085, BAY_DRAIN.z], "derivado de BAY_DRAIN");
  assert.ok(drain!.position[1] < (marker?.position[1] ?? 0) + 0.02, "en pose de suelo, sin la elevación de la zona");
});

test("el estado de sesión se aplica a los hotspots sin inventar estados", () => {
  const hotspots = buildHotspots(createGt86Scene());
  const withState = applyHotspotStates(hotspots, { tapon_vaciado: "active", carter: "no_valido" });
  assert.equal(withState.find((h) => h.id === "tapon_vaciado")?.state, "active");
  assert.equal(withState.find((h) => h.id === "carter")?.state, "idle", "un estado desconocido cae a idle");
  for (const h of withState) assert.ok(HOTSPOT_STATES.includes(h.state));
});

test("los presets de cámara son ocho, válidos y el de bajos mira desde abajo", () => {
  assert.equal(VIEW_PRESETS.length, 8);
  const ids = VIEW_PRESETS.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ["general", "frontal", "trasera", "lateral", "hueco_motor", "bajos", "ruedas", "interior"]) {
    assert.ok(presetById(id) !== null, "falta el preset " + id);
  }
  assert.equal(presetById("no_existe"), null);
  const bounds = { min: [-2.1, 0, -0.95], max: [2.1, 1.3, 0.95] };
  for (const preset of VIEW_PRESETS) {
    const cam = presetCamera(preset, bounds);
    assert.ok(cam.pitch >= FAITHFUL_CAMERA_LIMITS.minPitch && cam.pitch <= FAITHFUL_CAMERA_LIMITS.maxPitch, preset.id + " · cabeceo en límites");
    assert.ok(cam.distance >= FAITHFUL_CAMERA_LIMITS.minDistance && cam.distance <= FAITHFUL_CAMERA_LIMITS.maxDistance, preset.id + " · distancia en límites");
  }
  const bajos = presetById("bajos");
  assert.ok((bajos?.pitch ?? 0) < 0, "el preset de bajos es un contrapicado");
  const general = presetCamera(presetById("general"), bounds);
  assert.ok(general.pitch > 0 && general.distance > 4, "la vista general encuadra el coche completo");
  assert.equal(presetCamera(null, bounds), null);
  assert.ok(Math.abs(DEG * 180 / Math.PI - 1) < 1e-9);
});
