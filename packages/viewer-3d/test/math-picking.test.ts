// packages/viewer-3d/test/math-picking.test.ts
// Pruebas de las matemáticas propias, la cámara orbital y el picking por triángulos (sin DOM ni WebGL).

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CAMERA_LIMITS,
  DEG,
  cameraClamp,
  cameraEye,
  cameraFit,
  cameraLerp,
  cameraOrbit,
  cameraPan,
  cameraViewProj,
  cameraZoom,
  createCamera,
  cross3,
  dot3,
  mat4Identity,
  mat4Multiply,
  mat4Perspective,
  normalize3,
  projectToScreen,
  rayAabb,
  rayTriangle,
  screenRay,
  sub3,
} from "../src/math3d.js";
import { addBox, aabbCenter, aabbOfPositions, buildGeometry, createBuilder } from "../src/geometry.js";
import { createGt86Scene } from "../src/gt86-model.js";
import { cameraForSelection, createSelection, markerById, poseOffset, resolveGhostParts, resolvePose, selectMarker, selectView, zoneById } from "../src/scene.js";
import { isOccluded, pickPart } from "../src/picking.js";

const VIEWPORT = { width: 1280, height: 720 };
const ASPECT = VIEWPORT.width / VIEWPORT.height;

test("mat4: identidad, multiplicación y proyección de un punto", () => {
  const identity = mat4Identity();
  const m = mat4Perspective(40 * DEG, ASPECT, 0.05, 100);
  assert.deepEqual(mat4Multiply(identity, m), m);
  assert.deepEqual(mat4Multiply(m, identity), m);
  const camera = createCamera({ target: [0, 0, 0], yaw: 0, pitch: 0, distance: 5 });
  const vp = cameraViewProj(camera, ASPECT);
  const center = projectToScreen(vp, [0, 0, 0], VIEWPORT);
  assert.ok(Math.abs(center.x - VIEWPORT.width / 2) < 1e-6);
  assert.ok(Math.abs(center.y - VIEWPORT.height / 2) < 1e-6);
  assert.equal(center.visible, true);
  const behind = projectToScreen(vp, [0, 0, 10], VIEWPORT);
  assert.equal(behind.visible, false, "un punto detrás de la cámara no es visible");
});

test("cámara orbital: convención de ejes, límites y desplazamiento", () => {
  const camera = createCamera({ target: [1, 2, 3], yaw: 0, pitch: 0, distance: 4 });
  const eye0 = cameraEye(camera);
  assert.ok(Math.abs(eye0[0] - 1) < 1e-9 && Math.abs(eye0[1] - 2) < 1e-9 && Math.abs(eye0[2] - 7) < 1e-9, "yaw 0 mira desde +Z");
  const front = cameraEye(createCamera({ target: [0, 0, 0], yaw: 90 * DEG, pitch: 0, distance: 2 }));
  assert.ok(Math.abs(front[0] - 2) < 1e-9, "yaw 90° coloca la cámara delante (+X)");
  const above = cameraEye(createCamera({ target: [0, 0, 0], yaw: 0, pitch: 90 * DEG, distance: 2 }));
  assert.ok(Math.abs(above[1] - 2) < 1e-9, "pitch 90° coloca la cámara arriba");

  const rotated = cameraOrbit(camera, 10 * DEG, 200 * DEG);
  assert.ok(rotated.pitch <= CAMERA_LIMITS.maxPitch + 1e-12, "el pitch se limita");
  assert.ok(cameraZoom(camera, 0.0001).distance >= CAMERA_LIMITS.minDistance);
  assert.ok(cameraZoom(camera, 1000).distance <= CAMERA_LIMITS.maxDistance);
  const panned = cameraPan(camera, 100, 0, 720);
  assert.ok(Math.abs(panned.target[0] - camera.target[0]) > 0.1, "arrastrar en X mueve el objetivo");
  assert.equal(camera.distance, 4, "orbitar y desplazar no cambian la distancia");
  const fitted = cameraFit(camera, 0.5);
  assert.ok(fitted.distance > camera.distance, "en vertical se aleja la cámara");
  assert.equal(cameraFit(camera, 2).distance, camera.distance, "en horizontal no se toca");
  assert.equal(cameraClamp(camera).distance, 4);
});

test("cameraLerp interpola de extremo a extremo", () => {
  const a = createCamera({ target: [0, 0, 0], yaw: 170 * DEG, pitch: 0, distance: 5 });
  const b = createCamera({ target: [1, 1, 1], yaw: -170 * DEG, pitch: 10 * DEG, distance: 3 });
  const start = cameraLerp(a, b, 0);
  assert.ok(Math.abs(start.yaw - a.yaw) < 1e-9 && start.distance === 5);
  const end = cameraLerp(a, b, 1);
  const angleDiff = (x: number, y: number): number => Math.abs(Math.atan2(Math.sin(x - y), Math.cos(x - y)));
  assert.ok(angleDiff(end.yaw, b.yaw) < 1e-9 && end.distance === 3, "en t=1 se llega a la cámara destino (módulo 2π)");
  assert.ok(Math.abs(end.target[0] - 1) < 1e-9);
  const mid = cameraLerp(a, b, 0.5);
  assert.ok(Math.abs(mid.yaw) > 170 * DEG, "toma el camino corto por 180°");
});

test("screenRay y projectToScreen son coherentes", () => {
  const camera = createCamera({ target: [0, 1, 0], yaw: 35 * DEG, pitch: 20 * DEG, distance: 6 });
  const vp = cameraViewProj(camera, ASPECT);
  const points = [[0, 1, 0], [1.5, 0.4, -0.7], [-2, 1.2, 0.8]];
  for (const p of points) {
    const s = projectToScreen(vp, p, VIEWPORT);
    assert.equal(s.visible, true);
    const ray = screenRay(camera, ASPECT, s.x, s.y, VIEWPORT);
    const toPoint = sub3(p, ray.origin);
    const along = dot3(toPoint, ray.dir);
    assert.ok(along > 0, "el punto está delante del origen del rayo");
    const perpendicular = sub3(toPoint, [ray.dir[0] * along, ray.dir[1] * along, ray.dir[2] * along]);
    assert.ok(Math.hypot(perpendicular[0], perpendicular[1], perpendicular[2]) < 1e-6, "el punto cae sobre el rayo");
  }
});

test("rayTriangle y rayAabb: aciertos, fallos y casos límite", () => {
  const a = [0, 0, 0];
  const b = [1, 0, 0];
  const c = [0, 1, 0];
  assert.ok(rayTriangle([0.2, 0.2, 1], [0, 0, -1], a, b, c) !== null);
  assert.equal(rayTriangle([0.2, 0.2, -1], [0, 0, -1], a, b, c), null, "el triángulo queda detrás");
  assert.equal(rayTriangle([2, 2, 1], [0, 0, -1], a, b, c), null, "el rayo pasa fuera");
  assert.equal(rayTriangle([0.2, 0.2, 1], [0, 1, 0], a, b, c), null, "rayo paralelo");
  const box = { min: [-1, -1, -1], max: [1, 1, 1] };
  assert.ok(Math.abs((rayAabb([0, 0, 5], [0, 0, -1], box) ?? -1) - 4) < 1e-9);
  assert.equal(rayAabb([0, 0, 5], [0, 1, 0], box), null);
  assert.equal(rayAabb([5, 5, 5], [1, 0, 0], box), null);
  assert.equal(rayAabb([0, 0, 5], [0, 0, 1], box), null, "la caja queda detrás");
});

test("geometría: una caja produce 12 triángulos con normales hacia fuera", () => {
  const builder = createBuilder();
  addBox(builder, [0, 0, 0], [2, 2, 2]);
  const g = buildGeometry(builder);
  assert.equal(g.triangleCount, 12);
  assert.deepEqual(g.aabb, { min: [-1, -1, -1], max: [1, 1, 1] });
  for (let o = 0; o < g.positions.length; o += 9) {
    const n = [g.normals[o], g.normals[o + 1], g.normals[o + 2]];
    const centroid = [(g.positions[o] + g.positions[o + 3] + g.positions[o + 6]) / 3, (g.positions[o + 1] + g.positions[o + 4] + g.positions[o + 7]) / 3, (g.positions[o + 2] + g.positions[o + 5] + g.positions[o + 8]) / 3];
    assert.ok(dot3(n, centroid) > 0, "la normal apunta fuera del centro");
  }
  assert.deepEqual(aabbCenter(g.aabb), [0, 0, 0]);
  assert.equal(aabbOfPositions(new Float32Array([0, 0, 0, 1, 2, 3])).max[1], 2);
  assert.deepEqual(normalize3([0, 0, 0]), [0, 0, 0]);
  assert.deepEqual(cross3([1, 0, 0], [0, 1, 0]), [0, 0, 1]);
});

test("picking: el clic sobre un marcador del visor alcanza su pieza", () => {
  const scene = createGt86Scene();
  for (const id of ["tapon_vaciado", "carter", "tapa_llenado", "filtro_aceite"]) {
    const selection = selectMarker(scene, createSelection(scene), id);
    const marker = markerById(scene, id);
    assert.ok(marker !== null);
    const camera = cameraForSelection(scene, selection);
    const vp = cameraViewProj(camera, ASPECT);
    const offset = poseOffset(scene, resolvePose(scene, selection));
    const world = [marker.position[0] + offset[0], marker.position[1] + offset[1], marker.position[2] + offset[2]];
    const s = projectToScreen(vp, world, VIEWPORT);
    assert.equal(s.visible, true, id + " debe verse desde su vista");
    const ray = screenRay(camera, ASPECT, s.x, s.y, VIEWPORT);
    const hit = pickPart(scene, ray, { offset, pose: resolvePose(scene, selection), skipPartIds: resolveGhostParts(scene, selection) });
    assert.ok(hit !== null, id + ": el rayo no alcanza nada");
    assert.equal(hit.part.id, marker.partId, id + ": la pieza alcanzada no es la anfitriona");
  }
});

test("picking: respeta piezas atenuadas, pose y rayos que no tocan nada", () => {
  const scene = createGt86Scene();
  const selection = selectView(scene, createSelection(scene), "arriba");
  const camera = cameraForSelection(scene, selection);
  const offset = poseOffset(scene, "elevado");
  const hood = scene.parts.find((p) => p.id === "capo");
  assert.ok(hood !== undefined);
  const hoodCenter = aabbCenter(hood.geometry.aabb);
  const world = [hoodCenter[0] + offset[0], hoodCenter[1] + offset[1], hoodCenter[2] + offset[2]];
  const s = projectToScreen(cameraViewProj(camera, ASPECT), world, VIEWPORT);
  const ray = screenRay(camera, ASPECT, s.x, s.y, VIEWPORT);

  const withHood = pickPart(scene, ray, { offset, pose: "elevado" });
  assert.equal(withHood?.part.id, "capo", "sin atenuar, el capó tapa el vano motor");
  const through = pickPart(scene, ray, { offset, pose: "elevado", skipPartIds: ["capo"] });
  assert.ok(through !== null && through.part.zone === "hueco_motor", "a través del capó se alcanza el vano motor");

  const far = pickPart(scene, { origin: [0, 50, 0], dir: [0, 1, 0] }, { pose: "suelo" });
  assert.equal(far, null, "un rayo que se aleja no alcanza nada");

  const stand = scene.parts.find((p) => p.pose === "elevado");
  assert.ok(stand !== undefined);
  const standCenter = aabbCenter(stand.geometry.aabb);
  const down = { origin: [standCenter[0], 5, standCenter[2]], dir: [0, -1, 0] };
  assert.equal(pickPart(scene, down, { pose: "suelo" })?.part.id !== stand.id, true, "los soportes no existen con el vehículo en el suelo");
});

test("oclusión: un marcador tapado por la carrocería se detecta", () => {
  const scene = createGt86Scene();
  const offset = poseOffset(scene, "elevado");
  const cap = markerById(scene, "tapa_llenado");
  assert.ok(cap !== null);
  const capWorld = [cap.position[0] + offset[0], cap.position[1] + offset[1], cap.position[2] + offset[2]];
  const fromAbove = [capWorld[0], capWorld[1] + 3, capWorld[2]];
  const fromBelow = [capWorld[0], capWorld[1] - 3, capWorld[2]];
  assert.equal(isOccluded(scene, fromAbove, capWorld, { offset, pose: "elevado", skipPartIds: ["capo", cap.partId] }), false, "desde arriba se ve");
  assert.equal(isOccluded(scene, fromBelow, capWorld, { offset, pose: "elevado", skipPartIds: ["capo", cap.partId] }), true, "desde abajo queda tapado");
  const zone = zoneById(scene, "bajos_lubricacion");
  assert.ok(zone !== null);
});
