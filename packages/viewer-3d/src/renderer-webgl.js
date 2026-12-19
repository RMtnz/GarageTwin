// packages/viewer-3d/src/renderer-webgl.js
// Renderizador WebGL1 propio y mínimo (sin dependencias ni Three.js).
//  - Modelo técnico: fórmula de luz original (0.32 + 0.42·key + 0.30·head), sin tocar.
//  - Escena de taller, vano motor y modelo fiel: modelo PBR coherente (especular Cook-Torrance
//    GGX, Fresnel de Schlick, conservación de energía, flujo metallic/roughness), luces
//    direccionales cálida/fría/contraluz + luz de cámara, entorno analítico con softboxes
//    (reflejos creíbles en cromo y pintura), tone mapping fílmico ACES aprox. + gamma, grano y
//    variación de rugosidad procedurales deterministas (sin texturas externas), oclusión por
//    vértice y un mapa de sombras direccional con PCF (render target interno, sin extensiones).
// No contiene reglas de dominio: solo dibuja lo que recibe. Todo lo aleatorio es determinista
// (hash de posición/píxel); no hay aleatoriedad no determinista en tiempo de render.

import { appearanceFor } from "./materials.js";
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
  pbrGlsl,
} from "./light-rig.js";
import { mat4LookAt, mat4Multiply, transformPoint4 } from "./math3d.js";

const PBR = pbrGlsl();
const f = (v) => Number(v).toFixed(6);

const VERT = [
  "attribute vec3 aPosition;",
  "attribute vec3 aNormal;",
  "attribute vec3 aColor;",
  "attribute vec4 aMat;",
  "uniform mat4 uViewProj;",
  "uniform mat4 uShadowMatrix;",
  "uniform vec3 uOffset;",
  "uniform vec2 uHoodPivot;",
  "uniform float uHoodAngle;",
  "uniform vec3 uPartPivot;",
  "uniform vec3 uPartAxis;",
  "uniform float uPartAngle;",
  "uniform vec3 uPartMove;",
  "varying vec3 vNormal;",
  "varying vec3 vColor;",
  "varying vec4 vMat;",
  "varying vec3 vWorld;",
  "varying vec4 vShadowCoord;",
  "void main() {",
  "  vec3 p = aPosition;",
  "  vec3 nrm = aNormal;",
  "  float pc = 1.0;",
  "  float ps = 0.0;",
  // Giro del capó practicable alrededor de su bisagra (eje Z). Con ángulo 0 no se toca nada.
  "  if (abs(uHoodAngle) > 0.0001) {",
  "    vec2 d = p.xy - uHoodPivot;",
  "    float hc = cos(uHoodAngle);",
  "    float hs = sin(uHoodAngle);",
  "    p.x = uHoodPivot.x + d.x * hc - d.y * hs;",
  "    p.y = uHoodPivot.y + d.x * hs + d.y * hc;",
  "    nrm.xy = vec2(nrm.x * hc - nrm.y * hs, nrm.x * hs + nrm.y * hc);",
  "  }",
  // Movimiento por pieza (herramientas y gestos ilustrativos del vano): giro alrededor de un eje
  // que pasa por uPartPivot y traslación uPartMove. Con ángulo 0 y traslación 0 no se toca nada.
  "  if (abs(uPartAngle) > 0.0001) {",
  "    vec3 pd = p - uPartPivot;",
  "    pc = cos(uPartAngle);",
  "    ps = sin(uPartAngle);",
  "    p = uPartPivot + pd * pc + cross(uPartAxis, pd) * ps + uPartAxis * dot(uPartAxis, pd) * (1.0 - pc);",
  "    nrm = nrm * pc + cross(uPartAxis, nrm) * ps + uPartAxis * dot(uPartAxis, nrm) * (1.0 - pc);",
  "  }",
  "  p = p + uPartMove;",
  "  p = p + uOffset;",
  "  vWorld = p;",
  "  vNormal = nrm;",
  "  vColor = aColor;",
  "  vMat = aMat;",
  // Coordenada de sombra con un pequeño desplazamiento por normal para evitar el moteado (acné).
  "  vShadowCoord = uShadowMatrix * vec4(p + normalize(nrm) * 0.003, 1.0);",
  "  gl_Position = uViewProj * vec4(p, 1.0);",
  "}",
].join("\n");

const FRAG_COMMON = [
  "#ifdef GL_FRAGMENT_PRECISION_HIGH",
  "precision highp float;",
  "#else",
  "precision mediump float;",
  "#endif",
  "uniform vec3 uEye;",
  "uniform vec3 uTint;",
  "uniform float uTintAmount;",
  "uniform float uDim;",
  "uniform float uAlpha;",
  "uniform float uAmbient;",
  "uniform float uSky;",
  "uniform float uKey;",
  "uniform float uFill;",
  "uniform float uRim;",
  "uniform float uHead;",
  "uniform float uSpec;",
  "uniform float uExposure;",
  "uniform float uPbr;",
  "uniform float uVertexMat;",
  "uniform float uMetallic;",
  "uniform float uRoughness;",
  "uniform float uSurface;",
  "uniform vec3 uEmissive;",
  "uniform vec3 uSkyColor;",
  "uniform vec3 uGroundColor;",
  "uniform float uShadowEnabled;",
  "uniform float uShadowTexel;",
  "uniform float uShadowBias;",
  "uniform float uPixelAngle;",
  "uniform sampler2D uShadowMap;",
  "varying vec3 vNormal;",
  "varying vec3 vColor;",
  "varying vec4 vMat;",
  "varying vec3 vWorld;",
  "varying vec4 vShadowCoord;",
].join("\n");

const FRAG_PBR = [
  "const float PI = 3.14159265;",
  "const vec3 KEY_DIR = " + PBR.keyDir + ";",
  "const vec3 FILL_DIR = " + PBR.fillDir + ";",
  "const vec3 RIM_DIR = " + PBR.rimDir + ";",
  "const vec3 KEY_COLOR = " + PBR.keyColor + ";",
  "const vec3 FILL_COLOR = " + PBR.fillColor + ";",
  "const vec3 RIM_COLOR = " + PBR.rimColor + ";",
  "const vec3 DUST_COLOR = " + PBR.dust + ";",
  // Ruido determinista (hash de Dave Hoskins + value noise 3D): sin texturas ni aleatoriedad no determinista.
  "float hash31(vec3 p) {",
  "  p = fract(p * 0.1031);",
  "  p += dot(p, p.yzx + 33.33);",
  "  return fract((p.x + p.y) * p.z);",
  "}",
  "float hash21(vec2 p) {",
  "  vec3 p3 = fract(vec3(p.xyx) * 0.1031);",
  "  p3 += dot(p3, p3.yzx + 33.33);",
  "  return fract((p3.x + p3.y) * p3.z);",
  "}",
  "float vnoise(vec3 p) {",
  "  vec3 i = floor(p);",
  "  vec3 f = fract(p);",
  "  f = f * f * (3.0 - 2.0 * f);",
  "  float n000 = hash31(i);",
  "  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));",
  "  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));",
  "  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));",
  "  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));",
  "  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));",
  "  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));",
  "  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));",
  "  float nx00 = mix(n000, n100, f.x);",
  "  float nx10 = mix(n010, n110, f.x);",
  "  float nx01 = mix(n001, n101, f.x);",
  "  float nx11 = mix(n011, n111, f.x);",
  "  return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);",
  "}",
  // Tone mapping fílmico (ACES aprox. de Narkowicz).
  "vec3 acesTone(vec3 x) {",
  "  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);",
  "}",
  // Entorno analítico: degradado cielo/suelo + softboxes (reflejos creíbles en cromo y pintura).
  "vec3 envReflection(vec3 R, float roughness, vec3 sky, vec3 ground) {",
  "  float t = smoothstep(-0.15, 0.85, R.y);",
  "  vec3 acc = mix(ground, sky, t) * 0.42;",
  "  float rr = clamp(roughness, 0.03, 1.0);",
  PBR.softboxes,
  "  return acc;",
  "}",
  // Desempaquetado del mapa de sombras (profundidad en RGBA8) y PCF 3x3.
  "float unpackDepth(vec4 rgba) {",
  "  return dot(rgba, vec4(1.0 / (256.0 * 256.0 * 256.0), 1.0 / (256.0 * 256.0), 1.0 / 256.0, 1.0));",
  "}",
  "float shadowFactor(vec4 sc, vec3 N) {",
  "  vec3 p = sc.xyz / sc.w;",
  "  p = p * 0.5 + 0.5;",
  "  if (p.x < 0.002 || p.x > 0.998 || p.y < 0.002 || p.y > 0.998 || p.z > 1.0) return 1.0;",
  "  float ndl = max(dot(N, KEY_DIR), 0.0);",
  "  float bias = uShadowBias * (1.0 + 3.0 * (1.0 - ndl));",
  "  float sum = 0.0;",
  "  for (int i = -1; i <= 1; i++) {",
  "    for (int j = -1; j <= 1; j++) {",
  "      vec2 uv = p.xy + vec2(float(i), float(j)) * uShadowTexel;",
  "      float d = unpackDepth(texture2D(uShadowMap, uv));",
  "      sum += (p.z - bias <= d) ? 1.0 : 0.0;",
  "    }",
  "  }",
  "  return sum / 9.0;",
  "}",
  // Contribución de una luz direccional (Cook-Torrance GGX + Lambert con conservación de energía).
  "vec3 pbrDirect(vec3 N, vec3 V, vec3 L, vec3 lc, float inten, vec3 diffColor, vec3 F0, float roughness, float a2, float kk, float ndv, float vis) {",
  "  float ndl = max(dot(N, L), 0.0);",
  "  if (ndl <= 0.0 || inten <= 0.0) return vec3(0.0);",
  "  vec3 H = normalize(L + V);",
  "  float ndh = max(dot(N, H), 0.0);",
  "  float vdh = max(dot(V, H), 0.0);",
  "  float den = ndh * ndh * (a2 - 1.0) + 1.0;",
  "  float D = a2 / (PI * den * den + 0.00001);",
  "  float gl = ndl / (ndl * (1.0 - kk) + kk);",
  "  float gv = ndv / (ndv * (1.0 - kk) + kk);",
  "  float G = gv * gl;",
  "  vec3 F = F0 + (1.0 - F0) * pow(1.0 - vdh, 5.0);",
  "  vec3 spec = F * (D * G / (4.0 * ndl * ndv + 0.001));",
  "  vec3 diff = diffColor * ((1.0 - F) / PI);",
  "  return (diff + spec) * ndl * inten * vis * lc;",
  "}",
].join("\n");

const FRAG_MAIN = [
  "void main() {",
  "  vec3 n = normalize(vNormal);",
  "  if (!gl_FrontFacing) n = -n;",
  "  vec3 toEye = normalize(uEye - vWorld);",
  "  vec3 c = mix(vColor, uTint, uTintAmount);",
  "  if (uPbr < 0.5) {",
  // Modelo técnico: fórmula original intacta (0.32 + 0.42·key + 0.30·head), sin tono ni gamma.
  "    float key = max(dot(n, KEY_DIR), 0.0);",
  "    float fill = max(dot(n, FILL_DIR), 0.0);",
  "    float head = max(dot(n, toEye), 0.0);",
  "    float hemi = 0.5 + 0.5 * n.y;",
  "    float light = uAmbient + uSky * hemi + uKey * key + uFill * fill + uHead * head;",
  "    float gray = dot(c, vec3(0.299, 0.587, 0.114));",
  "    vec3 ct = mix(c, vec3(gray), 0.65 * uDim) * (1.0 - 0.45 * uDim);",
  "    vec3 outColor = ct * light * uExposure + uEmissive;",
  "    gl_FragColor = vec4(clamp(outColor, 0.0, 1.0), uAlpha);",
  "    return;",
  "  }",
  // --- PBR ---
  "  vec3 albedo = pow(max(c, 0.0), vec3(2.2));",
  "  float metallic = clamp(uVertexMat > 0.5 ? vMat.x : uMetallic, 0.0, 1.0);",
  "  float roughness = clamp(uVertexMat > 0.5 ? vMat.y : uRoughness, 0.04, 1.0);",
  "  float surf = uVertexMat > 0.5 ? vMat.z : uSurface;",
  "  float ao = uVertexMat > 0.5 ? clamp(vMat.w, 0.0, 1.0) : 1.0;",
  // Detalle superficial procedural por tipo de material (solo si la superficie lo pide).
  "  float freq = 0.0;",
  "  float bump = 0.0;",
  "  float roughVar = 0.0;",
  "  float albVar = 0.0;",
  "  float dustK = 0.0;",
  PBR.detailBranch,
  // Anti-aliasing del grano procedural (misma fórmula que detailWeight en light-rig.js): la huella
  // de un píxel en el mundo es distancia·pixelAngle / max(ndv, 0.2). Si abarca más de ~0.25 ciclos
  // del ruido, el peso baja y a partir de 0.7 ciclos/px el ruido no se evalúa (evita el moteado).
  "  if (freq > 0.5) {",
  "    float ndvPre = max(dot(n, toEye), 0.0001);",
  "    float foot = length(uEye - vWorld) * uPixelAngle / max(ndvPre, 0.2);",
  "    float dw = 1.0 - smoothstep(0.25, 0.7, freq * foot);",
  "    if (dw > 0.002) {",
  "      vec3 pp = vWorld * freq;",
  "      float n0 = vnoise(pp);",
  "      vec3 bumpV = vec3(",
  "        vnoise(pp + vec3(1.7, 0.3, 0.9)) - n0,",
  "        vnoise(pp + vec3(0.4, 1.9, 0.2)) - n0,",
  "        vnoise(pp + vec3(0.8, 0.5, 1.6)) - n0",
  "      );",
  "      n = normalize(n + bumpV * bump * dw);",
  "      roughness = clamp(roughness + (n0 - 0.5) * roughVar * dw, 0.04, 1.0);",
  "      albedo *= 1.0 + (n0 - 0.5) * albVar * dw;",
  "    }",
  "  }",
  // Polvo muy leve en recovecos (AO baja): tinte polvoriento y algo más de rugosidad.
  "  float dirt = (1.0 - smoothstep(0.35, 0.92, ao)) * dustK;",
  "  float dk = min(0.4, dirt);",
  "  albedo = mix(albedo, DUST_COLOR, dk);",
  "  roughness = min(1.0, roughness + 0.18 * dk);",
  "  float ndv = max(dot(n, toEye), 0.0001);",
  "  vec3 F0 = mix(vec3(0.04), albedo, metallic);",
  "  vec3 diffColor = albedo * (1.0 - metallic);",
  "  float a = roughness * roughness;",
  "  float a2 = a * a;",
  "  float kk = (roughness + 1.0) * (roughness + 1.0) / 8.0;",
  "  float shadow = 1.0;",
  "  if (uShadowEnabled > 0.5) shadow = shadowFactor(vShadowCoord, n);",
  "  vec3 col = vec3(0.0);",
  "  col += pbrDirect(n, toEye, KEY_DIR, KEY_COLOR, uKey, diffColor, F0, roughness, a2, kk, ndv, shadow);",
  "  col += pbrDirect(n, toEye, FILL_DIR, FILL_COLOR, uFill, diffColor, F0, roughness, a2, kk, ndv, 1.0);",
  "  col += pbrDirect(n, toEye, RIM_DIR, RIM_COLOR, uRim, diffColor, F0, roughness, a2, kk, ndv, 1.0);",
  "  col += pbrDirect(n, toEye, toEye, vec3(1.0), uHead, diffColor, F0, roughness, a2, kk, ndv, 1.0);",
  // Ambiente hemisférico (cielo/suelo) con oclusión por vértice.
  "  float hemiT = 0.5 + 0.5 * n.y;",
  "  vec3 hemiCol = mix(uGroundColor, uSkyColor, hemiT);",
  "  float ambI = uAmbient + uSky * (0.35 + 0.65 * hemiT);",
  "  col += diffColor * hemiCol * ambI * ao;",
  // Reflejo especular del entorno con Fresnel de Schlick aumentado por rugosidad.
  "  vec3 R = reflect(-toEye, n);",
  "  vec3 env = envReflection(R, roughness, uSkyColor, uGroundColor);",
  "  vec3 Fenv = F0 + (max(vec3(1.0 - roughness), F0) - F0) * pow(1.0 - ndv, 5.0);",
  "  col += env * Fenv * uSpec * (0.3 + 0.7 * ao);",
  "  col += uEmissive;",
  "  col *= uExposure;",
  "  vec3 mapped = pow(acesTone(col), vec3(1.0 / 2.2));",
  // Dithering determinista de 1 LSB para evitar bandas en degradados suaves.
  "  mapped += (hash21(gl_FragCoord.xy) - 0.5) / 255.0;",
  "  gl_FragColor = vec4(clamp(mapped, 0.0, 1.0), uAlpha);",
  "}",
].join("\n");

const FRAG = [FRAG_COMMON, FRAG_PBR, FRAG_MAIN].join("\n");

// --- Programa del mapa de sombras (profundidad empaquetada en RGBA8; sin extensiones) --------
const SHADOW_VERT = [
  "attribute vec3 aPosition;",
  "uniform mat4 uLightVP;",
  "uniform vec3 uOffset;",
  "uniform vec3 uPartPivot;",
  "uniform vec3 uPartAxis;",
  "uniform float uPartAngle;",
  "uniform vec3 uPartMove;",
  "void main() {",
  "  vec3 p = aPosition;",
  "  if (abs(uPartAngle) > 0.0001) {",
  "    vec3 pd = p - uPartPivot;",
  "    float pc = cos(uPartAngle);",
  "    float ps = sin(uPartAngle);",
  "    p = uPartPivot + pd * pc + cross(uPartAxis, pd) * ps + uPartAxis * dot(uPartAxis, pd) * (1.0 - pc);",
  "  }",
  "  p = p + uPartMove + uOffset;",
  "  gl_Position = uLightVP * vec4(p, 1.0);",
  "}",
].join("\n");

const SHADOW_FRAG = [
  "#ifdef GL_FRAGMENT_PRECISION_HIGH",
  "precision highp float;",
  "#else",
  "precision mediump float;",
  "#endif",
  "vec4 packDepth(float depth) {",
  "  const vec4 bitShift = vec4(256.0 * 256.0 * 256.0, 256.0 * 256.0, 256.0, 1.0);",
  "  const vec4 bitMask = vec4(0.0, 1.0 / 256.0, 1.0 / 256.0, 1.0 / 256.0);",
  "  vec4 res = fract(depth * bitShift);",
  "  res -= res.xxyz * bitMask;",
  "  return res;",
  "}",
  "void main() {",
  "  gl_FragColor = packDepth(gl_FragCoord.z);",
  "}",
].join("\n");

const BG_VERT = [
  "attribute vec2 aPos;",
  "varying vec2 vUv;",
  "void main() {",
  "  vUv = aPos * 0.5 + 0.5;",
  "  gl_Position = vec4(aPos, 0.0, 1.0);",
  "}",
].join("\n");

const BG_FRAG = [
  "precision mediump float;",
  "varying vec2 vUv;",
  "uniform vec3 uTop;",
  "uniform vec3 uBottom;",
  "uniform vec3 uGlow;",
  "void main() {",
  "  vec3 c = mix(uBottom, uTop, smoothstep(0.0, 1.0, vUv.y));",
  "  float d = distance(vUv, vec2(0.5, 0.45));",
  "  c += uGlow * (1.0 - smoothstep(0.0, 0.8, d));",
  "  gl_FragColor = vec4(c, 1.0);",
  "}",
].join("\n");

const GROUND_VERT = [
  "attribute vec3 aPosition;",
  "uniform mat4 uViewProj;",
  "varying vec3 vWorld;",
  "void main() {",
  "  vWorld = aPosition;",
  "  gl_Position = uViewProj * vec4(aPosition, 1.0);",
  "}",
].join("\n");

const GROUND_FRAG = [
  "precision mediump float;",
  "varying vec3 vWorld;",
  "uniform vec3 uFloor;",
  "uniform vec3 uShadow;",
  "uniform vec4 uFootprint;",
  "uniform vec3 uEye;",
  "uniform float uRadius;",
  "void main() {",
  "  vec2 p = (vWorld.xz - uFootprint.xy) / uFootprint.zw;",
  "  float d = length(p);",
  "  float contact = 1.0 - smoothstep(0.5, 1.45, d);",
  "  vec3 c = mix(uFloor, uShadow, contact * 0.9);",
  "  float edge = 1.0 - smoothstep(0.55, 1.0, length(vWorld.xz - uEye.xz) / uRadius);",
  "  gl_FragColor = vec4(c, edge);",
  "}",
].join("\n");

const LINE_VERT = [
  "attribute vec3 aPosition;",
  "uniform mat4 uViewProj;",
  "void main() {",
  "  gl_Position = uViewProj * vec4(aPosition, 1.0);",
  "}",
].join("\n");

const LINE_FRAG = [
  "precision mediump float;",
  "uniform vec4 uColor;",
  "void main() {",
  "  gl_FragColor = uColor;",
  "}",
].join("\n");

const GROUND_HALF = 30;
const GROUND_RADIUS = 26;
const SHADOW_SIZE = 1024;
// Sesgo del mapa de sombras (unidades de profundidad normalizada del ortográfico de luz) con
// desplazamiento por normal en el vértice (0,003 m): suficiente para evitar el acné en superficies
// rasantes del vano (textura de 1024² sobre ~2,1 m de ancho ≈ 2 mm por téxel).
const SHADOW_BIAS = 0.0022;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (shader === null) return { shader: null, log: "no se pudo crear el shader" };
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    return { shader: null, log };
  }
  return { shader, log: null };
}

function createProgram(gl, vertSrc, fragSrc, attribs) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
  if (vs.shader === null) return { program: null, log: vs.log };
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  if (fs.shader === null) return { program: null, log: fs.log };
  const program = gl.createProgram();
  gl.attachShader(program, vs.shader);
  gl.attachShader(program, fs.shader);
  attribs.forEach((name, index) => gl.bindAttribLocation(program, index, name));
  gl.linkProgram(program);
  gl.deleteShader(vs.shader);
  gl.deleteShader(fs.shader);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    return { program: null, log };
  }
  return { program, log: null };
}

function buildGridLines() {
  const out = [];
  const extent = 4;
  const step = 0.5;
  for (let v = -extent; v <= extent + 1e-6; v += step) {
    out.push(-extent, 0, v, extent, 0, v);
    out.push(v, 0, -extent, v, 0, extent);
  }
  return new Float32Array(out);
}

function buildBoxLines(box) {
  const [x0, y0, z0] = box.min;
  const [x1, y1, z1] = box.max;
  const c = [
    [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
    [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
  ];
  const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
  const out = [];
  for (const [a, b] of edges) out.push(...c[a], ...c[b]);
  return new Float32Array(out);
}

// Matriz ortográfica (columna mayor, como el resto del visor).
function mat4Ortho(left, right, bottom, top, near, far) {
  return [
    2 / (right - left), 0, 0, 0,
    0, 2 / (top - bottom), 0, 0,
    0, 0, -2 / (far - near), 0,
    -(right + left) / (right - left), -(top + bottom) / (top - bottom), -(far + near) / (far - near), 1,
  ];
}

// Matriz de luz ortográfica que encuadra una caja del mundo vista desde la dirección clave.
export function shadowMatrixForBox(box, lightDir) {
  const center = [(box.min[0] + box.max[0]) / 2, (box.min[1] + box.max[1]) / 2, (box.min[2] + box.max[2]) / 2];
  const radius = Math.hypot(box.max[0] - box.min[0], box.max[1] - box.min[1], box.max[2] - box.min[2]) / 2 + 0.05;
  const eye = [center[0] + lightDir[0] * (radius * 2 + 1), center[1] + lightDir[1] * (radius * 2 + 1), center[2] + lightDir[2] * (radius * 2 + 1)];
  const up = Math.abs(lightDir[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0];
  const view = mat4LookAt(eye, center, up);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < 8; i++) {
    const p = [i & 1 ? box.max[0] : box.min[0], i & 2 ? box.max[1] : box.min[1], i & 4 ? box.max[2] : box.min[2]];
    const v = transformPoint4(view, p);
    if (v[0] < minX) minX = v[0];
    if (v[0] > maxX) maxX = v[0];
    if (v[1] < minY) minY = v[1];
    if (v[1] > maxY) maxY = v[1];
    if (v[2] < minZ) minZ = v[2];
    if (v[2] > maxZ) maxZ = v[2];
  }
  const pad = 0.02;
  const ortho = mat4Ortho(minX - pad, maxX + pad, minY - pad, maxY + pad, -maxZ - pad, -minZ + pad);
  return mat4Multiply(ortho, view);
}

export function createWebglRenderer(canvas, scene) {
  const contextOptions = { antialias: true, alpha: false, depth: true, stencil: false, preserveDrawingBuffer: false };
  let gl = null;
  try {
    gl = canvas.getContext("webgl", contextOptions);
    if (gl === null) gl = canvas.getContext("experimental-webgl", contextOptions);
  } catch (err) {
    gl = null;
  }
  // Un renderizador no disponible devuelve la misma forma de API con operaciones inertes,
  // para que quien lo usa (viewer.js) pueda tratar los dos casos igual.
  const unavailable = (reason, log) => ({
    ok: false,
    reason,
    log,
    draw: () => false,
    resize: () => {},
    dispose: () => {},
    setExternalModel: () => ({ ok: false, reason: "webgl_no_disponible" }),
    setEnvironment: () => {},
    setHoodState: () => {},
    setPaint: () => {},
    paint: () => null,
    externalInfo: () => null,
    stats: () => ({ drawCalls: 0, triangles: 0, shadows: false }),
  });
  if (gl === null) return unavailable("webgl_no_disponible", null);

  const mesh = createProgram(gl, VERT, FRAG, ["aPosition", "aNormal", "aColor", "aMat"]);
  if (mesh.program === null) return unavailable("shader_error", mesh.log);
  const lines = createProgram(gl, LINE_VERT, LINE_FRAG, ["aPosition"]);
  if (lines.program === null) return unavailable("shader_error", lines.log);
  const background = createProgram(gl, BG_VERT, BG_FRAG, ["aPos"]);
  const ground = createProgram(gl, GROUND_VERT, GROUND_FRAG, ["aPosition"]);
  const shadowProg = createProgram(gl, SHADOW_VERT, SHADOW_FRAG, ["aPosition"]);

  const u = {
    viewProj: gl.getUniformLocation(mesh.program, "uViewProj"),
    shadowMatrix: gl.getUniformLocation(mesh.program, "uShadowMatrix"),
    offset: gl.getUniformLocation(mesh.program, "uOffset"),
    eye: gl.getUniformLocation(mesh.program, "uEye"),
    tint: gl.getUniformLocation(mesh.program, "uTint"),
    tintAmount: gl.getUniformLocation(mesh.program, "uTintAmount"),
    dim: gl.getUniformLocation(mesh.program, "uDim"),
    alpha: gl.getUniformLocation(mesh.program, "uAlpha"),
    ambient: gl.getUniformLocation(mesh.program, "uAmbient"),
    sky: gl.getUniformLocation(mesh.program, "uSky"),
    key: gl.getUniformLocation(mesh.program, "uKey"),
    fill: gl.getUniformLocation(mesh.program, "uFill"),
    rim: gl.getUniformLocation(mesh.program, "uRim"),
    head: gl.getUniformLocation(mesh.program, "uHead"),
    spec: gl.getUniformLocation(mesh.program, "uSpec"),
    exposure: gl.getUniformLocation(mesh.program, "uExposure"),
    pbr: gl.getUniformLocation(mesh.program, "uPbr"),
    vertexMat: gl.getUniformLocation(mesh.program, "uVertexMat"),
    metallic: gl.getUniformLocation(mesh.program, "uMetallic"),
    roughness: gl.getUniformLocation(mesh.program, "uRoughness"),
    surface: gl.getUniformLocation(mesh.program, "uSurface"),
    emissive: gl.getUniformLocation(mesh.program, "uEmissive"),
    skyColor: gl.getUniformLocation(mesh.program, "uSkyColor"),
    groundColor: gl.getUniformLocation(mesh.program, "uGroundColor"),
    shadowEnabled: gl.getUniformLocation(mesh.program, "uShadowEnabled"),
    shadowTexel: gl.getUniformLocation(mesh.program, "uShadowTexel"),
    shadowBias: gl.getUniformLocation(mesh.program, "uShadowBias"),
    pixelAngle: gl.getUniformLocation(mesh.program, "uPixelAngle"),
    shadowMap: gl.getUniformLocation(mesh.program, "uShadowMap"),
    hoodPivot: gl.getUniformLocation(mesh.program, "uHoodPivot"),
    hoodAngle: gl.getUniformLocation(mesh.program, "uHoodAngle"),
    partPivot: gl.getUniformLocation(mesh.program, "uPartPivot"),
    partAxis: gl.getUniformLocation(mesh.program, "uPartAxis"),
    partAngle: gl.getUniformLocation(mesh.program, "uPartAngle"),
    partMove: gl.getUniformLocation(mesh.program, "uPartMove"),
  };

  // Movimiento por pieza (solo presentación): posición, eje, ángulo y traslación. Sin movimiento
  // (o con ángulo 0) el shader no toca la posición.
  function setPartMotion(motion, targets = u) {
    const ok = motion !== undefined && motion !== null && typeof motion === "object"
      && Array.isArray(motion.pivot) && motion.pivot.length === 3
      && Array.isArray(motion.axis) && motion.axis.length === 3
      && typeof motion.angle === "number" && Number.isFinite(motion.angle);
    if (!ok) {
      gl.uniform1f(targets.partAngle, 0);
      gl.uniform3f(targets.partMove, 0, 0, 0);
      return;
    }
    const mv = Array.isArray(motion.offset) && motion.offset.length === 3 ? motion.offset : [0, 0, 0];
    gl.uniform3f(targets.partPivot, motion.pivot[0], motion.pivot[1], motion.pivot[2]);
    gl.uniform3f(targets.partAxis, motion.axis[0], motion.axis[1], motion.axis[2]);
    gl.uniform1f(targets.partAngle, motion.angle);
    gl.uniform3f(targets.partMove, mv[0], mv[1], mv[2]);
  }
  const uLine = {
    viewProj: gl.getUniformLocation(lines.program, "uViewProj"),
    color: gl.getUniformLocation(lines.program, "uColor"),
  };
  const uBg = {
    top: background.program === null ? null : gl.getUniformLocation(background.program, "uTop"),
    bottom: background.program === null ? null : gl.getUniformLocation(background.program, "uBottom"),
    glow: background.program === null ? null : gl.getUniformLocation(background.program, "uGlow"),
  };
  const uGround = {
    viewProj: ground.program === null ? null : gl.getUniformLocation(ground.program, "uViewProj"),
    floor: ground.program === null ? null : gl.getUniformLocation(ground.program, "uFloor"),
    shadow: ground.program === null ? null : gl.getUniformLocation(ground.program, "uShadow"),
    footprint: ground.program === null ? null : gl.getUniformLocation(ground.program, "uFootprint"),
    eye: ground.program === null ? null : gl.getUniformLocation(ground.program, "uEye"),
    radius: ground.program === null ? null : gl.getUniformLocation(ground.program, "uRadius"),
  };
  const uShadow = {
    lightVP: shadowProg.program === null ? null : gl.getUniformLocation(shadowProg.program, "uLightVP"),
    offset: shadowProg.program === null ? null : gl.getUniformLocation(shadowProg.program, "uOffset"),
    partPivot: shadowProg.program === null ? null : gl.getUniformLocation(shadowProg.program, "uPartPivot"),
    partAxis: shadowProg.program === null ? null : gl.getUniformLocation(shadowProg.program, "uPartAxis"),
    partAngle: shadowProg.program === null ? null : gl.getUniformLocation(shadowProg.program, "uPartAngle"),
    partMove: shadowProg.program === null ? null : gl.getUniformLocation(shadowProg.program, "uPartMove"),
  };

  // Ángulo y bisagra del capó practicable del modelo fiel (solo presentación).
  let hood = { angle: 0, pivot: [0, 0] };

  function setHoodState(next) {
    const src = next !== null && typeof next === "object" ? next : {};
    hood = {
      angle: typeof src.angle === "number" && Number.isFinite(src.angle) ? src.angle : 0,
      pivot: Array.isArray(src.pivot) && src.pivot.length === 2 ? [Number(src.pivot[0]) || 0, Number(src.pivot[1]) || 0] : [0, 0],
    };
  }

  function setLighting(light) {
    gl.uniform1f(u.ambient, light.ambient);
    gl.uniform1f(u.sky, light.sky);
    gl.uniform1f(u.key, light.key);
    gl.uniform1f(u.fill, light.fill);
    gl.uniform1f(u.rim, light.rim ?? 0);
    gl.uniform1f(u.head, light.head);
    gl.uniform1f(u.spec, light.spec);
    gl.uniform1f(u.exposure, light.exposure);
    gl.uniform1f(u.pbr, light.pbr ?? 0);
  }

  // --- Mapa de sombras (render target interno RGBA8; sin texturas externas) -----------------
  const shadow = {
    supported: false,
    fb: null,
    tex: null,
    depth: null,
    lastKey: null,
    matrix: null,
    casters: 0,
  };
  if (shadowProg.program !== null) {
    let tex = null;
    let fb = null;
    let depth = null;
    try {
      tex = gl.createTexture();
      fb = gl.createFramebuffer();
      depth = gl.createRenderbuffer();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SHADOW_SIZE, SHADOW_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, SHADOW_SIZE, SHADOW_SIZE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
      const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindRenderbuffer(gl.RENDERBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, null);
      if (status === gl.FRAMEBUFFER_COMPLETE) {
        shadow.supported = true;
        shadow.fb = fb;
        shadow.tex = tex;
        shadow.depth = depth;
      } else {
        gl.deleteFramebuffer(fb);
        gl.deleteTexture(tex);
        gl.deleteRenderbuffer(depth);
      }
    } catch (err) {
      // Cualquier fallo a mitad de la inicialización deja sombras desactivadas y libera lo creado.
      shadow.supported = false;
      shadow.fb = null;
      shadow.tex = null;
      shadow.depth = null;
      try {
        if (fb !== null) gl.deleteFramebuffer(fb);
        if (tex !== null) gl.deleteTexture(tex);
        if (depth !== null) gl.deleteRenderbuffer(depth);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.bindRenderbuffer(gl.RENDERBUFFER, null);
        gl.bindTexture(gl.TEXTURE_2D, null);
      } catch (cleanupErr) {
        // sin contexto: nada que liberar
      }
    }
  }

  const buffers = new Map();
  const STRIDE = 13; // posición(3) normal(3) color(3) material(4: metallic, roughness, surface, ao)
  const MAT_OFFSET = 36;

  // Rellena el buffer intercalado de una pieza. Si la geometría trae color y material por
  // vértice (piezas con sub-materiales), manda el vértice; si no, el aspecto de la pieza.
  function fillVertexData(part) {
    const g = part.geometry;
    const count = g.positions.length / 3;
    const data = new Float32Array(count * STRIDE);
    const hasCol = g.colors !== undefined && g.colors !== null;
    const hasMat = g.mats !== undefined && g.mats !== null;
    const hasAo = g.ao !== undefined && g.ao !== null;
    const pc = Array.isArray(part.color) ? part.color : [0.7, 0.7, 0.7];
    const pm = typeof part.metallic === "number" ? part.metallic : 0;
    const pr = typeof part.roughness === "number" ? part.roughness : 0.85;
    const ps = typeof part.surface === "number" ? part.surface : 0;
    for (let v = 0; v < count; v++) {
      const o = v * STRIDE;
      const p = v * 3;
      data[o] = g.positions[p];
      data[o + 1] = g.positions[p + 1];
      data[o + 2] = g.positions[p + 2];
      data[o + 3] = g.normals[p];
      data[o + 4] = g.normals[p + 1];
      data[o + 5] = g.normals[p + 2];
      if (hasCol) {
        data[o + 6] = g.colors[p];
        data[o + 7] = g.colors[p + 1];
        data[o + 8] = g.colors[p + 2];
      } else {
        data[o + 6] = pc[0];
        data[o + 7] = pc[1];
        data[o + 8] = pc[2];
      }
      if (hasMat) {
        data[o + 9] = g.mats[v * 4];
        data[o + 10] = g.mats[v * 4 + 1];
        data[o + 11] = g.mats[v * 4 + 2];
        data[o + 12] = g.mats[v * 4 + 3];
      } else {
        data[o + 9] = pm;
        data[o + 10] = pr;
        data[o + 11] = ps;
        data[o + 12] = hasAo ? g.ao[v] : 1;
      }
    }
    return data;
  }

  function bufferFor(part) {
    let entry = buffers.get(part.id);
    if (entry !== undefined) return entry;
    const data = fillVertexData(part);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    entry = { buffer, count: data.length / STRIDE };
    buffers.set(part.id, entry);
    return entry;
  }

  // --- Entorno (escena de taller y vano motor) ---------------------------------------------
  let envEntries = new Map();
  let envVersion = 0;
  let envCasters = [];

  function setEnvironment(parts) {
    for (const entry of envEntries.values()) gl.deleteBuffer(entry.buffer);
    envEntries = new Map();
    envCasters = [];
    envVersion += 1;
    if (!Array.isArray(parts)) return;
    for (const part of parts) {
      if (part === null || typeof part !== "object" || !part.geometry || typeof part.id !== "string") continue;
      const data = fillVertexData(part);
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      envEntries.set(part.id, { buffer, count: data.length / STRIDE });
      if (part.bay === true && (part.alpha ?? 1) >= 0.999) envCasters.push(part);
    }
  }

  function bindMeshAttribs(stride) {
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.enableVertexAttribArray(2);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride * 4, 0);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride * 4, 12);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride * 4, 24);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, stride * 4, 36);
  }

  // bayLit: luz extra de taller para las piezas del vano motor (solo cuando el capó está abierto).
  // receiveShadows: la pieza del vano recibe sombras del mapa direccional cuando está activo.
  function drawEnvPart(part, bayLit = false, receiveShadows = false) {
    const entry = envEntries.get(part.id);
    if (entry === undefined) return;
    const lit = bayLit === true && part.bay === true;
    gl.bindBuffer(gl.ARRAY_BUFFER, entry.buffer);
    bindMeshAttribs(STRIDE);
    gl.uniform1f(u.alpha, part.alpha ?? 1);
    gl.uniform1f(u.dim, 0);
    gl.uniform1f(u.hoodAngle, 0);
    gl.uniform1f(u.tintAmount, part.tintAmount ?? 0);
    const tint = part.tint ?? [1, 1, 1];
    gl.uniform3f(u.tint, tint[0], tint[1], tint[2]);
    gl.uniform1f(u.vertexMat, 1);
    gl.uniform1f(u.metallic, part.metallic ?? 0);
    gl.uniform1f(u.roughness, part.roughness ?? 0.85);
    gl.uniform1f(u.surface, part.surface ?? 0);
    gl.uniform1f(u.shadowEnabled, receiveShadows ? 1 : 0);
    const emissive = part.emissive ?? [0, 0, 0];
    gl.uniform3f(
      u.emissive,
      emissive[0] + (lit ? BAY_EMISSIVE_FILL[0] : 0),
      emissive[1] + (lit ? BAY_EMISSIVE_FILL[1] : 0),
      emissive[2] + (lit ? BAY_EMISSIVE_FILL[2] : 0),
    );
    gl.uniform3f(u.skyColor, WORKSHOP_SKY[0], WORKSHOP_SKY[1], WORKSHOP_SKY[2]);
    gl.uniform3f(u.groundColor, WORKSHOP_GROUND[0], WORKSHOP_GROUND[1], WORKSHOP_GROUND[2]);
    setPartMotion(part.motion);
    setLighting(lit ? LIGHT_BAY : LIGHT_WORKSHOP);
    // Las paredes se dibujan a una cara: desde fuera de la nave no tapan el coche.
    if (part.cull === true) {
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
    }
    gl.drawArrays(gl.TRIANGLES, 0, entry.count);
    if (part.cull === true) gl.disable(gl.CULL_FACE);
    drawCalls += 1;
    triangles += entry.count / 3;
  }

  // Renderiza el mapa de sombras si las piezas del vano (o su movimiento) han cambiado.
  // Devuelve true si hay mapa válido para este fotograma.
  function updateShadowMap() {
    if (!shadow.supported || envCasters.length === 0) return false;
    let motionKey = "";
    for (const part of envCasters) {
      const m = part.motion;
      if (m !== undefined && m !== null && (Math.abs(m.angle) > 1e-6 || (Array.isArray(m.offset) && (m.offset[0] !== 0 || m.offset[1] !== 0 || m.offset[2] !== 0)))) {
        const off = Array.isArray(m.offset) ? m.offset : [0, 0, 0];
        motionKey += part.id + ":" + m.angle.toFixed(4) + ":" + off[0].toFixed(4) + ":" + off[1].toFixed(4) + ":" + off[2].toFixed(4) + ";";
      }
    }
    const key = String(envVersion) + "|" + motionKey;
    if (key === shadow.lastKey && shadow.matrix !== null) return true;
    const box = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
    for (const part of envCasters) {
      const b = part.geometry.aabb;
      if (!b) continue;
      for (let k = 0; k < 3; k++) {
        if (b.min[k] < box.min[k]) box.min[k] = b.min[k];
        if (b.max[k] > box.max[k]) box.max[k] = b.max[k];
      }
    }
    if (!(box.min[0] < box.max[0])) return false;
    const matrix = shadowMatrixForBox(box, KEY_DIR);
    // Se desenlaza la textura de sombra antes del pase al FBO: aunque el programa de sombras no
    // declara samplers, así ningún driver ve realimentación textura→render target.
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.fb);
    gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.CULL_FACE);
    gl.clearColor(1, 1, 1, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(shadowProg.program);
    gl.disableVertexAttribArray(1);
    gl.disableVertexAttribArray(2);
    gl.disableVertexAttribArray(3);
    gl.uniformMatrix4fv(uShadow.lightVP, false, new Float32Array(matrix));
    gl.uniform3f(uShadow.offset, 0, 0, 0);
    for (const part of envCasters) {
      const entry = envEntries.get(part.id);
      if (entry === undefined) continue;
      gl.bindBuffer(gl.ARRAY_BUFFER, entry.buffer);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE * 4, 0);
      setPartMotion(part.motion, uShadow);
      gl.drawArrays(gl.TRIANGLES, 0, entry.count);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, shadow.tex);
    shadow.matrix = matrix;
    shadow.lastKey = key;
    return true;
  }

  const gridBuffer = gl.createBuffer();
  const gridData = buildGridLines();
  gl.bindBuffer(gl.ARRAY_BUFFER, gridBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, gridData, gl.STATIC_DRAW);
  const boxBuffer = gl.createBuffer();
  const bgBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bgBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const groundBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, groundBuffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([
      -GROUND_HALF, 0, -GROUND_HALF, GROUND_HALF, 0, -GROUND_HALF, GROUND_HALF, 0, GROUND_HALF,
      -GROUND_HALF, 0, -GROUND_HALF, GROUND_HALF, 0, GROUND_HALF, -GROUND_HALF, 0, GROUND_HALF,
    ]),
    gl.STATIC_DRAW,
  );

  // --- Modelo externo (GLB de terceros) -------------------------------------------------
  // Se dibuja con el mismo programa de malla: color constante por malla (atributo 2 sin array),
  // índices de 32 bits y aspecto por material. Sin OES_element_index_uint no se puede dibujar
  // y se avisa, para que el visor se quede con el modelo técnico.
  const uintIndices = gl.getExtension("OES_element_index_uint");
  const EXT_STRIDE = 6;
  let external = null;
  let paint = null;

  function releaseExternal() {
    if (external === null) return;
    for (const entry of external.entries.values()) {
      gl.deleteBuffer(entry.vbo);
      gl.deleteBuffer(entry.ibo);
    }
    external = null;
  }

  function setExternalModel(model) {
    if (!uintIndices) return { ok: false, reason: "sin_indices_uint32" };
    if (model === null || model === undefined) {
      releaseExternal();
      return { ok: true, reason: null };
    }
    if (model.ok !== true || !Array.isArray(model.meshes) || model.meshes.length === 0) return { ok: false, reason: "modelo_invalido" };
    releaseExternal();
    external = { model, entries: new Map() };
    return { ok: true, reason: null };
  }

  function setPaint(paintId) {
    paint = paintId === undefined ? null : paintId;
  }

  function externalEntry(mesh) {
    let entry = external.entries.get(mesh.key);
    if (entry !== undefined) return entry;
    const data = new Float32Array(mesh.vertexCount * EXT_STRIDE);
    for (let v = 0; v < mesh.vertexCount; v++) {
      data[v * EXT_STRIDE] = mesh.positions[v * 3];
      data[v * EXT_STRIDE + 1] = mesh.positions[v * 3 + 1];
      data[v * EXT_STRIDE + 2] = mesh.positions[v * 3 + 2];
      data[v * EXT_STRIDE + 3] = mesh.normals[v * 3];
      data[v * EXT_STRIDE + 4] = mesh.normals[v * 3 + 1];
      data[v * EXT_STRIDE + 5] = mesh.normals[v * 3 + 2];
    }
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
    entry = { vbo, ibo, count: mesh.indices.length };
    external.entries.set(mesh.key, entry);
    return entry;
  }

  function drawExternalMesh(mesh) {
    const entry = externalEntry(mesh);
    const look = appearanceFor(mesh.material, { paint });
    gl.bindBuffer(gl.ARRAY_BUFFER, entry.vbo);
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.disableVertexAttribArray(2);
    gl.disableVertexAttribArray(3);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, EXT_STRIDE * 4, 0);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, EXT_STRIDE * 4, 12);
    gl.vertexAttrib3f(2, look.color[0], look.color[1], look.color[2]);
    // Material constante por malla: el shader usa uMetallic/uRoughness/uSurface (uVertexMat = 0).
    gl.vertexAttrib4f(3, 0, 0, 0, 1);
    gl.uniform1f(u.alpha, look.opacity);
    gl.uniform1f(u.dim, 0);
    const hooded = mesh.hood === true;
    gl.uniform2f(u.hoodPivot, hood.pivot[0], hood.pivot[1]);
    gl.uniform1f(u.hoodAngle, hooded ? hood.angle : 0);
    gl.uniform1f(u.tintAmount, 0);
    gl.uniform3f(u.tint, 1, 1, 1);
    gl.uniform1f(u.vertexMat, 0);
    gl.uniform1f(u.metallic, look.metallic);
    gl.uniform1f(u.roughness, look.roughness);
    gl.uniform1f(u.surface, look.surface ?? 0);
    gl.uniform1f(u.shadowEnabled, 0);
    gl.uniform3f(u.emissive, look.emissive[0], look.emissive[1], look.emissive[2]);
    gl.uniform3f(u.skyColor, STUDIO_SKY[0], STUDIO_SKY[1], STUDIO_SKY[2]);
    gl.uniform3f(u.groundColor, STUDIO_GROUND[0], STUDIO_GROUND[1], STUDIO_GROUND[2]);
    setPartMotion(null);
    setLighting(LIGHT_EXTERNAL);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, entry.ibo);
    gl.drawElements(gl.TRIANGLES, entry.count, gl.UNSIGNED_INT, 0);
    drawCalls += 1;
    triangles += entry.count / 3;
  }

  let lastViewProj = null;
  let drawCalls = 0;
  let triangles = 0;

  function drawItem(item) {
    const entry = bufferFor(item.part);
    gl.bindBuffer(gl.ARRAY_BUFFER, entry.buffer);
    bindMeshAttribs(STRIDE);
    gl.uniform1f(u.alpha, item.alpha);
    gl.uniform1f(u.dim, item.dim);
    gl.uniform1f(u.hoodAngle, 0);
    gl.uniform1f(u.tintAmount, item.tintAmount);
    gl.uniform3f(u.tint, item.tint[0], item.tint[1], item.tint[2]);
    gl.uniform1f(u.vertexMat, 1);
    gl.uniform1f(u.metallic, 0);
    gl.uniform1f(u.roughness, 1);
    gl.uniform1f(u.surface, 0);
    gl.uniform1f(u.shadowEnabled, 0);
    gl.uniform3f(u.emissive, 0, 0, 0);
    gl.uniform3f(u.skyColor, 0, 0, 0);
    gl.uniform3f(u.groundColor, 0, 0, 0);
    setPartMotion(null);
    setLighting(LIGHT_TECHNICAL);
    gl.drawArrays(gl.TRIANGLES, 0, entry.count);
    drawCalls += 1;
    triangles += entry.count / 3;
  }

  function drawLines(buffer, data, count, color) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    if (data !== null) gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.uniform4f(uLine.color, color[0], color[1], color[2], color[3]);
    gl.drawArrays(gl.LINES, 0, count);
    drawCalls += 1;
  }

  function drawBackground(studio) {
    if (background.program === null) {
      gl.clearColor(studio.bottom[0], studio.bottom[1], studio.bottom[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return;
    }
    gl.useProgram(background.program);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.disable(gl.BLEND);
    gl.bindBuffer(gl.ARRAY_BUFFER, bgBuffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform3f(uBg.top, studio.top[0], studio.top[1], studio.top[2]);
    gl.uniform3f(uBg.bottom, studio.bottom[0], studio.bottom[1], studio.bottom[2]);
    gl.uniform3f(uBg.glow, studio.glow[0], studio.glow[1], studio.glow[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    drawCalls += 1;
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
  }

  function drawGround(studio, viewProj, eye) {
    if (ground.program === null) return;
    gl.useProgram(ground.program);
    gl.uniformMatrix4fv(uGround.viewProj, false, new Float32Array(viewProj));
    gl.uniform3f(uGround.eye, eye[0], eye[1], eye[2]);
    gl.uniform3f(uGround.floor, studio.floor[0], studio.floor[1], studio.floor[2]);
    gl.uniform3f(uGround.shadow, studio.shadow[0], studio.shadow[1], studio.shadow[2]);
    gl.uniform4f(uGround.footprint, studio.footprint[0], studio.footprint[1], studio.footprint[2], studio.footprint[3]);
    gl.uniform1f(uGround.radius, GROUND_RADIUS);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindBuffer(gl.ARRAY_BUFFER, groundBuffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    drawCalls += 1;
    gl.disable(gl.BLEND);
  }

  // frame: { viewProj, eye, offset, carOffset?, items, external, grid, box, studio?, env?, envParts?, bayLight? }
  // studio: { top, bottom, glow, floor, shadow, footprint: [cx, cz, halfX, halfZ], ground: boolean }
  // bayLight: luz extra de taller para las piezas del vano (capó abierto); solo presentación.
  function draw(frame) {
    if (gl.isContextLost()) return false;
    drawCalls = 0;
    triangles = 0;
    lastViewProj = frame.viewProj;
    const envParts = frame.env === true && Array.isArray(frame.envParts) ? frame.envParts : [];
    const bayLight = frame.bayLight === true;
    const hasBayCasters = envCasters.length > 0 && envParts.length > 0;
    let shadowReady = false;
    if (hasBayCasters) shadowReady = updateShadowMap();

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.055, 0.075, 0.1, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.depthMask(true);

    const studio = frame.studio ?? null;
    if (studio !== null) {
      drawBackground(studio);
      if (studio.ground === true) drawGround(studio, frame.viewProj, frame.eye);
    }

    gl.useProgram(mesh.program);
    gl.uniformMatrix4fv(u.viewProj, false, new Float32Array(frame.viewProj));
    gl.uniform3f(u.offset, frame.offset[0], frame.offset[1], frame.offset[2]);
    gl.uniform3f(u.eye, frame.eye[0], frame.eye[1], frame.eye[2]);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, shadow.supported ? shadow.tex : null);
    gl.uniform1i(u.shadowMap, 0);
    gl.uniform1f(u.shadowTexel, 1 / SHADOW_SIZE);
    gl.uniform1f(u.shadowBias, SHADOW_BIAS);
    gl.uniform1f(u.pixelAngle, typeof frame.pixelAngle === "number" && Number.isFinite(frame.pixelAngle) && frame.pixelAngle > 0 ? frame.pixelAngle : 0.001);
    if (shadowReady && shadow.matrix !== null) {
      gl.uniformMatrix4fv(u.shadowMatrix, false, new Float32Array(shadow.matrix));
    } else {
      gl.uniformMatrix4fv(u.shadowMatrix, false, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
    }

    const useExternal = frame.external === true && external !== null;
    const carOffset = Array.isArray(frame.carOffset) ? frame.carOffset : [0, 0, 0];
    // Entorno de la escena de taller: piezas opacas antes que el coche (el depth test resuelve el orden).
    if (envParts.length > 0) {
      gl.uniform3f(u.offset, 0, 0, 0);
      for (const part of envParts) {
        if ((part.alpha ?? 1) >= 0.999) drawEnvPart(part, bayLight, shadowReady && part.bay === true && bayLight === true);
      }
    }
    gl.uniform3f(u.offset, useExternal ? carOffset[0] : frame.offset[0], useExternal ? carOffset[1] : frame.offset[1], useExternal ? carOffset[2] : frame.offset[2]);
    const opaque = useExternal
      ? external.model.meshes.filter((m) => !appearanceFor(m.material, { paint }).transparent)
      : frame.items.filter((it) => it.alpha >= 0.999);
    const translucent = useExternal
      ? external.model.meshes.filter((m) => appearanceFor(m.material, { paint }).transparent)
      : frame.items.filter((it) => it.alpha < 0.999);
    for (const item of opaque) {
      if (useExternal) drawExternalMesh(item);
      else drawItem(item);
    }

    gl.useProgram(lines.program);
    gl.uniformMatrix4fv(uLine.viewProj, false, new Float32Array(frame.viewProj));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    if (frame.grid === true) drawLines(gridBuffer, null, gridData.length / 3, [0.43, 0.48, 0.55, 0.4]);
    if (frame.box !== null && frame.box !== undefined) {
      const data = buildBoxLines(frame.box);
      drawLines(boxBuffer, data, data.length / 3, [1.0, 0.7, 0.14, 0.75]);
    }

    gl.useProgram(mesh.program);
    gl.uniformMatrix4fv(u.viewProj, false, new Float32Array(frame.viewProj));
    gl.enable(gl.BLEND);
    for (const item of translucent) {
      if (useExternal) drawExternalMesh(item);
      else drawItem(item);
    }
    if (envParts.length > 0) {
      gl.uniform3f(u.offset, 0, 0, 0);
      for (const part of envParts) {
        if ((part.alpha ?? 1) < 0.999) drawEnvPart(part, bayLight, shadowReady && part.bay === true && bayLight === true);
      }
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    return true;
  }

  function resize(width, height, dpr) {
    const w = Math.max(1, Math.round(width * dpr));
    const h = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function dispose() {
    releaseExternal();
    for (const entry of buffers.values()) gl.deleteBuffer(entry.buffer);
    buffers.clear();
    for (const entry of envEntries.values()) gl.deleteBuffer(entry.buffer);
    envEntries = new Map();
    gl.deleteBuffer(gridBuffer);
    gl.deleteBuffer(boxBuffer);
    gl.deleteBuffer(bgBuffer);
    gl.deleteBuffer(groundBuffer);
    if (shadow.fb !== null) gl.deleteFramebuffer(shadow.fb);
    if (shadow.tex !== null) gl.deleteTexture(shadow.tex);
    if (shadow.depth !== null) gl.deleteRenderbuffer(shadow.depth);
    gl.deleteProgram(mesh.program);
    gl.deleteProgram(lines.program);
    if (background.program !== null) gl.deleteProgram(background.program);
    if (ground.program !== null) gl.deleteProgram(ground.program);
    if (shadowProg.program !== null) gl.deleteProgram(shadowProg.program);
  }

  return {
    ok: true,
    reason: null,
    gl,
    draw,
    resize,
    dispose,
    setExternalModel,
    setEnvironment,
    setHoodState,
    setPaint,
    paint: () => paint,
    hoodState: () => ({ angle: hood.angle, pivot: hood.pivot.slice() }),
    externalInfo: () =>
      external === null
        ? null
        : { meshes: external.model.meshes.length, triangles: external.model.triangleCount, vertices: external.model.vertexCount },
    stats: () => ({ drawCalls, triangles, shadows: shadow.supported }),
    lastViewProj: () => lastViewProj,
    scenePartCount: scene.parts.length,
  };
}
