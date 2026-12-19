// packages/viewer-3d/tools/preview.ts
// Render de referencia SIN navegador: rasteriza la escena procedural (y, con --fiel, el GLB real
// con el vano y el capó abierto) en PNG con un rasterizador propio (z-buffer y sombreado por
// píxel) que reproduce el modelo de luz del renderizador WebGL (src/renderer-webgl.js):
//  - modelo técnico: fórmula original (0.32 + 0.42·key + 0.30·head);
//  - taller, vano y modelo fiel: PBR (GGX + Fresnel + softboxes), tone mapping ACES + gamma,
//    detalle procedural, AO por vértice y mapa de sombras direccional con PCF 3x3.
// La fórmula PBR y las constantes de luz salen de src/light-rig.js (las mismas que usa el shader).
// Es una herramienta de desarrollo: no forma parte del visor ni de la demo.
// Uso: node packages/viewer-3d/tools/preview.ts [carpeta-de-salida] [--taller] [--juego] [--fiel] [--piezas]

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createGt86Scene } from "../src/gt86-model.js";
import { buildWorkshopEnvironment } from "../src/workshop.js";
import { BAY_DIPSTICK, BAY_FILLER, BAY_FILTER_AXIS, BAY_UNION, applyBayMotion, buildBay } from "../src/bay.js";
import { buildGlbModel, detachHood, parseGlb, placeGlbModel } from "../src/glb.js";
import { appearanceFor, DEFAULT_PAINT } from "../src/materials.js";
import { clearGameCamera, gameCameraLimitsFor, gamePresetByKey, gamePresetCamera } from "../src/game-camera.js";
import { sceneBounds } from "../src/scene.js";
import { DEG, cameraEye, cameraViewProj, cameraZoom, createCamera, cross3, dot3, normalize3, sub3, transformPoint4 } from "../src/math3d.js";
import {
  BAY_EMISSIVE_FILL,
  KEY_DIR,
  LIGHT_BAY,
  LIGHT_EXTERNAL,
  LIGHT_TECHNICAL,
  LIGHT_WORKSHOP,
  STUDIO_GROUND,
  STUDIO_SKY,
  WORKSHOP_GROUND,
  WORKSHOP_SKY,
  shadePbr,
} from "../src/light-rig.js";
import { shadowMatrixForBox } from "../src/renderer-webgl.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..", "..", "..");
// Ruta pública versionada del modelo fiel; si no está, se usa la biblioteca privada como respaldo.
const PUBLIC_GLB = join(ROOT, "packages", "viewer-3d", "assets", "models", "mpgs", "toyota_gt86_3d_model_free.glb");
const PRIVATE_GLB = join(ROOT, "biblioteca-privada", "GT86", "modelos-3d", "mpgs-toyota-gt86-ccby", "toyota_gt86_3d_model_free.glb");
const REAL_GLB = existsSync(PUBLIC_GLB) ? PUBLIC_GLB : PRIVATE_GLB;
let SS = 2; // supermuestreo (se baja a 1 para el GLB real, que tiene 1,15 M de triángulos)

type Light = { ambient: number; sky: number; key: number; fill: number; rim: number; head: number; spec: number; exposure: number; pbr: number };
const LIGHTS: Record<string, Light> = {
  tech: LIGHT_TECHNICAL as Light,
  env: LIGHT_WORKSHOP as Light,
  bay: LIGHT_BAY as Light,
  external: LIGHT_EXTERNAL as Light,
};
const KEY_NORMAL = normalize3([KEY_DIR[0], KEY_DIR[1], KEY_DIR[2]]);
const SHADOW_SIZE = 1024;
const SHADOW_BIAS = 0.0022;
const SHADOW_NORMAL_OFFSET = 0.003;

type View = { name: string; width: number; height: number; target: number[]; yaw: number; pitch: number; distance: number; pose?: string; ghost?: string[]; camera?: { target: number[]; yaw: number; pitch: number; distance: number } };

const VIEWS: View[] = [
  { name: "lateral", width: 1400, height: 620, target: [0, 0.55, 0], yaw: 0, pitch: 2 * DEG, distance: 7.2 },
  { name: "frontal-34", width: 1200, height: 720, target: [0.2, 0.5, 0], yaw: 58 * DEG, pitch: 12 * DEG, distance: 6.0 },
  { name: "trasera-34", width: 1200, height: 720, target: [-0.2, 0.5, 0], yaw: -122 * DEG, pitch: 14 * DEG, distance: 6.0 },
  { name: "cenital", width: 1200, height: 720, target: [0, 0.5, 0], yaw: 90 * DEG, pitch: 84 * DEG, distance: 6.6 },
  { name: "bajos", width: 1200, height: 720, target: [0.5, 0.45, 0], yaw: 35 * DEG, pitch: -38 * DEG, distance: 5.6, pose: "elevado" },
  { name: "vano-motor", width: 1200, height: 720, target: [1.3, 0.6, 0], yaw: 25 * DEG, pitch: 50 * DEG, distance: 3.2, pose: "elevado", ghost: ["capo"] },
  { name: "interior", width: 1200, height: 720, target: [-0.25, 0.75, 0], yaw: 55 * DEG, pitch: 40 * DEG, distance: 4.4, ghost: ["cristales", "parabrisas", "luneta", "techo", "puertas"] },
];

function png(width: number, height: number, rgb: Uint8Array): Buffer {
  const chunk = (type: string, data: Buffer): Buffer => {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(data.length, 0);
    head.write(type, 4, "ascii");
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])) >>> 0, 0);
    return Buffer.concat([head, data, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 3 + 1)] = 0;
    Buffer.from(rgb.buffer, rgb.byteOffset + y * width * 3, width * 3).copy(raw, y * (width * 3 + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

type DrawPart = {
  id: string;
  geometry: { positions: Float32Array; normals: Float32Array; indices?: Uint32Array | Uint16Array; colors?: Float32Array; mats?: Float32Array; ao?: Float32Array };
  color: number[];
  alpha?: number;
  metallic?: number;
  roughness?: number;
  surface?: number;
  emissive?: number[];
  tint?: number[];
  tintAmount?: number;
  cull?: boolean;
  light?: "tech" | "env" | "bay" | "external";
  bay?: boolean;
  motion?: { pivot: number[]; axis: number[]; angle: number; offset: number[] };
};

type DrawItem = { part: DrawPart; offset: number[]; bayLit?: boolean; rotate?: { pivot: number[]; angle: number } };

type ShadowMap = { size: number; depth: Float32Array; matrix: number[] };

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function rotatePoint(p: number[], mot: DrawItem["part"]["motion"]): number[] {
  if (mot === undefined || mot === null) return p;
  const angle = mot.angle ?? 0;
  const mv = Array.isArray(mot.offset) ? mot.offset : [0, 0, 0];
  let x = p[0];
  let y = p[1];
  let z = p[2];
  if (Math.abs(angle) > 1e-6) {
    const a = mot.axis;
    const pv = mot.pivot;
    const d0 = x - pv[0];
    const d1 = y - pv[1];
    const d2 = z - pv[2];
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const cr0 = a[1] * d2 - a[2] * d1;
    const cr1 = a[2] * d0 - a[0] * d2;
    const cr2 = a[0] * d1 - a[1] * d0;
    const dp = a[0] * d0 + a[1] * d1 + a[2] * d2;
    x = pv[0] + d0 * c + cr0 * s + a[0] * dp * (1 - c);
    y = pv[1] + d1 * c + cr1 * s + a[1] * dp * (1 - c);
    z = pv[2] + d2 * c + cr2 * s + a[2] * dp * (1 - c);
  }
  return [x + mv[0], y + mv[1], z + mv[2]];
}

function rotateNormal(n: number[], mot: DrawItem["part"]["motion"]): number[] {
  if (mot === undefined || mot === null) return n;
  const angle = mot.angle ?? 0;
  if (Math.abs(angle) <= 1e-6) return n;
  const a = mot.axis;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const cr = [a[1] * n[2] - a[2] * n[1], a[2] * n[0] - a[0] * n[2], a[0] * n[1] - a[1] * n[0]];
  const dp = a[0] * n[0] + a[1] * n[1] + a[2] * n[2];
  return [
    n[0] * c + cr[0] * s + a[0] * dp * (1 - c),
    n[1] * c + cr[1] * s + a[1] * dp * (1 - c),
    n[2] * c + cr[2] * s + a[2] * dp * (1 - c),
  ];
}

// --- Mapa de sombras por software (mismo encuadre ortográfico que el renderizador) ----------
function buildShadowMap(items: DrawItem[], skip: Set<string>): ShadowMap | null {
  const casters: DrawItem[] = [];
  for (const item of items) {
    const part = item.part;
    if (skip.has(part.id)) continue;
    if (part.light !== "bay" || (part.alpha ?? 1) < 0.999) continue;
    casters.push(item);
  }
  if (casters.length === 0) return null;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const item of casters) {
    const pos = item.part.geometry.positions;
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i] + item.offset[0];
      const y = pos[i + 1] + item.offset[1];
      const z = pos[i + 2] + item.offset[2];
      if (x < min[0]) min[0] = x;
      if (y < min[1]) min[1] = y;
      if (z < min[2]) min[2] = z;
      if (x > max[0]) max[0] = x;
      if (y > max[1]) max[1] = y;
      if (z > max[2]) max[2] = z;
    }
  }
  const matrix = shadowMatrixForBox({ min, max }, [KEY_NORMAL[0], KEY_NORMAL[1], KEY_NORMAL[2]]);
  const size = SHADOW_SIZE;
  const depth = new Float32Array(size * size);
  depth.fill(1);
  for (const item of casters) {
    const part = item.part;
    const pos = part.geometry.positions;
    const idx = part.geometry.indices;
    const mot = part.motion;
    const triCount = idx !== undefined ? idx.length / 3 : pos.length / 9;
    for (let t = 0; t < triCount; t++) {
      const screen: number[][] = [];
      for (let k = 0; k < 3; k++) {
        const vi = idx !== undefined ? idx[t * 3 + k] : t * 3 + k;
        const o = vi * 3;
        const w0 = rotatePoint([pos[o], pos[o + 1], pos[o + 2]], mot);
        const c = transformPoint4(matrix, [w0[0] + item.offset[0], w0[1] + item.offset[1], w0[2] + item.offset[2]]);
        if (c[3] <= 0.0001) {
          screen.length = 0;
          break;
        }
        screen.push([(c[0] / c[3] * 0.5 + 0.5) * size, (1 - (c[1] / c[3] * 0.5 + 0.5)) * size, c[2] / c[3] * 0.5 + 0.5]);
      }
      if (screen.length !== 3) continue;
      const [a, b, c] = screen;
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (Math.abs(area) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
      const x1 = Math.min(size - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
      const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
      const y1 = Math.min(size - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
      const inv = 1 / area;
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const px = x + 0.5;
          const py = y + 0.5;
          const w0 = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) * inv;
          const w1 = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) * inv;
          const w2 = 1 - w0 - w1;
          if (w0 < 0 || w1 < 0 || w2 < 0) continue;
          const z = w0 * a[2] + w1 * b[2] + w2 * c[2];
          const at = y * size + x;
          if (z < depth[at]) depth[at] = z;
        }
      }
    }
  }
  return { size, depth, matrix };
}

function shadowAt(map: ShadowMap, world: number[], ndl: number): number {
  const c = transformPoint4(map.matrix, world);
  if (c[3] <= 0.0001) return 1;
  const u = (c[0] / c[3]) * 0.5 + 0.5;
  const v = (c[1] / c[3]) * 0.5 + 0.5;
  const z = (c[2] / c[3]) * 0.5 + 0.5;
  if (u < 0.002 || u > 0.998 || v < 0.002 || v > 0.998 || z > 1) return 1;
  const bias = SHADOW_BIAS * (1 + 3 * (1 - ndl));
  const size = map.size;
  let sum = 0;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const su = u + i / size;
      const sv = v + j / size;
      const ix = Math.min(size - 1, Math.max(0, Math.floor(su * size)));
      const iy = Math.min(size - 1, Math.max(0, Math.floor((1 - sv) * size)));
      const d = map.depth[iy * size + ix];
      sum += z - bias <= d ? 1 : 0;
    }
  }
  return sum / 9;
}

// Sombreado del modelo técnico por píxel (fórmula original, sin tone mapping).
function shadeTechnical(part: DrawPart, n: number[], toEye: number[]): [number, number, number] {
  const light = LIGHTS.tech;
  const key = Math.max(dot3(n, KEY_NORMAL), 0);
  const fillDir = normalize3([-0.45, 0.3, -0.6]);
  const fill = Math.max(dot3(n, fillDir), 0);
  const head = Math.max(dot3(n, toEye), 0);
  const hemi = 0.5 + 0.5 * n[1];
  const total = light.ambient + light.sky * hemi + light.key * key + light.fill * fill + light.head * head;
  const tint = part.tint ?? [1, 1, 1];
  const amount = part.tintAmount ?? 0;
  const out: [number, number, number] = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    const c = part.color[k] + (tint[k] - part.color[k]) * amount;
    out[k] = clamp01(c * total * light.exposure + (part.emissive ?? [0, 0, 0])[k]);
  }
  return out;
}

// Rasteriza una lista de piezas por píxel (PBR o técnica) con z-buffer y sombras opcionales.
function rasterize(items: DrawItem[], view: View, skip: Set<string>, shadowMap: ShadowMap | null = null): Buffer {
  const W = view.width * SS;
  const H = view.height * SS;
  const color = new Uint8Array(W * H * 3);
  const depthBuf = new Float32Array(W * H).fill(Infinity);
  for (let p = 0; p < W * H; p++) {
    const y = Math.floor(p / W) / H;
    color[p * 3] = Math.round(14 + 10 * y);
    color[p * 3 + 1] = Math.round(19 + 12 * y);
    color[p * 3 + 2] = Math.round(26 + 16 * y);
  }
  const cam = view.camera !== undefined
    ? createCamera({ target: view.camera.target, yaw: view.camera.yaw, pitch: view.camera.pitch, distance: view.camera.distance })
    : createCamera({ target: view.target, yaw: view.yaw, pitch: view.pitch, distance: view.distance });
  const eye = cameraEye(cam);
  const vp = cameraViewProj(cam, W / H);
  // Ángulo por píxel (rad/px) para el filtro LOD del detalle procedural (mismo criterio que el renderer).
  const pixelAngle = (2 * Math.tan(cam.fovY / 2)) / H;
  let triangles = 0;
  const pbrOut: [number, number, number] = [0, 0, 0];
  for (const item of items) {
    const part = item.part;
    if (skip.has(part.id)) continue;
    if ((part.alpha ?? 1) < 0.999) continue; // translúcidos fuera de la vista previa
    const kind = part.light ?? "tech";
    const bayLit = item.bayLit === true && kind === "bay";
    const light = LIGHTS[kind];
    const sky = kind === "external" ? STUDIO_SKY : kind === "tech" ? [0, 0, 0] : WORKSHOP_SKY;
    const ground = kind === "external" ? STUDIO_GROUND : kind === "tech" ? [0, 0, 0] : WORKSHOP_GROUND;
    const g = part.geometry;
    const pos = g.positions;
    const nor = g.normals;
    const idx = g.indices;
    const gColors = g.colors;
    const gMats = g.mats;
    const gAo = g.ao;
    const rot = item.rotate;
    const cosA = rot !== undefined ? Math.cos(rot.angle) : 1;
    const sinA = rot !== undefined ? Math.sin(rot.angle) : 0;
    const pxr = rot !== undefined ? rot.pivot[0] : 0;
    const pyr = rot !== undefined ? rot.pivot[1] : 0;
    const mot = part.motion;
    const tint = part.tint ?? [1, 1, 1];
    const tintAmount = part.tintAmount ?? 0;
    const emissive = part.emissive ?? [0, 0, 0];
    const bayFill = bayLit ? BAY_EMISSIVE_FILL : [0, 0, 0];
    const useShadows = shadowMap !== null && kind === "bay" && bayLit;
    const triCount = idx !== undefined ? idx.length / 3 : pos.length / 9;
    for (let t = 0; t < triCount; t++) {
      const world: number[][] = [];
      const norms: number[][] = [];
      const clipW: number[] = [];
      const screen: number[][] = [];
      let ok = true;
      for (let k = 0; k < 3; k++) {
        const vi = idx !== undefined ? idx[t * 3 + k] : t * 3 + k;
        const o = vi * 3;
        let x = pos[o];
        let y = pos[o + 1];
        let nx0 = nor[o];
        let ny0 = nor[o + 1];
        if (rot !== undefined) {
          const dx = x - pxr;
          const dy = y - pyr;
          x = pxr + dx * cosA - dy * sinA;
          y = pyr + dx * sinA + dy * cosA;
          const rx = nx0 * cosA - ny0 * sinA;
          ny0 = nx0 * sinA + ny0 * cosA;
          nx0 = rx;
        }
        let p3: number[] = [x, y, pos[o + 2]];
        let n3: number[] = [nx0, ny0, nor[o + 2]];
        if (mot !== undefined && mot !== null) {
          p3 = rotatePoint(p3, mot);
          n3 = rotateNormal(n3, mot);
        }
        p3 = [p3[0] + item.offset[0], p3[1] + item.offset[1], p3[2] + item.offset[2]];
        const nl = Math.hypot(n3[0], n3[1], n3[2]) || 1;
        world.push(p3);
        norms.push([n3[0] / nl, n3[1] / nl, n3[2] / nl]);
        const clip = transformPoint4(vp, p3);
        if (clip[3] <= 0.05) {
          ok = false;
          break;
        }
        clipW.push(clip[3]);
        screen.push([(clip[0] / clip[3] * 0.5 + 0.5) * W, (1 - (clip[1] / clip[3] * 0.5 + 0.5)) * H, clip[2] / clip[3]]);
      }
      if (!ok) continue;
      const [a, b, c] = screen;
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (Math.abs(area) < 1e-9) continue;
      // Culling a una cara (paredes del taller) como el renderizador WebGL.
      if (part.cull === true) {
        const fn = cross3(sub3(world[1], world[0]), sub3(world[2], world[0]));
        const cen = [(world[0][0] + world[1][0] + world[2][0]) / 3, (world[0][1] + world[1][1] + world[2][1]) / 3, (world[0][2] + world[1][2] + world[2][2]) / 3];
        // Back-face culling correcto (como gl.cullFace(BACK)): se descarta la cara cuyo frente
        // mira en sentido contrario al ojo. Las paredes (normal hacia dentro) se ven desde dentro.
        const toEye = [eye[0] - cen[0], eye[1] - cen[1], eye[2] - cen[2]];
        if (dot3(fn, toEye) < 0) continue;
      }
      const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
      const x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
      const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
      const y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
      const inv = 1 / area;
      const iw0 = 1 / clipW[0];
      const iw1 = 1 / clipW[1];
      const iw2 = 1 / clipW[2];
      // Atributos constantes por triángulo para mallas sin atributos por vértice (GLB, técnico).
      const flatColor = part.color;
      const flatMetallic = part.metallic ?? 0;
      const flatRoughness = part.roughness ?? 0.85;
      const flatSurface = part.surface ?? 0;
      // Color y material por vértice (geometría procedural con materiales etiquetados).
      const vi0 = idx !== undefined ? idx[t * 3] : t * 3;
      const vi1 = idx !== undefined ? idx[t * 3 + 1] : t * 3 + 1;
      const vi2 = idx !== undefined ? idx[t * 3 + 2] : t * 3 + 2;
      const hasCol = gColors !== undefined;
      const hasMat = gMats !== undefined;
      let painted = 0;
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const px = x + 0.5;
          const py = y + 0.5;
          const w0 = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) * inv;
          const w1 = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) * inv;
          const w2 = 1 - w0 - w1;
          if (w0 < 0 || w1 < 0 || w2 < 0) continue;
          const z = w0 * a[2] + w1 * b[2] + w2 * c[2];
          const at = y * W + x;
          if (z >= depthBuf[at]) continue;
          depthBuf[at] = z;
          // Interpolación corregida por perspectiva.
          const q0 = w0 * iw0;
          const q1 = w1 * iw1;
          const q2 = w2 * iw2;
          const qs = 1 / (q0 + q1 + q2);
          const p0 = q0 * qs;
          const p1 = q1 * qs;
          const p2 = q2 * qs;
          const wx = p0 * world[0][0] + p1 * world[1][0] + p2 * world[2][0];
          const wy = p0 * world[0][1] + p1 * world[1][1] + p2 * world[2][1];
          const wz = p0 * world[0][2] + p1 * world[1][2] + p2 * world[2][2];
          let nx = p0 * norms[0][0] + p1 * norms[1][0] + p2 * norms[2][0];
          let ny = p0 * norms[0][1] + p1 * norms[1][1] + p2 * norms[2][1];
          let nz = p0 * norms[0][2] + p1 * norms[1][2] + p2 * norms[2][2];
          let nl = Math.hypot(nx, ny, nz) || 1;
          nx /= nl;
          ny /= nl;
          nz /= nl;
          let vx = eye[0] - wx;
          let vy = eye[1] - wy;
          let vz = eye[2] - wz;
          const vl = Math.hypot(vx, vy, vz) || 1;
          vx /= vl;
          vy /= vl;
          vz /= vl;
          // gl_FrontFacing: si la normal interpolada mira al revés que el ojo, se invierte.
          let facing = 1;
          if (nx * vx + ny * vy + nz * vz < 0) {
            nx = -nx;
            ny = -ny;
            nz = -nz;
            facing = -1;
          }
          void facing;
          if (kind === "tech") {
            const rgb = shadeTechnical(part, [nx, ny, nz], [vx, vy, vz]);
            color[at * 3] = Math.round(rgb[0] * 255);
            color[at * 3 + 1] = Math.round(rgb[1] * 255);
            color[at * 3 + 2] = Math.round(rgb[2] * 255);
            painted++;
            continue;
          }
          // Atributos de material del píxel.
          let ar: number;
          let ag: number;
          let ab: number;
          let metallic: number;
          let roughness: number;
          let surface: number;
          let ao: number;
          if (hasCol) {
            ar = p0 * gColors![vi0 * 3] + p1 * gColors![vi1 * 3] + p2 * gColors![vi2 * 3];
            ag = p0 * gColors![vi0 * 3 + 1] + p1 * gColors![vi1 * 3 + 1] + p2 * gColors![vi2 * 3 + 1];
            ab = p0 * gColors![vi0 * 3 + 2] + p1 * gColors![vi1 * 3 + 2] + p2 * gColors![vi2 * 3 + 2];
          } else {
            ar = flatColor[0];
            ag = flatColor[1];
            ab = flatColor[2];
          }
          if (hasMat) {
            metallic = p0 * gMats![vi0 * 4] + p1 * gMats![vi1 * 4] + p2 * gMats![vi2 * 4];
            roughness = p0 * gMats![vi0 * 4 + 1] + p1 * gMats![vi1 * 4 + 1] + p2 * gMats![vi2 * 4 + 1];
            surface = p0 * gMats![vi0 * 4 + 2] + p1 * gMats![vi1 * 4 + 2] + p2 * gMats![vi2 * 4 + 2];
            ao = p0 * gMats![vi0 * 4 + 3] + p1 * gMats![vi1 * 4 + 3] + p2 * gMats![vi2 * 4 + 3];
          } else {
            metallic = flatMetallic;
            roughness = flatRoughness;
            surface = flatSurface;
            ao = gAo !== undefined ? p0 * gAo[vi0] + p1 * gAo[vi1] + p2 * gAo[vi2] : 1;
          }
          // Tinte de la pieza (resaltado de la pieza activa / marcador).
          ar = ar + (tint[0] - ar) * tintAmount;
          ag = ag + (tint[1] - ag) * tintAmount;
          ab = ab + (tint[2] - ab) * tintAmount;
          // La paleta es display-referred: se pasa a albedo lineal (gamma 2.2) como el shader.
          ar = Math.pow(Math.max(ar, 0), 2.2);
          ag = Math.pow(Math.max(ag, 0), 2.2);
          ab = Math.pow(Math.max(ab, 0), 2.2);
          let shadow = 1;
          if (useShadows) {
            const ndl = Math.max(nx * KEY_NORMAL[0] + ny * KEY_NORMAL[1] + nz * KEY_NORMAL[2], 0);
            shadow = shadowAt(shadowMap!, [wx + nx * SHADOW_NORMAL_OFFSET, wy + ny * SHADOW_NORMAL_OFFSET, wz + nz * SHADOW_NORMAL_OFFSET], ndl);
          }
          shadePbr(
            {
              albedo: [ar, ag, ab],
              metallic,
              roughness,
              surface,
              n: [nx, ny, nz],
              v: [vx, vy, vz],
              world: [wx, wy, wz],
              ao,
              shadow,
              light,
              sky,
              ground,
              detail: true,
              pixelAngle,
              viewDistance: vl,
              emissive: [emissive[0] + bayFill[0], emissive[1] + bayFill[1], emissive[2] + bayFill[2]],
            },
            pbrOut,
          );
          color[at * 3] = Math.round(clamp01(pbrOut[0]) * 255);
          color[at * 3 + 1] = Math.round(clamp01(pbrOut[1]) * 255);
          color[at * 3 + 2] = Math.round(clamp01(pbrOut[2]) * 255);
          painted++;
        }
      }
      if (painted > 0) triangles++;
    }
  }
  const out = new Uint8Array(view.width * view.height * 3);
  for (let y = 0; y < view.height; y++) {
    for (let x = 0; x < view.width; x++) {
      for (let k = 0; k < 3; k++) {
        let sum = 0;
        for (let dy = 0; dy < SS; dy++) for (let dx = 0; dx < SS; dx++) sum += color[((y * SS + dy) * W + x * SS + dx) * 3 + k];
        out[(y * view.width + x) * 3 + k] = Math.round(sum / (SS * SS));
      }
    }
  }
  process.stdout.write(view.name + ": " + String(triangles) + " triángulos\n");
  return png(view.width, view.height, out);
}

function render(scene: any, view: View): Buffer {
  const pose = view.pose ?? "suelo";
  const offset = (scene.poses[pose] ?? [0, 0, 0]) as number[];
  const parts: DrawPart[] = scene.parts.filter((part: any) => part.pose === null || part.pose === undefined || part.pose === pose);
  return rasterize(parts.map((part) => ({ part, offset })), view, new Set(view.ghost ?? []));
}

// --- Vistas previas del modo juego (coche técnico + taller + vano + capó girado) -------------

const HOOD_PIVOT = [0.685, 0.87];
const HOOD_ANGLE = (55 * Math.PI) / 180;

// Piezas del modelo técnico que no deben salir en la vista de juego: el motor y las piezas de
// lubricación los pone el vano procedural (src/bay.js) y los soportes los pone la escena de taller.
const GAME_SKIP_IDS = new Set([
  "capo", "suelo", "tapa_llenado", "filtro_aceite", "union_filtro", "tapon_vaciado", "carter",
  "posicion_gato_delantera", "posicion_gato_trasera",
]);

function technicalPartsForGame(scene: any, pose: string): DrawPart[] {
  const out: DrawPart[] = [];
  for (const part of scene.parts as any[]) {
    if (GAME_SKIP_IDS.has(part.id) || part.id.startsWith("apoyo_") || part.id.startsWith("soporte_")) continue;
    if (part.zone === "hueco_motor") continue;
    if (part.pose !== null && part.pose !== undefined && part.pose !== pose) continue;
    out.push(part);
  }
  return out;
}

type GameViewCamera = { target: number[]; yaw: number; pitch: number; distance: number };
const GAME_VIEWS: Array<{ key: string; name: string; width: number; height: number; supported: boolean; hoodOpen: boolean; bay?: any; camera?: GameViewCamera; limitZoom?: boolean }> = [
  { key: "general", name: "juego-general", width: 1280, height: 720, supported: false, hoodOpen: false },
  // Frontal elevado y cercano del vano con el capó abierto (equivalente a la captura de usuario):
  // sirve para revisar z-fighting, piezas que atraviesan la carrocería y el aspecto del morro.
  { key: "motor", name: "juego-motor-frontal", width: 1280, height: 720, supported: true, hoodOpen: true, bay: { known: true, activePart: "tapa_llenado" }, camera: { target: [1.32, 0.56, 0.02], yaw: 50 * DEG, pitch: 34 * DEG, distance: 1.75 } },
  { key: "motor", name: "juego-motor", width: 1280, height: 720, supported: true, hoodOpen: true, bay: { known: true, activePart: "tapa_llenado" } },
  // Zoom máximo real del preset Motor (rueda hasta el tope de los límites del modo juego): la cámara
  // no entra en el capó abierto ni en la carrocería. Mismo caso que el paso 9 (llave de mano).
  { key: "motor", name: "juego-motor-zoom-max", width: 1280, height: 720, supported: true, hoodOpen: true, bay: { known: true, activePart: "union_filtro", filterRemoved: true, tool: { kind: "llave", part: "union_filtro" } }, limitZoom: true },
  // Zoom máximo real del preset General (coche entero encuadrado por caja envolvente).
  { key: "general", name: "juego-general-zoom-max", width: 1280, height: 720, supported: false, hoodOpen: false, limitZoom: true },
  // Vista trasera/techo con el vano dibujado (capó abierto): comprueba que no hay piezas del vano
  // asomando por la carrocería y sirve de referencia para la ocultación de hotspots ocluidos.
  { key: "motor", name: "juego-trasera-techo", width: 1280, height: 720, supported: false, hoodOpen: true, bay: { known: true, activePart: "tapa_llenado" }, camera: { target: [0.25, 0.72, 0], yaw: -130 * DEG, pitch: 52 * DEG, distance: 3.4 } },
  // Pasos 22 (comprobar nivel: varilla extraída) y 11 (apretar la unión) en sus cámaras Motor y
  // General: la varilla y la unión deben quedar a la vista (el ancla de la varilla está en la parte
  // alta del aro, por encima del cowl, y el hotspot activo nunca se oculta por la carrocería).
  { key: "motor", name: "juego-paso22-varilla-motor", width: 1280, height: 720, supported: false, hoodOpen: true, bay: { known: true, dipstickPulled: true, activePart: "varilla_nivel" } },
  { key: "general", name: "juego-paso22-varilla-general", width: 1280, height: 720, supported: false, hoodOpen: true, bay: { known: true, dipstickPulled: true, activePart: "varilla_nivel" } },
  { key: "motor", name: "juego-paso11-union-motor", width: 1280, height: 720, supported: true, hoodOpen: true, bay: { known: true, activePart: "union_filtro", filterRemoved: true, tool: { kind: "llave_dinamometrica", part: "union_filtro" } } },
  { key: "general", name: "juego-paso11-union-general", width: 1280, height: 720, supported: true, hoodOpen: true, bay: { known: true, activePart: "union_filtro", filterRemoved: true, tool: { kind: "llave_dinamometrica", part: "union_filtro" } } },
  // Paso 9 con el encuadre real (Motor, 1280×720): filtro extraído y llave de mano sobre la unión.
  { key: "motor", name: "juego-motor-paso9", width: 1280, height: 720, supported: true, hoodOpen: true, bay: { known: true, activePart: "union_filtro", filterRemoved: true, tool: { kind: "llave", part: "union_filtro" } } },
  { key: "bajos", name: "juego-bajos", width: 1280, height: 720, supported: true, hoodOpen: false, bay: { known: true, activePart: "tapon_vaciado", plugInstalled: true, gasketNew: true, plugTightened: true, tool: { kind: "llave_dinamometrica", part: "tapon_vaciado" } } },
  { key: "perfil", name: "juego-perfil", width: 1280, height: 720, supported: false, hoodOpen: false },
  { key: "marcha", name: "juego-marcha", width: 1280, height: 720, supported: false, hoodOpen: false, bay: { known: true, engineRunning: true, activePart: "carter" } },
  // Consumibles, residuos y orden del taller (GT-133 visual): garrafa, caja del filtro, bandeja de
  // junta y trapo en el suelo del puesto, fuera de la carrocería.
  { key: "motor", name: "juego-consumibles", width: 1280, height: 720, supported: false, hoodOpen: true, bay: { known: true, activePart: "tapa_llenado", oilBottle: true, filterBox: true, gasketTray: true, rag: true } },
];

// Cámara de un preset de juego tal como la usa el visor (gamePresetCamera + elevación del coche).
function gamePreviewCamera(key: string, bounds: any, lift: number, override?: GameViewCamera, limitZoom = false, hoodOpen = false): any {
  if (override !== undefined) {
    return { target: [override.target[0], override.target[1] + lift, override.target[2]], yaw: override.yaw, pitch: override.pitch, distance: override.distance };
  }
  const preset = gamePresetByKey(key);
  if (preset === null) return null;
  const camBase = gamePresetCamera(preset, bounds, { margin: 1.12 });
  const base = { ...camBase, target: [camBase.target[0], camBase.target[1] + lift, camBase.target[2]] };
  if (!limitZoom) return base;
  // Zoom máximo tal como lo deja el visor: rueda hacia dentro (×0,6 repetido) con los límites del
  // preset y el despeje de ojo de clearGameCamera (mismo camino que applyInput en src/viewer.js).
  const limits = gameCameraLimitsFor(preset, base);
  let cam = base;
  for (let i = 0; i < 24; i++) cam = cameraZoom(cam, 0.6, limits);
  return clearGameCamera(cam, limits, { lift, hoodOpen });
}

export function writeGamePreviews(outDir: string): string[] {
  mkdirSync(outDir, { recursive: true });
  const savedSS = SS;
  SS = 1;
  try {
    if (existsSync(REAL_GLB)) return writeGamePreviewsFaithful(outDir);
    return writeGamePreviewsTechnical(outDir);
  } finally {
    SS = savedSS;
  }
}

function writeGamePreviewsFaithful(outDir: string): string[] {
  const bytes = readFileSync(REAL_GLB);
  const model: any = buildGlbModel(parseGlb(bytes));
  const scene = createGt86Scene();
  const bounds = sceneBounds(scene);
  placeGlbModel(model, { length: bounds.max[0] - bounds.min[0], centerX: (bounds.min[0] + bounds.max[0]) / 2, centerZ: 0, groundY: 0 });
  detachHood(model);
  const written: string[] = [];
  const filtro = viewFilter();
  for (const def of GAME_VIEWS) {
    if (filtro !== null && !filtro.includes(def.name)) continue;
    const preset = gamePresetByKey(def.key);
    if (preset === null) continue;
    const env = buildWorkshopEnvironment({ supported: def.supported, tools: PREVIEW_TOOLS });
    const lift = env.liftY;
    const camera = gamePreviewCamera(def.key, model.bounds, lift, def.camera, def.limitZoom === true, def.hoodOpen);
    const eye = cameraEye(camera);
    const below = eye[1] <= 0.03;
    const items: DrawItem[] = [];
    for (const part of env.parts as any[]) {
      if (below && part.hideBelowGround === true) continue;
      items.push({ part: { ...part, light: "env" }, offset: [0, 0, 0] });
    }
    for (const mesh of model.meshes as any[]) {
      const look = appearanceFor(mesh.material, { paint: DEFAULT_PAINT });
      if (look.transparent) continue;
      if (mesh.hood === true) {
        if (def.hoodOpen) items.push({ part: rotateMesh(mesh, model.hood.pivot, HOOD_ANGLE), offset: [0, lift, 0] });
        else {
          items.push({
            part: { id: mesh.key, geometry: { positions: mesh.positions, normals: mesh.normals, indices: mesh.indices }, color: look.color, alpha: 1, metallic: look.metallic, roughness: look.roughness, emissive: look.emissive, light: "external" },
            offset: [0, lift, 0],
          });
        }
        continue;
      }
      items.push({
        part: { id: mesh.key, geometry: { positions: mesh.positions, normals: mesh.normals, indices: mesh.indices }, color: look.color, alpha: 1, metallic: look.metallic, roughness: look.roughness, emissive: look.emissive, light: "external" },
        offset: [0, lift, 0],
      });
    }
    if (def.bay !== undefined && (def.hoodOpen || below)) {
      const bay = buildBay({ ...def.bay, lifted: def.supported, liftY: lift });
      for (const part of bay.parts as any[]) {
        if (below && part.hideBelowGround === true) continue;
        items.push({ part: { ...part, light: "bay" }, offset: [0, 0, 0], bayLit: def.hoodOpen || below });
      }
    }
    const view: View = { name: def.name, width: def.width, height: def.height, target: camera.target, yaw: camera.yaw, pitch: camera.pitch, distance: camera.distance, camera };
    const shadowMap = buildShadowMap(items, new Set());
    writeFileSync(join(outDir, def.name + ".png"), rasterize(items, view, new Set(), shadowMap));
    written.push(join(outDir, def.name + ".png"));
  }
  return written;
}

function writeGamePreviewsTechnical(outDir: string): string[] {
  const scene = createGt86Scene();
  const bounds = sceneBounds(scene);
  const written: string[] = [];
  for (const def of GAME_VIEWS) {
    const preset = gamePresetByKey(def.key);
    if (preset === null) continue;
    const env = buildWorkshopEnvironment({ supported: def.supported, tools: PREVIEW_TOOLS });
    const lift = env.liftY;
    const camera = gamePreviewCamera(def.key, bounds, lift, def.camera, def.limitZoom === true, def.hoodOpen);
    const eye = cameraEye(camera);
    const below = eye[1] <= 0.03;
    const items: DrawItem[] = [];
    for (const part of env.parts as any[]) {
      if (below && part.hideBelowGround === true) continue;
      items.push({ part: { ...part, light: "env" }, offset: [0, 0, 0] });
    }
    for (const part of technicalPartsForGame(scene, "suelo")) {
      items.push({ part: { ...part, light: "tech" }, offset: [0, lift, 0] });
    }
    const capo = (scene.parts as any[]).find((p) => p.id === "capo");
    if (capo !== undefined) {
      items.push(def.hoodOpen
        ? { part: { ...capo, light: "tech" }, offset: [0, lift, 0], rotate: { pivot: HOOD_PIVOT, angle: HOOD_ANGLE } }
        : { part: { ...capo, light: "tech" }, offset: [0, lift, 0] });
    }
    if (def.bay !== undefined && (def.hoodOpen || below)) {
      const bay = buildBay({ ...def.bay, lifted: def.supported, liftY: lift });
      for (const part of bay.parts as any[]) {
        if (below && part.hideBelowGround === true) continue;
        items.push({ part: { ...part, light: "bay" }, offset: [0, 0, 0], bayLit: def.hoodOpen || below });
      }
    }
    const view: View = { name: def.name, width: def.width, height: def.height, target: camera.target, yaw: camera.yaw, pitch: camera.pitch, distance: camera.distance, camera };
    const shadowMap = buildShadowMap(items, new Set());
    writeFileSync(join(outDir, def.name + ".png"), rasterize(items, view, new Set(), shadowMap));
    written.push(join(outDir, def.name + ".png"));
  }
  return written;
}

// --- Vistas previas con el GLB real (capó practicable + vano) -------------------------------

function rotateMesh(mesh: any, pivot: number[], angle: number): DrawPart {
  const n = mesh.positions.length;
  const positions = new Float32Array(n);
  const normals = new Float32Array(n);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  for (let i = 0; i < n; i += 3) {
    const dx = mesh.positions[i] - pivot[0];
    const dy = mesh.positions[i + 1] - pivot[1];
    positions[i] = pivot[0] + dx * c - dy * s;
    positions[i + 1] = pivot[1] + dx * s + dy * c;
    positions[i + 2] = mesh.positions[i + 2];
    normals[i] = mesh.normals[i] * c - mesh.normals[i + 1] * s;
    normals[i + 1] = mesh.normals[i] * s + mesh.normals[i + 1] * c;
    normals[i + 2] = mesh.normals[i + 2];
  }
  const look = appearanceFor(mesh.material, { paint: DEFAULT_PAINT });
  return { id: mesh.key, geometry: { positions, normals, indices: mesh.indices }, color: look.color, metallic: look.metallic, roughness: look.roughness, emissive: look.emissive, light: "external" };
}

export function writeFaithfulPreviews(outDir: string): string[] {
  if (!existsSync(REAL_GLB)) {
    process.stdout.write("GLB fiel no encontrado: " + REAL_GLB + " (se omite --fiel)\n");
    return [];
  }
  const bytes = readFileSync(REAL_GLB);
  const glb = parseGlb(bytes);
  const model: any = buildGlbModel(glb);
  const scene = createGt86Scene();
  const bounds = sceneBounds(scene);
  placeGlbModel(model, { length: bounds.max[0] - bounds.min[0], centerX: (bounds.min[0] + bounds.max[0]) / 2, centerZ: 0, groundY: 0 });
  detachHood(model);
  mkdirSync(outDir, { recursive: true });
  const written: string[] = [];
  const savedSS = SS;
  SS = 1;
  try {
    const views: Array<{ key: string; name: string; supported: boolean; hoodOpen: boolean; bay?: any }> = [
      { key: "motor", name: "fiel-motor", supported: true, hoodOpen: true, bay: { known: true, activePart: "tapa_llenado" } },
      { key: "bajos", name: "fiel-bajos", supported: true, hoodOpen: false, bay: { known: true, activePart: "tapon_vaciado", trayOut: true, draining: true } },
      { key: "bajos", name: "fiel-inspeccion", supported: false, hoodOpen: false, bay: { known: true, activePart: "carter", engineRunning: true } },
      { key: "marcha", name: "fiel-marcha", supported: false, hoodOpen: false, bay: { known: true, engineRunning: true } },
      { key: "perfil", name: "fiel-perfil", supported: false, hoodOpen: false },
    ];
    const filtro = viewFilter();
    for (const def of views) {
      if (filtro !== null && !filtro.includes(def.name)) continue;
      const preset = gamePresetByKey(def.key);
      if (preset === null) continue;
      const env = buildWorkshopEnvironment({ supported: def.supported, tools: PREVIEW_TOOLS });
      const lift = env.liftY;
      const camera = gamePreviewCamera(def.key, model.bounds, lift, def.camera, def.limitZoom === true, def.hoodOpen);
      const eye = cameraEye(camera);
      const below = eye[1] <= 0.03;
      const items: DrawItem[] = [];
      for (const part of env.parts as any[]) {
        if (below && part.hideBelowGround === true) continue;
        items.push({ part: { ...part, light: "env" }, offset: [0, 0, 0] });
      }
      for (const mesh of model.meshes as any[]) {
        if (mesh.hood === true) {
          if (def.hoodOpen) items.push({ part: rotateMesh(mesh, model.hood.pivot, HOOD_ANGLE), offset: [0, lift, 0] });
          else {
            const look = appearanceFor(mesh.material, { paint: DEFAULT_PAINT });
            items.push({ part: { id: mesh.key, geometry: { positions: mesh.positions, normals: mesh.normals, indices: mesh.indices }, color: look.color, alpha: 1, metallic: look.metallic, roughness: look.roughness, emissive: look.emissive, light: "external" }, offset: [0, lift, 0] });
          }
          continue;
        }
        const look = appearanceFor(mesh.material, { paint: DEFAULT_PAINT });
        if (look.transparent) continue;
        items.push({
          part: { id: mesh.key, geometry: { positions: mesh.positions, normals: mesh.normals, indices: mesh.indices }, color: look.color, alpha: 1, metallic: look.metallic, roughness: look.roughness, emissive: look.emissive, light: "external" },
          offset: [0, lift, 0],
        });
      }
      if (def.bay !== undefined && (def.hoodOpen || below)) {
        const bay = buildBay({ ...def.bay, lifted: def.supported, liftY: lift });
        for (const part of bay.parts as any[]) {
          if (below && part.hideBelowGround === true) continue;
          items.push({ part: { ...part, light: "bay" }, offset: [0, 0, 0], bayLit: def.hoodOpen || below });
        }
      }
      const view: View = { name: def.name, width: 1024, height: 576, target: camera.target, yaw: camera.yaw, pitch: camera.pitch, distance: camera.distance, camera };
      const shadowMap = buildShadowMap(items, new Set());
      writeFileSync(join(outDir, def.name + ".png"), rasterize(items, view, new Set(), shadowMap));
      written.push(join(outDir, def.name + ".png"));
    }
  } finally {
    SS = savedSS;
  }
  return written;
}

// Herramientas de muestra SOLO para las previews (11 formas de presentación; no son datos del
// pack ni del plan): permiten revisar el carro con todas las formas y el resaltado activo.
const PREVIEW_TOOLS = [
  { id: "gato", label: "Gato de taller", kind: "gato" },
  { id: "soportes", label: "Soportes de gato", kind: "soportes" },
  { id: "calzos", label: "Calzos de rueda", kind: "calzos" },
  { id: "dinamometrica", label: "Llave dinamométrica", kind: "llave_dinamometrica" },
  { id: "especial", label: "Llave especial", kind: "llave_especial" },
  { id: "llave", label: "Llave de mano", kind: "llave" },
  { id: "bandeja", label: "Bandeja de recogida", kind: "bandeja" },
  { id: "embudo", label: "Embudo", kind: "embudo" },
  { id: "trapo", label: "Trapo", kind: "trapo" },
  { id: "guantes", label: "Guantes", kind: "guantes" },
  { id: "ropa", label: "Ropa protectora", kind: "ropa" },
];

// Vista previa de la escena de taller (GT-130/131/132): coche técnico + entorno procedural.
const WORKSHOP_VIEWS: Array<View & { supported: boolean; activeToolId?: string }> = [
  { name: "taller-suelo", width: 1400, height: 800, target: [0, 0.7, 0], yaw: 35 * DEG, pitch: 14 * DEG, distance: 8.2, supported: false },
  { name: "taller-elevado", width: 1400, height: 800, target: [0, 0.9, 0], yaw: 35 * DEG, pitch: 12 * DEG, distance: 8.2, supported: true },
  { name: "taller-lateral", width: 1400, height: 800, target: [0, 0.7, 0], yaw: 0, pitch: 6 * DEG, distance: 8.5, supported: true },
  { name: "taller-cenital", width: 1400, height: 800, target: [0, 0.6, 0], yaw: 90 * DEG, pitch: 62 * DEG, distance: 9.5, supported: true },
  // Primeros planos del entorno (GT-130/131/132, pasada de modelado del taller):
  { name: "taller-elevador-suelo", width: 1200, height: 800, target: [0.05, 0.85, 1.15], yaw: 34 * DEG, pitch: 8 * DEG, distance: 4.6, supported: false },
  { name: "taller-elevador-elevado", width: 1200, height: 800, target: [0.3, 1.0, 1.2], yaw: 36 * DEG, pitch: 8 * DEG, distance: 4.7, supported: true },
  { name: "taller-carro", width: 1100, height: 800, target: [-1.75, 0.72, 2.75], yaw: 26 * DEG, pitch: 24 * DEG, distance: 2.15, supported: true, activeToolId: "llave" },
  { name: "taller-bandeja-rejilla", width: 1100, height: 760, target: [1.2, 0.5, 2.25], yaw: 24 * DEG, pitch: 28 * DEG, distance: 2.9, supported: true },
  { name: "taller-gato", width: 1100, height: 760, target: [1.86, 0.38, 2.62], yaw: 42 * DEG, pitch: 22 * DEG, distance: 1.95, supported: true },
  { name: "taller-paredes", width: 1300, height: 800, target: [0.4, 1.75, -3.4], yaw: 16 * DEG, pitch: 7 * DEG, distance: 5.8, supported: false },
];

export function writeWorkshopPreviews(outDir: string): string[] {
  const scene = createGt86Scene();
  mkdirSync(outDir, { recursive: true });
  const written: string[] = [];
  const car: DrawPart[] = scene.parts.filter((part: any) => part.pose === null || part.pose === undefined || part.pose === "suelo");
  const filtro = viewFilter();
  const savedSS = SS;
  SS = 1;
  try {
    for (const view of WORKSHOP_VIEWS) {
      if (filtro !== null && !filtro.includes(view.name)) continue;
      const env = buildWorkshopEnvironment({ supported: view.supported, tools: PREVIEW_TOOLS, activeToolId: view.activeToolId ?? null });
      const file = join(outDir, view.name + ".png");
      const items = env.parts.map((part) => ({ part: { ...(part as DrawPart), light: "env" as const }, offset: [0, 0, 0] }))
        .concat(car.map((part) => ({ part, offset: [0, env.liftY, 0] })));
      writeFileSync(file, rasterize(items, view, new Set()));
      written.push(file);
    }
  } finally {
    SS = savedSS;
  }
  return written;
}

export function writePreviews(outDir: string): string[] {
  const scene = createGt86Scene();
  mkdirSync(outDir, { recursive: true });
  const written: string[] = [];
  for (const view of VIEWS) {
    const file = join(outDir, "gt86-" + view.name + ".png");
    writeFileSync(file, render(scene, view));
    written.push(file);
  }
  return written;
}

// Primeros planos de las piezas del vano y de las herramientas en mano (GT-136/GT-138) para
// revisar el modelado sin navegador. No sustituye a la verificación en navegador.
const PART_VIEWS: Array<{ name: string; state: any; target: number[]; yaw: number; pitch: number; distance: number; gestureT?: number }> = [
  { name: "pieza-tapon", state: { known: true, plugInstalled: true, gasketNew: true, plugTightened: true, activePart: "tapon_vaciado" }, target: [1.09, 0.1, 0], yaw: 205 * DEG, pitch: -28 * DEG, distance: 0.5 },
  { name: "pieza-tapon-llave", state: { known: true, plugInstalled: true, gasketNew: true, activePart: "tapon_vaciado", tool: { kind: "llave_dinamometrica", part: "tapon_vaciado" } }, target: [0.95, 0.09, 0], yaw: 52 * DEG, pitch: -18 * DEG, distance: 1.15 },
  { name: "pieza-tapon-llave-giro", state: { known: true, plugInstalled: true, gasketNew: true, activePart: "tapon_vaciado", use: { part: "tapon_vaciado", gesture: "girar", toolKind: "llave_dinamometrica", seq: 1 } }, target: [0.95, 0.09, 0], yaw: 52 * DEG, pitch: -18 * DEG, distance: 1.15, gestureT: 0.5 },
  { name: "pieza-filtro", state: { known: true, filterNew: true, filterTightened: true, activePart: "filtro_aceite" }, target: [1.58, BAY_FILTER_AXIS.y, BAY_FILTER_AXIS.z], yaw: 18 * DEG, pitch: 40 * DEG, distance: 0.72 },
  { name: "pieza-filtro-sst", state: { known: true, filterNew: true, activePart: "filtro_aceite", tool: { kind: "llave_especial", part: "filtro_aceite" } }, target: [1.64, 0.52, BAY_FILTER_AXIS.z], yaw: 18 * DEG, pitch: 42 * DEG, distance: 0.95 },
  { name: "pieza-union", state: { known: true, filterRemoved: true, activePart: "union_filtro" }, target: [1.54, BAY_UNION.y, BAY_UNION.z], yaw: 18 * DEG, pitch: 38 * DEG, distance: 0.55 },
  { name: "pieza-union-llave", state: { known: true, filterRemoved: true, activePart: "union_filtro", tool: { kind: "llave", part: "union_filtro" } }, target: [1.54, 0.52, BAY_UNION.z], yaw: 26 * DEG, pitch: 43 * DEG, distance: 1.35 },
  { name: "pieza-union-llave-dinamometrica", state: { known: true, filterRemoved: true, activePart: "union_filtro", tool: { kind: "llave_dinamometrica", part: "union_filtro" } }, target: [1.54, 0.6, BAY_UNION.z], yaw: 26 * DEG, pitch: 40 * DEG, distance: 1.05 },
  { name: "pieza-tapa", state: { known: true, activePart: "tapa_llenado" }, target: [BAY_FILLER.x, 0.74, BAY_FILLER.z], yaw: 30 * DEG, pitch: 34 * DEG, distance: 0.5 },
  { name: "pieza-tapa-abierta", state: { known: true, capRemoved: true, activePart: "tapa_llenado" }, target: [BAY_FILLER.x, 0.71, BAY_FILLER.z], yaw: 30 * DEG, pitch: 34 * DEG, distance: 0.5 },
  { name: "pieza-varilla", state: { known: true, dipstickPulled: true, activePart: "varilla_nivel" }, target: [BAY_DIPSTICK.x, 0.76, BAY_DIPSTICK.z], yaw: 24 * DEG, pitch: 28 * DEG, distance: 0.55 },
  { name: "pieza-carter", state: { known: true, plugInstalled: false, gasketNew: true, activePart: "carter" }, target: [1.16, 0.17, 0], yaw: 200 * DEG, pitch: -26 * DEG, distance: 0.95 },
  { name: "pieza-bandeja", state: { known: true, trayOut: true, oilDrained: true, activePart: "tapon_vaciado" }, target: [1.1, 0.06, 0], yaw: 210 * DEG, pitch: -26 * DEG, distance: 1.0 },
  { name: "pieza-embudo", state: { known: true, capRemoved: true, filling: true, activePart: "tapa_llenado" }, target: [BAY_FILLER.x, 0.8, BAY_FILLER.z], yaw: 30 * DEG, pitch: 30 * DEG, distance: 0.66 },
  { name: "pieza-motor", state: { known: true, activePart: "tapa_llenado" }, target: [1.2, 0.58, 0.02], yaw: 26 * DEG, pitch: 43 * DEG, distance: 2.5 },
  { name: "pieza-rag", state: { known: true, filterRemoved: true, unionRemoved: false, activePart: "union_filtro", use: { part: "union_filtro", gesture: "limpiar", toolKind: "trapo", seq: 1 } }, target: [1.56, 0.46, BAY_UNION.z], yaw: 18 * DEG, pitch: 38 * DEG, distance: 0.62, gestureT: 0.3 },
  // Primeros planos de materiales, detalle y luz (GT-141; encuadres actualizados a la disposición
  // de las fotos de la unidad en GT-151).
  { name: "pieza-bobinas", state: { known: true, activePart: "tapa_llenado" }, target: [1.1, 0.67, 0.39], yaw: 26 * DEG, pitch: 36 * DEG, distance: 0.56 },
  { name: "pieza-admision-mariposa", state: { known: true, activePart: "tapa_llenado" }, target: [1.27, 0.72, 0.04], yaw: 58 * DEG, pitch: 32 * DEG, distance: 0.85 },
  { name: "pieza-caja-aire", state: { known: true }, target: [1.5, 0.64, -0.44], yaw: 16 * DEG, pitch: 44 * DEG, distance: 1.05 },
  { name: "pieza-frontal-motor", state: { known: true, activePart: "filtro_aceite" }, target: [1.47, 0.55, -0.08], yaw: 58 * DEG, pitch: 50 * DEG, distance: 0.9 },
  { name: "pieza-torretas", state: { known: true }, target: [0.98, 0.68, 0.6], yaw: -22 * DEG, pitch: 40 * DEG, distance: 0.8 },
  { name: "pieza-llave-cromo", state: { known: true, filterRemoved: true, activePart: "union_filtro", tool: { kind: "llave", part: "union_filtro" } }, target: [1.53, 0.66, -0.2], yaw: 30 * DEG, pitch: 38 * DEG, distance: 0.9 },
  // Consumibles y residuos (GT-133 visual): piezas propias en el suelo, sin marcas ni cifras.
  { name: "pieza-consumibles", state: { known: true, oilBottle: true, filterBox: true, rag: true, activePart: "tapa_llenado" }, target: [1.35, 0.1, 1.05], yaw: 24 * DEG, pitch: 26 * DEG, distance: 1.15 },
  { name: "pieza-junta-bandeja", state: { known: true, gasketTray: true, trayOut: true, oilDrained: true }, target: [1.32, 0.05, 0.22], yaw: 24 * DEG, pitch: 32 * DEG, distance: 0.8 },
];

// Filtro opcional para iterar sin regenerar todas las vistas: --vista=pieza-motor,pieza-tapa
// (también vale para writePreviews/writeGamePreviews/writeFaithfulPreviews) y --ss=1|2.
function viewFilter(): string[] | null {
  const arg = process.argv.find((a) => a.startsWith("--vista="));
  if (arg === undefined) return null;
  return arg.slice("--vista=".length).split(",").filter((s) => s.length > 0);
}

export function writePartPreviews(outDir: string): string[] {
  mkdirSync(outDir, { recursive: true });
  const written: string[] = [];
  const savedSS = SS;
  const ssArg = process.argv.find((a) => a.startsWith("--ss="));
  SS = ssArg !== undefined ? Math.max(1, Math.min(2, Number(ssArg.slice(5)) || 2)) : 2;
  const filtro = viewFilter();
  try {
    for (const def of PART_VIEWS) {
      if (filtro !== null && !filtro.includes(def.name)) continue;
      const bay = buildBay(def.state);
      if (def.gestureT !== undefined && bay.state.use !== null) applyBayMotion(bay.parts, bay.state.use, def.gestureT);
      const items: DrawItem[] = (bay.parts as any[]).map((part) => ({
        part: { ...part, light: "bay" as const, motion: part.motion },
        offset: [0, 0, 0],
        bayLit: true,
      }));
      const view: View = { name: def.name, width: 900, height: 640, target: def.target, yaw: def.yaw, pitch: def.pitch, distance: def.distance };
      const skip = new Set<string>();
      const shadowMap = buildShadowMap(items, skip);
      writeFileSync(join(outDir, def.name + ".png"), rasterize(items, view, skip, shadowMap));
      written.push(join(outDir, def.name + ".png"));
    }
  } finally {
    SS = savedSS;
  }
  return written;
}

const invokedDirectly =
  typeof process !== "undefined" &&
  typeof process.argv[1] === "string" &&
  resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase();

if (invokedDirectly) {
  const outDir = resolve(process.argv[2] ?? join(HERE, "..", "preview-out"));
  const only = process.argv.find((a) => a.startsWith("--solo="));
  const onlyName = only === undefined ? null : only.slice("--solo=".length);
  if (onlyName === null || onlyName === "base") {
    for (const file of writePreviews(outDir)) process.stdout.write("PNG: " + file + "\n");
  }
  if (process.argv.includes("--taller")) {
    for (const file of writeWorkshopPreviews(outDir)) process.stdout.write("PNG: " + file + "\n");
  }
  if (process.argv.includes("--juego")) {
    for (const file of writeGamePreviews(outDir)) process.stdout.write("PNG: " + file + "\n");
  }
  if (process.argv.includes("--fiel")) {
    for (const file of writeFaithfulPreviews(outDir)) process.stdout.write("PNG: " + file + "\n");
  }
  if (process.argv.includes("--piezas")) {
    for (const file of writePartPreviews(outDir)) process.stdout.write("PNG: " + file + "\n");
  }
}
