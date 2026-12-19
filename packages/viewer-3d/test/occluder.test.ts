// packages/viewer-3d/test/occluder.test.ts
// Pruebas de la oclusión de hotspots por la carrocería (src/occluder.js), del retranqueo del
// rótulo en modo compacto (src/layout.js) y de la integración con el GLB real si está presente.

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildOccluder, hotspotOcclusion, occluderBlocks } from "../src/occluder.js";
import { layoutChips } from "../src/layout.js";
import { buildGlbModel, detachHood, parseGlb, pickGlbMesh, placeGlbModel } from "../src/glb.js";
import { createGt86Scene } from "../src/gt86-model.js";
import { sceneBounds } from "../src/scene.js";
import { gamePresetById, gamePresetCamera } from "../src/game-camera.js";
import { cameraEye, normalize3, sub3 } from "../src/math3d.js";
import { buildHotspots } from "../src/hotspots.js";
import { BAY_PART_POSITIONS } from "../src/bay.js";
import { GAME_CAMERA_PRESETS } from "../src/game-camera.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const PUBLIC_GLB = join(ROOT, "packages", "viewer-3d", "assets", "models", "mpgs", "toyota_gt86_3d_model_free.glb");
const PRIVATE_GLB = join(ROOT, "biblioteca-privada", "GT86", "modelos-3d", "mpgs-toyota-gt86-ccby", "toyota_gt86_3d_model_free.glb");
const REAL_GLB = existsSync(PUBLIC_GLB) ? PUBLIC_GLB : PRIVATE_GLB;

function panel(key: string, materialName: string, x = 0, hood = false, extra: any = {}) {
  const positions = new Float32Array([x, -1, -1, x, -1, 1, x, 1, 1, x, 1, -1]);
  const normals = new Float32Array([1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0]);
  const indices = new Uint16Array([0, 1, 2, 0, 2, 3]);
  return {
    key,
    positions,
    normals,
    indices,
    vertexCount: 4,
    triangleCount: 2,
    material: { name: materialName },
    aabb: { min: [x, -1, -1], max: [x, 1, 1] },
    hood,
    ...extra,
  };
}

function syntheticModel(meshes: any[]) {
  return { ok: true, bounds: { min: [-1.2, -1.2, -1.2], max: [1.2, 1.2, 1.2] }, meshes };
}

test("ocluidor: un panel opaco bloquea el segmento cámara→pieza; delante del panel no", () => {
  const model = syntheticModel([panel("wall", "body.001")]);
  const grid = buildOccluder(model);
  assert.ok(grid !== null, "rejilla construida");
  // Cámara en +x mirando a un punto tras el panel (x = -1): bloqueado.
  assert.equal(occluderBlocks(grid, [2, 0, 0], [-1, 0, 0]), true, "pared entre cámara y pieza");
  // Pieza delante del panel (entre la cámara y la pared): visible.
  assert.equal(occluderBlocks(grid, [2, 0, 0], [1, 0, 0]), false, "pieza delante del panel");
  // Cámara y pieza del mismo lado: visible; con la pared en medio: bloqueado.
  assert.equal(occluderBlocks(grid, [1, 0, 0], [0.5, 0, 0]), false);
  assert.equal(occluderBlocks(grid, [1, 0, 0], [-0.5, 0, 0]), true);
  // Segmento que pasa por fuera del panel (y = 2): visible.
  assert.equal(occluderBlocks(grid, [2, 2, 0], [-1, 2, 0]), false);
  // Determinista: dos construcciones dan la misma respuesta y la rejilla no cambia.
  const grid2 = buildOccluder(model);
  assert.equal(occluderBlocks(grid2, [2, 0, 0], [-1, 0, 0]), occluderBlocks(grid, [2, 0, 0], [-1, 0, 0]));
  assert.equal(occluderBlocks(null, [2, 0, 0], [-1, 0, 0]), false);
});

test("ocluidor: ignora el capó practicable y los cristales/pilotos translúcidos; sin mallas opacas no hay rejilla", () => {
  assert.equal(buildOccluder(syntheticModel([panel("hood", "body.001", 0, true)])), null, "el capó no ocluye");
  assert.equal(buildOccluder(syntheticModel([panel("glass", "Glass.002")])), null, "el cristal no ocluye");
  assert.equal(buildOccluder(syntheticModel([panel("lamp", "r_glass.001")])), null, "el piloto translúcido no ocluye");
  const both = buildOccluder(syntheticModel([panel("hood", "body.001", 0, true), panel("wall", "body.001", 0.5)]));
  assert.ok(both !== null);
  // Un punto tras la pared sigue bloqueado aunque haya un capó (excluido) delante.
  assert.equal(occluderBlocks(both, [2, 0, 0], [-1, 0, 0]), true);
  assert.equal(buildOccluder(null), null);
});

test("layout: en modo compacto el rótulo se coloca encima del anillo y centrado (no tapa la herramienta)", () => {
  const placed = layoutChips([{ id: "union_filtro", x: 600, y: 400 }], { width: 1280, height: 720 }, { chipWidth: 150, chipHeight: 24, offsetX: -75, offsetY: -50 });
  assert.equal(placed.length, 1);
  assert.equal(placed[0].chipX, 525, "centrado sobre el anillo");
  assert.equal(placed[0].chipY, 350, "26 px por encima del anillo");
  assert.ok(placed[0].chipY + placed[0].chipH <= 400 - 14, "el rótulo no llega a solapar el aro del hotspot");
  // En la vista clásica (sin desplazamiento vertical) sigue al lado del marcador.
  const classic = layoutChips([{ id: "a", x: 600, y: 400 }], { width: 1280, height: 720 }, { chipWidth: 150, chipHeight: 24 });
  assert.equal(classic[0].chipX, 616);
  assert.equal(classic[0].chipY, 388);
});

test("ocluidor con el GLB real: el hotspot de la unión se ve desde el encuadre Motor y se oculta desde detrás del coche", { skip: existsSync(REAL_GLB) ? false : "el GLB fiel no está en este workspace" }, () => {
  const glb = parseGlb(readFileSync(REAL_GLB));
  const model: any = buildGlbModel(glb);
  const scene = createGt86Scene();
  const bounds = sceneBounds(scene);
  placeGlbModel(model, { length: bounds.max[0] - bounds.min[0], centerX: (bounds.min[0] + bounds.max[0]) / 2, centerZ: 0, groundY: 0 });
  detachHood(model);
  assert.ok(model.ok === true, "GLB cargado");
  // El ocluidor se construye sin tocar el modelo ni usar Math.random.
  const src = readFileSync(new URL("../src/occluder.js", import.meta.url), "utf8");
  assert.equal(/Math\.random|Date\.now|performance\.now/.test(src), false, "ocluidor determinista");
  const grid = buildOccluder(model);
  assert.ok(grid !== null);
  // Unión del filtro (aprox., GT-151): su ancla de BAY_PART_POSITIONS (frente del motor, lado
  // izquierdo); el ojo del preset Motor sin desplazamiento de HUD está delante-arriba a la derecha.
  const target = [1.22, 0.58, 0];
  const eye = cameraEye(gamePresetCamera(gamePresetById("juego_motor"), model.bounds, { margin: 1.12 }));
  const union = BAY_PART_POSITIONS.union_filtro;
  assert.equal(occluderBlocks(grid, eye, union, 0.06), false, "visible desde Motor: " + eye.map((v) => v.toFixed(2)).join(","));
  // Desde detrás y por debajo del coche (cámara al otro lado de la carrocería) queda oculto.
  assert.equal(occluderBlocks(grid, [-1.5, 0.5, 0], union, 0.06), true, "oculto desde atrás");
  // El mismo punto desde muy por encima del techo (sin línea de visión al vano) queda oculto.
  assert.equal(occluderBlocks(grid, [-1.0, 1.3, 1.6], union, 0.06), true, "oculto desde arriba-detrás");
});

test("hotspotOcclusion: el hotspot ACTIVO nunca se oculta por la carrocería (se atenúa); los demás sí", () => {
  const grid = buildOccluder(syntheticModel([panel("wall", "body.001")]));
  assert.ok(grid !== null);
  const eye = [2, 0, 0];
  const behind = [-1, 0, 0];
  const front = [1, 0, 0];
  // Pieza activa detrás de la pared: oculta por la rejilla pero NO se oculta; se marca atenuada.
  assert.deepEqual(hotspotOcclusion({ occluder: grid, eye, point: behind, active: true }), { shellOccluded: true, hidden: false });
  // Pieza no activa detrás de la pared: se oculta.
  assert.deepEqual(hotspotOcclusion({ occluder: grid, eye, point: behind, active: false }), { shellOccluded: true, hidden: true });
  // Pieza activa delante de la pared: visible y sin atenuar.
  assert.deepEqual(hotspotOcclusion({ occluder: grid, eye, point: front, active: true }), { shellOccluded: false, hidden: false });
  // Sin filtro de paso (enabled=false) nunca se pinta, aunque el ocluidor diga que está tapada.
  assert.deepEqual(hotspotOcclusion({ occluder: grid, eye, point: behind, active: true, enabled: false }), { shellOccluded: false, hidden: false });
  // Sin ocluidor (modelo técnico) no hay oclusión por carrocería.
  assert.deepEqual(hotspotOcclusion({ occluder: null, eye, point: behind, active: false }), { shellOccluded: false, hidden: false });
});

test("varilla de nivel (paso 22): el ancla nueva se ve desde Motor, General, Perfil y Motor en marcha; activa nunca se oculta", { skip: existsSync(REAL_GLB) ? false : "el GLB fiel no está en este workspace" }, () => {
  const glb = parseGlb(readFileSync(REAL_GLB));
  const model: any = buildGlbModel(glb);
  const scene = createGt86Scene();
  const bounds = sceneBounds(scene);
  placeGlbModel(model, { length: bounds.max[0] - bounds.min[0], centerX: (bounds.min[0] + bounds.max[0]) / 2, centerZ: 0, groundY: 0 });
  detachHood(model);
  const grid = buildOccluder(model);
  assert.ok(grid !== null);
  const hotspots = buildHotspots(scene);
  const varilla = hotspots.find((h) => h.id === "varilla_nivel");
  assert.ok(varilla !== undefined, "hotspot varilla_nivel");
  // El ancla apunta a la parte alta del aro (y = 0,88), no al centro detrás del cowl.
  assert.deepEqual(varilla!.position, BAY_PART_POSITIONS.varilla_nivel);
  assert.ok(varilla!.position[1] >= 0.87, "ancla en la parte alta del aro: " + varilla!.position[1]);
  const exactBlocked = (eye: number[], p: number[]): boolean => {
    const d = sub3(p, eye);
    const len = Math.hypot(d[0], d[1], d[2]);
    const hit = pickGlbMesh(model, { origin: eye, dir: normalize3(d) });
    return hit !== null && hit.t < len - 0.03;
  };
  for (const key of ["motor", "general", "perfil", "marcha"]) {
    const preset = GAME_CAMERA_PRESETS.find((p) => p.key === key)!;
    const eye = cameraEye(gamePresetCamera(preset, model.bounds, { margin: 1.12 }));
    assert.equal(occluderBlocks(grid, eye, varilla!.position, 0.06), false, "varilla visible (rejilla) desde " + key);
    assert.equal(exactBlocked(eye, varilla!.position), false, "varilla visible (rayo exacto) desde " + key);
    assert.deepEqual(hotspotOcclusion({ occluder: grid, eye, point: varilla!.position, active: true }), { shellOccluded: false, hidden: false }, "activa y despejada desde " + key);
  }
  // Desde abajo la varilla queda tapada por el coche, pero si es la pieza activa del paso nunca se oculta.
  const bajos = GAME_CAMERA_PRESETS.find((p) => p.key === "bajos")!;
  const eyeBajos = cameraEye(gamePresetCamera(bajos, model.bounds, { margin: 1.12 }));
  assert.equal(hotspotOcclusion({ occluder: grid, eye: eyeBajos, point: varilla!.position, active: true }).hidden, false, "activa nunca se oculta");
  // Todas las piezas del vano: activas nunca se ocultan en ninguno de los 5 presets (p. ej. unión en General).
  for (const preset of GAME_CAMERA_PRESETS) {
    const eye = cameraEye(gamePresetCamera(preset, model.bounds, { margin: 1.12 }));
    for (const id of ["tapa_llenado", "varilla_nivel", "filtro_aceite", "union_filtro", "tapon_vaciado", "carter", "motor"]) {
      const point = BAY_PART_POSITIONS[id];
      const occ = hotspotOcclusion({ occluder: grid, eye, point, active: true });
      assert.equal(occ.hidden, false, id + " activo nunca se oculta en " + preset.key);
    }
  }
});

test("viewer y CSS: el hotspot activo se decide con hotspotOcclusion y se atenúa con borde discontinuo", () => {
  const viewerSrc = readFileSync(new URL("../src/viewer.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../src/viewer-3d.css", import.meta.url), "utf8");
  assert.match(viewerSrc, /hotspotOcclusion\(\{ occluder: state\.occluder, eye: eyeLocal, point: \[p\[0\], p\[1\], p\[2\]\], active: st === "active" \}\)/, "el visor decide la oclusión con la regla pura y el estado activo");
  assert.match(viewerSrc, /gtv3d-shell-occluded/, "el visor marca el hotspot activo atenuado");
  assert.match(viewerSrc, /detrás de la carrocería: se muestra atenuado porque es la pieza del paso/, "texto accesible del activo atenuado");
  assert.match(css, /\.gtv3d-hotspot\.gtv3d-shell-occluded\s*\{[^}]*opacity:[^}]*border-style:\s*dashed/, "estilo atenuado con borde discontinuo (no solo color)");
});
