// packages/viewer-3d/test/glb.test.ts
// Pruebas del cargador GLB propio (src/glb.js): cabecera y chunks, accesores con y sin byteStride,
// índices de 8/16/32 bits, jerarquía de nodos, primitivas no admitidas, colocación y picking.
// El modelo fiel real solo se comprueba si está presente en la ruta pública del visor o en la biblioteca privada del workspace.

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildGlbModel, parseGlb, pickGlbMesh, placeGlbModel } from "../src/glb.js";
import { buildGlb, concat, floats, simpleGlb } from "./glb-fixture.ts";
import { resolveModelPath, resolveRequestPath } from "../tools/serve.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const WORKSPACE = resolve(ROOT, "..", "..");
const PUBLIC_GLB = join(ROOT, "assets", "models", "mpgs", "toyota_gt86_3d_model_free.glb");
const PRIVATE_GLB = join(WORKSPACE, "biblioteca-privada", "GT86", "modelos-3d", "mpgs-toyota-gt86-ccby", "toyota_gt86_3d_model_free.glb");
const REAL_GLB = existsSync(PUBLIC_GLB) ? PUBLIC_GLB : PRIVATE_GLB;

test("parseGlb lee la cabecera y los chunks JSON y BIN de un GLB sintético", () => {
  const glb = parseGlb(simpleGlb());
  assert.equal(glb.ok, true, glb.error ?? "");
  assert.equal(glb.error, null);
  assert.equal(glb.warnings.length, 0);
  assert.equal((glb.json as any).asset.version, "2.0");
  assert.ok(glb.bin instanceof Uint8Array);
  assert.equal(glb.bin.length, 48 + 48 + 12, "posiciones + normales + índices de 16 bits");
  // El mismo fichero completo pasado como ArrayBuffer.
  const bytes = simpleGlb();
  const asBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  assert.equal(parseGlb(asBuffer).ok, true);
});

test("parseGlb rechaza lo que no es un GLB válido y nunca lanza", () => {
  const good = simpleGlb();
  assert.equal(parseGlb(null).ok, false);
  assert.equal(parseGlb("no es un binario" as unknown as Uint8Array).ok, false);
  assert.equal(parseGlb(new Uint8Array(4)).ok, false);

  const badMagic = good.slice();
  new DataView(badMagic.buffer).setUint32(0, 0x12345678, true);
  assert.match(parseGlb(badMagic).error ?? "", /firma/);

  const badVersion = good.slice();
  new DataView(badVersion.buffer).setUint32(4, 3, true);
  assert.match(parseGlb(badVersion).error ?? "", /versión/);

  const tooLong = good.slice();
  new DataView(tooLong.buffer).setUint32(8, good.length + 100, true);
  assert.match(parseGlb(tooLong).error ?? "", /longitud declarada/);

  const noJson = new Uint8Array(12);
  const view = new DataView(noJson.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, 12, true);
  assert.match(parseGlb(noJson).error ?? "", /falta el chunk JSON/);

  const broken = buildGlb({ asset: { version: "2.0" } }, null);
  broken[21] = 0x00; // un byte nulo dentro del chunk JSON lo deja de ser JSON válido
  const brokenResult = parseGlb(broken);
  assert.equal(brokenResult.ok, false);
  assert.match(brokenResult.error ?? "", /JSON/);
});

test("buildGlbModel convierte una malla con índices y normales", () => {
  const model = buildGlbModel(parseGlb(simpleGlb()));
  assert.equal(model.ok, true, model.error ?? "");
  assert.equal(model.meshes.length, 1);
  assert.equal(model.triangleCount, 2);
  assert.equal(model.vertexCount, 4);
  assert.equal(model.warnings.length, 0);
  const mesh = model.meshes[0];
  assert.equal(mesh.name, "pieza");
  assert.equal(mesh.material.name, "pintura");
  assert.deepEqual(mesh.material.baseColorFactor, [0.2, 0.4, 0.6, 1]);
  assert.equal(mesh.material.alphaMode, "OPAQUE");
  assert.deepEqual(Array.from(mesh.indices), [0, 1, 2, 0, 2, 3]);
  assert.deepEqual(model.bounds, { min: [0, 0, 0], max: [1, 1, 0] });
});

test("buildGlbModel aplica la transformación del nodo (traslación)", () => {
  const model = buildGlbModel(parseGlb(simpleGlb({ translation: [10, 0, 0] })));
  assert.equal(model.ok, true);
  assert.deepEqual(model.bounds, { min: [10, 0, 0], max: [11, 1, 0] });
});

test("buildGlbModel compone la jerarquía: matriz del padre y TRS del hijo", () => {
  const positions = floats([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const bin = concat([positions]);
  const json = {
    asset: { version: "2.0" },
    buffers: [{ byteLength: bin.length }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: positions.length }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: "VEC3" }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    // Padre: escala 2 en X; hijo: traslación (0, 5, 0) y rotación de 90° en Z.
    nodes: [
      { name: "padre", matrix: [2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], children: [1] },
      { name: "hijo", mesh: 0, translation: [0, 5, 0], rotation: [0, 0, Math.SQRT1_2, Math.SQRT1_2] },
    ],
    scenes: [{ nodes: [0] }],
    scene: 0,
  };
  const model = buildGlbModel(parseGlb(buildGlb(json, bin)));
  assert.equal(model.ok, true, model.error ?? "");
  assert.equal(model.meshes[0].name, "hijo");
  // El vértice (1,0,0) del hijo pasa a (0,1,0) con la rotación y a (0,6,0) con la traslación y la escala.
  const p = model.meshes[0].positions;
  assert.ok(Math.abs(p[3] - 0) < 1e-5 && Math.abs(p[4] - 6) < 1e-5 && Math.abs(p[5] - 0) < 1e-5, "vértice 1: " + Array.from(p.slice(3, 6)).join(","));
  // Sin normales en el fichero: se calculan por cara y la malla queda desindexada.
  assert.equal(model.meshes[0].vertexCount, 3);
  assert.deepEqual(Array.from(model.meshes[0].indices), [0, 1, 2]);
});

test("buildGlbModel admite accesores con byteStride e índices de 8 bits", () => {
  // Cada vértice ocupa 16 bytes: 3 floats de posición + 4 bytes de relleno.
  const stride = 16;
  const raw = new Uint8Array(stride * 3);
  const view = new DataView(raw.buffer);
  const coords = [0, 0, 0, 1, 0, 0, 0, 1, 0];
  coords.forEach((value, i) => view.setFloat32(Math.floor(i / 3) * stride + (i % 3) * 4, value, true));
  const indices = new Uint8Array([0, 1, 2]);
  const bin = concat([raw, indices]);
  const json = {
    asset: { version: "2.0" },
    buffers: [{ byteLength: bin.length }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: raw.length, byteStride: stride },
      { buffer: 0, byteOffset: raw.length, byteLength: indices.length },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: "VEC3" },
      { bufferView: 1, componentType: 5121, count: 3, type: "SCALAR" },
    ],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    nodes: [{ mesh: 0 }],
    scenes: [{ nodes: [0] }],
  };
  const model = buildGlbModel(parseGlb(buildGlb(json, bin)));
  assert.equal(model.ok, true, model.error ?? "");
  assert.deepEqual(Array.from(model.meshes[0].positions.slice(3, 6)), [1, 0, 0]);
  assert.equal(model.meshes[0].triangleCount, 1);
});

test("buildGlbModel omite las primitivas que no son TRIANGLES y lo avisa", () => {
  const model = buildGlbModel(parseGlb(simpleGlb({ mode: 1 })));
  assert.equal(model.ok, false);
  assert.match(model.error ?? "", /TRIANGLES/);
  assert.ok(model.warnings.some((w: string) => w.includes("modo 1")));
});

test("buildGlbModel avisa si el fichero declara animaciones o imágenes", () => {
  const glb = parseGlb(simpleGlb());
  (glb.json as any).animations = [{ channels: [] }];
  (glb.json as any).images = [{ uri: "x.png" }];
  const model = buildGlbModel(glb);
  assert.equal(model.ok, true);
  assert.ok(model.warnings.some((w: string) => w.includes("animaciones")));
  assert.ok(model.warnings.some((w: string) => w.includes("imágenes")));
});

test("placeGlbModel escala al largo indicado, centra y orienta al sistema del visor", () => {
  const positions = floats([0, 0, 0, 2, 0, 4, 0, 3, 0]);
  const normals = floats([0, 0, 1, 0, 0, 1, 0, 0, 1]);
  const bin = concat([positions, normals]);
  const json = {
    asset: { version: "2.0" },
    buffers: [{ byteLength: bin.length }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: positions.length },
      { buffer: 0, byteOffset: positions.length, byteLength: normals.length },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: "VEC3" },
      { bufferView: 1, componentType: 5126, count: 3, type: "VEC3" },
    ],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 } }] }],
    nodes: [{ mesh: 0 }],
    scenes: [{ nodes: [0] }],
  };
  const model = placeGlbModel(buildGlbModel(parseGlb(buildGlb(json, bin))), { length: 4.24, centerX: 0, centerZ: 0, groundY: 0 });
  const scale = 4.24 / 4;
  const p = model.meshes[0].positions;
  assert.ok(Math.abs(p[0] + 2 * scale) < 1e-5, "x del vértice 0");
  assert.ok(Math.abs(p[3] - 2 * scale) < 1e-5, "x del vértice 1");
  assert.ok(Math.abs(p[4]) < 1e-6 && Math.abs(p[7] - 3 * scale) < 1e-5, "alturas");
  assert.ok(Math.abs(model.bounds.max[0] - model.bounds.min[0] - 4.24) < 1e-4, "el largo en X es el indicado");
  assert.ok(Math.abs(model.bounds.min[1]) < 1e-6, "el punto más bajo queda en el suelo");
  // La normal (0,0,1) del fichero pasa a mirar hacia delante (+X del visor).
  const n = model.meshes[0].normals;
  assert.ok(Math.abs(n[0] - 1) < 1e-6 && Math.abs(n[1]) < 1e-6 && Math.abs(n[2]) < 1e-6, "normal rotada");
  assert.equal(model.placement.scale, scale);
});

test("pickGlbMesh devuelve la malla más cercana al rayo", () => {
  const model = buildGlbModel(parseGlb(simpleGlb()));
  const hit = pickGlbMesh(model, { origin: [0.5, 0.5, 5], dir: [0, 0, -1] });
  assert.ok(hit !== null);
  assert.equal(hit.mesh.name, "pieza");
  assert.ok(Math.abs(hit.t - 5) < 1e-4);
  assert.equal(pickGlbMesh(model, { origin: [5, 5, 5], dir: [0, 0, -1] }), null);
});

test("el servidor solo sirve el modelo fiel por su ruta, con extensión admitida", () => {
  assert.equal(resolveModelPath("/assets/models/mpgs/x.glb", () => true) !== null, true);
  assert.equal(resolveModelPath("/assets/models/mpgs/ATRIBUCION.md", () => true) !== null, true);
  assert.equal(resolveModelPath("/assets/models/mpgs/x.exe", () => true), null);
  assert.equal(resolveModelPath("/assets/models/mpgs/sub/x.glb", () => true), null);
  assert.equal(resolveModelPath("/assets/models/mpgs/../package.json", () => true), null);
  assert.equal(resolveModelPath("/assets/models/mpgs/x.glb", () => false), null);
  assert.equal(resolveModelPath("/demo/index.html", () => true), null);
  // Fuera de la ruta del modelo, el servidor sigue sin servir nada ajeno.
  assert.equal(resolveRequestPath("/package.json"), null);
  assert.equal(resolveRequestPath("/tools/serve.ts"), null);
});

test("el modelo fiel real se carga con el cargador propio", { skip: existsSync(REAL_GLB) ? false : "el GLB no está en este workspace" }, () => {
  const glb = parseGlb(readFileSync(REAL_GLB));
  assert.equal(glb.ok, true, glb.error ?? "");
  assert.equal(glb.warnings.length, 0);
  const model = buildGlbModel(glb);
  assert.equal(model.ok, true, model.error ?? "");
  assert.equal(model.meshes.length, 64);
  assert.equal(model.warnings.length, 0, "sin avisos: " + model.warnings.join(" | "));
  assert.ok(model.triangleCount > 1_000_000, "triángulos: " + String(model.triangleCount));
  assert.ok(model.vertexCount > 600_000, "vértices: " + String(model.vertexCount));
  assert.ok(model.materials.some((m: any) => m.alphaMode === "BLEND"), "el modelo trae materiales translúcidos");
  placeGlbModel(model, { length: 4.24, centerX: 0, centerZ: 0, groundY: 0 });
  const length = model.bounds.max[0] - model.bounds.min[0];
  assert.ok(Math.abs(length - 4.24) < 1e-3, "largo tras la colocación: " + String(length));
  assert.ok(Math.abs(model.bounds.min[1]) < 1e-6, "el punto más bajo queda en el suelo");
});
