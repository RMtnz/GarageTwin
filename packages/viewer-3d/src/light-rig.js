// packages/viewer-3d/src/light-rig.js
// Rig de iluminación y utilidades del modelo PBR de presentación (tercera pasada de realismo).
// Módulo puro y determinista, sin DOM ni WebGL: lo comparten el renderizador WebGL
// (src/renderer-webgl.js, que genera su GLSL a partir de estas constantes) y la herramienta de
// vistas previas (tools/preview.ts, que evalúa la misma fórmula en JS). Así el antes/después de
// las vistas previas es representativo de lo que pinta el navegador.
//
// No contiene reglas de dominio ni datos del vehículo: solo cómo se ilumina lo que se dibuja.

import { normalize3, cross3, dot3 } from "./math3d.js";

function norm(v) {
  return normalize3(v);
}

function fixed(v) {
  return Number(v).toFixed(6);
}

// Direcciones HACIA cada luz (mundo, Y arriba). La clave es cálida y viene de arriba-delante;
// el relleno es frío y lateral; el contraluz perfila el lado opuesto.
export const KEY_DIR = Object.freeze(norm([0.35, 0.8, 0.5]));
export const FILL_DIR = Object.freeze(norm([-0.45, 0.3, -0.6]));
export const RIM_DIR = Object.freeze(norm([-0.72, 0.3, 0.62]));
export const KEY_COLOR = Object.freeze([1.0, 0.94, 0.84]);
export const FILL_COLOR = Object.freeze([0.62, 0.76, 1.0]);
export const RIM_COLOR = Object.freeze([0.86, 0.93, 1.0]);

// Softboxes analíticos del entorno (sin texturas): rectángulos angulares que se reflejan en cromo,
// pintura y aluminio pulido. halfW/halfH en proyección gnomónica; soft = borde; intensity = brillo.
function softbox(dir, up, color, intensity, halfW, halfH, soft) {
  const d = norm(dir);
  const r = norm(cross3(up, d));
  const u = cross3(d, r);
  return Object.freeze({
    dir: Object.freeze(d),
    right: Object.freeze(r),
    up: Object.freeze(u),
    color: Object.freeze(color),
    intensity,
    halfW,
    halfH,
    soft,
  });
}

export const SOFTBOXES = Object.freeze([
  // Panel grande cenital (banco de luz: reflejo alargado y brillante en pintura y cromo).
  softbox([0.22, 0.92, 0.32], [-0.3, 0.2, 0.93], [1.0, 0.97, 0.92], 10.5, 0.62, 0.3, 0.1),
  // Tira lateral fría.
  softbox([0.92, 0.3, -0.25], [0, 1, 0], [0.78, 0.88, 1.0], 5.0, 0.14, 0.66, 0.08),
  // Panel cálido del otro lado.
  softbox([-0.58, 0.42, 0.7], [0, 1, 0], [1.0, 0.88, 0.74], 3.2, 0.22, 0.4, 0.12),
]);

// Presets de luz (lineales). tech: modelo técnico, fórmula original sin tocar. El resto usa PBR
// con tone mapping fílmico y gamma. Valores de PRESENTACIÓN, no son una medida real.
export const LIGHT_TECHNICAL = Object.freeze({
  ambient: 0.32, sky: 0, key: 0.42, fill: 0, rim: 0, head: 0.3, spec: 0, exposure: 1, pbr: 0,
});
export const LIGHT_EXTERNAL = Object.freeze({
  ambient: 0.1, sky: 0.36, key: 2.9, fill: 0.3, rim: 0.5, head: 0.1, spec: 0.95, exposure: 0.95, pbr: 1,
});
export const LIGHT_WORKSHOP = Object.freeze({
  ambient: 0.1, sky: 0.34, key: 2.7, fill: 0.32, rim: 0.42, head: 0.08, spec: 0.9, exposure: 0.95, pbr: 1,
});
// Luz extra de taller para el vano con el capó abierto: más relleno y luz de cámara para que la
// cavidad se lea desde arriba-delante sin superficies negras sobre negro.
export const LIGHT_BAY = Object.freeze({
  ambient: 0.1, sky: 0.34, key: 3.1, fill: 0.38, rim: 0.5, head: 0.15, spec: 0.9, exposure: 0.95, pbr: 1,
});

export const BAY_EMISSIVE_FILL = Object.freeze([0.03, 0.032, 0.036]);
export const WORKSHOP_SKY = Object.freeze([0.55, 0.6, 0.68]);
export const WORKSHOP_GROUND = Object.freeze([0.2, 0.21, 0.23]);
export const STUDIO_SKY = Object.freeze([0.62, 0.68, 0.78]);
export const STUDIO_GROUND = Object.freeze([0.1, 0.11, 0.13]);

// Detalle superficial procedural (determinista, sin texturas): por tipo de superficie.
//  freq: frecuencia del grano (1/m); bump: fuerza de la micro-perturbación de normal;
//  roughVar: variación de rugosidad; albedoVar: variación de albedo; dust: polvo en recovecos.
export const SURFACES = Object.freeze({
  smooth: 0,
  castAlu: 1,
  plastic: 2,
  rubber: 3,
  brushed: 4,
  painted: 5,
  polished: 6,
  brillo: 7,
});
export const SURFACE_DETAIL = Object.freeze({
  0: Object.freeze({ freq: 0, bump: 0, roughVar: 0, albedoVar: 0, dust: 0 }),
  1: Object.freeze({ freq: 420, bump: 0.03, roughVar: 0.055, albedoVar: 0.03, dust: 0.32 }),
  2: Object.freeze({ freq: 700, bump: 0.04, roughVar: 0.045, albedoVar: 0.03, dust: 0.28 }),
  3: Object.freeze({ freq: 300, bump: 0.055, roughVar: 0.035, albedoVar: 0.03, dust: 0.24 }),
  4: Object.freeze({ freq: 200, bump: 0.05, roughVar: 0.075, albedoVar: 0.04, dust: 0.22 }),
  5: Object.freeze({ freq: 600, bump: 0.025, roughVar: 0.04, albedoVar: 0.018, dust: 0.34 }),
  6: Object.freeze({ freq: 0, bump: 0, roughVar: 0, albedoVar: 0, dust: 0.12 }),
  7: Object.freeze({ freq: 1200, bump: 0.06, roughVar: 0.03, albedoVar: 0.02, dust: 0.16 }),
});

// --- Tone mapping fílmico (ACES aprox. de Narkowicz) + gamma --------------------------------
export function acesTone(x) {
  const a = 2.51;
  const b = 0.03;
  const c = 2.43;
  const d = 0.59;
  const e = 0.14;
  const v = (x * (a * x + b)) / (x * (c * x + d) + e);
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function gammaEncode(v) {
  return Math.pow(v < 0 ? 0 : v > 1 ? 1 : v, 1 / 2.2);
}

function smoothstep(e0, e1, x) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

// Reflejo analítico del entorno para un vector R (normalizado). Devuelve color lineal.
export function envReflection(r, roughness, sky, ground, out = [0, 0, 0]) {
  const t = smoothstep(-0.15, 0.85, r[1]);
  const baseK = 0.42;
  out[0] = (ground[0] + (sky[0] - ground[0]) * t) * baseK;
  out[1] = (ground[1] + (sky[1] - ground[1]) * t) * baseK;
  out[2] = (ground[2] + (sky[2] - ground[2]) * t) * baseK;
  const rr = Math.min(1, Math.max(0.03, roughness));
  for (let i = 0; i < SOFTBOXES.length; i++) {
    const b = SOFTBOXES[i];
    const d = r[0] * b.dir[0] + r[1] * b.dir[1] + r[2] * b.dir[2];
    if (d <= 0.01) continue;
    const pu = (r[0] * b.right[0] + r[1] * b.right[1] + r[2] * b.right[2]) / d;
    const pv = (r[0] * b.up[0] + r[1] * b.up[1] + r[2] * b.up[2]) / d;
    const e = Math.max(Math.abs(pu) / b.halfW, Math.abs(pv) / b.halfH);
    const s = b.soft + rr * 1.15;
    const box = 1 - smoothstep(1 - s * 0.35, 1 + s, e);
    if (box <= 0) continue;
    const fade = smoothstep(0.0, 0.28, d);
    const k = (box * fade * b.intensity * (1.0 - 0.5 * rr)) / (1.0 + rr * 2.4);
    out[0] += b.color[0] * k;
    out[1] += b.color[1] * k;
    out[2] += b.color[2] * k;
  }
  return out;
}

// --- Ruido determinista (hash + value noise 3D) para el grano superficial -------------------
function fract(x) {
  return x - Math.floor(x);
}

export function hash31(x, y, z) {
  let px = fract(x * 0.1031);
  let py = fract(y * 0.1031);
  let pz = fract(z * 0.1031);
  const d = px * (py + 33.33) + py * (pz + 33.33) + pz * (px + 33.33);
  px += d;
  py += d;
  pz += d;
  return fract((px + py) * pz);
}

export function valueNoise3(x, y, z) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  let fx = x - ix;
  let fy = y - iy;
  let fz = z - iz;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);
  const n000 = hash31(ix, iy, iz);
  const n100 = hash31(ix + 1, iy, iz);
  const n010 = hash31(ix, iy + 1, iz);
  const n110 = hash31(ix + 1, iy + 1, iz);
  const n001 = hash31(ix, iy, iz + 1);
  const n101 = hash31(ix + 1, iy, iz + 1);
  const n011 = hash31(ix, iy + 1, iz + 1);
  const n111 = hash31(ix + 1, iy + 1, iz + 1);
  const nx00 = n000 + (n100 - n000) * fx;
  const nx10 = n010 + (n110 - n010) * fx;
  const nx01 = n001 + (n101 - n001) * fx;
  const nx11 = n011 + (n111 - n011) * fx;
  const nxy0 = nx00 + (nx10 - nx00) * fy;
  const nxy1 = nx01 + (nx11 - nx01) * fy;
  return nxy0 + (nxy1 - nxy0) * fz;
}

const DUST_COLOR = Object.freeze([0.34, 0.31, 0.27]);

// Filtro de huella del detalle procedural (anti-aliasing del grano): el grano es ruido de
// frecuencia `freq` (ciclos/m) y se evalúa por píxel; cuando un píxel abarca más de ~0,25 ciclos
// el ruido se vuelve moteado (aliasing). Esta función devuelve el peso [0..1] del detalle según
// los ciclos por píxel (freq * huella). Es la MISMA fórmula en JS y en el GLSL (pbrGlsl/detailWeightGlsl).
//  - huella (m/px) = distancia * pixelAngle / max(ndv, 0.2)  (pixelAngle = 2·tan(fovY/2)/alto_px)
//  - 0..0.25 ciclos/px: peso 1;  0.25..0.7: baja suave;  ≥0.7: peso 0 (no se evalúa el ruido).
export function detailWeight(cyclesPerPixel) {
  const t = Math.min(1, Math.max(0, (cyclesPerPixel - 0.25) / (0.7 - 0.25)));
  return 1 - t * t * (3 - 2 * t);
}

// Sombreado PBR por píxel (misma fórmula que el shader del renderizador WebGL).
// input: { albedo:[r,g,b], metallic, roughness, surface, n:[x,y,z], v:[x,y,z] (hacia el ojo),
//          world:[x,y,z], ao (0..1), shadow (0..1 visibilidad de la luz clave),
//          light, sky:[r,g,b], ground:[r,g,b], detail (true para aplicar grano procedural),
//          pixelAngle (rad/px), viewDistance (m ojo→fragmento) }
// Devuelve color en espacio de pantalla (0..1) con tone mapping y gamma.
export function shadePbr(input, out = [0, 0, 0]) {
  const light = input.light;
  const nIn = input.n;
  const v = input.v;
  const albedo = [input.albedo[0], input.albedo[1], input.albedo[2]];
  let metallic = Math.min(1, Math.max(0, input.metallic));
  let roughness = Math.min(1, Math.max(0.04, input.roughness));
  const surface = input.surface ?? 0;
  const detail = input.detail === true ? SURFACE_DETAIL[surface] ?? SURFACE_DETAIL[0] : SURFACE_DETAIL[0];
  const ao = Math.min(1, Math.max(0, input.ao ?? 1));
  let nx = nIn[0];
  let ny = nIn[1];
  let nz = nIn[2];
  if (detail.freq > 0) {
    const w = input.world;
    const f = detail.freq;
    const ndvPre = Math.max(nIn[0] * v[0] + nIn[1] * v[1] + nIn[2] * v[2], 0.0001);
    const pixelAngle = input.pixelAngle ?? 0;
    const viewDistance = input.viewDistance ?? 0;
    const foot = (viewDistance * pixelAngle) / Math.max(ndvPre, 0.2);
    const dw = detailWeight(f * foot);
    if (dw > 0.002) {
      const px = w[0] * f;
      const py = w[1] * f;
      const pz = w[2] * f;
      const n0 = valueNoise3(px, py, pz);
      const nxv = valueNoise3(px + 1.7, py + 0.3, pz + 0.9) - n0;
      const nyv = valueNoise3(px + 0.4, py + 1.9, pz + 0.2) - n0;
      const nzv = valueNoise3(px + 0.8, py + 0.5, pz + 1.6) - n0;
      nx += nxv * detail.bump * dw;
      ny += nyv * detail.bump * dw;
      nz += nzv * detail.bump * dw;
      roughness = Math.min(1, Math.max(0.04, roughness + (n0 - 0.5) * detail.roughVar * dw));
      const alb = 1 + (n0 - 0.5) * detail.albedoVar * dw;
      albedo[0] *= alb;
      albedo[1] *= alb;
      albedo[2] *= alb;
    }
  }
  let nl = Math.hypot(nx, ny, nz) || 1;
  nx /= nl;
  ny /= nl;
  nz /= nl;
  // Polvo muy leve en recovecos (AO baja).
  const dirt = (input.dust ?? 1) * detail.dust * (1 - smoothstep(0.35, 0.92, ao));
  if (dirt > 0) {
    const k = Math.min(0.4, dirt);
    albedo[0] += (DUST_COLOR[0] - albedo[0]) * k;
    albedo[1] += (DUST_COLOR[1] - albedo[1]) * k;
    albedo[2] += (DUST_COLOR[2] - albedo[2]) * k;
    roughness = Math.min(1, roughness + 0.18 * k);
  }
  const f0r = 0.04 + (albedo[0] - 0.04) * metallic;
  const f0g = 0.04 + (albedo[1] - 0.04) * metallic;
  const f0b = 0.04 + (albedo[2] - 0.04) * metallic;
  const dr = albedo[0] * (1 - metallic);
  const dg = albedo[1] * (1 - metallic);
  const db = albedo[2] * (1 - metallic);
  const ndv = Math.max(nx * v[0] + ny * v[1] + nz * v[2], 0.0001);
  const a = roughness * roughness;
  const a2 = a * a;
  const kk = ((roughness + 1) * (roughness + 1)) / 8;
  const gv = ndv / (ndv * (1 - kk) + kk);
  const shadow = input.shadow === undefined ? 1 : input.shadow;
  const dirs = [KEY_DIR, FILL_DIR, RIM_DIR, v];
  const cols = [KEY_COLOR, FILL_COLOR, RIM_COLOR, [1, 1, 1]];
  const ints = [light.key, light.fill, light.rim, light.head];
  let r2 = 0;
  let g2 = 0;
  let b2 = 0;
  for (let li = 0; li < 4; li++) {
    const L = dirs[li];
    const inten = ints[li];
    if (!(inten > 0)) continue;
    const ndl = nx * L[0] + ny * L[1] + nz * L[2];
    if (ndl <= 0) continue;
    let hx = L[0] + v[0];
    let hy = L[1] + v[1];
    let hz = L[2] + v[2];
    const hl = Math.hypot(hx, hy, hz) || 1;
    hx /= hl;
    hy /= hl;
    hz /= hl;
    const ndh = Math.max(nx * hx + ny * hy + nz * hz, 0);
    const vdh = Math.max(v[0] * hx + v[1] * hy + v[2] * hz, 0);
    const den = ndh * ndh * (a2 - 1) + 1;
    const D = a2 / (Math.PI * den * den + 1e-5);
    const gl = ndl / (ndl * (1 - kk) + kk);
    const G = gv * gl;
    const p5 = Math.pow(1 - vdh, 5);
    const Fr = f0r + (1 - f0r) * p5;
    const Fg = f0g + (1 - f0g) * p5;
    const Fb = f0b + (1 - f0b) * p5;
    const vis = li === 0 ? shadow : 1;
    const specK = (D * G * vis) / (4 * ndl * ndv + 0.001);
    const diffK = (ndl * vis * inten) / Math.PI;
    const lc = cols[li];
    r2 += ((dr * (1 - Fr) * diffK) + Fr * specK * inten) * lc[0];
    g2 += ((dg * (1 - Fg) * diffK) + Fg * specK * inten) * lc[1];
    b2 += ((db * (1 - Fb) * diffK) + Fb * specK * inten) * lc[2];
  }
  // Ambiente hemisférico + oclusión.
  const hemiT = 0.5 + 0.5 * ny;
  const sky = input.sky;
  const ground = input.ground;
  const hr = ground[0] + (sky[0] - ground[0]) * hemiT;
  const hg = ground[1] + (sky[1] - ground[1]) * hemiT;
  const hb = ground[2] + (sky[2] - ground[2]) * hemiT;
  const ambI = light.ambient + light.sky * (0.35 + 0.65 * hemiT);
  r2 += dr * hr * ambI * ao;
  g2 += dg * hg * ambI * ao;
  b2 += db * hb * ambI * ao;
  // Reflejo especular del entorno (softboxes) con Fresnel de Schlick aumentado por rugosidad.
  const rx = 2 * ndv * nx - v[0];
  const ry = 2 * ndv * ny - v[1];
  const rz = 2 * ndv * nz - v[2];
  const env = envReflection([rx, ry, rz], roughness, sky, ground);
  const fw = Math.pow(1 - ndv, 5);
  const mrv = Math.max(1 - roughness, 0);
  const fer = f0r + (Math.max(mrv, f0r) - f0r) * fw;
  const feg = f0g + (Math.max(mrv, f0g) - f0g) * fw;
  const feb = f0b + (Math.max(mrv, f0b) - f0b) * fw;
  const envK = light.spec * (0.3 + 0.7 * ao);
  r2 += env[0] * fer * envK;
  g2 += env[1] * feg * envK;
  b2 += env[2] * feb * envK;
  // Emisivo del material + exposición + tone mapping + gamma.
  const em = input.emissive ?? [0, 0, 0];
  const ex = light.exposure;
  out[0] = gammaEncode(acesTone((r2 + em[0]) * ex));
  out[1] = gammaEncode(acesTone((g2 + em[1]) * ex));
  out[2] = gammaEncode(acesTone((b2 + em[2]) * ex));
  return out;
}

// Genera el fragment shader (GLSL ES 1.00) del modelo PBR a partir de las mismas constantes.
// Se usa desde src/renderer-webgl.js. No es una textura: todo es analítico.
export function pbrGlsl() {
  const sb = SOFTBOXES.map((b, i) => `
    {
      float d = dot(R, vec3(${fixed(b.dir[0])}, ${fixed(b.dir[1])}, ${fixed(b.dir[2])}));
      if (d > 0.01) {
        float pu = dot(R, vec3(${fixed(b.right[0])}, ${fixed(b.right[1])}, ${fixed(b.right[2])})) / d;
        float pv = dot(R, vec3(${fixed(b.up[0])}, ${fixed(b.up[1])}, ${fixed(b.up[2])})) / d;
        float e = max(abs(pu) / ${fixed(b.halfW)}, abs(pv) / ${fixed(b.halfH)});
        float s = ${fixed(b.soft)} + rr * 1.15;
        float box = 1.0 - smoothstep(1.0 - s * 0.35, 1.0 + s, e);
        if (box > 0.0) {
          float fade = smoothstep(0.0, 0.28, d);
          float k = box * fade * ${fixed(b.intensity)} * (1.0 - 0.5 * rr) / (1.0 + rr * 2.4);
          acc += vec3(${fixed(b.color[0])}, ${fixed(b.color[1])}, ${fixed(b.color[2])}) * k;
        }
      }
    }`).join("\n");
  // Todas las superficies con detalle definido en SURFACE_DETAIL (incluida `brillo`, id 7):
  // el GLSL y shadePbr comparten así la misma tabla sin ramas muertas.
  const keys = ["castAlu", "plastic", "rubber", "brushed", "painted", "polished", "brillo"];
  const detailBranch = keys.map((k, idx) => {
    const id = SURFACES[k];
    const d = SURFACE_DETAIL[id];
    return `  ${idx === 0 ? "if" : "else if"} (abs(surf - ${fixed(id)}) < 0.5) {
    freq = ${fixed(d.freq)}; bump = ${fixed(d.bump)}; roughVar = ${fixed(d.roughVar)}; albVar = ${fixed(d.albedoVar)}; dustK = ${fixed(d.dust)};
  }`;
  }).join("\n");
  return {
    keyDir: `vec3(${fixed(KEY_DIR[0])}, ${fixed(KEY_DIR[1])}, ${fixed(KEY_DIR[2])})`,
    fillDir: `vec3(${fixed(FILL_DIR[0])}, ${fixed(FILL_DIR[1])}, ${fixed(FILL_DIR[2])})`,
    rimDir: `vec3(${fixed(RIM_DIR[0])}, ${fixed(RIM_DIR[1])}, ${fixed(RIM_DIR[2])})`,
    keyColor: `vec3(${fixed(KEY_COLOR[0])}, ${fixed(KEY_COLOR[1])}, ${fixed(KEY_COLOR[2])})`,
    fillColor: `vec3(${fixed(FILL_COLOR[0])}, ${fixed(FILL_COLOR[1])}, ${fixed(FILL_COLOR[2])})`,
    rimColor: `vec3(${fixed(RIM_COLOR[0])}, ${fixed(RIM_COLOR[1])}, ${fixed(RIM_COLOR[2])})`,
    dust: `vec3(${fixed(DUST_COLOR[0])}, ${fixed(DUST_COLOR[1])}, ${fixed(DUST_COLOR[2])})`,
    softboxes: sb,
    detailBranch,
  };
}
