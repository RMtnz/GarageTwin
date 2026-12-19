// packages/viewer-3d/src/math3d.js
// Matemáticas propias del visor 3D (sin dependencias): vec3, mat4, cámara orbital y rayos.
// Lógica pura: no toca DOM ni WebGL; se prueba desde Node (test/math-picking.test.ts).

export const DEG = Math.PI / 180;

export function add3(a, b) {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function sub3(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function scale3(a, s) {
  return [a[0] * s, a[1] * s, a[2] * s];
}

export function dot3(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function cross3(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

export function length3(a) {
  return Math.sqrt(dot3(a, a));
}

export function normalize3(a) {
  const l = length3(a);
  return l > 1e-12 ? scale3(a, 1 / l) : [0, 0, 0];
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function lerp3(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// --- mat4 (column-major, 16 elementos) -------------------------------------

export function mat4Identity() {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

export function mat4Multiply(a, b) {
  const out = new Array(16);
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4];
    const b1 = b[c * 4 + 1];
    const b2 = b[c * 4 + 2];
    const b3 = b[c * 4 + 3];
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] = a[r] * b0 + a[4 + r] * b1 + a[8 + r] * b2 + a[12 + r] * b3;
    }
  }
  return out;
}

export function mat4Perspective(fovY, aspect, near, far) {
  const f = 1 / Math.tan(fovY / 2);
  const nf = 1 / (near - far);
  return [
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ];
}

export function mat4LookAt(eye, target, up) {
  const z = normalize3(sub3(eye, target));
  const x = normalize3(cross3(up, z));
  const y = cross3(z, x);
  return [
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    -dot3(x, eye), -dot3(y, eye), -dot3(z, eye), 1,
  ];
}

export function transformPoint4(m, p) {
  const x = p[0];
  const y = p[1];
  const z = p[2];
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14],
    m[3] * x + m[7] * y + m[11] * z + m[15],
  ];
}

// Proyecta un punto del mundo a píxeles de pantalla. visible=false si queda detrás de la cámara.
export function projectToScreen(viewProj, p, viewport) {
  const c = transformPoint4(viewProj, p);
  if (c[3] <= 1e-6) return { x: 0, y: 0, depth: 0, visible: false };
  const nx = c[0] / c[3];
  const ny = c[1] / c[3];
  const nz = c[2] / c[3];
  return {
    x: (nx * 0.5 + 0.5) * viewport.width,
    y: (1 - (ny * 0.5 + 0.5)) * viewport.height,
    depth: nz,
    visible: nz >= -1 && nz <= 1,
  };
}

// --- Cámara orbital ---------------------------------------------------------

export const CAMERA_LIMITS = Object.freeze({
  minPitch: -85 * DEG,
  maxPitch: 85 * DEG,
  minDistance: 0.6,
  maxDistance: 18,
});

export const DEFAULT_FOV_Y = 40 * DEG;

// Convención: X = hacia delante del vehículo, Y = arriba, Z = hacia la derecha del vehículo.
// yaw = 0 coloca la cámara en +Z (lado derecho); yaw = 90° la coloca delante (+X).
export function createCamera(opts = {}) {
  return {
    target: opts.target ? opts.target.slice() : [0, 0, 0],
    yaw: opts.yaw ?? 0,
    pitch: opts.pitch ?? 0,
    distance: opts.distance ?? 6,
    fovY: opts.fovY ?? DEFAULT_FOV_Y,
  };
}

export function cameraEye(cam) {
  const cp = Math.cos(cam.pitch);
  return [
    cam.target[0] + cam.distance * cp * Math.sin(cam.yaw),
    cam.target[1] + cam.distance * Math.sin(cam.pitch),
    cam.target[2] + cam.distance * cp * Math.cos(cam.yaw),
  ];
}

export function cameraBasis(cam) {
  const forward = normalize3(sub3(cam.target, cameraEye(cam)));
  const right = normalize3(cross3(forward, [0, 1, 0]));
  const up = cross3(right, forward);
  return { forward, right, up };
}

export function cameraClamp(cam, limits = CAMERA_LIMITS) {
  // El yaw solo se acota si el límite declara minYaw/maxYaw finitos (modo juego); los límites
  // generales y del modelo fiel no ponen tope de giro.
  let yaw = cam.yaw;
  if (typeof limits.minYaw === "number" && Number.isFinite(limits.minYaw)) yaw = Math.max(yaw, limits.minYaw);
  if (typeof limits.maxYaw === "number" && Number.isFinite(limits.maxYaw)) yaw = Math.min(yaw, limits.maxYaw);
  return {
    target: cam.target.slice(),
    yaw,
    pitch: clamp(cam.pitch, limits.minPitch, limits.maxPitch),
    distance: clamp(cam.distance, limits.minDistance, limits.maxDistance),
    fovY: cam.fovY,
  };
}

export function cameraOrbit(cam, dYaw, dPitch, limits = CAMERA_LIMITS) {
  return cameraClamp({ ...cam, yaw: cam.yaw + dYaw, pitch: cam.pitch + dPitch }, limits);
}

export function cameraZoom(cam, factor, limits = CAMERA_LIMITS) {
  return cameraClamp({ ...cam, distance: cam.distance * factor }, limits);
}

// Desplaza el objetivo en el plano de pantalla (arrastrar con Shift o botón secundario).
export function cameraPan(cam, dx, dy, viewportHeight, limits = CAMERA_LIMITS) {
  const basis = cameraBasis(cam);
  const k = (2 * cam.distance * Math.tan(cam.fovY / 2)) / Math.max(1, viewportHeight);
  const r = basis.right;
  const u = basis.up;
  return cameraClamp({
    ...cam,
    target: [
      cam.target[0] - r[0] * dx * k + u[0] * dy * k,
      cam.target[1] - r[1] * dx * k + u[1] * dy * k,
      cam.target[2] - r[2] * dx * k + u[2] * dy * k,
    ],
  }, limits);
}

// En ventanas estrechas (más altas que anchas) aleja la cámara para que la zona siga cabiendo en horizontal.
export function cameraFit(cam, aspect, refAspect = 1.6) {
  if (!Number.isFinite(aspect) || aspect <= 0 || aspect >= refAspect) return cam;
  return cameraClamp({ ...cam, distance: cam.distance * (refAspect / aspect) });
}

export function cameraViewProj(cam, aspect, near = 0.05, far = 100) {
  return mat4Multiply(mat4Perspective(cam.fovY, aspect, near, far), mat4LookAt(cameraEye(cam), cam.target, [0, 1, 0]));
}

// Rayo desde un píxel de pantalla (para el picking por triángulos).
export function screenRay(cam, aspect, sx, sy, viewport) {
  const basis = cameraBasis(cam);
  const ndcX = (sx / viewport.width) * 2 - 1;
  const ndcY = 1 - (sy / viewport.height) * 2;
  const tanHalf = Math.tan(cam.fovY / 2);
  const ax = ndcX * tanHalf * aspect;
  const ay = ndcY * tanHalf;
  const dir = normalize3([
    basis.forward[0] + basis.right[0] * ax + basis.up[0] * ay,
    basis.forward[1] + basis.right[1] * ax + basis.up[1] * ay,
    basis.forward[2] + basis.right[2] * ax + basis.up[2] * ay,
  ]);
  return { origin: cameraEye(cam), dir };
}

export function cameraLerp(a, b, t) {
  let dy = b.yaw - a.yaw;
  while (dy > Math.PI) dy -= 2 * Math.PI;
  while (dy < -Math.PI) dy += 2 * Math.PI;
  return cameraClamp({
    target: lerp3(a.target, b.target, t),
    yaw: a.yaw + dy * t,
    pitch: lerp(a.pitch, b.pitch, t),
    distance: lerp(a.distance, b.distance, t),
    fovY: a.fovY,
  });
}

// --- Rayos contra geometría -------------------------------------------------

const EPS = 1e-9;

// Intersección rayo-triángulo (Möller-Trumbore, a dos caras). Devuelve t o null.
export function rayTriangle(origin, dir, a, b, c) {
  const e1 = sub3(b, a);
  const e2 = sub3(c, a);
  const p = cross3(dir, e2);
  const det = dot3(e1, p);
  if (Math.abs(det) < 1e-12) return null;
  const inv = 1 / det;
  const tv = sub3(origin, a);
  const u = dot3(tv, p) * inv;
  if (u < -EPS || u > 1 + EPS) return null;
  const q = cross3(tv, e1);
  const v = dot3(dir, q) * inv;
  if (v < -EPS || u + v > 1 + EPS) return null;
  const t = dot3(e2, q) * inv;
  return t > EPS ? t : null;
}

// Intersección rayo-AABB (método de las losas). Devuelve t de entrada o null.
export function rayAabb(origin, dir, box) {
  let tmin = -Infinity;
  let tmax = Infinity;
  for (let i = 0; i < 3; i++) {
    const o = origin[i];
    const d = dir[i];
    const lo = box.min[i];
    const hi = box.max[i];
    if (Math.abs(d) < 1e-12) {
      if (o < lo || o > hi) return null;
      continue;
    }
    let t1 = (lo - o) / d;
    let t2 = (hi - o) / d;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  if (tmax < 0) return null;
  return tmin >= 0 ? tmin : 0;
}

// Matriz desde traslación, rotación (cuaternión [x, y, z, w]) y escala, en orden column-major.
export function mat4FromTrs(t = [0, 0, 0], q = [0, 0, 0, 1], s = [1, 1, 1]) {
  const x = q[0];
  const y = q[1];
  const z = q[2];
  const w = q[3];
  const x2 = x + x;
  const y2 = y + y;
  const z2 = z + z;
  const xx = x * x2;
  const xy = x * y2;
  const xz = x * z2;
  const yy = y * y2;
  const yz = y * z2;
  const zz = z * z2;
  const wx = w * x2;
  const wy = w * y2;
  const wz = w * z2;
  return [
    (1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0,
    (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz + wx) * s[1], 0,
    (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0,
    t[0], t[1], t[2], 1,
  ];
}

// Cámara orbital que encuadra una caja envolvente (para modelos externos sin cámaras por zona).
export function cameraForBounds(box, opts = {}) {
  const center = [(box.min[0] + box.max[0]) / 2, (box.min[1] + box.max[1]) / 2, (box.min[2] + box.max[2]) / 2];
  const radius = 0.5 * length3(sub3(box.max, box.min));
  const fovY = opts.fovY ?? DEFAULT_FOV_Y;
  const margin = opts.margin ?? 1.15;
  const distance = radius > 0 ? (radius / Math.sin(fovY / 2)) * margin : 6;
  return cameraClamp({
    target: center,
    yaw: opts.yaw ?? 35 * DEG,
    pitch: opts.pitch ?? 14 * DEG,
    distance,
    fovY,
  });
}
