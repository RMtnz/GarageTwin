// packages/viewer-3d/test/bay.test.ts
// Pruebas de la lógica pura del vano motor, las piezas de lubricación y el capó practicable:
// geometría válida y determinista, estado visual recibido (no decidido), licencia propia,
// picking por CPU y separación del capó del GLB fiel (sintético y real si está en el workspace).

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { BAY_DIPSTICK, BAY_DRAIN, BAY_FILTER_AXIS, BAY_FILLER, BAY_LICENSE, BAY_NOTICE, BAY_PART_POSITIONS, BAY_PICK_IDS, BAY_TRIANGLE_BUDGET, BAY_UNION, buildBay, pickBay, resolveBayState } from "../src/bay.js";
import { buildHotspots, supportHiddenByBody } from "../src/hotspots.js";
import { addBox, buildGeometry, createBuilder } from "../src/geometry.js";
import { addRevolve } from "../src/detail.js";
import { createGt86Scene } from "../src/gt86-model.js";
import { SUPPORT_POINTS, buildWorkshopEnvironment } from "../src/workshop.js";
import { gamePresetByKey, gamePresetCamera } from "../src/game-camera.js";
import { cameraEye, cameraFit, cameraViewProj, length3, normalize3, projectToScreen, rayAabb, rayTriangle, sub3 } from "../src/math3d.js";
import { BAY_GESTURE_MS, BAY_TOOL_KINDS, applyBayMotion, buildHandTool } from "../src/bay-tools.js";
import { HOOD_REGION, buildGlbModel, detachHood, parseGlb, pickGlbMesh, placeGlbModel } from "../src/glb.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const PUBLIC_GLB = join(ROOT, "packages", "viewer-3d", "assets", "models", "mpgs", "toyota_gt86_3d_model_free.glb");
const PRIVATE_GLB = join(ROOT, "biblioteca-privada", "GT86", "modelos-3d", "mpgs-toyota-gt86-ccby", "toyota_gt86_3d_model_free.glb");
const REAL_GLB = existsSync(PUBLIC_GLB) ? PUBLIC_GLB : PRIVATE_GLB;

function byId(parts: any[], id: string): any {
  return parts.find((p) => p.id === id);
}

function boundsOf(part: any): { min: number[]; max: number[] } {
  return part.geometry.aabb;
}

// Modelo sintético con una "carrocería" de 800 triángulos en la región del capó y un par de
// triángulos lejos (parachoques), para probar la separación sin depender del GLB real.
function syntheticBody() {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const pushTri = (a: number[], b: number[], c: number[]) => {
    const base = positions.length / 3;
    for (const p of [a, b, c]) {
      positions.push(p[0], p[1], p[2]);
      normals.push(0, 1, 0);
    }
    indices.push(base, base + 1, base + 2);
  };
  const nx = 20;
  const nz = 20;
  for (let ix = 0; ix < nx; ix++) {
    for (let iz = 0; iz < nz; iz++) {
      const x0 = 0.7 + (ix / nx) * 1.1;
      const x1 = 0.7 + ((ix + 1) / nx) * 1.1;
      const z0 = -0.75 + (iz / nz) * 1.5;
      const z1 = -0.75 + ((iz + 0.5) / nz) * 1.5;
      const z2 = -0.75 + ((iz + 1) / nz) * 1.5;
      const y = 0.86;
      pushTri([x0, y, z0], [x0, y, z1], [x1, y, z1]);
      pushTri([x0, y, z0], [x1, y, z1], [x1, y, z0]);
      pushTri([x0, y, z1], [x0, y, z2], [x1, y, z2]);
      pushTri([x0, y, z1], [x1, y, z2], [x1, y, z1]);
    }
  }
  pushTri([1.9, 0.4, -0.8], [1.9, 0.4, 0.8], [2.05, 0.4, 0.8]);
  pushTri([1.9, 0.4, -0.8], [2.05, 0.4, 0.8], [2.05, 0.4, -0.8]);
  const pos = new Float32Array(positions);
  let min = [Infinity, Infinity, Infinity];
  let max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], pos[i + k]);
      max[k] = Math.max(max[k], pos[i + k]);
    }
  }
  const mesh = { key: "m0p0", name: "Body", meshName: "Body", material: { name: "body.001" }, positions: pos, normals: new Float32Array(normals), indices: new Uint32Array(indices), vertexCount: pos.length / 3, triangleCount: indices.length / 3, aabb: { min, max } };
  const farMesh = { key: "m1p0", name: "Far", meshName: "Far", material: { name: "gum.002" }, positions: new Float32Array([0, 0, 0, 0.1, 0, 0, 0, 0.1, 0]), normals: new Float32Array(9), indices: new Uint32Array([0, 1, 2]), vertexCount: 3, triangleCount: 1, aabb: { min: [0, 0, 0], max: [0.1, 0.1, 0] } };
  return { ok: true, meshes: [mesh, farMesh], bounds: { min: [-2.12, 0, -0.9], max: [2.12, 1.35, 0.9] }, triangleCount: mesh.triangleCount + 1, vertexCount: mesh.vertexCount + 3, warnings: [], materials: [mesh.material], asset: null, nodeCount: 2 };
}

test("bay: sin estado, las piezas quedan en su estado inicial (fail-closed) y el estado se normaliza", () => {
  const s = resolveBayState(null);
  assert.equal(s.known, false);
  assert.equal(s.activePart, null);
  for (const key of ["capRemoved", "dipstickPulled", "filterRemoved", "filterNew", "unionRemoved", "gasketNew", "plugInstalled", "draining", "oilDrained", "filled", "engineRunning", "trayOut"]) {
    assert.equal((s as any)[key], false, "por defecto " + key + " es false");
  }
  const s2 = resolveBayState({ known: true, activePart: "inventada", plugInstalled: "sí", filterNew: 1 });
  assert.equal(s2.activePart, null, "un activePart desconocido no se inventa");
  assert.equal(s2.plugInstalled, false, "solo un booleano true activa el estado visual");
  assert.equal(s2.filterNew, false);
});

test("bay: geometría procedural propia, válida, de detalle alto y determinista", () => {
  const a = buildBay({ known: true, activePart: "tapa_llenado" });
  const b = buildBay({ known: true, activePart: "tapa_llenado" });
  assert.ok(a.parts.length >= 10, "se construyen vano, motor y piezas: " + a.parts.length);
  let tris = 0;
  for (const part of a.parts) {
    assert.ok(part.geometry.triangleCount > 0, part.id + " tiene triángulos");
    for (const v of part.geometry.positions) assert.ok(Number.isFinite(v), part.id + " tiene coordenadas finitas");
    tris += part.geometry.triangleCount;
  }
  assert.ok(tris < BAY_TRIANGLE_BUDGET, "el vano completo cabe en el presupuesto de triángulos: " + tris + " < " + BAY_TRIANGLE_BUDGET);
  assert.ok(tris > 35000, "geometría de detalle alto (sin low poly): " + tris);
  assert.equal(a.parts.map((p) => p.id).join(","), b.parts.map((p) => p.id).join(","));
  for (let i = 0; i < a.parts.length; i++) {
    assert.deepEqual(Array.from(a.parts[i].geometry.positions), Array.from(b.parts[i].geometry.positions), "determinista: " + a.parts[i].id);
  }
  // Licencia propia registrada y aviso ilustrativo.
  assert.ok(BAY_LICENSE.includes("GarageTwin") && BAY_LICENSE.includes("original"));
  assert.ok(BAY_NOTICE.includes("ilustrativo") || BAY_NOTICE.includes("ilustrativos"));
});

test("bay: el estado visual cambia las piezas (tapa, tapón, junta, filtro, unión, bandeja, motor)", () => {
  const base = buildBay({ known: true });
  assert.ok(byId(base.parts, "bay_tapa_llenado").pickId === "tapa_llenado");
  // La tapa existe cerrada; con capRemoved cambia de color y label (boca abierta).
  const removed = buildBay({ known: true, capRemoved: true });
  assert.notEqual(byId(removed.parts, "bay_tapa_llenado").label, byId(base.parts, "bay_tapa_llenado").label);
  assert.notDeepEqual(byId(removed.parts, "bay_tapa_llenado").color, byId(base.parts, "bay_tapa_llenado").color, "la tapa amarilla se sustituye por la boca oscura");
  assert.ok(boundsOf(byId(removed.parts, "bay_tapa_llenado")).max[1] < boundsOf(byId(base.parts, "bay_tapa_llenado")).max[1], "sin tapa el cuello es más bajo");
  // Tapón: extraído (orificio) vs instalado con junta nueva (cobriza) vs apretado (aro dorado).
  const open = buildBay({ known: true, plugInstalled: false });
  const plugged = buildBay({ known: true, plugInstalled: true, gasketNew: false });
  const newGasket = buildBay({ known: true, plugInstalled: true, gasketNew: true });
  const tightened = buildBay({ known: true, plugInstalled: true, gasketNew: true, plugTightened: true });
  assert.ok(byId(tightened.parts, "bay_tapon_aro") !== undefined, "aro de tapón apretado");
  assert.equal(byId(plugged.parts, "bay_tapon_aro"), undefined, "sin apretar no hay aro");
  // La junta es una pieza propia (anillo de aplastamiento): vieja gris vs nueva cobriza, y se ve
  // sola cuando ya está colocada y aún falta el tapón.
  assert.notDeepEqual(byId(plugged.parts, "bay_tapon_junta").color, byId(newGasket.parts, "bay_tapon_junta").color, "junta vieja gris vs nueva cobriza");
  const gasketOnly = buildBay({ known: true, plugInstalled: false, gasketNew: true });
  assert.ok(byId(gasketOnly.parts, "bay_tapon_junta") !== undefined && byId(open.parts, "bay_tapon_junta") === undefined, "junta presente solo si está puesta o es nueva");
  assert.notDeepEqual(byId(open.parts, "bay_tapon_vaciado").color, byId(plugged.parts, "bay_tapon_vaciado").color, "tapón extraído: orificio oscuro");
  assert.notEqual(byId(open.parts, "bay_tapon_vaciado").label, byId(plugged.parts, "bay_tapon_vaciado").label);
  // Filtro: extraído (sin cuerpo, con asiento pulsable) vs puesto usado vs nuevo presentado delante.
  const filterOut = buildBay({ known: true, filterRemoved: true, unionRemoved: true });
  const filterIn = buildBay({ known: true });
  const filterNew = buildBay({ known: true, filterNew: true, filterTightened: true });
  const presented = buildBay({ known: true, filterRemoved: true, filterNew: true });
  assert.equal(byId(filterOut.parts, "bay_filtro_aceite"), undefined, "sin filtro no hay cuerpo de filtro");
  assert.ok(byId(filterOut.parts, "bay_filtro_asiento") !== undefined, "el asiento del filtro sigue pulsable sin filtro");
  assert.ok(byId(filterIn.parts, "bay_filtro_aceite") !== undefined && byId(presented.parts, "bay_filtro_aceite") !== undefined, "filtro puesto o presentado");
  const boxPresented = boundsOf(byId(presented.parts, "bay_filtro_aceite"));
  const boxIn = boundsOf(byId(filterIn.parts, "bay_filtro_aceite"));
  assert.ok(boxPresented.min[0] > boxIn.min[0] + 0.03, "el filtro nuevo se presenta delante del asiento");
  assert.notDeepEqual(byId(filterIn.parts, "bay_filtro_aceite").color, byId(filterNew.parts, "bay_filtro_aceite").color);
  assert.ok(byId(filterNew.parts, "bay_filtro_aro") !== undefined, "aro de filtro apretado");
  assert.equal(byId(filterIn.parts, "bay_filtro_aro"), undefined);
  assert.ok(byId(filterNew.parts, "bay_filtro_goma") !== undefined);
  assert.equal(byId(filterOut.parts, "bay_filtro_goma"), undefined, "sin filtro no hay goma");
  assert.ok(byId(filterOut.parts, "bay_union_filtro").label.includes("extraída"));
  // Varilla extraída: tirador más alto, ástil metálico y marca de nivel.
  const pulled = buildBay({ known: true, dipstickPulled: true });
  assert.ok(boundsOf(byId(pulled.parts, "bay_varilla_nivel")).max[1] > boundsOf(byId(base.parts, "bay_varilla_nivel")).max[1]);
  assert.ok(byId(pulled.parts, "bay_varilla_marca") !== undefined);
  assert.ok(byId(pulled.parts, "bay_varilla_astil") !== undefined && byId(base.parts, "bay_varilla_astil") === undefined, "ástil solo cuando está extraída");
  // Bandeja: solo con trayOut; con aceite si oilDrained o draining; chorro si draining.
  assert.equal(byId(base.parts, "bay_bandeja"), undefined);
  const draining = buildBay({ known: true, trayOut: true, draining: true, lifted: true, liftY: 0.45 });
  const drained = buildBay({ known: true, trayOut: true, oilDrained: true, lifted: true, liftY: 0.45 });
  assert.ok(byId(draining.parts, "bay_bandeja") !== undefined && byId(draining.parts, "bay_chorro_vaciado") !== undefined);
  assert.ok(byId(drained.parts, "bay_bandeja_aceite") !== undefined);
  assert.equal(byId(drained.parts, "bay_chorro_vaciado"), undefined, "sin vaciado en curso no hay chorro");
  // Embudo y motor en marcha (emisivo suave).
  const filling = buildBay({ known: true, filling: true, engineRunning: true });
  assert.ok(byId(filling.parts, "bay_embudo") !== undefined);
  assert.ok(byId(filling.parts, "bay_motor").emissive[0] > 0, "motor en marcha con un brillo ilustrativo");
  assert.equal(byId(base.parts, "bay_motor").emissive[0], 0);
  // Resaltado de la pieza activa: solo esa pieza lleva tinte.
  const active = buildBay({ known: true, activePart: "filtro_aceite" });
  const tinted = active.parts.filter((p) => p.tintAmount > 0).map((p) => p.id);
  assert.ok(tinted.includes("bay_filtro_aceite") && tinted.every((id) => id.includes("filtro")), "solo se resalta la pieza activa: " + JSON.stringify(tinted));
});

test("bay: el filtro nuevo instalado no hereda los colores por vértice del usado (GT-155/P3-04)", () => {
  // La caché de geometría es por pieza y estado visual: bay_filtro_aceite:in (usado),
  // bay_filtro_aceite:in-new (nuevo instalado) y bay_filtro_aceite:new (nuevo presentado).
  const filterOf = (state: any) => {
    const part = byId(buildBay(state).parts, "bay_filtro_aceite");
    assert.ok(part !== undefined && part.geometry.colors !== undefined, "el filtro se construye con colores por vértice");
    return { color: Array.from(part.color as number[]), colors: Array.from(part.geometry.colors as Float32Array) };
  };
  const usedState = { known: true };
  const newState = { known: true, filterNew: true, filterTightened: true };
  // Orden usado → nuevo (el caso que fallaba: el nuevo reutilizaba la geometría del usado).
  const used1 = filterOf(usedState);
  const new1 = filterOf(newState);
  // Orden nuevo → usado y repeticiones: los colores deben ser estables en cualquier orden.
  const new2 = filterOf(newState);
  const used2 = filterOf(usedState);
  assert.equal(used1.colors.length, new1.colors.length, "misma topología; solo cambian los colores");
  assert.notDeepEqual(new1.colors, used1.colors, "los colores por vértice del filtro nuevo difieren de los del usado");
  assert.notDeepEqual(new1.color, used1.color, "part.color coincide con el estado (nuevo vs usado)");
  assert.deepEqual(new2.colors, new1.colors, "colores del filtro nuevo estables aunque se repita la construcción");
  assert.deepEqual(used2.colors, used1.colors, "colores del filtro usado estables aunque se repita la construcción");
  assert.deepEqual(new2.color, new1.color);
  assert.deepEqual(used2.color, used1.color);
  assert.ok(new1.colors.some((v, i) => i % 3 === 2 && v > used1.colors[i] + 0.1), "el filtro nuevo es más azul que el usado");
  // El filtro nuevo presentado delante del asiento (clave "new") usa el mismo material nuevo.
  const presented = filterOf({ known: true, filterRemoved: true, filterNew: true });
  assert.deepEqual(presented.colors, new1.colors, "el presentado nuevo comparte los colores del material nuevo");
});

test("bay: con el coche elevado las piezas del coche suben y la bandeja se queda en el suelo", () => {
  const ground = buildBay({ known: true, trayOut: true, lifted: false });
  const lifted = buildBay({ known: true, trayOut: true, lifted: true, liftY: 0.45 });
  const panG = byId(ground.parts, "bay_carter").geometry.aabb.min[1];
  const panL = byId(lifted.parts, "bay_carter").geometry.aabb.min[1];
  assert.ok(Math.abs(panL - panG - 0.45) < 1e-4, "el cárter sube con el coche");
  const trayG = byId(ground.parts, "bay_bandeja").geometry.aabb.min[1];
  const trayL = byId(lifted.parts, "bay_bandeja").geometry.aabb.min[1];
  assert.ok(Math.abs(trayL - trayG) < 1e-6, "la bandeja no sube: se queda en el suelo");
});

test("bay: picking por CPU devuelve la pieza pulsable (y el motor como pieza no accionable)", () => {
  const bay = buildBay({ known: true });
  // La tapa de llenado está en la bancada izquierda, en el frente del motor (GT-151).
  const origin = [BAY_FILLER.x, 1.6, BAY_FILLER.z];
  const dir = [0, -1, 0];
  const len = Math.hypot(dir[0], dir[1], dir[2]);
  const hit = pickBay(bay.parts, { origin, dir: [dir[0] / len, dir[1] / len, dir[2] / len] });
  assert.ok(hit !== null && hit.partId === "tapa_llenado", "rayo vertical sobre la tapa: " + JSON.stringify(hit));
  const engine = pickBay(bay.parts, { origin: [1.1, 1.6, 0.05], dir: [0, -1, 0] });
  assert.ok(engine !== null && engine.partId === "motor", "rayo sobre el bloque: " + JSON.stringify(engine));
  const miss = pickBay(bay.parts, { origin: [3.5, 1.6, 0], dir: [0, -1, 0] });
  assert.equal(miss, null, "fuera del coche no hay pieza");
  for (const id of ["tapa_llenado", "varilla_nivel", "filtro_aceite", "union_filtro", "carter", "tapon_vaciado"]) {
    assert.ok(BAY_PICK_IDS.includes(id) && Array.isArray(BAY_PART_POSITIONS[id]) && BAY_PART_POSITIONS[id].length === 3, "posición y id de pieza: " + id);
  }
});

test("capó: detachHood separa el capó de la carrocería, conserva los triángulos y respeta el estado cerrado", () => {
  const model = syntheticBody();
  const total = model.triangleCount;
  const res = detachHood(model);
  assert.equal(res.ok, true, JSON.stringify(res));
  assert.ok(res.triangles > 200, "triángulos extraídos al capó: " + String(res.triangles));
  const hoodMesh = model.meshes.find((m: any) => m.hood === true);
  const restMesh = model.meshes.find((m: any) => m.name === "Body");
  assert.ok(hoodMesh !== undefined && restMesh !== undefined);
  assert.equal(hoodMesh.triangleCount + restMesh.triangleCount + 1, total, "no se pierde ni se duplica ningún triángulo");
  assert.ok(model.triangleCount === total, "el recuento total no cambia");
  assert.ok(hoodMesh.aabb.min[1] >= HOOD_REGION.yMin - 0.01, "el capó solo tiene la zona alta");
  assert.ok(hoodMesh.aabb.max[0] <= model.bounds.max[0] - HOOD_REGION.fromFrontToEdge + 0.01);
  assert.ok(Math.abs(res.pivot[1] - 0.87) < 1e-9 && res.pivot[0] > 0.6 && res.pivot[0] < 0.8, "bisagra en la base del parabrisas: " + JSON.stringify(res.pivot));
  // Idempotente: una segunda llamada no vuelve a separar nada.
  const again = detachHood(model);
  assert.equal(again.ok, true);
  assert.equal(again.triangles, res.triangles);
  assert.equal(model.meshes.filter((m: any) => m.hood === true).length, 1);
  // El picking del GLB ignora la malla del capó practicable (su posición cambia al abrirse).
  const ray = { origin: [1.2, 2, 0.0], dir: [0, -1, 0] };
  const hit = pickGlbMesh(model, ray);
  assert.ok(hit === null || hit.mesh.hood !== true, "pickGlbMesh nunca devuelve el capó practicable");
  // Modelo sin región de capó: no se toca.
  const small = { ok: true, meshes: [], bounds: { min: [-1, 0, -1], max: [1, 0.5, 1] }, triangleCount: 0, vertexCount: 0 };
  const none = detachHood(small);
  assert.equal(none.ok, false);
  assert.equal(small.meshes.length, 0);
});

test("capó: el GLB real del GT86 se separa con el cargador propio", { skip: existsSync(REAL_GLB) ? false : "el GLB fiel no está en este workspace" }, async () => {
  const { readFileSync } = await import("node:fs");
  const bytes = readFileSync(REAL_GLB);
  const glb = parseGlb(bytes);
  assert.equal(glb.ok, true);
  const model = buildGlbModel(glb);
  assert.equal(model.ok, true);
  placeGlbModel(model, { length: 4.24, centerX: 0, centerZ: 0, groundY: 0 });
  const before = model.triangleCount;
  const res = detachHood(model);
  assert.equal(res.ok, true, JSON.stringify(res));
  assert.ok(res.triangles > 10000, "el capó real tiene miles de triángulos: " + String(res.triangles));
  const adjustable = model as any;
  assert.equal(model.triangleCount, before, "se conservan todos los triángulos");
  assert.ok(adjustable.hood !== undefined && adjustable.hood.triangles === res.triangles);
  const hoodMesh = model.meshes.find((m: any) => m.hood === true);
  assert.ok(hoodMesh !== undefined && hoodMesh.aabb.min[1] > 0.6 && hoodMesh.aabb.max[1] < 1.0, "caja del capó en la zona alta del morro");
  assert.ok(hoodMesh.aabb.max[0] > 1.8 && hoodMesh.aabb.min[0] > 0.55, "el capó va de la base del parabrisas al borde delantero");
  // La carrocería restante sigue teniendo las aletas y el parachoques (malla grande).
  const rest = model.meshes.find((m: any) => m.name === "Object_16");
  assert.ok(rest !== undefined && rest.triangleCount > 10000, "la carrocería conserva el resto de su malla");
  // El motor y las piezas del vano quedan dentro del hueco del capó (no asoman por encima del capó).
  const bay = buildBay({ known: true });
  for (const part of bay.parts) {
    if (part.lifted !== true) continue;
    const box = part.geometry.aabb;
    assert.ok(box.min[0] > 0.55 && box.max[0] < 1.95, part.id + " cabe en el vano (X)");
    assert.ok(box.max[1] < 0.91, part.id + " queda por debajo de la piel del capó: " + String(box.max[1]));
  }
});


test("bay (GT-136): modelado de detalle alto por pieza (hexágonos, estrías, roscas, anillos y tornillería)", () => {
  const full = buildBay({
    known: true,
    plugInstalled: true,
    gasketNew: true,
    plugTightened: true,
    filterNew: true,
    filterTightened: true,
    dipstickPulled: true,
    trayOut: true,
    oilDrained: true,
    filling: true,
    activePart: "tapon_vaciado",
  });
  const count = (id: string): number => byId(full.parts, id).geometry.triangleCount;
  assert.ok(count("bay_tapon_vaciado") >= 180, "tapón con cabeza hexagonal, brida y rosca: " + count("bay_tapon_vaciado"));
  assert.ok(count("bay_tapon_junta") >= 150, "junta de aplastamiento (anillo con chaflán): " + count("bay_tapon_junta"));
  assert.ok(count("bay_filtro_aceite") >= 900, "filtro tipo bote con cuerpo acanalado: " + count("bay_filtro_aceite"));
  assert.ok(count("bay_filtro_goma") >= 200, "goma de sellado redondeada: " + count("bay_filtro_goma"));
  assert.ok(count("bay_union_filtro") >= 1500, "unión con hexágono y espárrago roscado: " + count("bay_union_filtro"));
  assert.ok(count("bay_carter") >= 900, "cárter con forma, brida, refuerzos y jefe: " + count("bay_carter"));
  assert.ok(count("bay_tapa_llenado") >= 700, "tapa con falda estriada y aletas: " + count("bay_tapa_llenado"));
  assert.ok(count("bay_varilla_nivel") >= 300, "tirador en anilla (toro): " + count("bay_varilla_nivel"));
  assert.ok(count("bay_bandeja") >= 600, "bandeja con borde y asa: " + count("bay_bandeja"));
  assert.ok(count("bay_embudo") >= 500, "embudo con borde enrollado y asa: " + count("bay_embudo"));
  assert.ok(count("bay_carter_tornillos") >= 800, "tornillería de la brida del cárter");
  assert.ok(count("bay_abrazaderas") >= 500, "abrazaderas de manguitos");
  assert.ok(count("bay_motor_correa") > 0 && count("bay_motor_poleas") >= 1200, "correa y poleas con gargantas");
  // Detalle alto del vano realista (GT-140): motor, admisión, tapa de distribución, accesorios.
  assert.ok(count("bay_motor") >= 1500, "bloque y culatas con aletas y soportes: " + count("bay_motor"));
  assert.ok(count("bay_motor_admision") >= 2500, "colector con conductos curvos, mariposa y tubo: " + count("bay_motor_admision"));
  assert.ok(count("bay_motor_frente") >= 1500, "tapa de distribución con soporte del filtro: " + count("bay_motor_frente"));
  assert.ok(count("bay_motor_tapas") >= 3500, "tapas de balancines con bobinas y tornillería: " + count("bay_motor_tapas"));
  assert.ok(count("bay_radiador") >= 1000, "radiador con aletas, depósitos y tapón: " + count("bay_radiador"));
  assert.ok(count("bay_bateria") >= 1000, "batería con tapones, brida y bornes: " + count("bay_bateria"));
  assert.ok(count("bay_vano") >= 500, "cavidad del vano con pestañas y nervios: " + count("bay_vano"));
  // El presupuesto cubre el estado más cargado (piezas visibles + herramienta en mano + gesto).
  const withTool = buildBay({
    known: true,
    plugInstalled: true,
    gasketNew: true,
    trayOut: true,
    draining: true,
    filling: true,
    filterRemoved: true,
    filterNew: true,
    dipstickPulled: true,
    tool: { kind: "llave_dinamometrica", part: "tapon_vaciado" },
    use: { part: "tapon_vaciado", gesture: "girar", toolKind: "llave_dinamometrica", seq: 1 },
  });
  const total = withTool.parts.reduce((n: number, p: any) => n + p.geometry.triangleCount, 0);
  assert.ok(total < BAY_TRIANGLE_BUDGET, "estado cargado dentro del presupuesto: " + total + " < " + BAY_TRIANGLE_BUDGET);
  assert.ok(total > 45000, "estado cargado con detalle realista (sin low poly): " + total);
  // Presupuesto acotado (GT-140): se sube de 36 000 a 180 000 para el modelado realista; sigue
  // siendo una parte pequeña del GLB fiel (~1,15 M de triángulos).
  assert.ok(BAY_TRIANGLE_BUDGET <= 200000, "presupuesto acotado: " + BAY_TRIANGLE_BUDGET);
  // Todas las piezas (incluidas las de estado) no bajan del suelo ni asoman por encima del capó.
  for (const part of full.parts) {
    const b = part.geometry.aabb;
    assert.ok(b.min[1] >= 0, part.id + " no baja del suelo: " + b.min[1]);
    assert.ok(b.max[1] < 0.91, part.id + " queda bajo la piel del capó: " + b.max[1]);
  }
});

test("bay (GT-138): herramienta en mano y gestos ilustrativos (presentación, sin reglas de dominio)", () => {
  assert.deepEqual([...BAY_TOOL_KINDS].sort(), ["llave", "llave_dinamometrica", "llave_especial", "trapo"]);
  assert.ok(BAY_GESTURE_MS > 0 && BAY_GESTURE_MS <= 1500, "animación ilustrativa breve: " + BAY_GESTURE_MS);
  // Normalización fail-closed de tool/use: nada se inventa si no encaja.
  const bad = resolveBayState({
    known: true,
    tool: { kind: "llave_dinamometrica", part: "tapa_llenado" },
    use: { part: "union_filtro", gesture: "inventado", toolKind: "llave", seq: 3 },
  });
  assert.equal(bad.tool, null, "una herramienta que no encaja con la pieza no se monta");
  assert.equal(bad.use, null, "un gesto desconocido no se interpreta");
  const ok = resolveBayState({
    known: true,
    tool: { kind: "llave", part: "union_filtro" },
    use: { part: "filtro_aceite", gesture: "girar", toolKind: "llave_especial", seq: 2.9 },
  });
  assert.deepEqual(ok.tool, { kind: "llave", part: "union_filtro" });
  assert.deepEqual(ok.use, { part: "filtro_aceite", gesture: "girar", toolKind: "llave_especial", seq: 2 });
  // Herramienta en reposo sobre la pieza: pieza no pulsable que sube con el coche.
  const idle = buildBay({ known: true, plugInstalled: true, activePart: "tapon_vaciado", tool: { kind: "llave_dinamometrica", part: "tapon_vaciado" } });
  const toolId = "bay_herramienta_llave_dinamometrica";
  const tool = byId(idle.parts, toolId);
  assert.ok(tool !== undefined && tool.pickId === null && tool.bay === true, "la herramienta en mano se dibuja pero no es una pieza pulsable");
  assert.ok(tool.anim !== undefined && tool.anim.role === "tool" && tool.motion !== undefined, "la herramienta lleva su eje de giro");
  const lifted = buildBay({ known: true, plugInstalled: true, lifted: true, liftY: 0.45, tool: { kind: "llave_dinamometrica", part: "tapon_vaciado" } });
  const liftedTool = byId(lifted.parts, toolId);
  assert.ok(Math.abs(liftedTool.geometry.aabb.min[1] - tool.geometry.aabb.min[1] - 0.45) < 1e-4, "la herramienta sube con el coche");
  assert.ok(Math.abs(liftedTool.motion.pivot[1] - tool.motion.pivot[1] - 0.45) < 1e-6, "el eje de giro sube con la pieza");
  // Durante el gesto manda la herramienta del gesto (no se duplica la elegida en reposo).
  const inGesture = buildBay({
    known: true,
    filterRemoved: true,
    filterNew: true,
    activePart: "filtro_aceite",
    tool: { kind: "llave", part: "union_filtro" },
    use: { part: "filtro_aceite", gesture: "girar", toolKind: "llave_especial", seq: 4 },
  });
  assert.ok(byId(inGesture.parts, "bay_herramienta_llave_especial") !== undefined && byId(inGesture.parts, "bay_herramienta_llave") === undefined, "se dibuja la herramienta del gesto");
  // Giro: la llave y la pieza giran y el gesto termina en reposo (sin saltos).
  const spinning = buildBay({
    known: true,
    plugInstalled: true,
    activePart: "tapon_vaciado",
    use: { part: "tapon_vaciado", gesture: "girar", toolKind: "llave_dinamometrica", seq: 1 },
  });
  applyBayMotion(spinning.parts, spinning.state.use, 0.5);
  const wrench = byId(spinning.parts, toolId);
  const plug = byId(spinning.parts, "bay_tapon_vaciado");
  assert.ok(wrench.motion.angle > 0.3, "la llave gira sobre el tapón: " + wrench.motion.angle);
  assert.ok(plug.motion.angle > 0.02, "el tapón acompaña el giro: " + plug.motion.angle);
  applyBayMotion(spinning.parts, spinning.state.use, 1);
  assert.ok(Math.abs(wrench.motion.angle) < 1e-9 && Math.abs(plug.motion.angle) < 1e-9, "el gesto termina en reposo (sin saltos)");
  // Colocar: entra ligeramente separado y termina en su sitio.
  const placing = buildBay({ known: true, plugInstalled: true, gasketNew: true, use: { part: "tapon_vaciado", gesture: "colocar", toolKind: null, seq: 2 } });
  applyBayMotion(placing.parts, placing.state.use, 0);
  assert.ok(byId(placing.parts, "bay_tapon_vaciado").motion.offset[1] < -0.03, "empieza ligeramente separado al colocar");
  assert.ok(byId(placing.parts, "bay_tapon_junta").motion.angle < -0.5, "la junta acompaña el giro de colocación");
  applyBayMotion(placing.parts, placing.state.use, 1);
  assert.ok(Math.abs(byId(placing.parts, "bay_tapon_vaciado").motion.offset[1]) < 1e-9, "termina en su sitio");
  // Gesto de llenado y de vaciado: embudo/bandeja/chorro se dibujan durante el gesto aunque el
  // estado ya no los pida; sin gesto ni estado no aparecen.
  const pouring = buildBay({ known: true, filled: true, capRemoved: true, use: { part: "tapa_llenado", gesture: "llenar", toolKind: "embudo", seq: 5 } });
  assert.ok(byId(pouring.parts, "bay_embudo") !== undefined && byId(pouring.parts, "bay_embudo_aceite") !== undefined, "embudo y aceite durante el llenado");
  assert.equal(byId(buildBay({ known: true, filled: true, capRemoved: true }).parts, "bay_embudo"), undefined, "sin gesto ni llenado no hay embudo");
  const drainingUse = buildBay({ known: true, use: { part: "tapon_vaciado", gesture: "vaciar", toolKind: "bandeja", seq: 6 } });
  assert.ok(byId(drainingUse.parts, "bay_chorro_vaciado") !== undefined && byId(drainingUse.parts, "bay_bandeja_aceite") !== undefined, "bandeja, aceite y chorro durante el vaciado");
  applyBayMotion(drainingUse.parts, drainingUse.state.use, 0.25);
  assert.ok(Math.abs(byId(drainingUse.parts, "bay_bandeja").motion.offset[0]) > 1e-5, "la bandeja se mueve ligeramente al vaciar");
  // Trapo y llave de mano también tienen modelo propio; combinaciones sin presentación no inventan.
  for (const [kind, part] of [["trapo", "union_filtro"], ["llave", "union_filtro"], ["llave_dinamometrica", "union_filtro"], ["trapo", "carter"]]) {
    const def = buildHandTool(kind, part, {});
    assert.ok(def !== null && def.id === "bay_herramienta_" + kind && def.anim.role === "tool", "herramienta construida: " + kind + "/" + part);
    assert.ok(byId(buildBay({ known: true, tool: { kind, part } }).parts, def.id) !== undefined, "herramienta en el vano: " + def.id);
  }
  assert.equal(buildHandTool("llave_especial", "tapon_vaciado", {}), null, "combinación sin presentación: no se inventa");
});

// --- GT-140: modelado realista, anclas y apoyos -------------------------------------------------

// Diferencia máxima (rad) entre las normales de vértice de un mismo punto compartido por caras.
function maxNormalSpread(geometry: any): number {
  const pos = geometry.positions as Float32Array;
  const nor = geometry.normals as Float32Array;
  const groups = new Map<string, number[][]>();
  for (let o = 0; o < pos.length; o += 3) {
    const key = Math.round(pos[o] * 20000) + "|" + Math.round(pos[o + 1] * 20000) + "|" + Math.round(pos[o + 2] * 20000);
    const list = groups.get(key);
    const n = [nor[o], nor[o + 1], nor[o + 2]];
    if (list === undefined) groups.set(key, [n]);
    else list.push(n);
  }
  let worst = 0;
  for (const list of groups.values()) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const d = Math.max(-1, Math.min(1, list[i][0] * list[j][0] + list[i][1] * list[j][1] + list[i][2] * list[j][2]));
        const angle = Math.acos(d);
        if (angle > worst) worst = angle;
      }
    }
  }
  return worst;
}

// Ángulo medio (rad) entre la normal de cara y la normal de vértice guardada: 0 en sombreado
// plano; > 0 cuando las superficies curvas se suavizan.
function meanSmoothingAngle(geometry: any): number {
  const pos = geometry.positions as Float32Array;
  const nor = geometry.normals as Float32Array;
  let sum = 0;
  let count = 0;
  for (let o = 0; o + 8 < pos.length; o += 9) {
    const ax = pos[o + 3] - pos[o], ay = pos[o + 4] - pos[o + 1], az = pos[o + 5] - pos[o + 2];
    const bx = pos[o + 6] - pos[o], by = pos[o + 7] - pos[o + 1], bz = pos[o + 8] - pos[o + 2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-12) continue;
    for (let k = 0; k < 3; k++) {
      const d = Math.max(-1, Math.min(1, (nx * nor[o + k * 3] + ny * nor[o + k * 3 + 1] + nz * nor[o + k * 3 + 2]) / len));
      sum += Math.acos(d);
      count += 1;
    }
  }
  return count === 0 ? 0 : sum / count;
}

test("bay (GT-140): sombreado suave en superficies curvas y aristas vivas donde tocan", () => {
  const bay = buildBay({ known: true, filterNew: true, plugInstalled: true, gasketNew: true });
  // Un cilindro de 32 caras (revolución) comparte normal en cada punto: se ve redondo.
  const round = createBuilder();
  addRevolve(round, { center: [0, 0, 0], axis: "y", segments: 32, profile: [[0.05, 0], [0.05, 0.2]] });
  const roundGeometry = buildGeometry(round);
  assert.ok(maxNormalSpread(roundGeometry) < 0.01, "cilindro con normales suavizadas: " + maxNormalSpread(roundGeometry));
  // Y con el perfil completo (con tapas) solo quedan vivas las aristas de las tapas (90°), no las
  // generatrices del cilindro: el sombreado suaviza la superficie curva y respeta los bordes.
  const capped = createBuilder();
  addRevolve(capped, { center: [0, 0, 0], axis: "y", segments: 32, profile: [[0, 0], [0.05, 0], [0.05, 0.2], [0, 0.2]] });
  const cappedSpread = maxNormalSpread(buildGeometry(capped));
  assert.ok(cappedSpread > 1.5 && cappedSpread < 1.6, "tapas con arista viva a 90°: " + cappedSpread);
  // Una caja conserva las aristas vivas (90° entre caras).
  const box = createBuilder();
  addBox(box, [0, 0, 0], [0.2, 0.2, 0.2]);
  assert.ok(maxNormalSpread(buildGeometry(box)) > 1.5, "caja con aristas vivas: " + maxNormalSpread(buildGeometry(box)));
  // La cabeza hexagonal del tapón conserva aristas vivas (60° entre caras).
  const tapon = byId(bay.parts, "bay_tapon_vaciado");
  assert.ok(maxNormalSpread(tapon.geometry) > 0.8, "tapón hexagonal con aristas vivas: " + maxNormalSpread(tapon.geometry));
  // Una superficie curva real del vano (manguito del radiador, tubo de 20 segmentos) tiene las
  // normales de vértice giradas respecto a la cara (sombreado suave), y una caja no (plano).
  const manguito = byId(bay.parts, "bay_mangueras");
  assert.ok(meanSmoothingAngle(manguito.geometry) > 0.04, "manguitos con sombreado suave: " + meanSmoothingAngle(manguito.geometry).toFixed(3));
  assert.ok(meanSmoothingAngle(buildGeometry(box)) < 1e-6, "caja con sombreado plano");
  // El presupuesto de triángulos queda documentado y acotado.
  assert.ok(BAY_TRIANGLE_BUDGET >= 120000 && BAY_TRIANGLE_BUDGET <= 200000, "presupuesto de vano realista: " + BAY_TRIANGLE_BUDGET);
  // Ninguna normal es cero ni NaN en todo el vano.
  for (const part of bay.parts) {
    const nor = part.geometry.normals;
    for (let o = 0; o < nor.length; o += 3) {
      const len = Math.hypot(nor[o], nor[o + 1], nor[o + 2]);
      assert.ok(Number.isFinite(len) && Math.abs(len - 1) < 1e-3, part.id + " normal unitaria");
    }
  }
});

test("bay (GT-140): las anclas de los hotspots caen sobre la geometría que se pinta y los apoyos en el faldón", () => {
  const bay = buildBay({ known: true });
  const scene = createGt86Scene();
  const hotspots = buildHotspots(scene);
  const spot = (id: string) => hotspots.find((h) => h.id === id)!;
  // 1) Igualdad EXACTA con las constantes compartidas (P2-01): el hotspot de cada pieza del vano
  //    es la misma tabla que publica el vano (BAY_PART_POSITIONS) —sin literales propios ni
  //    tolerancia de caja— y esa tabla se deriva de las constantes de geometría exportadas.
  for (const id of ["tapa_llenado", "varilla_nivel", "filtro_aceite", "union_filtro", "tapon_vaciado", "carter"]) {
    assert.deepEqual(spot(id).position, BAY_PART_POSITIONS[id], "hotspot " + id + " = BAY_PART_POSITIONS." + id);
  }
  assert.deepEqual(BAY_PART_POSITIONS.tapa_llenado, [BAY_FILLER.x, 0.745, BAY_FILLER.z], "ancla de la tapa derivada de BAY_FILLER");
  // La varilla apunta a la parte alta del aro extraído (y = 0,88), que es la que asoma por encima
  // del borde del cowl desde el encuadre Motor; el centro del aro (0,79) quedaba oculto.
  assert.deepEqual(BAY_PART_POSITIONS.varilla_nivel, [BAY_DIPSTICK.x, 0.88, BAY_DIPSTICK.z], "ancla de la varilla derivada de BAY_DIPSTICK");
  assert.deepEqual(BAY_PART_POSITIONS.filtro_aceite, [1.6, BAY_FILTER_AXIS.y, BAY_FILTER_AXIS.z], "ancla del filtro sobre su eje");
  assert.deepEqual(BAY_PART_POSITIONS.union_filtro, [BAY_UNION.x + 0.02, BAY_UNION.y, BAY_UNION.z], "ancla de la unión sobre su hexágono");
  assert.deepEqual(BAY_PART_POSITIONS.tapon_vaciado, [BAY_DRAIN.x, 0.085, BAY_DRAIN.z], "ancla del tapón derivada de BAY_DRAIN");
  // 2) Todas las anclas caen dentro de su pieza sin margen de tolerancia.
  const partBySpot: Record<string, string> = {
    tapa_llenado: "bay_tapa_llenado",
    varilla_nivel: "bay_varilla_nivel",
    filtro_aceite: "bay_filtro_aceite",
    union_filtro: "bay_union_filtro",
    tapon_vaciado: "bay_tapon_vaciado",
    carter: "bay_carter",
  };
  // El tapón se comprueba con el tapón puesto (su cabeza es la pieza que se pulsa) y la varilla
  // con la varilla extraída (su aro sube 9 cm y el ancla apunta a su parte alta).
  const bayPlugged = buildBay({ known: true, plugInstalled: true, gasketNew: true });
  const bayPulled = buildBay({ known: true, dipstickPulled: true });
  for (const id of Object.keys(partBySpot)) {
    const p = spot(id).position;
    const source = id === "tapon_vaciado" ? bayPlugged : id === "varilla_nivel" ? bayPulled : bay;
    const box = byId(source.parts, partBySpot[id]).geometry.aabb;
    assert.ok(p[0] >= box.min[0] && p[0] <= box.max[0] && p[1] >= box.min[1] && p[1] <= box.max[1] && p[2] >= box.min[2] && p[2] <= box.max[2], "el hotspot " + id + " cae dentro de la pieza que pinta el vano: " + JSON.stringify(p));
  }
  // Fotos de la unidad (GT-151): la tapa de llenado está en la bancada IZQUIERDA (−Z), en el frente
  // del motor; la varilla amarilla está a la DERECHA (+Z), delantera, y por delante de la boca; el
  // depósito y cuello de refrigerante están en el lado opuesto (delantero derecho, +Z).
  const cap = spot("tapa_llenado").position;
  const dip = spot("varilla_nivel").position;
  assert.ok(cap[2] < -0.25 && cap[0] > 1.2, "tapa de llenado en la bancada izquierda, delante: " + JSON.stringify(cap));
  assert.ok(dip[2] > 0.15 && dip[0] > cap[0] + 0.1, "varilla amarilla a la derecha y delante de la boca: " + JSON.stringify(dip));
  const deposito = byId(bay.parts, "bay_deposito").geometry.aabb;
  assert.ok(cap[2] < deposito.min[2] - 0.3, "la tapa de llenado queda en el lado opuesto al depósito de refrigerante");
  // Embudo (llenado): sobre la boca de llenado, no sobre el depósito.
  const filling = buildBay({ known: true, capRemoved: true, filling: true });
  const embudo = byId(filling.parts, "bay_embudo").geometry.aabb;
  const cx = (embudo.min[0] + embudo.max[0]) / 2;
  const cz = (embudo.min[2] + embudo.max[2]) / 2;
  assert.ok(Math.abs(cx - cap[0]) < 0.03 && Math.abs(cz - cap[2]) < 0.03, "el embudo va sobre la boca de llenado: " + cx.toFixed(2) + "," + cz.toFixed(2));
  assert.ok(!(cz >= deposito.min[2] && cz <= deposito.max[2]), "el embudo no cae sobre el depósito");
  // 3) Puntos de apoyo: el hotspot de cada apoyo es EXACTAMENTE su entrada de SUPPORT_POINTS
  //    (mismos x, y, z con los que el taller coloca brazos, gomas y soportes), en el faldón.
  const supports = hotspots.filter((h) => h.support === true);
  assert.equal(supports.length, 4);
  assert.equal(SUPPORT_POINTS.length, 4);
  for (const sp of SUPPORT_POINTS) {
    assert.deepEqual(spot(sp.anchor).position, [sp.x, sp.y, sp.z], "hotspot " + sp.anchor + " = SUPPORT_POINTS[" + sp.key + "]");
    assert.ok(Math.abs(Math.abs(sp.z) - 0.845) < 1e-9, sp.key + " en el borde del faldón");
    assert.ok(sp.y >= 0.16 && sp.y <= 0.21 && Math.abs(sp.x) > 0.7, sp.key + " a la altura del faldón y entre los ejes");
  }
  const env = buildWorkshopEnvironment({ supported: true });
  const pads = env.parts.find((p: any) => p.id === "soportes_goma").geometry.aabb;
  // Las cuatro gomas de los soportes están centradas en SUPPORT_POINTS (±65 mm en x, ±45 mm en z).
  assert.ok(Math.abs(pads.min[0] - (Math.min(...SUPPORT_POINTS.map((p) => p.x)) - 0.065)) < 1e-6, "gomas alineadas en x (mín)");
  assert.ok(Math.abs(pads.max[0] - (Math.max(...SUPPORT_POINTS.map((p) => p.x)) + 0.065)) < 1e-6, "gomas alineadas en x (máx)");
  assert.ok(Math.abs(pads.min[2] - (Math.min(...SUPPORT_POINTS.map((p) => p.z)) - 0.045)) < 1e-6, "gomas alineadas en z (mín)");
  assert.ok(Math.abs(pads.max[2] - (Math.max(...SUPPORT_POINTS.map((p) => p.z)) + 0.045)) < 1e-6, "gomas alineadas en z (máx)");
  // Ocultación por la carrocería: desde el lado derecho solo se ven los apoyos derechos.
  assert.equal(supportHiddenByBody(spot("apoyo_del_der").position, [2, 2, 3.5]), false);
  assert.equal(supportHiddenByBody(spot("apoyo_del_izq").position, [2, 2, 3.5]), true);
  assert.equal(supportHiddenByBody(spot("apoyo_del_izq").position, [2, 2, -3.5]), false);
  assert.equal(supportHiddenByBody(spot("apoyo_del_der").position, [4, 3, 0.05]), false, "vista frontal: no se oculta nada");
});


test("vano (GT-151): disposición según las fotos de la unidad (sin espejo lateral) y piezas dominantes presentes", () => {
  const bay = buildBay({ known: true });
  const box = (id: string) => byId(bay.parts, id).geometry.aabb;
  // Piezas dominantes nuevas (presentación): existen todas.
  for (const id of ["bay_caja_fusibles", "bay_resonador", "bay_barra_torretas", "bay_deposito_frenos", "bay_filtro_tapa", "bay_mazos", "bay_soporte_frontal"]) {
    assert.ok(byId(bay.parts, id) !== undefined, "existe la pieza nueva " + id);
  }
  // Batería y borne positivo (tapa roja): esquina trasera DERECHA.
  const bat = box("bay_bateria");
  assert.ok(bat.max[0] < 0.98 && bat.min[2] > 0.3, "batería trasera derecha: " + JSON.stringify(bat));
  const borne = box("bay_bateria_borne");
  assert.ok(borne.min[0] > 0.66 && borne.min[0] < 0.82 && borne.min[2] > 0.3 && borne.max[2] < 0.6, "borne positivo (tapa roja) junto a la batería derecha");
  // Caja de fusibles: DERECHA, por delante de la torreta derecha.
  const fus = box("bay_caja_fusibles");
  assert.ok(fus.min[2] > 0.45 && fus.min[0] > 1.1 && fus.max[0] < 1.4, "caja de fusibles a la derecha y delante de la torreta: " + JSON.stringify(fus));
  // Caja de aire: DELANTERA IZQUIERDA; resonador delante del motor; soporte frontal en el morro.
  const caja = box("bay_caja_aire");
  assert.ok(caja.min[2] < -0.4 && caja.min[0] > 1.35 && caja.max[2] < -0.3, "caja de aire delantera izquierda: " + JSON.stringify(caja));
  const res = box("bay_resonador");
  assert.ok(res.min[0] > 1.45 && res.max[0] < 1.67 && Math.abs((res.min[2] + res.max[2]) / 2) < 0.15 && res.max[1] < 0.55, "resonador delantero entre la caja de aire y el centro: " + JSON.stringify(res));
  const front = box("bay_soporte_frontal");
  assert.ok(front.min[0] > 1.74 && front.max[0] < 1.85 && front.min[1] > 0.58 && front.max[1] < 0.7, "soporte frontal en el morro: " + JSON.stringify(front));
  // Barra de torretas: une ambas torretas junto al cortafuegos (cruza el vano de −Z a +Z).
  const bar = box("bay_barra_torretas");
  assert.ok(bar.min[2] < -0.6 && bar.max[2] > 0.6 && bar.min[1] > 0.7 && bar.max[1] < 0.87 && bar.max[0] < 1.02, "barra de torretas entre ambas torretas, junto al cortafuegos: " + JSON.stringify(bar));
  // Torretas: junto al cortafuegos (x < 1,1) y cerca de las paredes (|z| ≈ 0,62).
  const tor = box("bay_torretas");
  assert.ok(tor.min[0] > 0.85 && tor.max[0] < 1.1 && tor.min[2] < -0.6 && tor.max[2] > 0.6 && tor.max[1] < 0.76, "torretas junto al cortafuegos: " + JSON.stringify(tor));
  // Depósito de líquido de frenos: esquina TRASERA IZQUIERDA, con tapón amarillo.
  const frenos = box("bay_deposito_frenos");
  assert.ok(frenos.max[2] < -0.25 && frenos.min[2] > -0.5 && frenos.max[0] < 1.0 && frenos.min[0] > 0.7 && frenos.max[1] < 0.8, "depósito de frenos trasero izquierdo: " + JSON.stringify(frenos));
  assert.ok(byId(bay.parts, "bay_deposito_frenos").label.includes("frenos"));
  // Depósito y cuello de refrigerante: DELANTEROS DERECHOS, con tapón amarillo por encima del vaso.
  const refr = box("bay_deposito");
  assert.ok(refr.min[2] > 0.3 && refr.min[0] > 1.48 && refr.max[1] > 0.74, "depósito/cuello de refrigerante delantero derecho: " + JSON.stringify(refr));
  // Tapón de llenado y tapa redonda negra del filtro: lado IZQUIERDO, uno al lado del otro.
  const cap = BAY_PART_POSITIONS.tapa_llenado;
  assert.ok(cap[2] < -0.25, "tapa de llenado a la izquierda");
  const ftapa = box("bay_filtro_tapa");
  assert.ok(ftapa.max[2] < -0.2 && Math.abs((ftapa.min[2] + ftapa.max[2]) / 2 - cap[2]) < 0.2, "tapa del filtro junto al tapón de llenado, a la izquierda");
  assert.ok(Math.abs((ftapa.min[0] + ftapa.max[0]) / 2 - cap[0]) < 0.1, "tapa del filtro a la misma altura (x) que la boca");
  // Filtro y unión: frente del motor, lado IZQUIERDO (no espejados).
  assert.ok(BAY_FILTER_AXIS.z < -0.1 && BAY_UNION.z < -0.1, "eje del filtro y unión a la izquierda");
  assert.ok(box("bay_union_filtro").max[2] < -0.05 && box("bay_filtro_aceite").max[2] < 0.0, "filtro y unión a la izquierda del frente");
  // Varilla: derecha y delantera, delante de la boca.
  const dip = BAY_PART_POSITIONS.varilla_nivel;
  assert.ok(dip[2] > 0.15 && dip[0] > cap[0] + 0.1, "varilla amarilla delantera derecha, delante de la boca");
  const tubo = box("bay_varilla_tubo");
  assert.ok(tubo.min[2] > 0.15 && tubo.max[0] < 1.55, "tubo de la varilla a la derecha y en el frente");
  // Alternador: lado DERECHO (+Z), de aluminio claro y visible en el frente.
  const acc = byId(bay.parts, "bay_motor_accesorios").geometry;
  let brightRight = 0;
  let rightMinX = Infinity, rightMaxX = -Infinity, rightMinZ = Infinity, rightMaxZ = -Infinity;
  for (let o = 0; o + 2 < acc.positions.length; o += 3) {
    const x = acc.positions[o], z = acc.positions[o + 2];
    if (z < 0.2) continue;
    rightMinX = Math.min(rightMinX, x); rightMaxX = Math.max(rightMaxX, x);
    rightMinZ = Math.min(rightMinZ, z); rightMaxZ = Math.max(rightMaxZ, z);
    const lum = 0.299 * acc.colors[o] + 0.587 * acc.colors[o + 1] + 0.114 * acc.colors[o + 2];
    if (lum > 0.55 && z > 0.22 && z < 0.39 && x > 1.48 && x < 1.67) brightRight++;
  }
  assert.ok(brightRight > 1000 && rightMinX > 1.4 && rightMaxX < 1.67 && rightMinZ > 0.2 && rightMaxZ < 0.56, "alternador plateado a la derecha, delante: vértices claros " + brightRight + ", x " + rightMinX.toFixed(2) + ".." + rightMaxX.toFixed(2) + ", z " + rightMinZ.toFixed(2) + ".." + rightMaxZ.toFixed(2));
  // Colector de admisión: 4 conductos (2 por bancada), no 8 → dos columnas de brida por lado
  // (x < 1,28: dentro de la zona del colector y los conductos, sin el conducto corrugado delantero).
  const clusterCenters = (vals: number[], gap: number): number[] => {
    const sorted = [...vals].sort((a, b) => a - b);
    const groups: number[][] = [];
    for (const x of sorted) {
      const last = groups[groups.length - 1];
      if (last === undefined || x - last[last.length - 1] > gap) groups.push([x]);
      else last.push(x);
    }
    return groups.map((g) => (g[0] + g[g.length - 1]) / 2);
  };
  const adm = byId(bay.parts, "bay_motor_admision").geometry;
  for (const side of [-1, 1]) {
    const xs: number[] = [];
    for (let o = 0; o + 2 < adm.positions.length; o += 3) {
      if (adm.positions[o] < 1.28 && adm.positions[o + 2] * side > 0.25 && adm.positions[o + 1] > 0.58 && adm.positions[o + 1] < 0.64) xs.push(adm.positions[o]);
    }
    const cols = clusterCenters(xs, 0.085);
    assert.equal(cols.length, 2, "dos conductos por bancada (4 en total), lado " + side + ": " + JSON.stringify(cols));
    assert.ok(Math.abs(cols[0] - 0.99) < 0.05 && Math.abs(cols[1] - 1.16) < 0.05, "conductos en las dos columnas de la bancada: " + JSON.stringify(cols));
  }
  // Tapas de balancines: 2 bobinas por bancada (4 en total) → los cuerpos de bobina (material
  // gris de plástico, único en esta pieza) aparecen en dos columnas de x por lado.
  const tapas = byId(bay.parts, "bay_motor_tapas").geometry;
  for (const side of [-1, 1]) {
    const xs: number[] = [];
    for (let o = 0; o + 2 < tapas.positions.length; o += 3) {
      const grey = Math.abs(tapas.colors[o] - 0.22) < 0.03 && Math.abs(tapas.colors[o + 1] - 0.23) < 0.03 && Math.abs(tapas.colors[o + 2] - 0.25) < 0.03;
      if (grey && tapas.positions[o + 1] > 0.66 && tapas.positions[o + 2] * side > 0.2) xs.push(tapas.positions[o]);
    }
    const cols = clusterCenters(xs, 0.09);
    assert.equal(cols.length, 2, "dos bobinas por bancada (4 en total), lado " + side + ": " + JSON.stringify(cols));
    assert.ok(Math.abs(cols[0] - 1.02) < 0.03 && Math.abs(cols[1] - 1.17) < 0.03, "bobinas en sus dos columnas: " + JSON.stringify(cols));
  }
  // Sin textos ni logotipos de marca en la geometría procedural del vano.
  const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "src", "bay.js"), "utf8");
  assert.equal(/D-4S|BOXER|DENSO|Brembo/i.test(src), false, "sin logotipos ni textos de marca en bay.js");
});

test("bay (GT-140/P3-01): la llave de mano del paso 9 se lee en el encuadre Motor (tamaño, contraste y sin oclusión)", () => {
  // Encuadre real del modo juego (1280×720) con el coche elevado: cámara «Motor» tal como la usa el visor.
  const bounds = { min: [-2.12, 0, -0.97], max: [2.12, 1.345, 0.957] };
  const lift = 0.45;
  const base = gamePresetCamera(gamePresetByKey("motor"), bounds, { margin: 1.12 });
  const cam = { ...base, target: [base.target[0], base.target[1] + lift, base.target[2]] };
  const aspect = 1280 / 720;
  const viewport = { width: 1280, height: 720 };
  const viewProj = cameraViewProj(cameraFit(cam, aspect), aspect);
  const bay = buildBay({ known: true, activePart: "union_filtro", filterRemoved: true, lifted: true, liftY: lift, tool: { kind: "llave", part: "union_filtro" } });
  const tool = byId(bay.parts, "bay_herramienta_llave");
  assert.ok(tool !== undefined, "llave de mano montada sobre la unión");
  // Cromo pulido: contraste alto sobre el fondo oscuro del vano (piso/caja de batería).
  const lum = (rgb: number[]) => 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
  assert.ok(lum(tool.color) > 0.85 && tool.metallic >= 0.65 && tool.roughness <= 0.28, "llave de cromo: " + JSON.stringify({ color: tool.color, metallic: tool.metallic, roughness: tool.roughness }));
  // Silueta en pantalla: diagonal larga y ancha (antes era una línea vertical fina de ~90×7 px).
  const pos = tool.geometry.positions;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < pos.length; i += 3) {
    const s = projectToScreen(viewProj, [pos[i], pos[i + 1], pos[i + 2]], viewport);
    x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); y0 = Math.min(y0, s.y); y1 = Math.max(y1, s.y);
  }
  assert.ok(x1 - x0 >= 45, "ancho de la llave en pantalla ≥ 45 px: " + (x1 - x0).toFixed(0));
  assert.ok(y1 - y0 >= 110, "largo de la llave en pantalla ≥ 110 px: " + (y1 - y0).toFixed(0));
  // No tapa la unión ni su punto de anclaje: el anillo la rodea y el mango sube muy por encima
  // del punto del hotspot (cuya etiqueta se dibuja a la derecha del punto).
  const anchorWorld = [BAY_PART_POSITIONS.union_filtro[0], BAY_PART_POSITIONS.union_filtro[1] + lift, BAY_PART_POSITIONS.union_filtro[2]];
  const anchor = projectToScreen(viewProj, anchorWorld, viewport);
  assert.ok(y0 < anchor.y - 110, "el mango sube por encima del punto del hotspot (" + y0.toFixed(0) + " < " + anchor.y.toFixed(0) + " − 110)");
  // Oclusión: rayos desde el ojo de la cámara Motor a una muestra de vértices de la llave no chocan
  // con el resto del vano (se excluyen la propia llave, la unión, su asiento y el aro).
  const eye = cameraEye(cam);
  const others = bay.parts.filter((p: any) => !p.id.startsWith("bay_herramienta") && !["bay_union_filtro", "bay_union_aro", "bay_filtro_asiento"].includes(p.id));
  let total = 0;
  let visible = 0;
  const stepV = Math.max(9, Math.floor(pos.length / 9 / 80) * 9);
  for (let i = 0; i + 2 < pos.length; i += stepV) {
    const p = [pos[i], pos[i + 1], pos[i + 2]];
    const d = sub3(p, eye);
    const len = length3(d);
    const dir = normalize3(d);
    let blocked = false;
    for (const part of others) {
      if (rayAabb(eye, dir, part.geometry.aabb) === null) continue;
      const q = part.geometry.positions;
      for (let o = 0; o + 8 < q.length; o += 9) {
        const t = rayTriangle(eye, dir, [q[o], q[o + 1], q[o + 2]], [q[o + 3], q[o + 4], q[o + 5]], [q[o + 6], q[o + 7], q[o + 8]]);
        if (t !== null && t < len - 0.012) { blocked = true; break; }
      }
      if (blocked) break;
    }
    total += 1;
    if (!blocked) visible += 1;
  }
  assert.ok(total >= 60, "muestra suficiente: " + total);
  assert.ok(visible / total >= 0.98, "llave visible desde la cámara Motor: " + visible + "/" + total);
  // El mango queda dentro del hueco del vano y por debajo de la piel del capó (sin elevar).
  const ground = byId(buildBay({ known: true, filterRemoved: true, tool: { kind: "llave", part: "union_filtro" } }).parts, "bay_herramienta_llave");
  assert.ok(ground.geometry.aabb.max[1] < 0.91, "llave bajo la piel del capó: " + ground.geometry.aabb.max[1].toFixed(3));
  assert.ok(ground.geometry.aabb.min[0] > 1.4 && ground.geometry.aabb.max[2] < 0.4, "llave delante del frente del motor y dentro del vano");
});

// --- Corrección visual (cuarta pasada): envolvente real del hueco y caras coplanares ----------
test("vano (cuarta pasada): todas las piezas caben en la cuña real del hueco y no asoman por la carrocería", () => {
  const bay = buildBay({ known: true });
  // Semianchura del vano (espejo de RIM_HALF_Z en src/bay.js) y envolvente del morro medida sobre el
  // GLB fiel a la altura del borde del capó (y = 0,60-0,69): el hueco libre pasa de |z| ≈ 0,68 en
  // x = 1,50 a |z| ≈ 0,41 en x = 1,84. Se deja ~1 cm de margen frente a la medición.
  const HALF_Z = [[0.68, 0.755], [1.4, 0.755], [1.5, 0.66], [1.6, 0.575], [1.7, 0.47], [1.78, 0.41], [1.84, 0.385]];
  const FRONT_TOP = [[1.4, 0.755], [1.5, 0.67], [1.6, 0.58], [1.7, 0.48], [1.78, 0.42], [1.84, 0.40]];
  const profile = (pts: number[][], x: number): number => {
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      if (x <= pts[i][0]) {
        const t = (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]);
        return pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t;
      }
    }
    return pts[pts.length - 1][1];
  };
  for (const part of bay.parts) {
    if (part.id === "bay_chorro_vaciado") continue;
    const pos = part.geometry.positions;
    for (let o = 0; o < pos.length; o += 3) {
      const x = pos[o];
      const y = pos[o + 1];
      const z = pos[o + 2];
      assert.ok(x >= 0.66 && x <= 1.85, part.id + " dentro del vano en x: " + x.toFixed(3));
      assert.ok(Math.abs(z) <= profile(HALF_Z, x) + 0.014, part.id + " dentro de la semianchura en x=" + x.toFixed(3) + " (|z|=" + Math.abs(z).toFixed(3) + ")");
      assert.ok(y <= 0.87, part.id + " no supera el borde del capó: y=" + y.toFixed(3));
      if (x > 1.4 && y > 0.6) {
        assert.ok(Math.abs(z) <= profile(FRONT_TOP, x) + 0.002, part.id + " dentro de la envolvente del morro en (" + x.toFixed(3) + ", " + y.toFixed(3) + ", " + z.toFixed(3) + ")");
      }
    }
  }
  const aabb = (id: string) => bay.parts.find((p) => p.id === id)!.geometry.aabb;
  // El radiador y su tapón caben en la cuña (antes asomaban por el parachoques/faro).
  assert.ok(aabb("bay_radiador").max[0] < 1.75 && Math.abs(aabb("bay_radiador").min[2]) < 0.47 && Math.abs(aabb("bay_radiador").max[2]) < 0.47, "radiador estrecho y atrasado");
  // La batería y su borne (GT-151) están en la esquina trasera derecha, dentro del vano y por
  // dentro de la torreta derecha (sin asomar al morro ni al cortafuegos).
  for (const id of ["bay_bateria", "bay_bateria_borne"]) {
    const box = aabb(id);
    assert.ok(box.min[0] > 0.66 && box.max[0] < 1.2, id + " en la zona trasera derecha del vano: x " + box.min[0].toFixed(3) + ".." + box.max[0].toFixed(3));
    assert.ok(box.min[2] > 0.3 && box.max[2] < 0.72, id + " en el lado derecho: z " + box.min[2].toFixed(3) + ".." + box.max[2].toFixed(3));
  }
  // La caja de aire está en la zona delantera izquierda, dentro de la cuña, con su soporte al piso.
  const caja = aabb("bay_caja_aire");
  assert.ok(caja.min[0] > 1.35 && caja.max[0] < 1.65, "caja de aire delantera: x " + caja.min[0].toFixed(3) + ".." + caja.max[0].toFixed(3));
  assert.ok(caja.max[2] < -0.3 && caja.min[2] > -0.6, "caja de aire a la izquierda: z " + caja.min[2].toFixed(3) + ".." + caja.max[2].toFixed(3));
  assert.ok(caja.min[1] >= 0.31 && caja.min[1] < 0.33, "la caja de aire apoya en el piso del vano (no flota): y " + caja.min[1].toFixed(3));
});

test("vano (cuarta pasada): sin caras coplanares solapadas entre piezas visibles del vano (z-fighting)", () => {
  const bay = buildBay({ known: true });
  type Tri = { v: number[][]; ax: number; coord: number; src: string };
  const groups = new Map<string, Tri[]>();
  for (const part of bay.parts) {
    const g = part.geometry;
    const pos = g.positions;
    const idx = g.indices;
    const n = idx ? idx.length / 3 : pos.length / 9;
    for (let t = 0; t < n; t++) {
      const v: number[][] = [];
      for (let k = 0; k < 3; k++) {
        const vi = idx ? idx[t * 3 + k] : t * 3 + k;
        const o = vi * 3;
        v.push([pos[o], pos[o + 1], pos[o + 2]]);
      }
      const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]];
      const e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
      const nrm = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const len = Math.hypot(nrm[0], nrm[1], nrm[2]);
      if (len < 1e-10) continue;
      for (const ax of [0, 1, 2]) {
        if (Math.abs(nrm[ax] / len) < 0.999) continue;
        const coord = v[0][ax];
        if (Math.abs(v[1][ax] - coord) > 1e-6 || Math.abs(v[2][ax] - coord) > 1e-6) continue;
        const key = ax + ":" + coord.toFixed(4);
        const list = groups.get(key) ?? [];
        list.push({ v, ax, coord, src: part.id });
        groups.set(key, list);
      }
    }
  }
  // Contactos internos ocultos dentro de un sólido (no son z-fighting visible): se toleran.
  const INTERNAL = new Set([
    "bay_carter <-> bay_motor",
    "bay_motor_accesorios <-> bay_motor_poleas",
    "bay_motor_frente <-> bay_motor_poleas",
    "bay_motor_collar <-> bay_varilla_nivel",
    "bay_bateria <-> bay_bateria_borne",
    "bay_piso <-> bay_torretas",
  ]);
  const overl = (a: Tri, b: Tri): number => {
    const i = (a.ax + 1) % 3;
    const j = (a.ax + 2) % 3;
    const rect = (t: Tri): number[] => {
      const xs = t.v.map((p) => p[i]);
      const ys = t.v.map((p) => p[j]);
      return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    };
    const A = rect(a);
    const B = rect(b);
    const ox = Math.min(A[1], B[1]) - Math.max(A[0], B[0]);
    const oy = Math.min(A[3], B[3]) - Math.max(A[2], B[2]);
    return ox > 1e-4 && oy > 1e-4 ? ox * oy : 0;
  };
  const offenders: string[] = [];
  for (const [key, list] of groups) {
    for (let x = 0; x < list.length; x++) {
      for (let y = x + 1; y < list.length; y++) {
        const a = list[x];
        const b = list[y];
        if (a.src === b.src) continue;
        const pair = a.src < b.src ? a.src + " <-> " + b.src : b.src + " <-> " + a.src;
        if (INTERNAL.has(pair)) continue;
        const area = overl(a, b);
        if (area > 1e-4) offenders.push(key + " " + pair + " área " + area.toFixed(4));
      }
    }
  }
  assert.deepEqual(offenders, [], "caras coplanares solapadas entre piezas visibles: " + offenders.slice(0, 6).join(" | "));
});
