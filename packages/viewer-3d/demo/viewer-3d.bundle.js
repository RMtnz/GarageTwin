/* Generado por packages/viewer-3d/tools/build-bundle.ts — no editar a mano. */
(function (global) {
  "use strict";
  var __gtv3d_modules = Object.create(null);
  __gtv3d_modules["math3d.js"] = (function () {
    // packages/viewer-3d/src/math3d.js
    // Matemáticas propias del visor 3D (sin dependencias): vec3, mat4, cámara orbital y rayos.
    // Lógica pura: no toca DOM ni WebGL; se prueba desde Node (test/math-picking.test.ts).

    const DEG = Math.PI / 180;

    function add3(a, b) {
      return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    }

    function sub3(a, b) {
      return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    }

    function scale3(a, s) {
      return [a[0] * s, a[1] * s, a[2] * s];
    }

    function dot3(a, b) {
      return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    }

    function cross3(a, b) {
      return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    }

    function length3(a) {
      return Math.sqrt(dot3(a, a));
    }

    function normalize3(a) {
      const l = length3(a);
      return l > 1e-12 ? scale3(a, 1 / l) : [0, 0, 0];
    }

    function lerp(a, b, t) {
      return a + (b - a) * t;
    }

    function lerp3(a, b, t) {
      return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    }

    function clamp(v, lo, hi) {
      return v < lo ? lo : v > hi ? hi : v;
    }

    // --- mat4 (column-major, 16 elementos) -------------------------------------

    function mat4Identity() {
      return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    }

    function mat4Multiply(a, b) {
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

    function mat4Perspective(fovY, aspect, near, far) {
      const f = 1 / Math.tan(fovY / 2);
      const nf = 1 / (near - far);
      return [
        f / aspect, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) * nf, -1,
        0, 0, 2 * far * near * nf, 0,
      ];
    }

    function mat4LookAt(eye, target, up) {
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

    function transformPoint4(m, p) {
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
    function projectToScreen(viewProj, p, viewport) {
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

    const CAMERA_LIMITS = Object.freeze({
      minPitch: -85 * DEG,
      maxPitch: 85 * DEG,
      minDistance: 0.6,
      maxDistance: 18,
    });

    const DEFAULT_FOV_Y = 40 * DEG;

    // Convención: X = hacia delante del vehículo, Y = arriba, Z = hacia la derecha del vehículo.
    // yaw = 0 coloca la cámara en +Z (lado derecho); yaw = 90° la coloca delante (+X).
    function createCamera(opts = {}) {
      return {
        target: opts.target ? opts.target.slice() : [0, 0, 0],
        yaw: opts.yaw ?? 0,
        pitch: opts.pitch ?? 0,
        distance: opts.distance ?? 6,
        fovY: opts.fovY ?? DEFAULT_FOV_Y,
      };
    }

    function cameraEye(cam) {
      const cp = Math.cos(cam.pitch);
      return [
        cam.target[0] + cam.distance * cp * Math.sin(cam.yaw),
        cam.target[1] + cam.distance * Math.sin(cam.pitch),
        cam.target[2] + cam.distance * cp * Math.cos(cam.yaw),
      ];
    }

    function cameraBasis(cam) {
      const forward = normalize3(sub3(cam.target, cameraEye(cam)));
      const right = normalize3(cross3(forward, [0, 1, 0]));
      const up = cross3(right, forward);
      return { forward, right, up };
    }

    function cameraClamp(cam, limits = CAMERA_LIMITS) {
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

    function cameraOrbit(cam, dYaw, dPitch, limits = CAMERA_LIMITS) {
      return cameraClamp({ ...cam, yaw: cam.yaw + dYaw, pitch: cam.pitch + dPitch }, limits);
    }

    function cameraZoom(cam, factor, limits = CAMERA_LIMITS) {
      return cameraClamp({ ...cam, distance: cam.distance * factor }, limits);
    }

    // Desplaza el objetivo en el plano de pantalla (arrastrar con Shift o botón secundario).
    function cameraPan(cam, dx, dy, viewportHeight, limits = CAMERA_LIMITS) {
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
    function cameraFit(cam, aspect, refAspect = 1.6) {
      if (!Number.isFinite(aspect) || aspect <= 0 || aspect >= refAspect) return cam;
      return cameraClamp({ ...cam, distance: cam.distance * (refAspect / aspect) });
    }

    function cameraViewProj(cam, aspect, near = 0.05, far = 100) {
      return mat4Multiply(mat4Perspective(cam.fovY, aspect, near, far), mat4LookAt(cameraEye(cam), cam.target, [0, 1, 0]));
    }

    // Rayo desde un píxel de pantalla (para el picking por triángulos).
    function screenRay(cam, aspect, sx, sy, viewport) {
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

    function cameraLerp(a, b, t) {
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
    function rayTriangle(origin, dir, a, b, c) {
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
    function rayAabb(origin, dir, box) {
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
    function mat4FromTrs(t = [0, 0, 0], q = [0, 0, 0, 1], s = [1, 1, 1]) {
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
    function cameraForBounds(box, opts = {}) {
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

    return { add3, sub3, scale3, dot3, cross3, length3, normalize3, lerp, lerp3, clamp, mat4Identity, mat4Multiply, mat4Perspective, mat4LookAt, transformPoint4, projectToScreen, createCamera, cameraEye, cameraBasis, cameraClamp, cameraOrbit, cameraZoom, cameraPan, cameraFit, cameraViewProj, screenRay, cameraLerp, rayTriangle, rayAabb, mat4FromTrs, cameraForBounds, DEG, CAMERA_LIMITS, DEFAULT_FOV_Y };
  })();
  __gtv3d_modules["geometry.js"] = (function () {
    // packages/viewer-3d/src/geometry.js
    // Primitivas propias (sin dependencias) para el modelo procedural por zonas y el vano motor.
    // Cada triángulo se guarda con sus tres vértices; buildGeometry calcula las normales por vértice:
    //  - Por defecto suaviza entre caras vecinas que comparten posición y forman un ángulo menor que
    //    el umbral de arista viva (creaseDeg): los cilindros, tubos, toros y curvas se ven redondos.
    //  - Las aristas vivas (cajas, chaflanes, hexágonos, bordes de perfil) conservan su normal de
    //    cara porque el ángulo entre caras supera el umbral.
    //  - Hornea además una oclusión ambiental por vértice (AO de cavidad: oscurece pliegues cóncavos
    //    y uniones dentro de una misma pieza) que el renderizador usa en el modelo PBR.
    //  - Si la pieza etiqueta materiales por sub-zona (builder.materials), devuelve color y
    //    metallic/roughness/surface por vértice para que una sola pieza tenga varios acabados
    //    (p. ej. tapa de plástico + bobinas + tornillos de acero) sin multiplicar draw calls.
    // Lógica pura, determinista y sin DOM ni WebGL.

    const { add3, sub3, cross3, dot3, normalize3, scale3 } = __gtv3d_modules["math3d.js"];

    function createBuilder() {
      return { positions: [], materials: [], material: null };
    }

    // Etiqueta el material de los triángulos que se añadan a partir de ahora al constructor.
    // material: { color:[r,g,b], metallic, roughness, surface } (objeto compartido, no se copia).
    function setMaterial(builder, material) {
      builder.material = material ?? null;
      return builder;
    }

    function pushTriangle(builder, a, b, c, outwardFrom) {
      let p0 = a;
      let p1 = b;
      let p2 = c;
      const n = cross3(sub3(p1, p0), sub3(p2, p0));
      if (dot3(n, n) < 1e-16) return; // triángulo degenerado
      if (outwardFrom) {
        const centroid = [
          (p0[0] + p1[0] + p2[0]) / 3 - outwardFrom[0],
          (p0[1] + p1[1] + p2[1]) / 3 - outwardFrom[1],
          (p0[2] + p1[2] + p2[2]) / 3 - outwardFrom[2],
        ];
        if (dot3(n, centroid) < 0) {
          const tmp = p1;
          p1 = p2;
          p2 = tmp;
        }
      }
      builder.positions.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
      if (builder.materials !== undefined) builder.materials.push(initialMaterial(builder));
    }

    function initialMaterial(builder) {
      return builder.material === undefined ? null : builder.material;
    }

    // outwardFrom: punto interior de la primitiva; orienta la normal hacia fuera (robusto ante el orden de vértices).
    function addTriangle(builder, a, b, c, outwardFrom) {
      pushTriangle(builder, a, b, c, outwardFrom);
    }

    function addQuad(builder, p0, p1, p2, p3, outwardFrom) {
      pushTriangle(builder, p0, p1, p2, outwardFrom);
      pushTriangle(builder, p0, p2, p3, outwardFrom);
    }

    function addBox(builder, center, size) {
      const hx = size[0] / 2;
      const hy = size[1] / 2;
      const hz = size[2] / 2;
      const v = (sx, sy, sz) => [center[0] + sx * hx, center[1] + sy * hy, center[2] + sz * hz];
      const corners = [
        v(-1, -1, -1), v(1, -1, -1), v(1, 1, -1), v(-1, 1, -1),
        v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1),
      ];
      const faces = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 3, 7, 4]];
      for (const f of faces) {
        addQuad(builder, corners[f[0]], corners[f[1]], corners[f[2]], corners[f[3]], center);
      }
    }

    // Cilindro cerrado con el eje en "x", "y" o "z".
    function addCylinder(builder, center, radius, length, axis = "y", segments = 14) {
      const half = length / 2;
      const at = (u, w, s) => {
        if (axis === "y") return [center[0] + u, center[1] + s, center[2] + w];
        if (axis === "x") return [center[0] + s, center[1] + u, center[2] + w];
        return [center[0] + u, center[1] + w, center[2] + s];
      };
      const lo = [];
      const hi = [];
      for (let i = 0; i < segments; i++) {
        const a = (i / segments) * Math.PI * 2;
        const u = Math.cos(a) * radius;
        const w = Math.sin(a) * radius;
        lo.push(at(u, w, -half));
        hi.push(at(u, w, half));
      }
      for (let i = 0; i < segments; i++) {
        const j = (i + 1) % segments;
        addQuad(builder, lo[i], lo[j], hi[j], hi[i], center);
        addTriangle(builder, center, lo[i], lo[j], center);
        addTriangle(builder, center, hi[i], hi[j], center);
      }
    }

    function centroidOf(points) {
      const sum = [0, 0, 0];
      for (const p of points) {
        sum[0] += p[0];
        sum[1] += p[1];
        sum[2] += p[2];
      }
      return scale3(sum, 1 / Math.max(1, points.length));
    }

    function addFan(builder, ring, outwardFrom) {
      const c = centroidOf(ring);
      for (let j = 0; j < ring.length; j++) {
        addTriangle(builder, c, ring[j], ring[(j + 1) % ring.length], outwardFrom);
      }
    }

    // Une anillos cerrados consecutivos (mismo número de puntos) con cuadriláteros.
    // opts.select(i, j) permite repartir la malla en piezas por tramo (i) y banda (j).
    function addLoft(builder, rings, opts = {}) {
      const n = rings[0].length;
      const centroids = rings.map(centroidOf);
      for (let i = 0; i < rings.length - 1; i++) {
        const mid = scale3(add3(centroids[i], centroids[i + 1]), 0.5);
        for (let j = 0; j < n; j++) {
          if (opts.select && !opts.select(i, j)) continue;
          const k = (j + 1) % n;
          addQuad(builder, rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j], mid);
        }
      }
      if (opts.capStart && rings.length > 1) addFan(builder, rings[0], centroids[1]);
      if (opts.capEnd && rings.length > 1) addFan(builder, rings[rings.length - 1], centroids[rings.length - 2]);
    }

    function aabbOfPositions(positions) {
      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < positions.length; i += 3) {
        for (let k = 0; k < 3; k++) {
          const v = positions[i + k];
          if (v < min[k]) min[k] = v;
          if (v > max[k]) max[k] = v;
        }
      }
      return { min, max };
    }

    function aabbUnion(a, b) {
      return {
        min: [Math.min(a.min[0], b.min[0]), Math.min(a.min[1], b.min[1]), Math.min(a.min[2], b.min[2])],
        max: [Math.max(a.max[0], b.max[0]), Math.max(a.max[1], b.max[1]), Math.max(a.max[2], b.max[2])],
      };
    }

    function aabbCenter(box) {
      return [(box.min[0] + box.max[0]) / 2, (box.min[1] + box.max[1]) / 2, (box.min[2] + box.max[2]) / 2];
    }

    function aabbOffset(box, offset) {
      return {
        min: add3(box.min, offset),
        max: add3(box.max, offset),
      };
    }

    const DEFAULT_MATERIAL = Object.freeze({ color: [0.5, 0.5, 0.5], metallic: 0, roughness: 0.6, surface: 0 });

    // Convierte el constructor en geometría: posiciones, normales, oclusión y (si hay etiquetas de
    // material) color y parámetros PBR por vértice (3 vértices por triángulo).
    //  - options.smooth === false: sombreado plano (normal de cara en los tres vértices).
    //  - options.creaseDeg: ángulo máximo (grados) entre caras vecinas para promediar sus normales.
    //    Por defecto 40°.
    //  - options.defaultMaterial: material para triángulos sin etiqueta cuando la pieza usa materiales.
    function buildGeometry(builder, options = {}) {
      const positions = new Float32Array(builder.positions);
      const normals = new Float32Array(positions.length);
      const cornerCount = positions.length / 3;
      const triangleCount = cornerCount / 3;
      const ao = new Float32Array(cornerCount);
      ao.fill(1);
      if (triangleCount === 0) return { positions, normals, triangleCount, aabb: aabbOfPositions(positions), ao };

      // Normales de cara sin normalizar (módulo = 2·área): peso para el promedio y para la cavidad.
      const faceN = new Float32Array(triangleCount * 3);
      const unit = new Float32Array(triangleCount * 3);
      for (let t = 0; t < triangleCount; t++) {
        const o = t * 9;
        const ax = positions[o + 3] - positions[o];
        const ay = positions[o + 4] - positions[o + 1];
        const az = positions[o + 5] - positions[o + 2];
        const bx = positions[o + 6] - positions[o];
        const by = positions[o + 7] - positions[o + 1];
        const bz = positions[o + 8] - positions[o + 2];
        const nx = ay * bz - az * by;
        const ny = az * bx - ax * bz;
        const nz = ax * by - ay * bx;
        faceN[t * 3] = nx;
        faceN[t * 3 + 1] = ny;
        faceN[t * 3 + 2] = nz;
        const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        unit[t * 3] = nx / len;
        unit[t * 3 + 1] = ny / len;
        unit[t * 3 + 2] = nz / len;
      }

      if (options.smooth === false) {
        for (let t = 0; t < triangleCount; t++) {
          for (let k = 0; k < 3; k++) {
            const o = t * 9 + k * 3;
            normals[o] = unit[t * 3];
            normals[o + 1] = unit[t * 3 + 1];
            normals[o + 2] = unit[t * 3 + 2];
          }
        }
        return finishGeometry(builder, positions, normals, triangleCount, ao, options);
      }

      const crease = options.creaseDeg === undefined ? 40 : options.creaseDeg;
      const cosCrease = Math.cos((Math.max(0, crease) * Math.PI) / 180);
      // options.ao === false: piezas planas (suelo, marcas, cristales) se ahorran el recorrido de
      // cavidad y quedan con AO = 1; el sombreado de contacto se hornea aparte en sus colores.
      const computeAo = options.ao !== false;

      // Soldadura por posición cuantizada a 0,05 mm con tabla hash abierta (sin claves de texto):
      // rápida incluso con cientos de miles de triángulos.
      const Q = 20000;
      const tableSize = 1 << Math.ceil(Math.log2(Math.max(16, cornerCount * 2)));
      const tableMask = tableSize - 1;
      const table = new Int32Array(tableSize);
      table.fill(-1);
      const qx = new Int32Array(cornerCount);
      const qy = new Int32Array(cornerCount);
      const qz = new Int32Array(cornerCount);
      for (let c = 0; c < cornerCount; c++) {
        qx[c] = Math.round(positions[c * 3] * Q);
        qy[c] = Math.round(positions[c * 3 + 1] * Q);
        qz[c] = Math.round(positions[c * 3 + 2] * Q);
      }
      const groupOf = new Int32Array(cornerCount);
      const groupHead = [];
      const nextCorner = new Int32Array(cornerCount);
      nextCorner.fill(-1);
      let groupCount = 0;
      for (let c = 0; c < cornerCount; c++) {
        const kx = qx[c];
        const ky = qy[c];
        const kz = qz[c];
        let h = ((kx * 73856093) ^ (ky * 19349663) ^ (kz * 83492791)) >>> 0;
        let slot = h & tableMask;
        let found = -1;
        for (;;) {
          const g = table[slot];
          if (g < 0) break;
          const head = groupHead[g];
          if (qx[head] === kx && qy[head] === ky && qz[head] === kz) {
            found = g;
            break;
          }
          slot = (slot + 1) & tableMask;
        }
        let g = found;
        if (g < 0) {
          g = groupCount++;
          groupHead.push(c);
          table[slot] = g;
        } else {
          nextCorner[c] = groupHead[g];
          groupHead[g] = c;
        }
        groupOf[c] = g;
      }

      for (let t = 0; t < triangleCount; t++) {
        const tx = unit[t * 3];
        const ty = unit[t * 3 + 1];
        const tz = unit[t * 3 + 2];
        for (let k = 0; k < 3; k++) {
          const c = t * 3 + k;
          const o = c * 3;
          let nx = 0;
          let ny = 0;
          let nz = 0;
          let cav = 0;
          let neighbours = 0;
          for (let c2 = groupHead[groupOf[c]]; c2 >= 0; c2 = nextCorner[c2]) {
            const f = (c2 / 3) | 0;
            const fx = unit[f * 3];
            const fy = unit[f * 3 + 1];
            const fz = unit[f * 3 + 2];
            if (f === t || fx * tx + fy * ty + fz * tz >= cosCrease) {
              nx += faceN[f * 3];
              ny += faceN[f * 3 + 1];
              nz += faceN[f * 3 + 2];
            }
            // Vecinos del grupo para la cavidad: los otros vértices de cada triángulo que toca el punto.
            if (computeAo) {
              const base = f * 9;
              for (let m = 0; m < 3; m++) {
                if (f * 3 + m === c2) continue;
                const dx = positions[base + m * 3] - positions[o];
                const dy = positions[base + m * 3 + 1] - positions[o + 1];
                const dz = positions[base + m * 3 + 2] - positions[o + 2];
                const dl = Math.sqrt(dx * dx + dy * dy + dz * dz);
                if (dl < 1e-7) continue;
                cav += (dx * tx + dy * ty + dz * tz) / dl;
                neighbours += 1;
              }
            }
          }
          // La propia cara siempre cuenta (aunque el promedio dé casi cero en un pliegue).
          if (nx * tx + ny * ty + nz * tz <= 0) {
            nx = tx;
            ny = ty;
            nz = tz;
          }
          const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
          const un = [nx / len, ny / len, nz / len];
          normals[o] = un[0];
          normals[o + 1] = un[1];
          normals[o + 2] = un[2];
          // AO de cavidad: vecinos por encima del plano tangente (cóncavo) oscurecen; convexo no.
          if (neighbours > 0) {
            const avg = cav / neighbours;
            const occ = avg > 0 ? avg : 0;
            const value = 1 - 1.2 * occ;
            ao[c] = value < 0.32 ? 0.32 : value > 1 ? 1 : value;
          }
        }
      }
      return finishGeometry(builder, positions, normals, triangleCount, ao, options);
    }

    function finishGeometry(builder, positions, normals, triangleCount, ao, options) {
      const geometry = { positions, normals, triangleCount, aabb: aabbOfPositions(positions), ao };
      const matList = builder.materials;
      if (Array.isArray(matList) && matList.some((m) => m !== null && m !== undefined)) {
        const cornerCount = positions.length / 3;
        const colors = new Float32Array(positions.length);
        const mats = new Float32Array(cornerCount * 4);
        const fallback = options.defaultMaterial ?? DEFAULT_MATERIAL;
        for (let t = 0; t < triangleCount; t++) {
          const m = matList[t] ?? fallback;
          const col = m.color ?? fallback.color;
          const metallic = m.metallic ?? fallback.metallic ?? 0;
          const roughness = m.roughness ?? fallback.roughness ?? 0.6;
          const surface = m.surface ?? 0;
          for (let k = 0; k < 3; k++) {
            const c = t * 3 + k;
            colors[c * 3] = col[0];
            colors[c * 3 + 1] = col[1];
            colors[c * 3 + 2] = col[2];
            mats[c * 4] = metallic;
            mats[c * 4 + 1] = roughness;
            mats[c * 4 + 2] = surface;
            mats[c * 4 + 3] = ao[c];
          }
        }
        geometry.colors = colors;
        geometry.mats = mats;
      }
      return geometry;
    }

    return { createBuilder, setMaterial, addTriangle, addQuad, addBox, addCylinder, centroidOf, addLoft, aabbOfPositions, aabbUnion, aabbCenter, aabbOffset, buildGeometry };
  })();
  __gtv3d_modules["scene.js"] = (function () {
    // packages/viewer-3d/src/scene.js
    // Consultas y selección de la escena (lógica pura, sin DOM ni WebGL).
    // El visor solo presenta: aquí no se valida ninguna acción ni se decide nada de dominio.

    const { createCamera } = __gtv3d_modules["math3d.js"];
    const { aabbUnion, aabbOffset } = __gtv3d_modules["geometry.js"];

    function zoneById(scene, zoneId) {
      return scene.zones.find((z) => z.id === zoneId) ?? null;
    }

    function partById(scene, partId) {
      return scene.parts.find((p) => p.id === partId) ?? null;
    }

    function markerById(scene, markerId) {
      return scene.markers.find((m) => m.id === markerId) ?? null;
    }

    function markersOfZone(scene, zoneId) {
      return scene.markers.filter((m) => m.zone === zoneId);
    }

    function partsOfZone(scene, zoneId) {
      return scene.parts.filter((p) => p.zone === zoneId);
    }

    function isPartVisible(part, pose) {
      return part.pose === null || part.pose === undefined || part.pose === pose;
    }

    function sceneBounds(scene) {
      let box = null;
      for (const part of scene.parts) {
        if (part.pose) continue;
        box = box === null ? part.geometry.aabb : aabbUnion(box, part.geometry.aabb);
      }
      return box;
    }

    function zoneBounds(scene, zoneId) {
      let box = null;
      for (const part of partsOfZone(scene, zoneId)) {
        if (part.pose) continue;
        box = box === null ? part.geometry.aabb : aabbUnion(box, part.geometry.aabb);
      }
      return box;
    }

    // --- Selección (inmutable) ---------------------------------------------------

    function createSelection(scene, zoneId = null, viewId = null) {
      const zone = zoneById(scene, zoneId ?? scene.initialZoneId ?? scene.zones[0].id);
      if (zone === null) throw new Error("zona inicial desconocida: " + String(zoneId));
      const view = zone.views.find((v) => v.id === viewId) ?? zone.views[0];
      return { zoneId: zone.id, viewId: view.id, markerId: null };
    }

    function selectZone(scene, selection, zoneId) {
      const zone = zoneById(scene, zoneId);
      if (zone === null) return selection;
      return { zoneId: zone.id, viewId: zone.views[0].id, markerId: null };
    }

    function selectView(scene, selection, viewId) {
      const zone = zoneById(scene, selection.zoneId);
      if (zone === null || !zone.views.some((v) => v.id === viewId)) return selection;
      return { zoneId: zone.id, viewId, markerId: null };
    }

    function selectMarker(scene, selection, markerId) {
      const marker = markerById(scene, markerId);
      if (marker === null) return selection;
      return { zoneId: marker.zone, viewId: marker.view, markerId: marker.id };
    }

    function clearMarker(selection) {
      return { zoneId: selection.zoneId, viewId: selection.viewId, markerId: null };
    }

    function resolveView(scene, selection) {
      const zone = zoneById(scene, selection.zoneId);
      if (zone === null) return null;
      return zone.views.find((v) => v.id === selection.viewId) ?? zone.views[0];
    }

    // --- Pose, transparencia y cámaras -------------------------------------------

    function resolvePose(scene, selection) {
      const zone = zoneById(scene, selection.zoneId);
      return zone === null ? "suelo" : zone.pose;
    }

    function poseOffset(scene, pose) {
      return (scene.poses[pose] ?? [0, 0, 0]).slice();
    }

    // Piezas que se atenúan para ver el interior de la zona activa (el "detalle bajo demanda" de esta fase).
    function resolveGhostParts(scene, selection) {
      const zone = zoneById(scene, selection.zoneId);
      const view = resolveView(scene, selection);
      const ids = [];
      for (const id of zone === null ? [] : zone.ghost) ids.push(id);
      for (const id of view === null ? [] : view.ghost ?? []) if (!ids.includes(id)) ids.push(id);
      return ids;
    }

    function markerWorldPosition(scene, marker) {
      const zone = zoneById(scene, marker.zone);
      const offset = poseOffset(scene, zone === null ? "suelo" : zone.pose);
      return [marker.position[0] + offset[0], marker.position[1] + offset[1], marker.position[2] + offset[2]];
    }

    function partWorldAabb(part, offset) {
      return aabbOffset(part.geometry.aabb, offset);
    }

    function cameraFromPreset(preset, offset) {
      return createCamera({
        target: [preset.target[0] + offset[0], preset.target[1] + offset[1], preset.target[2] + offset[2]],
        yaw: preset.yaw,
        pitch: preset.pitch,
        distance: preset.distance,
      });
    }

    function cameraForSelection(scene, selection) {
      const view = resolveView(scene, selection);
      if (view === null) return createCamera(scene.defaultCamera);
      return cameraFromPreset(view.camera, poseOffset(scene, resolvePose(scene, selection)));
    }

    function cameraForMarker(scene, marker) {
      const zone = zoneById(scene, marker.zone);
      if (zone === null) return createCamera(scene.defaultCamera);
      const view = zone.views.find((v) => v.id === marker.view) ?? zone.views[0];
      const offset = poseOffset(scene, zone.pose);
      const cam = cameraFromPreset(view.camera, offset);
      const p = markerWorldPosition(scene, marker);
      return { ...cam, target: p, distance: Math.min(cam.distance, marker.focusDistance ?? 2.0) };
    }

    function cameraForScene(scene) {
      return createCamera(scene.defaultCamera);
    }

    // Texto para la región viva y para el panel de detalle.
    function describeSelection(scene, selection) {
      const zone = zoneById(scene, selection.zoneId);
      if (zone === null) return "";
      const view = resolveView(scene, selection);
      const parts = ["Zona: " + zone.label];
      if (zone.views.length > 1 && view !== null) parts.push("Vista: " + view.label);
      if (zone.pose === "elevado") parts.push("Vehículo elevado sobre soportes (ilustrativo)");
      if (selection.markerId !== null) {
        const marker = markerById(scene, selection.markerId);
        if (marker !== null) parts.push("Marcador: " + marker.label + " (posición ilustrativa)");
      }
      return parts.join(". ") + ".";
    }

    return { zoneById, partById, markerById, markersOfZone, partsOfZone, isPartVisible, sceneBounds, zoneBounds, createSelection, selectZone, selectView, selectMarker, clearMarker, resolveView, resolvePose, poseOffset, resolveGhostParts, markerWorldPosition, partWorldAabb, cameraForSelection, cameraForMarker, cameraForScene, describeSelection };
  })();
  __gtv3d_modules["picking.js"] = (function () {
    // packages/viewer-3d/src/picking.js
    // Picking por triángulos en CPU (lógica pura): no necesita framebuffer de color ni WebGL,
    // y es determinista, así que se prueba desde Node.

    const { add3, sub3, length3, rayAabb, rayTriangle } = __gtv3d_modules["math3d.js"];
    const { aabbOffset } = __gtv3d_modules["geometry.js"];
    const { isPartVisible } = __gtv3d_modules["scene.js"];

    function forEachCandidate(scene, ray, opts, visit) {
      const offset = opts.offset ?? [0, 0, 0];
      const skip = new Set(opts.skipPartIds ?? []);
      const pose = opts.pose ?? null;
      for (const part of scene.parts) {
        if (skip.has(part.id)) continue;
        if (pose !== null && !isPartVisible(part, pose)) continue;
        if (rayAabb(ray.origin, ray.dir, aabbOffset(part.geometry.aabb, offset)) === null) continue;
        const pos = part.geometry.positions;
        for (let o = 0; o < pos.length; o += 9) {
          const a = [pos[o] + offset[0], pos[o + 1] + offset[1], pos[o + 2] + offset[2]];
          const b = [pos[o + 3] + offset[0], pos[o + 4] + offset[1], pos[o + 5] + offset[2]];
          const c = [pos[o + 6] + offset[0], pos[o + 7] + offset[1], pos[o + 8] + offset[2]];
          const t = rayTriangle(ray.origin, ray.dir, a, b, c);
          if (t !== null) visit(part, t);
        }
      }
    }

    // Devuelve la pieza más cercana al rayo, o null. opts: { offset, skipPartIds, pose }.
    function pickPart(scene, ray, opts = {}) {
      let best = null;
      forEachCandidate(scene, ray, opts, (part, t) => {
        if (best === null || t < best.t) best = { part, t };
      });
      return best;
    }

    // ¿Hay alguna pieza entre "from" y "to"? (para marcar marcadores tapados por la carrocería)
    function isOccluded(scene, from, to, opts = {}) {
      const dir = sub3(to, from);
      const dist = length3(dir);
      if (dist < 1e-6) return false;
      const ray = { origin: from, dir: [dir[0] / dist, dir[1] / dist, dir[2] / dist] };
      let hit = false;
      forEachCandidate(scene, ray, opts, (part, t) => {
        if (t < dist - 0.02) hit = true;
      });
      return hit;
    }

    function offsetPoint(p, offset) {
      return add3(p, offset ?? [0, 0, 0]);
    }

    return { pickPart, isOccluded, offsetPoint };
  })();
  __gtv3d_modules["schematic2d.js"] = (function () {
    // packages/viewer-3d/src/schematic2d.js
    // Modo 2D esquemático (fallback permanente): vista lateral generada a partir de los datos de la
    // escena. Es lógica pura: devuelve geometría 2D y un SVG como texto, sin DOM.

    const { sceneBounds, zoneBounds } = __gtv3d_modules["scene.js"];

    const SCHEMATIC_SCALE = 220; // px por unidad de escena (el modelo no tiene escala real)
    const SCHEMATIC_PAD = 28;

    function buildSideSchematic(scene, opts = {}) {
      const scale = opts.scale ?? SCHEMATIC_SCALE;
      const pad = opts.pad ?? SCHEMATIC_PAD;
      const bounds = sceneBounds(scene);
      const width = (bounds.max[0] - bounds.min[0]) * scale + pad * 2;
      const height = (bounds.max[1] - bounds.min[1]) * scale + pad * 2;
      const sx = (x) => pad + (bounds.max[0] - x) * scale; // el frente queda a la izquierda
      const sy = (y) => pad + (bounds.max[1] - y) * scale;

      const rects = [];
      for (const part of scene.parts) {
        if (part.pose) continue;
        const b = part.geometry.aabb;
        rects.push({
          partId: part.id,
          zoneId: part.zone,
          role: part.role,
          color: part.color,
          x: sx(b.max[0]),
          y: sy(b.max[1]),
          w: (b.max[0] - b.min[0]) * scale,
          h: (b.max[1] - b.min[1]) * scale,
        });
      }

      const zones = scene.zones.map((zone) => {
        const b = zoneBounds(scene, zone.id);
        const x = sx(b.max[0]);
        const y = sy(b.max[1]);
        const w = (b.max[0] - b.min[0]) * scale;
        const h = (b.max[1] - b.min[1]) * scale;
        return {
          zoneId: zone.id,
          label: zone.label,
          x,
          y,
          w,
          h,
          hotspotX: x + w / 2,
          hotspotY: zone.hotspot === "bottom" ? y + h : y,
        };
      });

      const markers = scene.markers.map((m) => ({
        markerId: m.id,
        zoneId: m.zone,
        label: m.label,
        x: sx(m.position[0]),
        y: sy(m.position[1]),
      }));

      return { width, height, scale, pad, groundY: sy(0), rects, zones, markers };
    }

    function escapeXml(text) {
      return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    function rgb(color) {
      return "rgb(" + Math.round(color[0] * 255) + "," + Math.round(color[1] * 255) + "," + Math.round(color[2] * 255) + ")";
    }

    function num(v) {
      return String(Math.round(v * 100) / 100);
    }

    // opts: { activeZoneId, selectedPartId, title, desc }
    function schematicToSvg(schematic, opts = {}) {
      const title = opts.title ?? "Esquema lateral del vehículo por zonas";
      const desc =
        opts.desc ??
        "Vista lateral esquemática sin escala. Las zonas se distinguen por posición y etiqueta, no solo por color.";
      const active = opts.activeZoneId ?? null;
      const selected = opts.selectedPartId ?? null;
      const out = [];
      out.push(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + num(schematic.width) + " " + num(schematic.height) +
          '" preserveAspectRatio="xMidYMid meet" role="img" aria-labelledby="gtv3d-schematic-title gtv3d-schematic-desc">',
      );
      out.push('<title id="gtv3d-schematic-title">' + escapeXml(title) + "</title>");
      out.push('<desc id="gtv3d-schematic-desc">' + escapeXml(desc) + "</desc>");
      out.push('<rect x="0" y="0" width="' + num(schematic.width) + '" height="' + num(schematic.height) + '" fill="#0e131a"/>');
      out.push(
        '<line x1="0" y1="' + num(schematic.groundY) + '" x2="' + num(schematic.width) + '" y2="' + num(schematic.groundY) +
          '" stroke="#6d7b8d" stroke-width="1.5" stroke-dasharray="6 4"/>',
      );
      for (const r of schematic.rects) {
        const isActive = active === null || r.zoneId === active;
        const fillOpacity = r.role === "cover" ? (isActive ? 0.1 : 0.05) : isActive ? 0.34 : 0.12;
        const strokeOpacity = isActive ? 0.85 : 0.3;
        const isSelected = r.partId === selected;
        out.push(
          '<rect data-part="' + escapeXml(r.partId) + '" data-zone="' + escapeXml(r.zoneId) + '" x="' + num(r.x) + '" y="' + num(r.y) +
            '" width="' + num(r.w) + '" height="' + num(r.h) + '" fill="' + rgb(r.color) + '" fill-opacity="' + fillOpacity +
            '" stroke="' + (isSelected ? "#ffb224" : rgb(r.color)) + '" stroke-opacity="' + strokeOpacity + '" stroke-width="' + (isSelected ? 2.5 : 1) + '"/>',
        );
      }
      for (const m of schematic.markers) {
        if (active !== null && m.zoneId !== active) continue;
        out.push(
          '<circle data-marker="' + escapeXml(m.markerId) + '" cx="' + num(m.x) + '" cy="' + num(m.y) +
            '" r="5" fill="#0e131a" stroke="#ffb224" stroke-width="2"/>',
        );
      }
      out.push("</svg>");
      return out.join("");
    }

    return { buildSideSchematic, escapeXml, schematicToSvg, SCHEMATIC_SCALE, SCHEMATIC_PAD };
  })();
  __gtv3d_modules["layout.js"] = (function () {
    // packages/viewer-3d/src/layout.js
    // Colocación de etiquetas en pantalla sin solapes (lógica pura).

    const { clamp } = __gtv3d_modules["math3d.js"];

    function overlaps(ax, ay, aw, ah, bx, by, bw, bh) {
      return ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah;
    }

    // items: [{ id, x, y }] en píxeles. Devuelve [{ id, x, y, chipX, chipY, chipW, chipH }].
    function layoutChips(items, viewport, opts = {}) {
      const chipW = opts.chipWidth ?? 170;
      const chipH = opts.chipHeight ?? 22;
      const gap = opts.gap ?? 4;
      const offsetX = opts.offsetX ?? 16;
      const offsetY = opts.offsetY ?? -(chipH / 2);
      const ordered = items
        .map((it) => ({ id: it.id, x: it.x, y: it.y }))
        .sort((a, b) => a.y - b.y || a.x - b.x || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      const placed = [];
      for (const item of ordered) {
        const chipX = clamp(item.x + offsetX, 4, Math.max(4, viewport.width - chipW - 4));
        let chipY = clamp(item.y + offsetY, 4, Math.max(4, viewport.height - chipH - 4));
        for (let guard = 0; guard < 40; guard++) {
          const hit = placed.find((p) => overlaps(p.chipX, p.chipY, chipW, chipH, chipX, chipY, chipW, chipH));
          if (hit === undefined) break;
          const below = hit.chipY + chipH + gap;
          if (below + chipH <= viewport.height - 4) {
            chipY = below;
          } else {
            const above = hit.chipY - chipH - gap;
            if (above < 4) break;
            chipY = above;
          }
        }
        placed.push({ id: item.id, x: item.x, y: item.y, chipX, chipY, chipW, chipH });
      }
      return placed;
    }

    return { layoutChips };
  })();
  __gtv3d_modules["perf.js"] = (function () {
    // packages/viewer-3d/src/perf.js
    // Vigilancia de rendimiento para la degradación automática a 2D (lógica pura).
    // Mide el intervalo entre fotogramas mientras hay interacción; si la media supera el umbral
    // durante una ventana mínima, el visor cambia a 2D. El umbral es configurable y aún no está
    // calibrado con un equipo de referencia (ADR-0004, regla verificable 7: pendiente).

    const DEFAULT_PERF = Object.freeze({ thresholdMs: 50, windowSize: 30, minSamples: 20 });

    function pushSample(samples, ms, windowSize = DEFAULT_PERF.windowSize) {
      if (!Number.isFinite(ms) || ms < 0) return samples;
      const next = samples.concat([ms]);
      return next.length > windowSize ? next.slice(next.length - windowSize) : next;
    }

    function averageMs(samples) {
      if (samples.length === 0) return 0;
      let sum = 0;
      for (const s of samples) sum += s;
      return sum / samples.length;
    }

    function shouldDegrade(samples, config = DEFAULT_PERF) {
      if (samples.length < config.minSamples) return false;
      return averageMs(samples) > config.thresholdMs;
    }

    return { pushSample, averageMs, shouldDegrade, DEFAULT_PERF };
  })();
  __gtv3d_modules["materials.js"] = (function () {
    // packages/viewer-3d/src/materials.js
    // Aspecto por nombre de material del modelo fiel de terceros.
    // El GLB no trae texturas: cada malla se dibuja con un color base y parámetros de luz.
    // Este módulo solo decide cómo se pinta (presentación); no contiene datos técnicos del vehículo.
    // La asignación es heurística por nombre de material y NO está verificada contra el coche real:
    // sirve para que el modelo se lea como coche (pintura, cristal, goma, llanta, pilotos), no como dato.

    const PAINT_PRESETS = Object.freeze({
      perla: Object.freeze({ id: "perla", label: "Blanco perla", color: Object.freeze([0.93, 0.93, 0.9]) }),
      azul: Object.freeze({ id: "azul", label: "Azul", color: Object.freeze([0.07, 0.22, 0.5]) }),
      rojo: Object.freeze({ id: "rojo", label: "Rojo", color: Object.freeze([0.58, 0.06, 0.07]) }),
      grafito: Object.freeze({ id: "grafito", label: "Grafito", color: Object.freeze([0.15, 0.16, 0.18]) }),
    });

    const DEFAULT_PAINT = "perla";

    const KINDS = Object.freeze({
      paint: { metallic: 0.55, roughness: 0.2 },
      glass: { metallic: 0.0, roughness: 0.05, opacity: 0.42 },
      lampGlass: { metallic: 0.1, roughness: 0.12, opacity: 0.72, emissive: [0.5, 0.03, 0.02] },
      tire: { metallic: 0.0, roughness: 0.92 },
      rim: { metallic: 0.85, roughness: 0.26 },
      chrome: { metallic: 1.0, roughness: 0.1 },
      lamp: { metallic: 0.1, roughness: 0.18, emissive: [0.85, 0.06, 0.04] },
      trim: { metallic: 0.05, roughness: 0.7 },
      plastic: { metallic: 0.0, roughness: 0.8 },
      default: { metallic: 0.0, roughness: 0.6 },
    });

    // Reglas por nombre. El orden importa: las específicas van primero.
    const RULES = [
      { kind: "glass", test: /^glass\.002$/i, color: [0.03, 0.04, 0.06] },
      { kind: "lampGlass", test: /^r_glass/i, color: [0.5, 0.04, 0.03] },
      { kind: "lampGlass", test: /^glass\.001$/i, color: [0.5, 0.04, 0.03] },
      { kind: "paint", test: /^body/i },
      { kind: "tire", test: /^gum/i, color: [0.035, 0.035, 0.04] },
      { kind: "rim", test: /^silver/i, color: [0.74, 0.76, 0.79] },
      { kind: "chrome", test: /chrome/i, color: [0.9, 0.91, 0.93] },
      { kind: "lamp", test: /^red/i, color: [0.6, 0.03, 0.03] },
      { kind: "trim", test: /^black/i, color: [0.03, 0.03, 0.035] },
      { kind: "chrome", test: /^logo/i, color: [0.86, 0.87, 0.89] },
      { kind: "plastic", test: /^material/i, color: [0.19, 0.19, 0.2] },
    ];

    function materialKind(name) {
      const rule = RULES.find((r) => r.test.test(typeof name === "string" ? name : ""));
      return rule === undefined ? "default" : rule.kind;
    }

    // Devuelve el aspecto con el que se dibuja una malla: color, opacidad, metal y rugosidad.
    // options.paint elige el color de la carrocería (PAINT_PRESETS).
    function appearanceFor(material, options = {}) {
      const name = material && typeof material.name === "string" ? material.name : "";
      const baseColor = material && Array.isArray(material.baseColorFactor) ? material.baseColorFactor : [1, 1, 1, 1];
      const rule = RULES.find((r) => r.test.test(name));
      const kind = rule === undefined ? "default" : rule.kind;
      const params = KINDS[kind] ?? KINDS.default;
      let color = rule !== undefined && rule.color !== undefined ? rule.color.slice() : baseColor.slice(0, 3);
      if (kind === "paint") {
        const preset = PAINT_PRESETS[options.paint] ?? PAINT_PRESETS[DEFAULT_PAINT];
        color = preset.color.slice();
      }
      const opacity = params.opacity ?? 1;
      return {
        kind,
        color,
        opacity,
        metallic: params.metallic,
        roughness: params.roughness,
        emissive: (params.emissive ?? [0, 0, 0]).slice(),
        transparent: opacity < 1,
      };
    }

    return { materialKind, appearanceFor, PAINT_PRESETS, DEFAULT_PAINT };
  })();
  __gtv3d_modules["light-rig.js"] = (function () {
    // packages/viewer-3d/src/light-rig.js
    // Rig de iluminación y utilidades del modelo PBR de presentación (tercera pasada de realismo).
    // Módulo puro y determinista, sin DOM ni WebGL: lo comparten el renderizador WebGL
    // (src/renderer-webgl.js, que genera su GLSL a partir de estas constantes) y la herramienta de
    // vistas previas (tools/preview.ts, que evalúa la misma fórmula en JS). Así el antes/después de
    // las vistas previas es representativo de lo que pinta el navegador.
    //
    // No contiene reglas de dominio ni datos del vehículo: solo cómo se ilumina lo que se dibuja.

    const { normalize3, cross3, dot3 } = __gtv3d_modules["math3d.js"];

    function norm(v) {
      return normalize3(v);
    }

    function fixed(v) {
      return Number(v).toFixed(6);
    }

    // Direcciones HACIA cada luz (mundo, Y arriba). La clave es cálida y viene de arriba-delante;
    // el relleno es frío y lateral; el contraluz perfila el lado opuesto.
    const KEY_DIR = Object.freeze(norm([0.35, 0.8, 0.5]));
    const FILL_DIR = Object.freeze(norm([-0.45, 0.3, -0.6]));
    const RIM_DIR = Object.freeze(norm([-0.72, 0.3, 0.62]));
    const KEY_COLOR = Object.freeze([1.0, 0.94, 0.84]);
    const FILL_COLOR = Object.freeze([0.62, 0.76, 1.0]);
    const RIM_COLOR = Object.freeze([0.86, 0.93, 1.0]);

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

    const SOFTBOXES = Object.freeze([
      // Panel grande cenital (banco de luz: reflejo alargado y brillante en pintura y cromo).
      softbox([0.22, 0.92, 0.32], [-0.3, 0.2, 0.93], [1.0, 0.97, 0.92], 10.5, 0.62, 0.3, 0.1),
      // Tira lateral fría.
      softbox([0.92, 0.3, -0.25], [0, 1, 0], [0.78, 0.88, 1.0], 5.0, 0.14, 0.66, 0.08),
      // Panel cálido del otro lado.
      softbox([-0.58, 0.42, 0.7], [0, 1, 0], [1.0, 0.88, 0.74], 3.2, 0.22, 0.4, 0.12),
    ]);

    // Presets de luz (lineales). tech: modelo técnico, fórmula original sin tocar. El resto usa PBR
    // con tone mapping fílmico y gamma. Valores de PRESENTACIÓN, no son una medida real.
    const LIGHT_TECHNICAL = Object.freeze({
      ambient: 0.32, sky: 0, key: 0.42, fill: 0, rim: 0, head: 0.3, spec: 0, exposure: 1, pbr: 0,
    });
    const LIGHT_EXTERNAL = Object.freeze({
      ambient: 0.1, sky: 0.36, key: 2.9, fill: 0.3, rim: 0.5, head: 0.1, spec: 0.95, exposure: 0.95, pbr: 1,
    });
    const LIGHT_WORKSHOP = Object.freeze({
      ambient: 0.1, sky: 0.34, key: 2.7, fill: 0.32, rim: 0.42, head: 0.08, spec: 0.9, exposure: 0.95, pbr: 1,
    });
    // Luz extra de taller para el vano con el capó abierto: más relleno y luz de cámara para que la
    // cavidad se lea desde arriba-delante sin superficies negras sobre negro.
    const LIGHT_BAY = Object.freeze({
      ambient: 0.1, sky: 0.34, key: 3.1, fill: 0.38, rim: 0.5, head: 0.15, spec: 0.9, exposure: 0.95, pbr: 1,
    });

    const BAY_EMISSIVE_FILL = Object.freeze([0.03, 0.032, 0.036]);
    const WORKSHOP_SKY = Object.freeze([0.55, 0.6, 0.68]);
    const WORKSHOP_GROUND = Object.freeze([0.2, 0.21, 0.23]);
    const STUDIO_SKY = Object.freeze([0.62, 0.68, 0.78]);
    const STUDIO_GROUND = Object.freeze([0.1, 0.11, 0.13]);

    // Detalle superficial procedural (determinista, sin texturas): por tipo de superficie.
    //  freq: frecuencia del grano (1/m); bump: fuerza de la micro-perturbación de normal;
    //  roughVar: variación de rugosidad; albedoVar: variación de albedo; dust: polvo en recovecos.
    const SURFACES = Object.freeze({
      smooth: 0,
      castAlu: 1,
      plastic: 2,
      rubber: 3,
      brushed: 4,
      painted: 5,
      polished: 6,
      brillo: 7,
    });
    const SURFACE_DETAIL = Object.freeze({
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
    function acesTone(x) {
      const a = 2.51;
      const b = 0.03;
      const c = 2.43;
      const d = 0.59;
      const e = 0.14;
      const v = (x * (a * x + b)) / (x * (c * x + d) + e);
      return v < 0 ? 0 : v > 1 ? 1 : v;
    }

    function gammaEncode(v) {
      return Math.pow(v < 0 ? 0 : v > 1 ? 1 : v, 1 / 2.2);
    }

    function smoothstep(e0, e1, x) {
      const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    }

    // Reflejo analítico del entorno para un vector R (normalizado). Devuelve color lineal.
    function envReflection(r, roughness, sky, ground, out = [0, 0, 0]) {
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

    function hash31(x, y, z) {
      let px = fract(x * 0.1031);
      let py = fract(y * 0.1031);
      let pz = fract(z * 0.1031);
      const d = px * (py + 33.33) + py * (pz + 33.33) + pz * (px + 33.33);
      px += d;
      py += d;
      pz += d;
      return fract((px + py) * pz);
    }

    function valueNoise3(x, y, z) {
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
    function detailWeight(cyclesPerPixel) {
      const t = Math.min(1, Math.max(0, (cyclesPerPixel - 0.25) / (0.7 - 0.25)));
      return 1 - t * t * (3 - 2 * t);
    }

    // Sombreado PBR por píxel (misma fórmula que el shader del renderizador WebGL).
    // input: { albedo:[r,g,b], metallic, roughness, surface, n:[x,y,z], v:[x,y,z] (hacia el ojo),
    //          world:[x,y,z], ao (0..1), shadow (0..1 visibilidad de la luz clave),
    //          light, sky:[r,g,b], ground:[r,g,b], detail (true para aplicar grano procedural),
    //          pixelAngle (rad/px), viewDistance (m ojo→fragmento) }
    // Devuelve color en espacio de pantalla (0..1) con tone mapping y gamma.
    function shadePbr(input, out = [0, 0, 0]) {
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
    function pbrGlsl() {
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

    return { acesTone, gammaEncode, envReflection, hash31, valueNoise3, detailWeight, shadePbr, pbrGlsl, KEY_DIR, FILL_DIR, RIM_DIR, KEY_COLOR, FILL_COLOR, RIM_COLOR, SOFTBOXES, LIGHT_TECHNICAL, LIGHT_EXTERNAL, LIGHT_WORKSHOP, LIGHT_BAY, BAY_EMISSIVE_FILL, WORKSHOP_SKY, WORKSHOP_GROUND, STUDIO_SKY, STUDIO_GROUND, SURFACES, SURFACE_DETAIL };
  })();
  __gtv3d_modules["renderer-webgl.js"] = (function () {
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

    const { appearanceFor } = __gtv3d_modules["materials.js"];
    const { BAY_EMISSIVE_FILL, KEY_DIR, LIGHT_BAY, LIGHT_EXTERNAL, LIGHT_TECHNICAL, LIGHT_WORKSHOP, STUDIO_GROUND, STUDIO_SKY, WORKSHOP_GROUND, WORKSHOP_SKY, pbrGlsl } = __gtv3d_modules["light-rig.js"];
    const { mat4LookAt, mat4Multiply, transformPoint4 } = __gtv3d_modules["math3d.js"];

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
    function shadowMatrixForBox(box, lightDir) {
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

    function createWebglRenderer(canvas, scene) {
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

    return { shadowMatrixForBox, createWebglRenderer };
  })();
  __gtv3d_modules["glb.js"] = (function () {
    // packages/viewer-3d/src/glb.js
    // Cargador propio de GLB/glTF 2.0 binario (sin dependencias ni red): cabecera, chunks JSON y BIN,
    // nodos con jerarquía y transformación, mallas con primitivas TRIANGLES, normales e índices.
    // Lógica pura: no toca DOM ni WebGL, así que se prueba desde Node (test/glb.test.ts).
    // No contiene reglas de dominio: solo convierte bytes en geometría que el visor dibuja.
    // Límites de esta fase: sin animaciones, sin skins, sin texturas, sin accesores dispersos, sin
    // buffers externos y sin primitivas que no sean TRIANGLES (se avisa y se omiten).

    const { mat4FromTrs, mat4Identity, mat4Multiply, normalize3, rayAabb, rayTriangle } = __gtv3d_modules["math3d.js"];

    const GLB_MAGIC = 0x46546c67; // "glTF"
    const GLB_VERSION = 2;
    const CHUNK_JSON = 0x4e4f534a; // "JSON"
    const CHUNK_BIN = 0x004e4942; // "BIN\0"
    const MODE_TRIANGLES = 4;

    const FLOAT = 5126;
    const UNSIGNED_BYTE = 5121;
    const UNSIGNED_SHORT = 5123;
    const UNSIGNED_INT = 5125;
    const TYPE_SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };

    function toBytes(input) {
      if (input instanceof Uint8Array) return input;
      if (typeof ArrayBuffer !== "undefined" && input instanceof ArrayBuffer) return new Uint8Array(input);
      if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
      return null;
    }

    function decodeUtf8(bytes) {
      if (typeof TextDecoder === "function") return new TextDecoder("utf-8").decode(bytes);
      let out = "";
      for (let i = 0; i < bytes.length; i++) out += String.fromCharCode(bytes[i]);
      return out;
    }

    function failure(error, warnings = []) {
      return { ok: false, error, json: null, bin: null, byteLength: 0, warnings };
    }

    // Lee la cabecera y los chunks de un GLB. Nunca lanza: devuelve { ok, error, json, bin, warnings }.
    function parseGlb(input) {
      const bytes = toBytes(input);
      if (bytes === null) return failure("entrada no válida: se esperaba un ArrayBuffer o un Uint8Array");
      if (bytes.length < 12) return failure("cabecera incompleta: el fichero mide menos de 12 bytes");
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      if (view.getUint32(0, true) !== GLB_MAGIC) return failure("no es un fichero GLB (la firma no es glTF)");
      const version = view.getUint32(4, true);
      if (version !== GLB_VERSION) return failure("versión de glTF no admitida: " + String(version));
      const declared = view.getUint32(8, true);
      if (declared > bytes.length) return failure("la longitud declarada (" + String(declared) + ") supera el fichero");

      const warnings = [];
      if (declared < bytes.length) warnings.push("el fichero tiene " + String(bytes.length - declared) + " bytes después del final declarado");
      let json = null;
      let bin = null;
      let offset = 12;
      const end = Math.min(declared, bytes.length);
      while (offset + 8 <= end) {
        const length = view.getUint32(offset, true);
        const type = view.getUint32(offset + 4, true);
        const start = offset + 8;
        if (start + length > bytes.length) return failure("un chunk se sale del fichero", warnings);
        if (type === CHUNK_JSON) {
          if (json !== null) return failure("hay más de un chunk JSON", warnings);
          try {
            json = JSON.parse(decodeUtf8(bytes.subarray(start, start + length)));
          } catch (err) {
            return failure("el chunk JSON no es JSON válido: " + (err && err.message ? err.message : String(err)), warnings);
          }
        } else if (type === CHUNK_BIN) {
          if (bin !== null) return failure("hay más de un chunk BIN", warnings);
          bin = bytes.subarray(start, start + length);
        } else {
          warnings.push("se omite un chunk de tipo desconocido (0x" + type.toString(16) + ")");
        }
        offset = start + length;
      }
      if (json === null || typeof json !== "object" || Array.isArray(json)) return failure("falta el chunk JSON", warnings);

      const buffers = Array.isArray(json.buffers) ? json.buffers : [];
      if (buffers.some((b) => typeof b.uri === "string")) {
        return failure("el GLB declara buffers externos (uri): esta fase solo admite el chunk BIN incrustado", warnings);
      }
      if (bin === null && buffers.length > 0) return failure("el GLB declara un buffer pero no trae chunk BIN", warnings);
      if (bin !== null && buffers.length > 0 && typeof buffers[0].byteLength === "number" && buffers[0].byteLength > bin.byteLength) {
        return failure("el chunk BIN es más corto que el buffer declarado", warnings);
      }
      return { ok: true, error: null, json, bin, byteLength: bytes.length, warnings };
    }

    function readFloats(bin, bufferViews, accessor) {
      if (accessor === undefined || accessor === null) return null;
      if (accessor.componentType !== FLOAT) return null;
      if (accessor.sparse !== undefined) return null;
      const size = TYPE_SIZE[accessor.type];
      if (size === undefined) return null;
      const bufferView = bufferViews[accessor.bufferView];
      if (bufferView === undefined || bufferView === null || (bufferView.buffer ?? 0) !== 0) return null;
      const count = accessor.count;
      if (!Number.isInteger(count) || count < 0) return null;
      const stride = typeof bufferView.byteStride === "number" ? bufferView.byteStride : size * 4;
      if (stride < size * 4) return null;
      const start = (bufferView.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
      if (start < 0 || start + (count - 1) * stride + size * 4 > bin.byteLength) return null;
      const view = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
      const out = new Float32Array(count * size);
      for (let i = 0; i < count; i++) {
        const base = start + i * stride;
        for (let k = 0; k < size; k++) out[i * size + k] = view.getFloat32(base + k * 4, true);
      }
      return out;
    }

    function readIndices(bin, bufferViews, accessor) {
      if (accessor === undefined || accessor === null) return null;
      if (accessor.sparse !== undefined) return null;
      if (accessor.type !== "SCALAR") return null;
      const bufferView = bufferViews[accessor.bufferView];
      if (bufferView === undefined || bufferView === null || (bufferView.buffer ?? 0) !== 0) return null;
      const count = accessor.count;
      if (!Number.isInteger(count) || count < 0) return null;
      const width = accessor.componentType === UNSIGNED_BYTE ? 1 : accessor.componentType === UNSIGNED_SHORT ? 2 : accessor.componentType === UNSIGNED_INT ? 4 : 0;
      if (width === 0) return null;
      const stride = typeof bufferView.byteStride === "number" ? bufferView.byteStride : width;
      if (stride < width) return null;
      const start = (bufferView.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
      if (start < 0 || start + (count - 1) * stride + width > bin.byteLength) return null;
      const view = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
      const out = new Uint32Array(count);
      for (let i = 0; i < count; i++) {
        const base = start + i * stride;
        out[i] = width === 1 ? view.getUint8(base) : width === 2 ? view.getUint16(base, true) : view.getUint32(base, true);
      }
      return out;
    }

    function nodeMatrix(node) {
      if (Array.isArray(node.matrix) && node.matrix.length === 16) return node.matrix.slice();
      return mat4FromTrs(node.translation ?? [0, 0, 0], node.rotation ?? [0, 0, 0, 1], node.scale ?? [1, 1, 1]);
    }

    function materialInfo(materials, index) {
      const material = Number.isInteger(index) ? materials[index] ?? null : null;
      const factor = material && material.pbrMetallicRoughness ? material.pbrMetallicRoughness.baseColorFactor : null;
      const alphaMode = material && (material.alphaMode === "BLEND" || material.alphaMode === "MASK") ? material.alphaMode : "OPAQUE";
      return {
        name: material && typeof material.name === "string" ? material.name : null,
        baseColorFactor: Array.isArray(factor) && factor.length === 4 ? factor.slice() : [1, 1, 1, 1],
        alphaMode,
        doubleSided: material !== null && material.doubleSided === true,
        hasBaseColorTexture: material !== null && material.pbrMetallicRoughness !== undefined && material.pbrMetallicRoughness !== null && material.pbrMetallicRoughness.baseColorTexture !== undefined,
      };
    }

    function aabbOf(positions) {
      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < positions.length; i += 3) {
        for (let k = 0; k < 3; k++) {
          const v = positions[i + k];
          if (v < min[k]) min[k] = v;
          if (v > max[k]) max[k] = v;
        }
      }
      return { min, max };
    }

    function aabbUnion(a, b) {
      return {
        min: [Math.min(a.min[0], b.min[0]), Math.min(a.min[1], b.min[1]), Math.min(a.min[2], b.min[2])],
        max: [Math.max(a.max[0], b.max[0]), Math.max(a.max[1], b.max[1]), Math.max(a.max[2], b.max[2])],
      };
    }

    function transformPositions(positions, matrix) {
      for (let i = 0; i < positions.length; i += 3) {
        const x = positions[i];
        const y = positions[i + 1];
        const z = positions[i + 2];
        positions[i] = matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12];
        positions[i + 1] = matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13];
        positions[i + 2] = matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14];
      }
    }

    function transformNormals(normals, matrix) {
      for (let i = 0; i < normals.length; i += 3) {
        const x = normals[i];
        const y = normals[i + 1];
        const z = normals[i + 2];
        const n = normalize3([
          matrix[0] * x + matrix[4] * y + matrix[8] * z,
          matrix[1] * x + matrix[5] * y + matrix[9] * z,
          matrix[2] * x + matrix[6] * y + matrix[10] * z,
        ]);
        normals[i] = n[0];
        normals[i + 1] = n[1];
        normals[i + 2] = n[2];
      }
    }

    // Sin normales en el fichero: se calculan por cara y se desindexa la malla (un vértice por esquina).
    function flatNormals(positions, indices) {
      const count = indices.length;
      const outPositions = new Float32Array(count * 3);
      const outNormals = new Float32Array(count * 3);
      const outIndices = new Uint32Array(count);
      for (let t = 0; t < count; t += 3) {
        const a = indices[t] * 3;
        const b = indices[t + 1] * 3;
        const c = indices[t + 2] * 3;
        const p0 = [positions[a], positions[a + 1], positions[a + 2]];
        const p1 = [positions[b], positions[b + 1], positions[b + 2]];
        const p2 = [positions[c], positions[c + 1], positions[c + 2]];
        const e1 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
        const e2 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
        const n = normalize3([e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]);
        const corners = [p0, p1, p2];
        for (let k = 0; k < 3; k++) {
          const o = (t + k) * 3;
          outPositions[o] = corners[k][0];
          outPositions[o + 1] = corners[k][1];
          outPositions[o + 2] = corners[k][2];
          outNormals[o] = n[0];
          outNormals[o + 1] = n[1];
          outNormals[o + 2] = n[2];
          outIndices[t + k] = t + k;
        }
      }
      return { positions: outPositions, normals: outNormals, indices: outIndices };
    }

    // Convierte un GLB ya leído en un modelo dibujable: mallas en el espacio del mundo del fichero,
    // con material, caja envolvente y recuentos. Nunca lanza: devuelve { ok, error, warnings, ... }.
    function buildGlbModel(glb, options = {}) {
      if (glb === null || typeof glb !== "object" || glb.ok !== true) {
        return { ok: false, error: glb && glb.error ? glb.error : "GLB no válido", warnings: [], meshes: [], bounds: null, triangleCount: 0, vertexCount: 0, asset: null, materials: [], nodeCount: 0 };
      }
      const json = glb.json;
      const bin = glb.bin;
      const warnings = Array.isArray(glb.warnings) ? glb.warnings.slice() : [];
      if (bin === null || bin === undefined) {
        return { ok: false, error: "el GLB no trae datos binarios", warnings, meshes: [], bounds: null, triangleCount: 0, vertexCount: 0, asset: null, materials: [], nodeCount: 0 };
      }
      const nodes = Array.isArray(json.nodes) ? json.nodes : [];
      const meshDefs = Array.isArray(json.meshes) ? json.meshes : [];
      const accessors = Array.isArray(json.accessors) ? json.accessors : [];
      const bufferViews = Array.isArray(json.bufferViews) ? json.bufferViews : [];
      const materials = Array.isArray(json.materials) ? json.materials : [];
      const scenes = Array.isArray(json.scenes) ? json.scenes : [];
      if (Array.isArray(json.animations) && json.animations.length > 0) warnings.push("el fichero declara animaciones: esta fase no las reproduce");
      if (Array.isArray(json.skins) && json.skins.length > 0) warnings.push("el fichero declara skins: esta fase no las reproduce");
      if (Array.isArray(json.images) && json.images.length > 0) warnings.push("el fichero declara imágenes: esta fase no carga texturas");

      const sceneIndex = Number.isInteger(options.scene) ? options.scene : 0;
      const scene = scenes[sceneIndex] ?? null;
      let roots;
      if (scene !== null && Array.isArray(scene.nodes)) {
        roots = scene.nodes.filter((i) => Number.isInteger(i) && i >= 0 && i < nodes.length);
      } else {
        const child = new Set();
        for (const node of nodes) for (const c of Array.isArray(node.children) ? node.children : []) child.add(c);
        roots = nodes.map((_n, i) => i).filter((i) => !child.has(i));
      }

      const meshes = [];
      const usedMaterials = [];
      let bounds = null;
      let triangleCount = 0;
      let vertexCount = 0;

      const visit = (index, parentMatrix, path) => {
        if (path.includes(index)) {
          warnings.push("se omite un ciclo de nodos en " + String(index));
          return;
        }
        const node = nodes[index];
        if (node === undefined || node === null) return;
        const world = mat4Multiply(parentMatrix, nodeMatrix(node));
        if (Number.isInteger(node.mesh) && meshDefs[node.mesh] !== undefined) {
          const def = meshDefs[node.mesh];
          const primitives = Array.isArray(def.primitives) ? def.primitives : [];
          primitives.forEach((prim, pi) => {
            const label = (typeof node.name === "string" ? node.name : "nodo " + String(index)) + " · primitiva " + String(pi);
            const mode = prim.mode === undefined ? MODE_TRIANGLES : prim.mode;
            if (mode !== MODE_TRIANGLES) {
              warnings.push("se omite " + label + ": modo " + String(mode) + " (solo se admiten TRIANGLES)");
              return;
            }
            const attributes = prim.attributes ?? {};
            const positions = readFloats(bin, bufferViews, accessors[attributes.POSITION]);
            if (positions === null) {
              warnings.push("se omite " + label + ": POSITION no admitida (se requiere FLOAT sin accesor disperso)");
              return;
            }
            let indices = prim.indices === undefined ? null : readIndices(bin, bufferViews, accessors[prim.indices]);
            if (prim.indices !== undefined && indices === null) {
              warnings.push("se omite " + label + ": índices no admitidos");
              return;
            }
            if (indices === null) {
              indices = new Uint32Array(positions.length / 3);
              for (let i = 0; i < indices.length; i++) indices[i] = i;
            }
            const vertexTotal = positions.length / 3;
            let maxIndex = 0;
            for (let i = 0; i < indices.length; i++) if (indices[i] > maxIndex) maxIndex = indices[i];
            if (maxIndex >= vertexTotal) {
              warnings.push("se omite " + label + ": un índice apunta fuera de los vértices");
              return;
            }
            transformPositions(positions, world);
            let normals = attributes.NORMAL === undefined ? null : readFloats(bin, bufferViews, accessors[attributes.NORMAL]);
            let finalPositions = positions;
            let finalIndices = indices;
            if (normals !== null && normals.length === positions.length) {
              transformNormals(normals, world);
            } else {
              if (normals !== null) warnings.push(label + ": las normales no cuadran con los vértices; se calculan por cara");
              const flat = flatNormals(positions, indices);
              finalPositions = flat.positions;
              normals = flat.normals;
              finalIndices = flat.indices;
            }
            const material = materialInfo(materials, prim.material);
            if (material.hasBaseColorTexture) warnings.push(label + ": la textura baseColor se ignora (esta fase no carga texturas)");
            const aabb = aabbOf(finalPositions);
            bounds = bounds === null ? aabb : aabbUnion(bounds, aabb);
            const triangles = finalIndices.length / 3;
            triangleCount += triangles;
            vertexCount += finalPositions.length / 3;
            if (!usedMaterials.some((m) => m.name === material.name && m.alphaMode === material.alphaMode)) usedMaterials.push(material);
            meshes.push({
              key: "m" + String(node.mesh) + "p" + String(pi),
              name: typeof node.name === "string" ? node.name : null,
              meshName: typeof def.name === "string" ? def.name : null,
              material,
              positions: finalPositions,
              normals,
              indices: finalIndices,
              vertexCount: finalPositions.length / 3,
              triangleCount: triangles,
              aabb,
            });
          });
        }
        const children = Array.isArray(node.children) ? node.children : [];
        for (const child of children) {
          if (Number.isInteger(child) && child >= 0 && child < nodes.length) visit(child, world, path.concat([index]));
        }
      };

      for (const root of roots) visit(root, mat4Identity(), []);
      if (meshes.length === 0) {
        return { ok: false, error: "el GLB no contiene ninguna malla TRIANGLES dibujable", warnings, meshes: [], bounds: null, triangleCount: 0, vertexCount: 0, asset: null, materials: [], nodeCount: nodes.length };
      }
      return {
        ok: true,
        error: null,
        warnings,
        meshes,
        bounds,
        triangleCount,
        vertexCount,
        asset: json.asset ?? null,
        materials: usedMaterials,
        nodeCount: nodes.length,
      };
    }

    // Colocación de presentación por defecto: el modelo de terceros se ajusta al largo del modelo
    // técnico de la escena y se centra en el origen del visor. NO es una verificación de cotas.
    const DEFAULT_PLACEMENT = Object.freeze({ length: 4.24, centerX: 0, centerZ: 0, groundY: 0, reverse: false });

    // Transforma el modelo al sistema del visor (X hacia delante, Y arriba, Z hacia la derecha),
    // a partir de un modelo glTF con Y arriba y el largo en Z. Muta el modelo y lo devuelve.
    // El eje del largo y qué extremo es el frente son una suposición de presentación documentada.
    function placeGlbModel(model, placement = {}) {
      if (model === null || typeof model !== "object" || model.ok !== true || model.bounds === null) return model;
      const p = { ...DEFAULT_PLACEMENT, ...placement };
      const min = model.bounds.min;
      const max = model.bounds.max;
      const lengthZ = max[2] - min[2];
      if (!(lengthZ > 0)) return model;
      const scale = p.length / lengthZ;
      const midX = (min[0] + max[0]) / 2;
      const midZ = (min[2] + max[2]) / 2;
      const sign = p.reverse ? -1 : 1;
      for (const mesh of model.meshes) {
        const pos = mesh.positions;
        for (let i = 0; i < pos.length; i += 3) {
          const mx = pos[i];
          const my = pos[i + 1];
          const mz = pos[i + 2];
          pos[i] = sign * (mz - midZ) * scale + p.centerX;
          pos[i + 1] = (my - min[1]) * scale + p.groundY;
          pos[i + 2] = -sign * (mx - midX) * scale + p.centerZ;
        }
        const nrm = mesh.normals;
        for (let i = 0; i < nrm.length; i += 3) {
          const nx = nrm[i];
          const ny = nrm[i + 1];
          const nz = nrm[i + 2];
          nrm[i] = sign * nz;
          nrm[i + 1] = ny;
          nrm[i + 2] = -sign * nx;
        }
        mesh.aabb = aabbOf(pos);
      }
      model.bounds = model.meshes.reduce((acc, mesh) => (acc === null ? mesh.aabb : aabbUnion(acc, mesh.aabb)), null);
      model.placement = { scale, length: p.length, centerX: p.centerX, centerZ: p.centerZ, groundY: p.groundY, reverse: p.reverse === true };
      return model;
    }

    // --- Capó practicable -------------------------------------------------------------------------
    // El GLB fiel trae el capó fundido con las aletas en una sola malla de carrocería. Para poder abrirlo
    // se extraen SUS triángulos (los que caen en una región de presentación calibrada sobre este GLB)
    // a una malla aparte con bisagra; la carrocería conserva el resto. Con el capó cerrado (ángulo 0)
    // los triángulos vuelven exactamente a su sitio, así que el coche se ve como antes.
    //
    // La región es una decisión de MODELADO (presentación), no un dato del vehículo ni del pack:
    //   - x1 = borde delantero del vano (maxX - 0.245 m) y x0 = base del parabrisas (maxX - 1.50 m)
    //   - |z| <= 0.795 m (semiancho del capó) y altura y >= 0.615 m (por encima del parachoques)
    //   - la malla candidata es la malla de carrocería con más triángulos dentro de la región.
    // Si el modelo no tiene una malla así (modelo técnico, fixtures, otro coche), no se toca nada.

    const HOOD_REGION = Object.freeze({
      fromFrontToEdge: 0.245,
      fromFrontToCowl: 1.5,
      halfWidth: 0.795,
      yMin: 0.615,
      pivotForward: 0.03,
      pivotY: 0.87,
    });

    function centroidInHood(positions, a, b, c, region) {
      const cx = (positions[a] + positions[b] + positions[c]) / 3;
      const cy = (positions[a + 1] + positions[b + 1] + positions[c + 1]) / 3;
      const cz = (positions[a + 2] + positions[b + 2] + positions[c + 2]) / 3;
      return cx >= region.x0 && cx <= region.x1 && Math.abs(cz) <= region.halfWidth && cy >= region.yMin;
    }

    // Separa el capó del modelo ya colocado (placeGlbModel). Muta el modelo y devuelve
    // { ok, triangles, pivot, region } o { ok: false, reason } sin lanzar.
    function detachHood(model, options = {}) {
      if (model === null || typeof model !== "object" || model.ok !== true || model.bounds === null || !Array.isArray(model.meshes)) {
        return { ok: false, reason: "modelo_invalido", triangles: 0, pivot: null, region: null };
      }
      if (model.hood !== undefined && model.hood !== null) {
        return { ok: true, reason: null, triangles: model.hood.triangles, pivot: model.hood.pivot.slice(), region: model.hood.region };
      }
      const maxX = model.bounds.max[0];
      const region = {
        x0: maxX - (options.fromFrontToCowl ?? HOOD_REGION.fromFrontToCowl),
        x1: maxX - (options.fromFrontToEdge ?? HOOD_REGION.fromFrontToEdge),
        halfWidth: options.halfWidth ?? HOOD_REGION.halfWidth,
        yMin: options.yMin ?? HOOD_REGION.yMin,
      };
      const overlaps = (aabb) => aabb.max[0] >= region.x0 && aabb.min[0] <= region.x1 && aabb.max[1] >= region.yMin && aabb.max[2] >= -region.halfWidth && aabb.min[2] <= region.halfWidth;
      let bestMesh = null;
      let bestCount = 0;
      for (const mesh of model.meshes) {
        if (mesh === null || typeof mesh !== "object" || !overlaps(mesh.aabb)) continue;
        const pos = mesh.positions;
        const idx = mesh.indices;
        let count = 0;
        for (let t = 0; t + 2 < idx.length; t += 3) {
          if (centroidInHood(pos, idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3, region)) count += 1;
        }
        if (count > bestCount) {
          bestCount = count;
          bestMesh = mesh;
        }
      }
      if (bestMesh === null || bestCount < 200) {
        return { ok: false, reason: "sin_region_de_capo", triangles: 0, pivot: null, region };
      }
      const pos = bestMesh.positions;
      const nrm = bestMesh.normals;
      const idx = bestMesh.indices;
      const hoodPos = [];
      const hoodNrm = [];
      const restPos = [];
      const restNrm = [];
      const restIdx = [];
      const remap = new Map();
      for (let t = 0; t + 2 < idx.length; t += 3) {
        const ia = idx[t];
        const ib = idx[t + 1];
        const ic = idx[t + 2];
        if (centroidInHood(pos, ia * 3, ib * 3, ic * 3, region)) {
          for (const i of [ia, ib, ic]) {
            hoodPos.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
            hoodNrm.push(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]);
          }
        } else {
          for (const i of [ia, ib, ic]) {
            let next = remap.get(i);
            if (next === undefined) {
              next = restPos.length / 3;
              remap.set(i, next);
              restPos.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
              restNrm.push(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]);
            }
            restIdx.push(next);
          }
        }
      }
      const hoodVertices = hoodPos.length / 3;
      if (hoodVertices === 0) return { ok: false, reason: "sin_region_de_capo", triangles: 0, pivot: null, region };
      const hoodIndices = new Uint32Array(hoodVertices);
      for (let i = 0; i < hoodVertices; i++) hoodIndices[i] = i;
      const hoodPositions = new Float32Array(hoodPos);
      const hoodNormals = new Float32Array(hoodNrm);
      const hoodMesh = {
        key: bestMesh.key + "_capo",
        name: "Capó practicable (extraído del modelo fiel)",
        meshName: bestMesh.meshName,
        material: bestMesh.material,
        positions: hoodPositions,
        normals: hoodNormals,
        indices: hoodIndices,
        vertexCount: hoodVertices,
        triangleCount: hoodVertices / 3,
        aabb: aabbOf(hoodPositions),
        hood: true,
      };
      bestMesh.positions = new Float32Array(restPos);
      bestMesh.normals = new Float32Array(restNrm);
      bestMesh.indices = new Uint32Array(restIdx);
      bestMesh.vertexCount = restPos.length / 3;
      bestMesh.triangleCount = restIdx.length / 3;
      bestMesh.aabb = aabbOf(bestMesh.positions);
      model.meshes.push(hoodMesh);
      model.hood = {
        triangles: hoodMesh.triangleCount,
        pivot: [region.x0 + (options.pivotForward ?? HOOD_REGION.pivotForward), options.pivotY ?? HOOD_REGION.pivotY],
        region,
        source: bestMesh.name,
      };
      return { ok: true, reason: null, triangles: hoodMesh.triangleCount, pivot: model.hood.pivot.slice(), region };
    }

    // Picking básico en CPU sobre el modelo de terceros: devuelve la malla más cercana al rayo, o null.
    // No decide nada de dominio: el nombre de la malla es el del fichero de terceros. La malla del capó
    // practicable se omite: su posición cambia al abrirse y la interfaz la trata aparte.
    function pickGlbMesh(model, ray) {
      if (model === null || typeof model !== "object" || model.ok !== true) return null;
      let best = null;
      for (const mesh of model.meshes) {
        if (mesh.hood === true) continue;
        if (rayAabb(ray.origin, ray.dir, mesh.aabb) === null) continue;
        const pos = mesh.positions;
        const idx = mesh.indices;
        for (let t = 0; t < idx.length; t += 3) {
          const a = idx[t] * 3;
          const b = idx[t + 1] * 3;
          const c = idx[t + 2] * 3;
          const hit = rayTriangle(ray.origin, ray.dir, [pos[a], pos[a + 1], pos[a + 2]], [pos[b], pos[b + 1], pos[b + 2]], [pos[c], pos[c + 1], pos[c + 2]]);
          if (hit !== null && (best === null || hit < best.t)) best = { mesh, t: hit };
        }
      }
      return best;
    }

    return { parseGlb, buildGlbModel, placeGlbModel, detachHood, pickGlbMesh, GLB_MAGIC, GLB_VERSION, DEFAULT_PLACEMENT, HOOD_REGION };
  })();
  __gtv3d_modules["detail.js"] = (function () {
    // packages/viewer-3d/src/detail.js
    // Primitivas de detalle alto para la geometría procedural propia del vano motor (GT-136):
    // revolución de perfiles (lathe), cajas con chaflán, tubos por polilínea, tornillos, arandelas,
    // roscas y anillos. Lógica pura y determinista, sin DOM ni WebGL, sin dependencias externas.
    // Cada triángulo sale con su normal de cara (el renderizador propio usa sombreado plano).

    const { addBox, addQuad, addTriangle } = __gtv3d_modules["geometry.js"];
    const { cross3, dot3, normalize3, sub3, add3, scale3 } = __gtv3d_modules["math3d.js"];

    function pushOriented(builder, a, b, c, out) {
      const n = cross3(sub3(b, a), sub3(c, a));
      if (dot3(n, n) < 1e-18) return;
      if (dot3(n, out) < 0) addTriangle(builder, a, c, b);
      else addTriangle(builder, a, b, c);
    }

    // Triángulo orientado hacia la dirección `out` (vector de referencia, no hace falta normalizar).
    function addOrientedTriangle(builder, a, b, c, out) {
      pushOriented(builder, a, b, c, out);
    }

    // Cuadrilátero (dos triángulos) orientado hacia `out`.
    function addOrientedQuad(builder, p0, p1, p2, p3, out) {
      pushOriented(builder, p0, p1, p2, out);
      pushOriented(builder, p0, p2, p3, out);
    }

    const AXES = Object.freeze(["x", "y", "z"]);

    // Punto de un perfil revolucionado: r es el radio y h la coordenada sobre el eje (relativa a center).
    function revolveAt(center, axis, r, h, theta) {
      const u = r * Math.cos(theta);
      const w = r * Math.sin(theta);
      if (axis === "y") return [center[0] + u, center[1] + h, center[2] + w];
      if (axis === "x") return [center[0] + h, center[1] + u, center[2] + w];
      return [center[0] + u, center[1] + w, center[2] + h];
    }

    // Revolución de un perfil [r, h] alrededor de un eje que pasa por `center`.
    // El perfil se recorre con el sólido a la izquierda en el plano (r, h): de abajo arriba por la
    // pared exterior, hacia dentro por la tapa, etc. La normal exterior de cada banda es (dh, -dr).
    //  - segments: divisiones alrededor del eje (24-32 para piezas grandes, 6 para hexágonos).
    //  - radial(theta, i): multiplicador opcional del radio (estrías, acanalados, ranuras).
    //  - closed: el perfil es un bucle cerrado (anillos, toros, arandelas).
    //  - theta0: giro inicial (para hexágonos y estrías).
    function addRevolve(builder, options) {
      const center = options.center;
      const axis = AXES.includes(options.axis) ? options.axis : "y";
      const profile = options.profile;
      if (!Array.isArray(profile) || profile.length < 2) return;
      const segments = Math.max(3, Math.floor(options.segments ?? 24));
      const theta0 = typeof options.theta0 === "number" && Number.isFinite(options.theta0) ? options.theta0 : 0;
      const radial = typeof options.radial === "function" ? options.radial : null;
      const closed = options.closed === true;
      const axial = axis === "y" ? [0, 1, 0] : axis === "x" ? [1, 0, 0] : [0, 0, 1];
      const radialVec = (theta) => {
        const c = Math.cos(theta);
        const s = Math.sin(theta);
        if (axis === "y") return [c, 0, s];
        if (axis === "x") return [0, c, s];
        return [c, s, 0];
      };
      const radiusAt = (i, theta) => {
        const base = profile[i][0];
        if (base <= 0 || radial === null) return base;
        return base * radial(theta, i);
      };
      const bands = closed ? profile.length : profile.length - 1;
      for (let i = 0; i < bands; i++) {
        const i2 = (i + 1) % profile.length;
        const r0 = profile[i][0];
        const r1 = profile[i2][0];
        const h0 = profile[i][1];
        const h1 = profile[i2][1];
        if (r0 <= 1e-9 && r1 <= 1e-9) continue;
        const dh = h1 - h0;
        const dr = r1 - r0;
        const len = Math.hypot(dh, dr);
        if (len < 1e-12) continue;
        const nr = dh / len;
        const na = -dr / len;
        for (let j = 0; j < segments; j++) {
          const thA = theta0 + (j / segments) * Math.PI * 2;
          const thB = theta0 + ((j + 1) / segments) * Math.PI * 2;
          const thMid = (thA + thB) / 2;
          const rd = radialVec(thMid);
          const out = [rd[0] * nr + axial[0] * na, rd[1] * nr + axial[1] * na, rd[2] * nr + axial[2] * na];
          if (r0 <= 1e-9) {
            const apex = revolveAt(center, axis, 0, h0, thA);
            const pa = revolveAt(center, axis, radiusAt(i2, thA), h1, thA);
            const pb = revolveAt(center, axis, radiusAt(i2, thB), h1, thB);
            pushOriented(builder, apex, pa, pb, out);
            continue;
          }
          if (r1 <= 1e-9) {
            const apex = revolveAt(center, axis, 0, h1, thA);
            const pa = revolveAt(center, axis, radiusAt(i, thA), h0, thA);
            const pb = revolveAt(center, axis, radiusAt(i, thB), h0, thB);
            pushOriented(builder, pa, pb, apex, out);
            continue;
          }
          const a0 = revolveAt(center, axis, radiusAt(i, thA), h0, thA);
          const b0 = revolveAt(center, axis, radiusAt(i, thB), h0, thB);
          const a1 = revolveAt(center, axis, radiusAt(i2, thA), h1, thA);
          const b1 = revolveAt(center, axis, radiusAt(i2, thB), h1, thB);
          pushOriented(builder, a0, b0, b1, out);
          pushOriented(builder, a0, b1, a1, out);
        }
      }
    }

    // Arandela o anillo de sección rectangular con chaflán exterior (rIn, rOut, espesor).
    function addWasher(builder, center, axis, rIn, rOut, thickness, options = {}) {
      const segments = Math.max(8, Math.floor(options.segments ?? 24));
      const bevel = Math.min(options.bevel ?? thickness * 0.25, thickness * 0.45, (rOut - rIn) * 0.3);
      const h0 = 0;
      const h1 = thickness;
      const profile = bevel > 1e-6
        ? [
            [rIn, h0],
            [rOut - bevel, h0],
            [rOut, h0 + bevel],
            [rOut, h1 - bevel],
            [rOut - bevel, h1],
            [rIn, h1],
          ]
        : [
            [rIn, h0],
            [rOut, h0],
            [rOut, h1],
            [rIn, h1],
          ];
      addRevolve(builder, { center, axis, profile, closed: true, segments, theta0: options.theta0 ?? 0 });
    }

    // Toro (junta tórica): sección circular de radio r alrededor de un anillo de radio R.
    function addTorus(builder, center, axis, R, r, options = {}) {
      const segments = Math.max(8, Math.floor(options.segments ?? 24));
      const tubeSegments = Math.max(5, Math.floor(options.tubeSegments ?? 8));
      const profile = [];
      for (let k = 0; k < tubeSegments; k++) {
        const a = (k / tubeSegments) * Math.PI * 2;
        profile.push([R + r * Math.cos(a), r * Math.sin(a)]);
      }
      addRevolve(builder, { center, axis, profile, closed: true, segments });
    }

    // Esfera o elipsoide de revolución (extremo redondeado, cabeza de rótula, etc.).
    function addEllipsoid(builder, center, radii, options = {}) {
      const segments = Math.max(8, Math.floor(options.segments ?? 18));
      const rings = Math.max(4, Math.floor(options.rings ?? 8));
      const axis = AXES.includes(options.axis) ? options.axis : "y";
      const rx = radii[0];
      const ry = radii[1];
      const profile = [];
      for (let k = 0; k <= rings; k++) {
        const phi = -Math.PI / 2 + (k / rings) * Math.PI;
        const r = k === 0 || k === rings ? 0 : Math.abs(rx * Math.cos(phi));
        profile.push([r, ry * Math.sin(phi)]);
      }
      addRevolve(builder, { center, axis, profile, segments });
    }

    // Caja con todas las aristas achaflanadas (26 caras: 6 principales, 12 chaflanes y 8 esquinas).
    function addChamferBox(builder, center, size, chamfer = 0.008) {
      const c = Math.min(Math.max(0, chamfer), Math.min(size[0], size[1], size[2]) * 0.45);
      if (c <= 1e-6) {
        addBox(builder, center, size);
        return;
      }
      const hx = size[0] / 2;
      const hy = size[1] / 2;
      const hz = size[2] / 2;
      const P = (dx, dy, dz) => [center[0] + dx, center[1] + dy, center[2] + dz];
      const vx = (sx, sy, sz) => P(sx * hx, sy * (hy - c), sz * (hz - c));
      const vy = (sx, sy, sz) => P(sx * (hx - c), sy * hy, sz * (hz - c));
      const vz = (sx, sy, sz) => P(sx * (hx - c), sy * (hy - c), sz * hz);
      for (const sx of [-1, 1]) {
        addOrientedQuad(builder, vx(sx, -1, -1), vx(sx, -1, 1), vx(sx, 1, 1), vx(sx, 1, -1), [sx, 0, 0]);
      }
      for (const sy of [-1, 1]) {
        addOrientedQuad(builder, vy(-1, sy, -1), vy(-1, sy, 1), vy(1, sy, 1), vy(1, sy, -1), [0, sy, 0]);
      }
      for (const sz of [-1, 1]) {
        addOrientedQuad(builder, vz(-1, -1, sz), vz(1, -1, sz), vz(1, 1, sz), vz(-1, 1, sz), [0, 0, sz]);
      }
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        addOrientedQuad(builder, vx(sx, sy, -1), vx(sx, sy, 1), vy(sx, sy, 1), vy(sx, sy, -1), [sx, sy, 0]);
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        addOrientedQuad(builder, vx(sx, -1, sz), vx(sx, 1, sz), vz(sx, 1, sz), vz(sx, -1, sz), [sx, 0, sz]);
      }
      for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
        addOrientedQuad(builder, vy(-1, sy, sz), vy(1, sy, sz), vz(1, sy, sz), vz(-1, sy, sz), [0, sy, sz]);
      }
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
        addOrientedTriangle(builder, vx(sx, sy, sz), vy(sx, sy, sz), vz(sx, sy, sz), [sx, sy, sz]);
      }
    }

    // Tubo por una polilínea de puntos (manguitos, colectores, asas) con tapas opcionales.
    function addTube(builder, points, radius, options = {}) {
      if (!Array.isArray(points) || points.length < 2) return;
      const segments = Math.max(5, Math.floor(options.segments ?? 10));
      const capStart = options.capStart !== false;
      const capEnd = options.capEnd !== false;
      const radii = Array.isArray(options.radii) ? options.radii : null;
      const frames = [];
      let side = null;
      for (let i = 0; i < points.length; i++) {
        const prev = points[Math.max(0, i - 1)];
        const next = points[Math.min(points.length - 1, i + 1)];
        const dir = sub3(next, prev);
        const len = Math.hypot(dir[0], dir[1], dir[2]);
        const tangent = len < 1e-9 ? [0, 1, 0] : scale3(dir, 1 / len);
        if (side === null) {
          const ref = Math.abs(tangent[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
          side = normalize3(cross3(tangent, ref));
        } else {
          const projected = sub3(side, scale3(tangent, dot3(side, tangent)));
          const plen = Math.hypot(projected[0], projected[1], projected[2]);
          side = plen < 1e-6 ? normalize3(cross3(tangent, Math.abs(tangent[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])) : scale3(projected, 1 / plen);
        }
        const up = normalize3(cross3(tangent, side));
        frames.push({ tangent, side, up });
      }
      const rings = [];
      for (let i = 0; i < points.length; i++) {
        const r = radii !== null && typeof radii[i] === "number" ? radii[i] : radius;
        const p = points[i];
        const f = frames[i];
        const ring = [];
        for (let j = 0; j < segments; j++) {
          const a = (j / segments) * Math.PI * 2;
          const c = Math.cos(a) * r;
          const s = Math.sin(a) * r;
          ring.push([
            p[0] + f.side[0] * c + f.up[0] * s,
            p[1] + f.side[1] * c + f.up[1] * s,
            p[2] + f.side[2] * c + f.up[2] * s,
          ]);
        }
        rings.push(ring);
      }
      for (let i = 0; i < points.length - 1; i++) {
        const mid = scale3(add3(points[i], points[i + 1]), 0.5);
        for (let j = 0; j < segments; j++) {
          const k = (j + 1) % segments;
          addQuad(builder, rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j], mid);
        }
      }
      if (capStart) {
        for (let j = 0; j < segments; j++) {
          const k = (j + 1) % segments;
          addTriangle(builder, points[0], rings[0][k], rings[0][j], points[1]);
        }
      }
      if (capEnd) {
        const last = points.length - 1;
        for (let j = 0; j < segments; j++) {
          const k = (j + 1) % segments;
          addTriangle(builder, points[last], rings[last][j], rings[last][k], points[last - 1]);
        }
      }
    }

    // Viga de sección rectangular entre dos puntos (llaves, barras, asas).
    function addBeam(builder, from, to, width, thickness, options = {}) {
      const axis = sub3(to, from);
      const length = Math.hypot(axis[0], axis[1], axis[2]);
      if (length < 1e-9) return;
      const u = scale3(axis, 1 / length);
      let side = cross3(options.up ?? [0, 1, 0], u);
      let sl = Math.hypot(side[0], side[1], side[2]);
      if (sl < 1e-6) {
        side = cross3([0, 0, 1], u);
        sl = Math.hypot(side[0], side[1], side[2]);
      }
      side = scale3(side, 1 / sl);
      const up = normalize3(cross3(u, side));
      const hw = scale3(side, width / 2);
      const hh = scale3(up, thickness / 2);
      const corner = (base, sx, sy) => [
        base[0] + hw[0] * sx + hh[0] * sy,
        base[1] + hw[1] * sx + hh[1] * sy,
        base[2] + hw[2] * sx + hh[2] * sy,
      ];
      const a = [corner(from, -1, -1), corner(from, 1, -1), corner(from, 1, 1), corner(from, -1, 1)];
      const b = [corner(to, -1, -1), corner(to, 1, -1), corner(to, 1, 1), corner(to, -1, 1)];
      const mid = scale3(add3(from, to), 0.5);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        addQuad(builder, a[i], a[j], b[j], b[i], mid);
      }
      addQuad(builder, a[0], a[1], a[2], a[3], mid);
      addQuad(builder, b[0], b[1], b[2], b[3], mid);
    }

    // Tornillo o perno: cabeza hexagonal con chaflán y, opcionalmente, arandela integrada y espárrago.
    function addBolt(builder, center, axis, options = {}) {
      const r = options.radius ?? 0.01;
      const h = options.height ?? 0.012;
      const chamfer = options.chamfer ?? Math.min(r * 0.24, h * 0.3);
      const washerR = options.washerRadius ?? 0;
      const washerH = options.washerHeight ?? 0;
      const theta0 = options.theta0 ?? 0;
      if (washerR > 0 && washerH > 0) {
        addRevolve(builder, {
          center,
          axis,
          segments: options.washerSegments ?? 14,
          profile: [[0, 0], [washerR, 0], [washerR, washerH], [washerR - Math.min(washerH * 0.4, 0.002), washerH], [0, washerH]],
        });
      }
      const y0 = washerR > 0 && washerH > 0 ? washerH : 0;
      addRevolve(builder, {
        center,
        axis,
        segments: 6,
        theta0,
        profile: [
          [0, y0],
          [r * 0.86, y0],
          [r, y0 + chamfer],
          [r, y0 + h - chamfer],
          [r * 0.86, y0 + h],
          [0, y0 + h],
        ],
      });
      if (typeof options.stud === "number" && options.stud > 0) {
        const studSegments = Math.max(6, Math.floor(options.studSegments ?? 14));
        addThreadedRod(builder, center, axis, y0 + h, y0 + h + options.stud, r * 0.5, r * 0.62, (options.pitch ?? r * 0.34), studSegments);
      }
    }

    // Varilla roscada o espárrago: perfil de dientes en sierra a lo largo de h0..h1.
    function addThreadedRod(builder, center, axis, h0, h1, rRoot, rCrest, pitch, segments = 20) {
      const span = h1 - h0;
      if (span <= 1e-6) return;
      const p = Math.max(1e-4, pitch);
      const ridges = Math.max(1, Math.round(span / p));
      const step = span / ridges;
      const profile = [[0, h0], [rRoot * 0.9, h0], [rRoot, h0 + step * 0.12]];
      for (let k = 0; k < ridges; k++) {
        const base = h0 + k * step;
        profile.push([rCrest, base + step * 0.28]);
        profile.push([rCrest, base + step * 0.48]);
        profile.push([rRoot, base + step * 0.72]);
        if (k < ridges - 1) profile.push([rRoot, base + step * 0.9]);
      }
      profile.push([rRoot * 0.9, h1]);
      profile.push([0, h1]);
      addRevolve(builder, { center, axis, profile, segments });
    }

    // Anillo de sección circular con radio variable por ángulo (manguito, abrazadera, fuelle).
    function addGroovedCollar(builder, center, axis, rInner, rOuter, h0, h1, options = {}) {
      const segments = Math.max(12, Math.floor(options.segments ?? 24));
      addWasher(builder, [center[0], center[1] + 0, center[2]], axis, rInner, rOuter, h1 - h0, { segments, bevel: 0.002 });
    }

    // Anillo de perfil redondeado (junta de goma, fuelle, abrazadera): sección elíptica.
    function addRoundedRing(builder, center, axis, rCenter, radialHalf, axialHalf, options = {}) {
      const segments = Math.max(12, Math.floor(options.segments ?? 24));
      const tubeSegments = Math.max(6, Math.floor(options.tubeSegments ?? 8));
      const profile = [];
      for (let k = 0; k < tubeSegments; k++) {
        const a = (k / tubeSegments) * Math.PI * 2;
        profile.push([rCenter + radialHalf * Math.cos(a), axialHalf * Math.sin(a)]);
      }
      addRevolve(builder, { center, axis, profile, closed: true, segments });
    }

    // Puntos de un rectángulo redondeado en el plano XZ a la altura y (para loft de cárter, bandeja).
    function roundedRectPoints(cx, cz, y, hx, hz, radius, cornerSegments = 3) {
      const rr = Math.max(0.0005, Math.min(radius, Math.min(hx, hz) * 0.95));
      const cs = Math.max(1, Math.floor(cornerSegments));
      const corners = [
        [cx + hx - rr, cz + hz - rr, 0],
        [cx - hx + rr, cz + hz - rr, Math.PI / 2],
        [cx - hx + rr, cz - hz + rr, Math.PI],
        [cx + hx - rr, cz - hz + rr, Math.PI * 1.5],
      ];
      const out = [];
      for (const [ox, oz, a0] of corners) {
        for (let k = 0; k <= cs; k++) {
          const a = a0 + (k / cs) * (Math.PI / 2);
          out.push([ox + Math.cos(a) * rr, y, oz + Math.sin(a) * rr]);
        }
      }
      return out;
    }

    function addOrientedFan(builder, center, ring, out) {
      for (let j = 0; j < ring.length; j++) {
        pushOriented(builder, center, ring[j], ring[(j + 1) % ring.length], out);
      }
    }

    return { addOrientedTriangle, addOrientedQuad, addRevolve, addWasher, addTorus, addEllipsoid, addChamferBox, addTube, addBeam, addBolt, addThreadedRod, addGroovedCollar, addRoundedRing, roundedRectPoints, addOrientedFan };
  })();
  __gtv3d_modules["bay-tools.js"] = (function () {
    // packages/viewer-3d/src/bay-tools.js
    // Herramientas en mano sobre las piezas del vano (GT-138) y cinemática ilustrativa de los gestos.
    // Lógica pura y determinista, sin DOM ni WebGL. Es solo PRESENTACIÓN:
    //  - No contiene reglas de dominio ni valores técnicos (ningún par, tolerancia ni capacidad).
    //  - La herramienta y el gesto llegan ya decididos desde la interfaz, que los deriva del plan y
    //    del resultado que devuelve el núcleo (tool / use en el estado del vano).
    //  - Las formas son propias (geometría procedural de GarageTwin) y las posiciones son aproximadas:
    //    alinean la herramienta con la pieza que ya pinta el visor; no son una referencia de taller.
    //  - Las animaciones son ilustrativas y breves; con movimiento reducido no se anima nada.

    const { addBeam, addChamferBox, addEllipsoid, addRevolve, addTube } = __gtv3d_modules["detail.js"];
    const { createBuilder, setMaterial } = __gtv3d_modules["geometry.js"];

    // Formas de herramienta que se pueden montar sobre una pieza del vano. Los nombres son formas de
    // presentación (los mismos que usa el carro de herramientas), no tipos del pack.
    const BAY_TOOL_KINDS = Object.freeze(["llave_dinamometrica", "llave_especial", "llave", "trapo"]);

    // Piezas del vano sobre las que se puede montar cada forma (posiciones aproximadas del visor).
    const BAY_TOOL_PARTS = Object.freeze({
      llave_dinamometrica: Object.freeze(["tapon_vaciado", "union_filtro"]),
      llave_especial: Object.freeze(["filtro_aceite"]),
      llave: Object.freeze(["union_filtro"]),
      trapo: Object.freeze(["union_filtro", "carter"]),
    });

    // Gestos ilustrativos que la interfaz puede pedir (acción ya aceptada por el núcleo).
    const BAY_GESTURES = Object.freeze([
      "girar",
      "extraer",
      "colocar",
      "limpiar",
      "lubricar",
      "llenar",
      "vaciar",
      "inspeccionar",
    ]);

    // Duración de la animación ilustrativa del gesto (ms). Breve y sin bloquear la interfaz.
    const BAY_GESTURE_MS = 900;

    // Piezas del vano que acompañan al gesto sobre cada pieza pulsable.
    const TARGET_PARTS = Object.freeze({
      tapa_llenado: Object.freeze(["bay_tapa_llenado"]),
      tapon_vaciado: Object.freeze(["bay_tapon_vaciado", "bay_tapon_junta"]),
      union_filtro: Object.freeze(["bay_union_filtro"]),
      filtro_aceite: Object.freeze(["bay_filtro_aceite", "bay_filtro_goma"]),
      carter: Object.freeze(["bay_carter"]),
      varilla_nivel: Object.freeze(["bay_varilla_nivel", "bay_varilla_collar", "bay_varilla_marca"]),
    });

    // --- geometría de las herramientas (propia, de detalle alto) --------------------------------
    // Cada zona lleva su material PBR (cromo pulido, acero cepillado, empuñadura de goma, trapo):
    // una sola pieza por herramienta con color y metallic/roughness por vértice.

    function toolMaterials(options) {
      const m = options.materials ?? {};
      const steel = m.toolSteel ?? { color: [0.66, 0.68, 0.72], metallic: 0.94, roughness: 0.24, surface: 4 };
      return {
        chrome: m.chrome ?? { color: [0.9, 0.92, 0.96], metallic: 0.97, roughness: 0.1, surface: 6 },
        steel,
        dark: m.toolDark ?? { color: [0.16, 0.17, 0.19], metallic: 0.7, roughness: 0.5, surface: 4 },
        grip: m.grip ?? { color: [0.055, 0.057, 0.062], metallic: 0.04, roughness: 0.72, surface: 3 },
        rag: m.rag ?? { color: [0.8, 0.72, 0.56], metallic: 0, roughness: 0.92, surface: 0 },
        plastic: m.plastic ?? { color: [0.065, 0.069, 0.077], metallic: 0.02, roughness: 0.56, surface: 2 },
      };
    }

    function socketRing(builder, center, axis, rIn, rOut, halfLen, segments = 20) {
      const c = Math.min(0.003, halfLen * 0.4, (rOut - rIn) * 0.3);
      addRevolve(builder, {
        center,
        axis,
        segments,
        closed: true,
        profile: [
          [rIn, -halfLen],
          [rOut - c, -halfLen],
          [rOut, -halfLen + c],
          [rOut, halfLen - c],
          [rOut - c, halfLen],
          [rIn, halfLen],
        ],
      });
    }

    function knurledGrip(builder, center, axis, radius, halfLen, segments = 32) {
      const profile = [
        [0, -halfLen],
        [radius * 0.62, -halfLen],
        [radius * 0.94, -halfLen * 0.9],
        [radius, 0],
        [radius * 0.94, halfLen * 0.9],
        [radius * 0.62, halfLen],
        [0, halfLen],
      ];
      addRevolve(builder, {
        center,
        axis,
        segments,
        profile,
        radial: (theta, i) => (i === 3 ? 1 + 0.13 * (Math.cos(theta * 16) > 0 ? 1 : -1) : 1),
      });
    }

    // Collarín de cromo con chaflán (detalle de las cabezas de las llaves).
    function chromeCollar(builder, center, axis, rIn, rOut, thickness, segments = 28) {
      addRevolve(builder, {
        center, axis, segments, closed: true,
        profile: [
          [rIn, 0],
          [rOut - 0.002, 0],
          [rOut, 0.002],
          [rOut, thickness - 0.002],
          [rOut - 0.002, thickness],
          [rIn, thickness],
        ],
      });
    }

    // Llave dinamométrica con cabezal de vaso y carraca: eje del cabezal en "y" (tapón de vaciado,
    // mango hacia +x) o en "x" (unión del filtro, mango hacia +y).
    function buildDialWrench(builder, options, mats) {
      const [px, py, pz] = options.pivot;
      if (options.axis === "y") {
        // Vaso de 32 caras que abraza la cabeza hexagonal del tapón (deja ver el chaflán del tapón).
        setMaterial(builder, mats.chrome);
        socketRing(builder, [px, py, pz], "y", 0.034, 0.056, 0.02, 32);
        // Banda de agarre del vaso y chaflán inferior.
        chromeCollar(builder, [px, py - 0.021, pz], "y", 0.044, 0.058, 0.006, 32);
        // Cabezal de carraca bajo el vaso, ligeramente retrasado (hacia -x) para que la palanca no
        // quede debajo del cárter ni tapada por la etiqueta del hotspot desde la cámara de bajos.
        addRevolve(builder, {
          center: [px - 0.045, py - 0.012, pz],
          axis: "y",
          segments: 32,
          profile: [
            [0, 0],
            [0.016, 0],
            [0.021, 0.004],
            [0.026, 0.01],
            [0.026, 0.024],
            [0.021, 0.03],
            [0.012, 0.032],
            [0, 0.032],
          ],
        });
        addChamferBox(builder, [px - 0.036, py - 0.008, pz], [0.052, 0.03, 0.042], 0.007);
        // Palanca hacia atrás (-x), por debajo del plano del cárter: se ve entera desde abajo.
        addBeam(builder, [px - 0.06, py - 0.012, pz], [px - 0.43, py - 0.012, pz], 0.032, 0.017);
        // Ventana de escala (sin cifras) y marcas en relieve.
        setMaterial(builder, mats.dark);
        addChamferBox(builder, [px - 0.15, py - 0.002, pz], [0.112, 0.006, 0.021], 0.002);
        setMaterial(builder, mats.steel);
        for (let i = 0; i < 7; i++) addChamferBox(builder, [px - 0.108 - i * 0.014, py + 0.002, pz], [0.0035, 0.004, 0.018], 0.001);
        // Palanca de sentido (pequeña) junto al cabezal.
        addChamferBox(builder, [px - 0.078, py - 0.026, pz + 0.018], [0.022, 0.008, 0.008], 0.002);
        // Remaches del cabezal.
        addRevolve(builder, { center: [px - 0.042, py + 0.004, pz + 0.021], axis: "z", segments: 14, profile: [[0, 0], [0.005, 0], [0.005, 0.003], [0, 0.003]] });
        addRevolve(builder, { center: [px - 0.042, py + 0.004, pz - 0.024], axis: "z", segments: 14, profile: [[0, 0], [0.005, 0], [0.005, 0.003], [0, 0.003]] });
        // Mango estriado y remate.
        setMaterial(builder, mats.grip);
        knurledGrip(builder, [px - 0.315, py - 0.012, pz], "x", 0.018, 0.082, 40);
        setMaterial(builder, mats.chrome);
        addEllipsoid(builder, [px - 0.435, py - 0.012, pz], [0.016, 0.017], { axis: "x", segments: 22, rings: 6 });
      } else {
        setMaterial(builder, mats.chrome);
        socketRing(builder, [px, py, pz], "x", 0.051, 0.07, 0.016, 28);
        chromeCollar(builder, [px + 0.017, py, pz], "x", 0.056, 0.072, 0.006, 28);
        addChamferBox(builder, [px, py + 0.064, pz], [0.036, 0.036, 0.032], 0.006);
        addBeam(builder, [px, py + 0.07, pz], [px, py + 0.4, pz], 0.026, 0.014);
        setMaterial(builder, mats.dark);
        addChamferBox(builder, [px, py + 0.16, pz + 0.0085], [0.017, 0.1, 0.006], 0.002);
        setMaterial(builder, mats.steel);
        for (let i = 0; i < 7; i++) addChamferBox(builder, [px, py + 0.118 + i * 0.014, pz + 0.0125], [0.014, 0.003, 0.004], 0.001);
        addChamferBox(builder, [px + 0.018, py + 0.085, pz], [0.008, 0.008, 0.022], 0.002);
        addRevolve(builder, { center: [px + 0.019, py + 0.055, pz + 0.012], axis: "x", segments: 14, profile: [[0, 0], [0.005, 0], [0.005, 0.003], [0, 0.003]] });
        setMaterial(builder, mats.grip);
        knurledGrip(builder, [px, py + 0.285, pz], "y", 0.0155, 0.075, 36);
        setMaterial(builder, mats.chrome);
        addEllipsoid(builder, [px, py + 0.4, pz], [0.014, 0.015], { axis: "y", segments: 18, rings: 5 });
      }
    }

    // Llave de mano (llave de estrella con empuñadura estriada) para la unión del filtro.
    // Legibilidad desde la cámara «Motor» (que mira desde +x,+z, casi a lo largo del eje del coche):
    //  - el anillo abraza el hexágono de la unión (plano YZ, eje x);
    //  - el mango sale inclinado ~20° hacia −z (alejándose del ojo de la cámara), de modo que en
    //    pantalla queda una diagonal larga sobre el fondo oscuro del vano;
    //  - la espiga es una barra ancha (42 mm) cuya CARA ANCHA mira a la cámara, con nervio en
    //    relieve y remaches; la empuñadura es un cilindro estriado de goma con virola de cromo.
    function buildHandWrench(builder, pivot, mats) {
      const [px, py, pz] = pivot;
      // Anillo de estrella (36 caras) alrededor del hexágono de la unión, con doble chaflán.
      setMaterial(builder, mats.chrome);
      socketRing(builder, [px, py, pz], "x", 0.052, 0.076, 0.012, 36);
      chromeCollar(builder, [px - 0.013, py, pz], "x", 0.058, 0.078, 0.004, 36);
      const d = [0, 0.94, -0.34];
      const dl = Math.hypot(d[0], d[1], d[2]);
      const u = [d[0] / dl, d[1] / dl, d[2] / dl];
      const up2 = [0, 0.34 / dl, 0.94 / dl]; // normal de la cara ancha (mira hacia +z/+y, al ojo de la cámara)
      const P = (s, off = 0) => [px + u[0] * s + up2[0] * off, py + u[1] * s + up2[1] * off, pz + u[2] * s + up2[2] * off];
      const flat = (from, to, width, thick) => addBeam(builder, from, to, width, thick, { up: [0, 0, 1] });
      // Cuello ancho que enlaza el anillo con la espiga.
      flat(P(0.045), P(0.125), 0.05, 0.024);
      // Espiga plana con nervio central en relieve en la cara visible y dos remaches.
      flat(P(0.1), P(0.245), 0.042, 0.018);
      flat(P(0.115, 0.012), P(0.235, 0.012), 0.014, 0.007);
      setMaterial(builder, mats.steel);
      for (const s of [0.132, 0.218]) {
        addRevolve(builder, { center: P(s, 0.0095), axis: "z", segments: 14, profile: [[0, 0], [0.0055, 0], [0.0055, 0.003], [0, 0.003]] });
      }
      // Virola de cromo entre la espiga y la empuñadura.
      setMaterial(builder, mats.chrome);
      addTube(builder, [P(0.238), P(0.246), P(0.254), P(0.262)], 0.024, { segments: 32, radii: [0.02, 0.027, 0.027, 0.02] });
      // Empuñadura cilíndrica estriada (anillos alternos) y remate redondeado.
      setMaterial(builder, mats.grip);
      const gripS = [0.258, 0.276, 0.294, 0.312, 0.33, 0.348, 0.366, 0.384, 0.402];
      const gripR = [0.017, 0.023, 0.02, 0.024, 0.02, 0.024, 0.02, 0.023, 0.017];
      addTube(builder, gripS.map((s) => P(s)), 0.022, { segments: 32, radii: gripR });
      setMaterial(builder, mats.chrome);
      addTube(builder, [P(0.4), P(0.412), P(0.42), P(0.426)], 0.014, { segments: 22, radii: [0.018, 0.016, 0.011, 0.004] });
    }

    // SST de copa con carraca (llave especial): copa estriada que abraza el extremo acanalado del
    // filtro, hexágono de arrastre y barra en L.
    function buildCupTool(builder, options, mats) {
      const fc = options.filterCenterX;
      const axis = "x";
      const axisPos = options.filterAxis ?? { y: 0.46, z: -0.18 };
      const cy = axisPos.y;
      const cz = axisPos.z;
      const cupX = fc + 0.032; // el borde de la copa abraza el extremo del filtro
      setMaterial(builder, mats.chrome);
      addRevolve(builder, {
        center: [cupX, cy, cz],
        axis,
        segments: 40,
        profile: [
          [0.0645, 0.026],
          [0.0645, 0.0],
          [0.0725, 0.0],
          [0.0725, 0.034],
          [0.0725, 0.068],
          [0.068, 0.076],
          [0.058, 0.079],
          [0.026, 0.081],
          [0.02, 0.082],
        ],
        radial: (theta, i) => (i === 2 || i === 3 ? 1 + 0.05 * Math.cos(theta * 18) : 1),
      });
      // Hexágono de arrastre y alojamiento de la carraca.
      setMaterial(builder, mats.dark);
      addRevolve(builder, {
        center: [cupX, cy, cz],
        axis,
        segments: 6,
        profile: [
          [0, 0.078],
          [0.019, 0.078],
          [0.023, 0.082],
          [0.023, 0.102],
          [0.019, 0.106],
          [0, 0.106],
        ],
      });
      const barX = cupX + 0.094;
      setMaterial(builder, mats.chrome);
      chromeCollar(builder, [barX - 0.016, cy, cz], "x", 0.024, 0.038, 0.016, 24);
      socketRing(builder, [barX, cy, cz], "x", 0.0235, 0.036, 0.016, 24);
      addBeam(builder, [barX, cy + 0.036, cz], [barX, cy + 0.37, cz], 0.022, 0.016);
      setMaterial(builder, mats.grip);
      knurledGrip(builder, [barX, cy + 0.29, cz], "y", 0.014, 0.05, 32);
      setMaterial(builder, mats.chrome);
      addEllipsoid(builder, [barX, cy + 0.374, cz], [0.013, 0.014], { axis: "y", segments: 18, rings: 5 });
    }

    // Trapo plegado (limpiar el asiento de la unión o repasar el cárter).
    function buildRag(builder, pivot, mats) {
      const [px, py, pz] = pivot;
      setMaterial(builder, mats.rag);
      if (pz < 0.03 && px > 1.5) {
        // Asiento del filtro: paño frontal con pliegues y cola colgante.
        addChamferBox(builder, [px, py, pz], [0.042, 0.1, 0.13], 0.014);
        for (const dz of [-0.036, 0, 0.036]) {
          addChamferBox(builder, [px + 0.021, py + 0.004, pz + dz], [0.012, 0.082, 0.018], 0.005);
        }
        addBeam(builder, [px + 0.006, py - 0.04, pz + 0.04], [px + 0.02, py - 0.135, pz + 0.06], 0.07, 0.012);
      } else {
        // Cárter: paño apoyado en el lateral del cárter con cola colgante.
        addChamferBox(builder, [px, py, pz], [0.11, 0.045, 0.13], 0.014);
        for (const dx of [-0.032, 0, 0.032]) {
          addChamferBox(builder, [px + dx, py + 0.02, pz + 0.012], [0.018, 0.012, 0.1], 0.005);
        }
        addBeam(builder, [px + 0.036, py - 0.015, pz + 0.045], [px + 0.05, py - 0.095, pz + 0.06], 0.07, 0.012);
      }
    }

    // Construye la herramienta en mano para una forma y una pieza. Devuelve la definición de pieza
    // (builder, color, anim) o null si la combinación no tiene presentación.
    // options: { filterCenterX, colors: { tool, toolDark, rag } }
    function buildHandTool(kind, part, options = {}) {
      if (!BAY_TOOL_KINDS.includes(kind) || typeof part !== "string") return null;
      const allowed = BAY_TOOL_PARTS[kind];
      if (allowed === undefined || !allowed.includes(part)) return null;
      const colors = options.colors ?? {};
      const toolColor = colors.tool ?? [0.85, 0.87, 0.91];
      const mats = toolMaterials(options);
      const builder = createBuilder();
      let label = "Herramienta";
      let pivot = [0, 0, 0];
      let axis = [0, 1, 0];
      let turn = 0.5;
      let slide = [0, 0, 0];
      let out = [0, 0, 0];
      let wipe = [0, 0, 0];
      let color = toolColor;
      let metallic = 0.62;
      let roughness = 0.34;
      let surface = 0;
      // Anclas de presentación de la unión y del filtro: las pasa bay.js desde sus constantes
      // (BAY_UNION / BAY_FILTER_AXIS); si no llegan, se usan los valores de presentación del vano.
      const union = options.union ?? { x: 1.47, y: 0.46, z: -0.18 };
      const filterAxis = options.filterAxis ?? { y: 0.46, z: -0.18 };
      const ux = union.x;
      const uy = union.y;
      const uz = union.z;
      if (kind === "llave_dinamometrica") {
        label = "Llave dinamométrica (ilustrativa)";
        if (part === "tapon_vaciado") {
          pivot = [1.09, 0.088, 0];
          axis = [0, 1, 0];
          turn = 0.6;
          slide = [0, -0.035, 0];
          out = [0, -0.05, 0];
          buildDialWrench(builder, { pivot, axis: "y" }, mats);
        } else {
          pivot = [ux + 0.066, uy, uz];
          axis = [1, 0, 0];
          turn = 0.5;
          slide = [0.07, 0, 0];
          out = [0, 0, 0];
          buildDialWrench(builder, { pivot, axis: "x" }, mats);
        }
      } else if (kind === "llave_especial") {
        label = "SST de copa con carraca (ilustrativa)";
        const fc = typeof options.filterCenterX === "number" && Number.isFinite(options.filterCenterX) ? options.filterCenterX : 1.6;
        pivot = [fc + 0.06, filterAxis.y, filterAxis.z];
        axis = [1, 0, 0];
        turn = 0.9;
        slide = [0.05, 0, 0];
        out = [0.14, 0, 0];
        buildCupTool(builder, { filterCenterX: fc, filterAxis }, mats);
      } else if (kind === "llave") {
        label = "Llave de mano (ilustrativa)";
        pivot = [ux + 0.064, uy, uz];
        axis = [1, 0, 0];
        turn = 0.5;
        slide = [0.075, 0, 0];
        out = [0.12, 0, 0];
        // Cromo pulido: la llave de mano se lee sobre el fondo oscuro del vano en la cámara «Motor».
        color = colors.chrome ?? [0.9, 0.92, 0.96];
        metallic = 0.95;
        roughness = 0.12;
        surface = 6;
        buildHandWrench(builder, pivot, mats);
      } else {
        label = "Trapo de taller (ilustrativo)";
        color = colors.rag ?? [0.86, 0.78, 0.62];
        metallic = 0;
        roughness = 0.92;
        if (part === "union_filtro") {
          pivot = [ux + 0.078, uy + 0.008, uz];
          axis = [1, 0, 0];
          turn = 0.25;
          wipe = [0, 0, 0.05];
          buildRag(builder, [ux + 0.078, uy + 0.008, uz], mats);
        } else {
          pivot = [1.16, 0.16, 0.105];
          axis = [1, 0, 0];
          turn = 0.2;
          wipe = [0.05, 0, 0];
          buildRag(builder, [1.16, 0.16, 0.105], mats);
        }
      }
      return {
        id: "bay_herramienta_" + kind,
        label,
        builder,
        color: color.slice(),
        metallic,
        roughness,
        surface,
        pivot: pivot.slice(),
        axis: axis.slice(),
        anim: {
          role: "tool",
          kind,
          part,
          pivot: pivot.slice(),
          axis: axis.slice(),
          turn,
          slide: slide.slice(),
          out: out.slice(),
          wipe: wipe.slice(),
        },
      };
    }

    // --- cinemática ilustrativa de los gestos ---------------------------------------------------

    function setOffset(motion, vec, k) {
      motion.offset[0] = vec[0] * k;
      motion.offset[1] = vec[1] * k;
      motion.offset[2] = vec[2] * k;
    }

    function ease01(t) {
      const x = Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 0;
      return x * x * (3 - 2 * x);
    }

    function applyToolMotion(anim, motion, gesture, e) {
      const sin = Math.sin(Math.PI * e);
      const twoPi = Math.sin(2 * Math.PI * e);
      if (gesture === "girar") {
        motion.angle = anim.turn * sin;
        return;
      }
      if (gesture === "colocar") {
        motion.angle = -anim.turn * 1.4 * (1 - e);
        setOffset(motion, anim.slide, 1 - e);
        return;
      }
      if (gesture === "extraer") {
        motion.angle = anim.turn * 2.2 * e;
        setOffset(motion, anim.out, e);
        return;
      }
      if (gesture === "limpiar") {
        motion.angle = anim.turn * 0.6 * twoPi;
        setOffset(motion, anim.wipe, twoPi);
        return;
      }
      if (gesture === "inspeccionar") {
        // Repaso con el trapo: vaivén corto sobre la pieza.
        motion.angle = anim.turn * 0.5 * twoPi;
        setOffset(motion, anim.wipe, twoPi);
        return;
      }
      if (gesture === "llenar" || gesture === "lubricar" || gesture === "vaciar") {
        motion.angle = anim.turn * 0.3 * twoPi;
      }
    }

    function applyTargetMotion(anim, motion, gesture, e, partPick, partId) {
      const sin = Math.sin(Math.PI * e);
      const twoPi = Math.sin(2 * Math.PI * e);
      if (gesture === "girar") {
        motion.angle = anim.spin * 0.3 * sin;
        return;
      }
      if (gesture === "colocar") {
        motion.angle = -anim.spinIn * (1 - e);
        setOffset(motion, anim.slide, 1 - e);
        return;
      }
      if (gesture === "extraer") {
        // Lo que queda a la vista (p. ej. la base de la unión) gira un poco al soltarse.
        motion.angle = anim.spinIn * 0.12 * e;
        return;
      }
      if (gesture === "lubricar") {
        if (partPick === "filtro_aceite" && String(partId).startsWith("bay_filtro_")) motion.angle = anim.spin * 2.6 * twoPi;
        return;
      }
      if (gesture === "llenar") {
        if (!String(partId).startsWith("bay_embudo")) return;
        motion.angle = anim.spin * 0.6 * twoPi;
        setOffset(motion, [0, 1, 0], 0.008 * sin);
        return;
      }
      if (gesture === "vaciar") {
        if (!String(partId).startsWith("bay_bandeja")) return;
        setOffset(motion, [1, 0, 0], 0.005 * Math.sin(4 * Math.PI * e));
        return;
      }
      if (gesture === "inspeccionar") {
        if (partPick === "varilla_nivel" && String(partId).startsWith("bay_varilla_")) {
          setOffset(motion, anim.slide, sin);
          motion.angle = anim.spin * 1.4 * twoPi;
        }
      }
    }

    // Aplica el gesto `use` en el instante t ∈ [0, 1] a las piezas del vano (modifica `part.motion`
    // de las piezas animadas; el resto no se toca). Sin gesto (use null) deja todas las piezas en su
    // pose de reposo. Determinista y sin dependencias del reloj: el visor decide el tiempo.
    function applyBayMotion(parts, use, t) {
      if (!Array.isArray(parts)) return;
      for (const part of parts) {
        const motion = part.motion;
        if (motion === undefined || motion === null) continue;
        motion.angle = 0;
        if (Array.isArray(motion.offset)) {
          motion.offset[0] = 0;
          motion.offset[1] = 0;
          motion.offset[2] = 0;
        }
      }
      if (use === null || use === undefined || typeof use !== "object") return;
      if (!BAY_GESTURES.includes(use.gesture)) return;
      const e = ease01(t);
      const targets = use.gesture === "llenar"
        ? ["bay_embudo", "bay_embudo_aceite"]
        : use.gesture === "vaciar"
          ? ["bay_bandeja", "bay_bandeja_aceite"]
          : TARGET_PARTS[use.part] ?? [];
      for (const part of parts) {
        const anim = part.anim;
        const motion = part.motion;
        if (anim === undefined || anim === null || motion === undefined || motion === null) continue;
        if (anim.role === "tool") applyToolMotion(anim, motion, use.gesture, e);
        else if (anim.role === "target" && targets.includes(part.id)) applyTargetMotion(anim, motion, use.gesture, e, use.part, part.id);
      }
    }

    return { buildHandTool, applyBayMotion, BAY_TOOL_KINDS, BAY_TOOL_PARTS, BAY_GESTURES, BAY_GESTURE_MS };
  })();
  __gtv3d_modules["scenes/gt86-bay.js"] = (function () {
    // packages/viewer-3d/src/scenes/gt86-bay.js
    // Especificación de PRESENTACIÓN de la escena del vano motor del Toyota GT86 (ZN6, primera generación).
    // Contrato: garagetwin/scene-presentation@0.1 (ver src/scene-spec.js y README §26).
    //
    // Esto es SOLO presentación: zonas, piezas, materiales de escena, anclas, presets de cámara y presupuesto.
    // No contiene reglas de dominio, ni pasos, ni pares, ni capacidades, ni datos del pack; la geometría la
    // generan los builders procedurales registrados en src/bay.js (el JSON nunca contiene código). Los
    // estados visuales siguen llegando ya resueltos desde fuera (resolveBayState).
    //
    // Etiquetas: el aviso y la licencia declaran que la geometría es ILUSTRATIVA (geometría procedural
    // propia de GarageTwin); jamás se presenta como verificada ni fiel. Las anclas deben reproducir
    // exactamente BAY_PART_POSITIONS y los presets los cinco de GAME_CAMERA_PRESETS (pruebas de regresión).
    // Los valores de material son de presentación (color lineal, metallic, roughness, superficie).

    const { DEG } = __gtv3d_modules["math3d.js"];

    // Material de escena: nombre de presentación + parámetros PBR de presentación.
    const mat = (name, color, metallic, roughness, surface) => ({ name, color, metallic, roughness, surface });

    function deepFreeze(value) {
      if (value === null || typeof value !== "object" || Object.isFrozen(value)) return value;
      for (const key of Object.keys(value)) deepFreeze(value[key]);
      return Object.freeze(value);
    }

    const GT86_BAY_SCENE = deepFreeze({
      schema: "garagetwin/scene-presentation@0.1",
      vehicle: { id: "toyota-gt86-zn6", label: "Toyota GT86 (ZN6) — vano motor (ilustrativo)" },
      license:
        "Vano motor, motor bóxer, piezas de lubricación, consumibles, residuos (garrafa, caja del filtro, bandeja de junta, trapo), herramientas en mano y gestos: geometría procedural original de GarageTwin (Diseñador de Taller 3D); no procede de terceros, de Toyota ni de videojuegos; uso interno; sin licencia pública elegida. Las fotos privadas de la unidad del propietario solo se usaron como referencia de presentación (formas, proporciones, colores y disposición) y no se copian ni incrustan en el código, los assets ni los renders.",
      notice:
        "Vano motor y piezas ilustrativos: geometría procedural propia de GarageTwin (sin cotas del pack, sin escala). Presentación orientada por fotos privadas de la unidad del propietario (referencia visual interna, no versionada ni incrustada); sigue siendo ilustrativo y aproximado. El estado visual de cada pieza es una proyección de lo que devuelve el núcleo; el visor no decide nada del procedimiento.",
      axes: "x-front,y-up,z-right",
      triangle_budget: 180000,
      zones: [
        { id: "vano", label: "Vano motor" },
        { id: "lubricacion", label: "Lubricación y tapones" },
        { id: "residuos", label: "Residuos de vaciado" },
        { id: "consumibles", label: "Consumibles y orden del taller" },
        { id: "herramientas", label: "Herramientas y embudo" },
      ],
      // Anclas de presentación (metros de escena, sin elevación): igualdad exacta con BAY_PART_POSITIONS.
      // Se derivan de las constantes de geometría de src/bay.js (FILLER, DIPSTICK, FILTER_AXIS, UNION,
      // DRAIN y ANCHOR_Y); mover una pieza allí exige actualizar aquí y la prueba lo comprueba.
      anchors: {
        tapa_llenado: [1.29, 0.745, -0.41],
        varilla_nivel: [1.455, 0.88, 0.25],
        filtro_aceite: [1.6, 0.46, -0.18],
        union_filtro: [1.49, 0.46, -0.18],
        carter: [1.16, 0.17, 0],
        tapon_vaciado: [1.09, 0.085, 0],
        motor: [1.15, 0.6, 0],
      },
      // Orden de construcción del vano (el mismo que buildBay): los builders condicionales devuelven null
      // cuando su pieza no aplica y el constructor los omite (nunca pinta a medias).
      parts: [
        { id: "bay_vano", label: "Vano motor (ilustrativo)", zone: "vano", anchor: null, builder: "bayWalls", material: mat("bayWall", [0.52, 0.535, 0.555], 0.05, 0.82, 5), flags: ["hide_below_ground"] },
        { id: "bay_juntas", label: "Juntas de goma del vano (ilustrativas)", zone: "vano", anchor: null, builder: "baySeals", material: mat("seal", [0.06, 0.063, 0.068], 0, 0.9, 3), flags: ["hide_below_ground"] },
        { id: "bay_piso", label: "Piso del vano (ilustrativo)", zone: "vano", anchor: null, builder: "bayFloor", material: mat("bayFloor", [0.44, 0.455, 0.475], 0.05, 0.85, 5), flags: ["hide_below_ground"] },
        { id: "bay_radiador", label: "Radiador (ilustrativo)", zone: "vano", anchor: null, builder: "radiator", material: mat("radiator", [0.11, 0.115, 0.125], 0.45, 0.48, 1), flags: ["hide_below_ground"] },
        { id: "bay_ventilador", label: "Ventilador del radiador (ilustrativo)", zone: "vano", anchor: null, builder: "radiatorFan", material: mat("fanShroud", [0.075, 0.08, 0.09], 0.08, 0.62, 2), flags: ["hide_below_ground"] },
        { id: "bay_soporte_frontal", label: "Soporte frontal y cierre del capó (ilustrativo)", zone: "vano", anchor: null, builder: "frontSupport", material: mat("bayWall", [0.52, 0.535, 0.555], 0.25, 0.55, 5), flags: ["hide_below_ground"] },
        { id: "bay_motor", label: "Motor FA20 (ilustrativo)", pick_id: "motor", zone: "vano", anchor: "motor", builder: "engine", material: mat("alu", [0.5, 0.52, 0.55], 0.55, 0.42, 1) },
        { id: "bay_motor_tapas", label: "Tapas de balancines (ilustrativo)", pick_id: "motor", zone: "vano", anchor: null, builder: "engineCovers", material: mat("cover", [0.085, 0.09, 0.1], 0.08, 0.55, 2) },
        { id: "bay_filtro_tapa", label: "Tapa del filtro de aceite (ilustrativa)", zone: "lubricacion", anchor: null, builder: "filterCap", material: mat("cover", [0.085, 0.09, 0.1], 0.2, 0.5, 2) },
        { id: "bay_motor_admision", label: "Colector de admisión (ilustrativo)", pick_id: "motor", zone: "vano", anchor: null, builder: "intake", material: mat("plastic", [0.08, 0.085, 0.095], 0.06, 0.52, 2) },
        { id: "bay_motor_frente", label: "Tapa de distribución (ilustrativa)", pick_id: "motor", zone: "vano", anchor: null, builder: "engineFront", material: mat("aluLight", [0.68, 0.7, 0.73], 0.55, 0.4, 1) },
        { id: "bay_motor_poleas", label: "Poleas del motor (ilustrativas)", pick_id: "motor", zone: "vano", anchor: null, builder: "pulleys", material: mat("steelDark", [0.38, 0.4, 0.43], 0.6, 0.38, 4) },
        { id: "bay_motor_correa", label: "Correa de accesorios (ilustrativa)", zone: "vano", anchor: null, builder: "belt", material: mat("belt", [0.09, 0.085, 0.08], 0.05, 0.88, 3) },
        { id: "bay_motor_escape", label: "Colectores de escape (ilustrativos)", zone: "vano", anchor: null, builder: "exhaustDetails", material: mat("exhaust", [0.34, 0.27, 0.215], 0.35, 0.72, 1) },
        { id: "bay_caja_aire", label: "Caja de aire (ilustrativa)", zone: "vano", anchor: null, builder: "airbox", material: mat("plastic", [0.08, 0.085, 0.095], 0.05, 0.68, 2) },
        { id: "bay_resonador", label: "Resonador de admisión (ilustrativo)", zone: "vano", anchor: null, builder: "resonator", material: mat("plastic", [0.08, 0.085, 0.095], 0.04, 0.7, 2) },
        { id: "bay_bateria", label: "Batería (ilustrativa)", zone: "vano", anchor: null, builder: "battery", material: mat("battery", [0.1, 0.105, 0.118], 0.1, 0.6, 5) },
        { id: "bay_bateria_borne", label: "Borne positivo de la batería (ilustrativo)", zone: "vano", anchor: null, builder: "batteryTerminal", material: mat("red", [0.76, 0.14, 0.1], 0.15, 0.5, 5) },
        { id: "bay_caja_fusibles", label: "Caja de fusibles y relés (ilustrativa)", zone: "vano", anchor: null, builder: "fuseBox", material: mat("plastic", [0.08, 0.085, 0.095], 0.04, 0.68, 2) },
        { id: "bay_torretas", label: "Torretas de suspensión (ilustrativas)", zone: "vano", anchor: null, builder: "strutTowers", material: mat("aluDark", [0.31, 0.33, 0.36], 0.35, 0.55, 5) },
        { id: "bay_deposito", label: "Depósito y cuello de refrigerante (ilustrativo)", zone: "vano", anchor: null, builder: "coolantReservoir", material: mat("reservoir", [0.72, 0.74, 0.76], 0.05, 0.35, 5) },
        { id: "bay_mangueras", label: "Manguitos del radiador (ilustrativos)", zone: "vano", anchor: null, builder: "radiatorHoses", material: mat("hose", [0.06, 0.063, 0.07], 0, 0.78, 3) },
        { id: "bay_abrazaderas", label: "Abrazaderas de manguito (ilustrativas)", zone: "vano", anchor: null, builder: "hoseClamps", material: mat("steelDark", [0.38, 0.4, 0.43], 0.6, 0.4, 4) },
        { id: "bay_motor_accesorios", label: "Alternador y accesorios del motor (ilustrativos)", pick_id: "motor", zone: "vano", anchor: null, builder: "alternator", material: mat("alu", [0.5, 0.52, 0.55], 0.55, 0.42, 1) },
        { id: "bay_barra_torretas", label: "Barra de torretas (ilustrativa)", zone: "vano", anchor: null, builder: "strutBar", material: mat("cover", [0.085, 0.09, 0.1], 0.25, 0.5, 5) },
        { id: "bay_deposito_frenos", label: "Depósito de líquido de frenos (ilustrativo)", zone: "vano", anchor: null, builder: "brakeReservoir", material: mat("reservoir", [0.72, 0.74, 0.76], 0.05, 0.35, 5) },
        { id: "bay_mazos", label: "Mazos eléctricos con forro corrugado (ilustrativos)", zone: "vano", anchor: null, builder: "engineLoom", material: mat("hose", [0.06, 0.063, 0.07], 0.02, 0.8, 3) },
        { id: "bay_tapa_llenado", label: "Tapa de llenado de aceite", pick_id: "tapa_llenado", zone: "lubricacion", anchor: "tapa_llenado", builder: "fillerNeck", material: mat("yellow", [0.95, 0.74, 0.1], 0.12, 0.42, 5), states: { removed: { label: "Boca de llenado (tapa extraída)", material: mat("aluDark", [0.31, 0.33, 0.36], 0.4, 0.42, 1) } } },
        { id: "bay_varilla_tubo", label: "Tubo guía de la varilla", zone: "lubricacion", anchor: null, builder: "dipstickTube", material: mat("steelDark", [0.38, 0.4, 0.43], 0.45, 0.45, 4) },
        { id: "bay_varilla_nivel", label: "Varilla de nivel de aceite", pick_id: "varilla_nivel", zone: "lubricacion", anchor: "varilla_nivel", builder: "dipstick", material: mat("yellow", [0.95, 0.74, 0.1], 0.12, 0.42, 5) },
        { id: "bay_varilla_collar", label: "Cuello de la varilla", pick_id: "varilla_nivel", zone: "lubricacion", anchor: null, builder: "dipstickCollar", material: mat("red", [0.76, 0.14, 0.1], 0.2, 0.45, 5) },
        { id: "bay_varilla_astil", label: "Ástil extraído de la varilla", pick_id: "varilla_nivel", zone: "lubricacion", anchor: null, builder: "dipstickShaft", material: mat("steel", [0.8, 0.82, 0.86], 0.6, 0.3, 4) },
        { id: "bay_varilla_marca", label: "Marca de nivel en la varilla", zone: "lubricacion", anchor: null, builder: "dipstickHandle", material: mat("oil", [0.74, 0.46, 0.08], 0, 0.3, 6) },
        { id: "bay_union_filtro", label: "Unión del filtro de aceite", pick_id: "union_filtro", zone: "lubricacion", anchor: "union_filtro", builder: "union", material: mat("steel", [0.8, 0.82, 0.86], 0.72, 0.3, 4), states: { removed: { label: "Unión del filtro extraída", material: mat("aluDark", [0.31, 0.33, 0.36], 0.72, 0.3, 1) } } },
        { id: "bay_union_aro", label: "Marca visual de unión apretada", pick_id: "union_filtro", zone: "lubricacion", anchor: null, builder: "unionRing", material: mat("gold", [0.95, 0.78, 0.26], 0.65, 0.25, 0) },
        { id: "bay_filtro_asiento", label: "Asiento del filtro de aceite", pick_id: "filtro_aceite", zone: "lubricacion", anchor: null, builder: "filterSeat", material: mat("aluDark", [0.31, 0.33, 0.36], 0.5, 0.42, 1) },
        { id: "bay_filtro_aceite", label: "Filtro de aceite", pick_id: "filtro_aceite", zone: "lubricacion", anchor: "filtro_aceite", builder: "filter", material: mat("filterDirty", [0.15, 0.3, 0.58], 0.12, 0.42, 5), states: { installed_new: { label: "Filtro de aceite nuevo", material: mat("filterNew", [0.07, 0.42, 0.93], 0.12, 0.42, 5) }, presented_new: { label: "Filtro nuevo listo para colocar", material: mat("filterNew", [0.07, 0.42, 0.93], 0.12, 0.42, 5) } } },
        { id: "bay_filtro_goma", label: "Goma de sellado del filtro", pick_id: "filtro_aceite", zone: "lubricacion", anchor: null, builder: "filterGasket", material: mat("rubber", [0.045, 0.047, 0.052], 0, 0.8, 3), states: { new: { material: mat("gasketGreen", [0.16, 0.6, 0.3], 0, 0.8, 3) } } },
        { id: "bay_filtro_aro", label: "Marca visual de filtro apretado", pick_id: "filtro_aceite", zone: "lubricacion", anchor: null, builder: "filterRing", material: mat("gold", [0.95, 0.78, 0.26], 0.65, 0.25, 0) },
        { id: "bay_carter", label: "Cárter de aceite", pick_id: "carter", zone: "lubricacion", anchor: "carter", builder: "oilPan", material: mat("pan", [0.28, 0.295, 0.315], 0.6, 0.42, 4), states: { filled: { material: mat("aluDark", [0.31, 0.33, 0.36], 0.6, 0.42, 4) } } },
        { id: "bay_carter_tornillos", label: "Tornillos de la brida del cárter", pick_id: "carter", zone: "lubricacion", anchor: null, builder: "panBolts", material: mat("steelDark", [0.38, 0.4, 0.43], 0.65, 0.38, 4) },
        { id: "bay_tapon_vaciado", label: "Tapón de vaciado del cárter", pick_id: "tapon_vaciado", zone: "lubricacion", anchor: "tapon_vaciado", builder: "drainPlug", material: mat("steel", [0.8, 0.82, 0.86], 0.75, 0.28, 4), states: { removed: { label: "Orificio de vaciado (tapón extraído)", material: mat("hole", [0.05, 0.052, 0.058], 0.05, 0.7, 0) } } },
        { id: "bay_tapon_junta", label: "Junta del tapón de vaciado", pick_id: "tapon_vaciado", zone: "lubricacion", anchor: null, builder: "plugGasket", material: mat("gasketOld", [0.38, 0.4, 0.43], 0.4, 0.32, 0), states: { new: { label: "Junta nueva del tapón (cobriza)", material: mat("copper", [0.86, 0.5, 0.2], 0.7, 0.32, 4) } } },
        { id: "bay_tapon_aro", label: "Marca visual de tapón apretado", pick_id: "tapon_vaciado", zone: "lubricacion", anchor: null, builder: "plugRing", material: mat("gold", [0.95, 0.78, 0.26], 0.65, 0.25, 0) },
        { id: "bay_embudo", label: "Embudo (ilustrativo)", zone: "herramientas", anchor: null, builder: "funnel", material: mat("aluLight", [0.68, 0.7, 0.73], 0.3, 0.45, 0) },
        { id: "bay_embudo_aceite", label: "Aceite nuevo en el embudo (ilustrativo)", zone: "herramientas", anchor: null, builder: "funnelOil", material: mat("oil", [0.74, 0.46, 0.08], 0, 0.22, 0) },
        { id: "bay_bandeja", label: "Bandeja de recogida de aceite usado", zone: "residuos", anchor: null, builder: "drainTray", material: mat("tray", [0.16, 0.17, 0.19], 0.2, 0.65, 0), flags: ["no_lift"] },
        { id: "bay_bandeja_aceite", label: "Aceite usado en la bandeja", zone: "residuos", anchor: null, builder: "trayOil", material: mat("oilDark", [0.4, 0.25, 0.07], 0, 0.22, 0), flags: ["no_lift"] },
        { id: "bay_chorro_vaciado", label: "Chorro de aceite usado (ilustrativo)", zone: "residuos", anchor: null, builder: "drainStream", material: mat("oil", [0.74, 0.46, 0.08], 0, 0.22, 0), flags: ["no_lift"] },
        { id: "bay_garrafa_aceite", label: "Garrafa de aceite nuevo (ilustrativa)", zone: "consumibles", anchor: null, builder: "oilBottle", material: mat("bottle", [0.2, 0.21, 0.23], 0.03, 0.5, 2), flags: ["hide_below_ground", "no_lift"] },
        { id: "bay_caja_filtro", label: "Caja con filtro de aceite nuevo (ilustrativa)", zone: "consumibles", anchor: null, builder: "filterBox", material: mat("cardboard", [0.56, 0.43, 0.27], 0.04, 0.74, 0), flags: ["hide_below_ground", "no_lift"] },
        { id: "bay_bandeja_junta", label: "Bandeja con la junta nueva del tapón (ilustrativa)", zone: "consumibles", anchor: null, builder: "gasketTray", material: mat("blister", [0.22, 0.24, 0.27], 0.08, 0.46, 2), flags: ["no_lift"] },
        { id: "bay_trapo", label: "Trapo de taller plegado (ilustrativo)", zone: "consumibles", anchor: null, builder: "workshopRag", material: mat("rag", [0.8, 0.72, 0.56], 0, 0.92, 0), flags: ["hide_below_ground", "no_lift"] },
        { id: "bay_herramienta_llave_dinamometrica", label: "Llave dinamométrica (ilustrativa)", zone: "herramientas", anchor: null, builder: "handToolLlaveDinamometrica", material: mat("steel", [0.8, 0.82, 0.86], 0.62, 0.34, 0) },
        { id: "bay_herramienta_llave_especial", label: "SST de copa con carraca (ilustrativa)", zone: "herramientas", anchor: null, builder: "handToolLlaveEspecial", material: mat("steel", [0.8, 0.82, 0.86], 0.62, 0.34, 0) },
        { id: "bay_herramienta_llave", label: "Llave de mano (ilustrativa)", zone: "herramientas", anchor: null, builder: "handToolLlave", material: mat("chrome", [0.9, 0.92, 0.96], 0.95, 0.12, 6) },
        { id: "bay_herramienta_trapo", label: "Trapo de taller (ilustrativo)", zone: "herramientas", anchor: null, builder: "handToolTrapo", material: mat("rag", [0.8, 0.72, 0.56], 0, 0.92, 0) },
      ],
      // Presets de cámara del modo juego (presentación): fuente única de GAME_CAMERA_PRESETS.
      presets: [
        { id: "juego_general", key: "general", label: "General", target: [0, 0.62, 0], yaw: 76 * DEG, pitch: 15 * DEG, distance: null, zoom: 1.45, shiftX: 0.31, shiftY: 0.07 },
        { id: "juego_motor", key: "motor", label: "Motor", target: [1.22, 0.58, 0.0], yaw: 26 * DEG, pitch: 43 * DEG, distance: 2.8, shiftX: 0.44, shiftY: 0.14 },
        { id: "juego_bajos", key: "bajos", label: "Bajos", target: [1.14, 0.2, 0.03], yaw: 52 * DEG, pitch: -18 * DEG, distance: 2.05, shiftX: 0.34, shiftY: 0.08 },
        { id: "juego_perfil", key: "perfil", label: "Perfil", target: [0.2, 0.6, 0], yaw: 76 * DEG, pitch: 15 * DEG, distance: 5.0, shiftX: 0.30, shiftY: 0.08 },
        { id: "juego_marcha", key: "marcha", label: "Motor en marcha", target: [0.45, 0.62, 0], yaw: 76 * DEG, pitch: 14 * DEG, distance: 4.8, shiftX: 0.335, shiftY: 0.08 },
      ],
    });

    return { GT86_BAY_SCENE };
  })();
  __gtv3d_modules["scene-spec.js"] = (function () {
    // packages/viewer-3d/src/scene-spec.js
    // Contrato de PRESENTACIÓN garagetwin/scene-presentation@0.1: validador puro y JSON canónico.
    //
    // Lógica pura y determinista (sin DOM, sin red, sin reloj, sin aleatoriedad, sin dependencias).
    // - No valida pasos, no decide estados, no lee el pack ni contiene reglas de dominio: solo comprueba
    //   la forma de una especificación de escena de presentación (zonas, piezas, materiales de escena,
    //   anclas, presets de cámara y presupuesto de triángulos).
    // - Fail-closed: cualquier regla incumplida devuelve { ok: false, reason } con un motivo estable y
    //   legible; el llamador (src/scene-builder.js / src/bay.js) no pinta nada a medias y cae al vano actual.
    // - Rechaza claves de dominio en CUALQUIER nivel (lista FORBIDDEN_DOMAIN_KEYS normalizada): pares,
    //   capacidades, viscosidades, secuencias, condiciones previas, gates, mediciones, ids de spec y
    //   fuentes de seguridad no tienen cabida en una escena de presentación.
    // - El JSON canónico (claves ordenadas de forma recursiva, números finitos, sin comentarios) se usa
    //   para comparar/hashear especificaciones de forma determinista.

    const SCENE_SCHEMA = "garagetwin/scene-presentation@0.1";
    const SCENE_AXES = "x-front,y-up,z-right";
    const SCENE_TRIANGLE_BUDGET_MAX = 180000;
    const SCENE_PART_FLAGS = Object.freeze(["hide_below_ground", "no_lift"]);
    const FORBIDDEN_DOMAIN_KEYS = Object.freeze([
      "torque",
      "torque_spec",
      "capacity",
      "viscosity",
      "sequence",
      "precondition",
      "gate",
      "measurement",
      "spec_id",
      "sources",
      "source_id",
      "safety_source",
      "safety_sources",
      "safety_gate",
      "pack_hash",
      "par_apriete",
      "apriete",
      "capacidad",
      "viscosidad",
      "holgura",
      "tolerancia",
      "secuencia",
      "precondicion",
      "medicion",
      "id_spec",
      "fuente",
      "hash_pack",
    ]);
    // Vocabulario de dominio prohibido en TEXTOS de presentación (etiquetas, avisos, licencia y notas):
    // patrones regex (sin flags; se compilan con /i) acotados para no rechazar textos legítimos de la
    // especificación GT86 (p. ej. «Marca visual de unión apretada» no coincide con \bapriete\b).
    const FORBIDDEN_DOMAIN_TERMS = Object.freeze([
      "\\btorque\\b",
      "\\bpar\\s+(?:de\\s+)?apriete\\b",
      "\\bapriete\\b",
      "(?:^|[^A-Za-z])[Nn][·⋅.\\-]?[Mm](?![A-Za-z])",
      "\\bcapacidad(?:es)?\\b",
      "\\bviscosidad(?:es)?\\b",
      "\\bholgura(?:s)?\\b",
      "\\btolerancia(?:s)?\\b",
      "\\bsecuencia(?:s)?\\b",
      "\\bprecondici[oó]n(?:es)?\\b",
      "\\bmedici[oó]n(?:es)?\\b",
      "\\bpar\\s+nominal\\b",
      "\\bn[uú]mero\\s+de\\s+pieza\\b",
      "\\bfuentes?\\s+de\\s+datos\\b",
      "\\bsource[\\s_-]?id\\b",
      "\\bspec[\\s_-]?id\\b",
      "\\bpack[\\s_-]?hash\\b",
    ]);

    const TOP_KEYS = ["schema", "vehicle", "license", "notice", "axes", "triangle_budget", "zones", "parts", "anchors", "presets", "comparison"];
    const ZONE_KEYS = ["id", "label", "lifted", "hideBelowGround"];
    const PART_KEYS = ["id", "label", "pick_id", "zone", "anchor", "material", "builder", "states", "flags"];
    const MATERIAL_KEYS = ["name", "color", "metallic", "roughness", "surface"];
    const STATE_KEYS = ["label", "pick_id", "material"];
    const PRESET_KEYS = ["id", "key", "label", "target", "yaw", "pitch", "distance", "zoom", "shiftX", "shiftY"];
    const COMPARISON_KEYS = ["aspect", "note", "points"];
    const POINT_KEYS = ["id", "label", "render", "photo"];
    const NOTICE_FORBIDDEN = /\bverificad[oa]s?\b|\bfiel(es)?\b/i;
    const FORBIDDEN_TEXT_PATTERNS = Object.freeze(FORBIDDEN_DOMAIN_TERMS.map((source) => new RegExp(source, "i")));
    const MAX_DEPTH = 64;

    // Comprueba un texto de presentación: primero la guarda «verificado»/«fiel» y después el
    // vocabulario de dominio acotado. Devuelve el motivo o null.
    function forbiddenTextReason(text, path) {
      if (NOTICE_FORBIDDEN.test(text)) return "etiqueta_prohibida:" + path;
      for (const pattern of FORBIDDEN_TEXT_PATTERNS) {
        if (pattern.test(text)) return "termino_dominio_prohibido:" + path;
      }
      return null;
    }

    function fail(reason) {
      return { ok: false, reason };
    }

    function isPlainObject(value) {
      return value !== null && typeof value === "object" && !Array.isArray(value);
    }

    function isNonEmptyString(value) {
      return typeof value === "string" && value.length > 0;
    }

    function isFiniteNumber(value) {
      return typeof value === "number" && Number.isFinite(value);
    }

    function normalizeKey(key) {
      return key
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
    }

    // Tokens normalizados derivados de FORBIDDEN_DOMAIN_KEYS (y su singular si acaba en "s"), para
    // que la coincidencia sea por inclusión en variantes camelCase, plurales o ids con guion,
    // sin repetir aquí la lista de nombres prohibidos.
    const FORBIDDEN_NORMALIZED = Object.freeze(
      FORBIDDEN_DOMAIN_KEYS.flatMap((key) => {
        const normalized = normalizeKey(key);
        return normalized.endsWith("s") ? Object.freeze([normalized, normalized.slice(0, -1)]) : Object.freeze([normalized]);
      }),
    );

    function forbiddenKeyReason(key) {
      const n = normalizeKey(key);
      if (n.length === 0) return false;
      for (const token of FORBIDDEN_NORMALIZED) {
        if (n.includes(token)) return true;
      }
      return false;
    }

    // Recorrido en profundidad: rechaza claves de dominio a cualquier nivel y referencias cíclicas.
    function scanKeys(value, path, stack) {
      if (value === null || typeof value !== "object") return null;
      if (stack.has(value)) return "spec_ciclico:" + (path.length > 0 ? path : "$");
      if (stack.size >= MAX_DEPTH) return "spec_profundidad_excesiva:" + (path.length > 0 ? path : "$");
      stack.add(value);
      let result = null;
      if (Array.isArray(value)) {
        for (let i = 0; i < value.length && result === null; i++) {
          result = scanKeys(value[i], path + "[" + String(i) + "]", stack);
        }
      } else {
        for (const key of Object.keys(value)) {
          const childPath = path.length > 0 ? path + "." + key : key;
          if (forbiddenKeyReason(key)) {
            result = "clave_dominio_prohibida:" + childPath;
            break;
          }
          result = scanKeys(value[key], childPath, stack);
          if (result !== null) break;
        }
      }
      stack.delete(value);
      return result;
    }

    function unknownKey(obj, allowed, path) {
      for (const key of Object.keys(obj)) {
        if (!allowed.includes(key)) return "campo_desconocido:" + (path.length > 0 ? path + "." + key : key);
      }
      return null;
    }

    function checkVec3(value, path) {
      if (!Array.isArray(value) || value.length !== 3) return "vector3_invalido:" + path;
      for (let i = 0; i < 3; i++) {
        if (!isFiniteNumber(value[i])) return "numero_no_finito:" + path + "[" + String(i) + "]";
      }
      return null;
    }

    function checkUnitInterval(value, path) {
      if (!isFiniteNumber(value)) return "numero_no_finito:" + path;
      if (value < 0 || value > 1) return "fuera_rango:" + path;
      return null;
    }

    function checkMaterial(material, path) {
      if (!isPlainObject(material)) return "material_invalido:" + path;
      const unknown = unknownKey(material, MATERIAL_KEYS, path);
      if (unknown !== null) return unknown;
      for (const key of MATERIAL_KEYS) {
        if (!Object.prototype.hasOwnProperty.call(material, key)) return "material_incompleto:" + path + "." + key;
      }
      if (!isNonEmptyString(material.name)) return "material_invalido:" + path + ".name";
      if (!Array.isArray(material.color) || material.color.length !== 3) return "color_invalido:" + path + ".color";
      for (let i = 0; i < 3; i++) {
        const err = checkUnitInterval(material.color[i], path + ".color[" + String(i) + "]");
        if (err !== null) return err;
      }
      for (const key of ["metallic", "roughness"]) {
        const err = checkUnitInterval(material[key], path + "." + key);
        if (err !== null) return err;
      }
      if (!isFiniteNumber(material.surface) || !Number.isInteger(material.surface) || material.surface < 0) {
        return "material_invalido:" + path + ".surface";
      }
      return null;
    }

    function checkPoint(point, path, seenIds) {
      if (!isPlainObject(point)) return "punto_invalido:" + path;
      const unknown = unknownKey(point, POINT_KEYS, path);
      if (unknown !== null) return unknown;
      if (!isNonEmptyString(point.id)) return "punto_sin_id:" + path;
      if (seenIds.has(point.id)) return "id_duplicado:comparison:" + point.id;
      seenIds.add(point.id);
      if (point.label !== undefined) {
        if (typeof point.label !== "string" || point.label.trim().length === 0) return "punto_invalido:" + path + ".label";
        const labelErr = forbiddenTextReason(point.label, path + ".label");
        if (labelErr !== null) return labelErr;
      }
      for (const key of ["render", "photo"]) {
        const vec = point[key];
        if (!Array.isArray(vec) || vec.length !== 2) return "punto_invalido:" + path + "." + key;
        for (let i = 0; i < 2; i++) {
          const err = checkUnitInterval(vec[i], path + "." + key + "[" + String(i) + "]");
          if (err !== null) return err;
        }
      }
      return null;
    }

    // Valida una especificación de escena de presentación.
    // options.builders: lista de nombres de builder registrados (obligatoria; sin ella no se puede
    // comprobar que el builder exista). options.maxTriangleBudget: tope duro (por defecto 180 000).
    // Devuelve { ok: true, reason: null } o { ok: false, reason }.
    function validateSceneSpec(spec, options = {}) {
      const builders = isPlainObject(options) ? options.builders : undefined;
      if (!Array.isArray(builders) || builders.some((name) => typeof name !== "string")) {
        return fail("builders_no_declarados");
      }
      const maxBudget = isPlainObject(options) && options.maxTriangleBudget !== undefined ? options.maxTriangleBudget : SCENE_TRIANGLE_BUDGET_MAX;
      if (!isFiniteNumber(maxBudget) || maxBudget <= 0) return fail("presupuesto_maximo_invalido");
      if (!isPlainObject(spec)) return fail("spec_no_objeto");

      const scanErr = scanKeys(spec, "", new Set());
      if (scanErr !== null) return fail(scanErr);

      const unknownTop = unknownKey(spec, TOP_KEYS, "");
      if (unknownTop !== null) return fail(unknownTop);
      if (!Object.prototype.hasOwnProperty.call(spec, "schema")) return fail("campo_obligatorio:schema");
      if (spec.schema !== SCENE_SCHEMA) return fail("esquema_desconocido:" + String(spec.schema));
      for (const key of ["vehicle", "license", "notice", "axes", "triangle_budget", "zones", "parts", "anchors", "presets"]) {
        if (!Object.prototype.hasOwnProperty.call(spec, key)) return fail("campo_obligatorio:" + key);
      }
      if (spec.axes !== SCENE_AXES) return fail("ejes_desconocidos:" + String(spec.axes));

      if (!isPlainObject(spec.vehicle)) return fail("vehiculo_invalido");
      const unknownVehicle = unknownKey(spec.vehicle, ["id", "label"], "vehicle");
      if (unknownVehicle !== null) return fail(unknownVehicle);
      if (!isNonEmptyString(spec.vehicle.id) || !isNonEmptyString(spec.vehicle.label)) return fail("vehiculo_invalido");
      const vehicleLabelErr = forbiddenTextReason(spec.vehicle.label, "vehicle.label");
      if (vehicleLabelErr !== null) return fail(vehicleLabelErr);

      if (!isNonEmptyString(spec.license)) return fail("licencia_invalida");
      if (!isNonEmptyString(spec.notice)) return fail("aviso_invalido");
      const licenseTextErr = forbiddenTextReason(spec.license, "license");
      if (licenseTextErr !== null) return fail(licenseTextErr);
      const noticeTextErr = forbiddenTextReason(spec.notice, "notice");
      if (noticeTextErr !== null) return fail(noticeTextErr);
      if (!/ilustrativ/i.test(spec.notice)) return fail("etiqueta_no_ilustrativa");

      if (!isFiniteNumber(spec.triangle_budget) || !Number.isInteger(spec.triangle_budget) || spec.triangle_budget <= 0) {
        return fail("presupuesto_invalido");
      }
      if (spec.triangle_budget > maxBudget) return fail("presupuesto_excedido:" + String(spec.triangle_budget) + ":" + String(maxBudget));

      // Zonas
      if (!Array.isArray(spec.zones) || spec.zones.length === 0) return fail("zonas_invalidas");
      const zoneIds = new Set();
      for (let i = 0; i < spec.zones.length; i++) {
        const zone = spec.zones[i];
        const path = "zones[" + String(i) + "]";
        if (!isPlainObject(zone)) return fail("zona_invalida:" + path);
        const unknown = unknownKey(zone, ZONE_KEYS, path);
        if (unknown !== null) return fail(unknown);
        if (!isNonEmptyString(zone.id)) return fail("zona_invalida:" + path + ".id");
        if (zoneIds.has(zone.id)) return fail("id_duplicado:zones:" + zone.id);
        zoneIds.add(zone.id);
        if (!isNonEmptyString(zone.label)) return fail("zona_invalida:" + path + ".label");
        const zoneLabelErr = forbiddenTextReason(zone.label, path + ".label");
        if (zoneLabelErr !== null) return fail(zoneLabelErr);
        if (zone.lifted !== undefined && typeof zone.lifted !== "boolean") return fail("zona_invalida:" + path + ".lifted");
        if (zone.hideBelowGround !== undefined && typeof zone.hideBelowGround !== "boolean") return fail("zona_invalida:" + path + ".hideBelowGround");
      }

      // Anclas (mapa id -> [x, y, z] finito)
      if (!isPlainObject(spec.anchors)) return fail("anclas_invalidas");
      const anchorIds = new Set();
      for (const key of Object.keys(spec.anchors)) {
        if (!isNonEmptyString(key)) return fail("ancla_invalida");
        anchorIds.add(key);
        const err = checkVec3(spec.anchors[key], "anchors." + key);
        if (err !== null) return fail(err.startsWith("numero_no_finito") ? "ancla_no_finita:" + key : "ancla_invalida:" + key);
      }

      // Presets de cámara
      if (!Array.isArray(spec.presets) || spec.presets.length === 0) return fail("presets_invalidos");
      const presetIds = new Set();
      const presetKeys = new Set();
      for (let i = 0; i < spec.presets.length; i++) {
        const preset = spec.presets[i];
        const path = "presets[" + String(i) + "]";
        if (!isPlainObject(preset)) return fail("preset_invalido:" + path);
        const unknown = unknownKey(preset, PRESET_KEYS, path);
        if (unknown !== null) return fail(unknown);
        for (const key of ["id", "key", "label", "target", "yaw", "pitch", "distance"]) {
          if (!Object.prototype.hasOwnProperty.call(preset, key)) return fail("preset_incompleto:" + path + "." + key);
        }
        if (!isNonEmptyString(preset.id)) return fail("preset_invalido:" + path + ".id");
        if (presetIds.has(preset.id)) return fail("id_duplicado:presets:" + preset.id);
        presetIds.add(preset.id);
        if (!isNonEmptyString(preset.key)) return fail("preset_invalido:" + path + ".key");
        if (presetKeys.has(preset.key)) return fail("clave_duplicada:presets:" + preset.key);
        presetKeys.add(preset.key);
        if (!isNonEmptyString(preset.label)) return fail("preset_invalido:" + path + ".label");
        const presetLabelErr = forbiddenTextReason(preset.label, path + ".label");
        if (presetLabelErr !== null) return fail(presetLabelErr);
        const targetErr = checkVec3(preset.target, path + ".target");
        if (targetErr !== null) return fail(targetErr);
        for (const key of ["yaw", "pitch"]) {
          if (!isFiniteNumber(preset[key])) return fail("numero_no_finito:" + path + "." + key);
        }
        if (preset.distance !== null && (!isFiniteNumber(preset.distance) || preset.distance <= 0)) {
          return fail("preset_invalido:" + path + ".distance");
        }
        if (preset.zoom !== undefined && (!isFiniteNumber(preset.zoom) || preset.zoom <= 0)) return fail("preset_invalido:" + path + ".zoom");
        if (preset.shiftX !== undefined && !isFiniteNumber(preset.shiftX)) return fail("numero_no_finito:" + path + ".shiftX");
        if (preset.shiftY !== undefined && !isFiniteNumber(preset.shiftY)) return fail("numero_no_finito:" + path + ".shiftY");
      }

      // Piezas
      if (!Array.isArray(spec.parts) || spec.parts.length === 0) return fail("piezas_invalidas");
      const partIds = new Set();
      for (let i = 0; i < spec.parts.length; i++) {
        const part = spec.parts[i];
        const path = "parts[" + String(i) + "]";
        if (!isPlainObject(part)) return fail("pieza_invalida:" + path);
        const unknown = unknownKey(part, PART_KEYS, path);
        if (unknown !== null) return fail(unknown);
        for (const key of ["id", "label", "zone", "anchor", "material", "builder"]) {
          if (!Object.prototype.hasOwnProperty.call(part, key)) return fail("pieza_incompleta:" + path + "." + key);
        }
        if (!isNonEmptyString(part.id)) return fail("pieza_invalida:" + path + ".id");
        if (partIds.has(part.id)) return fail("id_duplicado:parts:" + part.id);
        partIds.add(part.id);
        if (!isNonEmptyString(part.label)) return fail("pieza_invalida:" + path + ".label");
        const partLabelErr = forbiddenTextReason(part.label, path + ".label");
        if (partLabelErr !== null) return fail(partLabelErr);
        if (part.pick_id !== undefined && part.pick_id !== null && !isNonEmptyString(part.pick_id)) return fail("pick_id_invalido:" + part.id);
        if (!isNonEmptyString(part.zone) || !zoneIds.has(part.zone)) return fail("zona_desconocida:" + String(part.zone));
        if (part.anchor !== null) {
          if (!isNonEmptyString(part.anchor)) return fail("ancla_invalida:" + part.id);
          if (!anchorIds.has(part.anchor)) return fail("ancla_desconocida:" + part.anchor);
        }
        if (!isNonEmptyString(part.builder)) return fail("builder_invalido:" + part.id);
        if (!builders.includes(part.builder)) return fail("builder_desconocido:" + part.id + ":" + part.builder);
        const matErr = checkMaterial(part.material, path + ".material");
        if (matErr !== null) return fail(matErr);
        if (part.states !== undefined) {
          if (!isPlainObject(part.states)) return fail("estados_invalidos:" + part.id);
          for (const variant of Object.keys(part.states)) {
            if (!isNonEmptyString(variant)) return fail("estados_invalidos:" + part.id);
            const override = part.states[variant];
            const spath = path + ".states." + variant;
            if (!isPlainObject(override)) return fail("estado_invalido:" + spath);
            const unknownState = unknownKey(override, STATE_KEYS, spath);
            if (unknownState !== null) return fail(unknownState);
            if (override.label !== undefined) {
              if (!isNonEmptyString(override.label)) return fail("estado_invalido:" + spath + ".label");
              const overrideLabelErr = forbiddenTextReason(override.label, spath + ".label");
              if (overrideLabelErr !== null) return fail(overrideLabelErr);
            }
            if (override.pick_id !== undefined && override.pick_id !== null && !isNonEmptyString(override.pick_id)) return fail("estado_invalido:" + spath + ".pick_id");
            if (override.material !== undefined) {
              const overrideErr = checkMaterial(override.material, spath + ".material");
              if (overrideErr !== null) return fail(overrideErr);
            }
          }
        }
        if (part.flags !== undefined) {
          if (!Array.isArray(part.flags)) return fail("flags_invalidas:" + part.id);
          const seenFlags = new Set();
          for (const flag of part.flags) {
            if (typeof flag !== "string" || !SCENE_PART_FLAGS.includes(flag)) return fail("flag_desconocida:" + String(flag));
            if (seenFlags.has(flag)) return fail("flag_duplicada:" + flag);
            seenFlags.add(flag);
          }
        }
      }

      // Puntos de control de presentación (opcional; solo informativo)
      if (spec.comparison !== undefined) {
        const comparison = spec.comparison;
        if (!isPlainObject(comparison)) return fail("comparacion_invalida");
        const unknownCmp = unknownKey(comparison, COMPARISON_KEYS, "comparison");
        if (unknownCmp !== null) return fail(unknownCmp);
        if (comparison.aspect !== undefined && (!isFiniteNumber(comparison.aspect) || comparison.aspect <= 0)) return fail("comparacion_invalida:aspect");
        if (comparison.note !== undefined) {
          if (typeof comparison.note !== "string") return fail("comparacion_invalida:note");
          const noteErr = forbiddenTextReason(comparison.note, "comparison.note");
          if (noteErr !== null) return fail(noteErr);
        }
        if (comparison.points !== undefined) {
          if (!Array.isArray(comparison.points)) return fail("comparacion_invalida:points");
          const seenPoints = new Set();
          for (let i = 0; i < comparison.points.length; i++) {
            const err = checkPoint(comparison.points[i], "comparison.points[" + String(i) + "]", seenPoints);
            if (err !== null) return fail(err);
          }
        }
      }

      return { ok: true, reason: null };
    }

    // JSON canónico: claves de objeto ordenadas de forma recursiva, sin espacios, números finitos.
    // Determinista: mismo valor (independientemente del orden de claves) produce la misma cadena.
    function canonicalJson(value) {
      if (value === null) return "null";
      const kind = typeof value;
      if (kind === "string" || kind === "boolean") return JSON.stringify(value);
      if (kind === "number") {
        if (!Number.isFinite(value)) throw new TypeError("canonicalJson: número no finito");
        return JSON.stringify(value);
      }
      if (Array.isArray(value)) {
        const items = [];
        for (let i = 0; i < value.length; i++) {
          if (!Object.prototype.hasOwnProperty.call(value, i)) {
            throw new TypeError("canonicalJson: array disperso en índice " + String(i));
          }
          const item = value[i];
          items.push(canonicalJson(item === undefined ? null : item));
        }
        return "[" + items.join(",") + "]";
      }
      if (kind === "object") {
        const keys = Object.keys(value).filter((key) => value[key] !== undefined).sort();
        return "{" + keys.map((key) => JSON.stringify(key) + ":" + canonicalJson(value[key])).join(",") + "}";
      }
      throw new TypeError("canonicalJson: tipo no serializable (" + kind + ")");
    }


    // Escaneo reutilizable para otras fichas locales (p. ej. la ficha de comparación): devuelve el
    // primer motivo de rechazo (clave de dominio en cualquier nivel, ciclo o profundidad excesiva) o
    // null si el valor está limpio. No valida forma de escena: solo el vocabulario prohibido.
    function buscarClaveDominio(value) {
      return scanKeys(value, "", new Set());
    }

    return { validateSceneSpec, canonicalJson, buscarClaveDominio, SCENE_SCHEMA, SCENE_AXES, SCENE_TRIANGLE_BUDGET_MAX, SCENE_PART_FLAGS, FORBIDDEN_DOMAIN_KEYS, FORBIDDEN_DOMAIN_TERMS };
  })();
  __gtv3d_modules["scene-builder.js"] = (function () {
    // packages/viewer-3d/src/scene-builder.js
    // Constructor de escena de PRESENTACIÓN puro y determinista (sin DOM, sin red, sin reloj, sin azar).
    //
    // construirEscena(spec, estadoVisual, options) recorre spec.parts en orden, invoca el builder
    // procedural registrado para cada pieza ({ builders: { nombre: fn } }) y aplica la presentación que
    // declara la especificación (id, etiqueta, pick_id, material de escena, flags, variantes de estado).
    // - La geometría y la animación las produce SIEMPRE el builder registrado; el JSON no contiene código.
    // - El estado visual llega ya decidido desde fuera (resolveBayState); aquí no se interpreta ni decide.
    // - Devuelve { ok, reason, parts, state }: misma forma { parts, state } que buildBay más el
    //   diagnóstico ok/reason. Cualquier fallo (spec inválida, builder ausente o que lanza, pieza que no
    //   coincide con su id, variante no declarada, presupuesto superado) devuelve ok:false y parts: []
    //   (fail-closed: nunca una escena a medias; el llamador cae al vano actual).
    // - Variantes: un builder puede devolver { part, variant } para elegir una entrada de part.states;
    //   si variant es null o la pieza devuelta es null, el constructor no aplica override / omite la pieza.
    // - Zonas: zones[].hideBelowGround === true oculta bajo el suelo a todas las piezas de la zona
    //   (se suma al flag hide_below_ground de la pieza); zones[].lifted === false deja fijas a las
    //   piezas de la zona (no las eleva aplicarElevacion); el flag no_lift de la pieza siempre gana.
    //   Sin declarar, el comportamiento es el histórico: elevables salvo no_lift y hideBelowGround
    //   solo por flag.
    // - Los builders comparten un contexto por construcción (ctx.memo) para trabajos auxiliares (p. ej.
    //   resolver las piezas de un grupo que se construyen juntas); la memoización muere con la llamada.

    const { validateSceneSpec } = __gtv3d_modules["scene-spec.js"];

    function fallo(reason, estadoVisual) {
      return { ok: false, reason, parts: [], state: estadoVisual };
    }

    function construirEscena(spec, estadoVisual, options = {}) {
      const builders = options !== null && typeof options === "object" ? options.builders : undefined;
      if (builders === null || builders === undefined || typeof builders !== "object" || Array.isArray(builders)) {
        return fallo("builders_no_declarados", estadoVisual);
      }
      const names = Object.keys(builders);
      for (const name of names) {
        if (typeof builders[name] !== "function") return fallo("builder_no_funcion:" + name, estadoVisual);
      }
      const maxTriangleBudget = options !== null && typeof options === "object" ? options.maxTriangleBudget : undefined;
      const check = validateSceneSpec(spec, { builders: names, maxTriangleBudget });
      if (!check.ok) return fallo(check.reason, estadoVisual);

      const ctx = { memo: new Map(), spec, state: estadoVisual };
      const zonesById = new Map();
      for (const zone of spec.zones) zonesById.set(zone.id, zone);
      const parts = [];
      let triangles = 0;
      for (const partSpec of spec.parts) {
        let produced;
        try {
          produced = builders[partSpec.builder](estadoVisual, partSpec, ctx);
        } catch (error) {
          const detail = error !== null && error !== undefined && typeof error.message === "string" ? error.message : "error";
          return fallo("builder_fallo:" + partSpec.builder + ":" + detail, estadoVisual);
        }
        let variant = null;
        if (produced !== null && produced !== undefined && typeof produced === "object" && Object.prototype.hasOwnProperty.call(produced, "part")) {
          variant = typeof produced.variant === "string" && produced.variant.length > 0 ? produced.variant : null;
          produced = produced.part;
        }
        if (produced === null || produced === undefined) continue;
        if (typeof produced !== "object" || produced.geometry === null || produced.geometry === undefined) {
          return fallo("builder_resultado_invalido:" + partSpec.builder, estadoVisual);
        }
        if (produced.id !== partSpec.id) return fallo("pieza_no_coincide:" + partSpec.id + ":" + String(produced.id), estadoVisual);
        let override = null;
        if (variant !== null) {
          if (partSpec.states === undefined || !Object.prototype.hasOwnProperty.call(partSpec.states, variant)) {
            return fallo("variante_desconocida:" + partSpec.id + ":" + variant, estadoVisual);
          }
          override = partSpec.states[variant];
        }
        const material = override !== null && override.material !== undefined ? override.material : partSpec.material;
        produced.label = override !== null && override.label !== undefined ? override.label : partSpec.label;
        produced.pickId = override !== null && override.pick_id !== undefined ? override.pick_id : partSpec.pick_id !== undefined && partSpec.pick_id !== null ? partSpec.pick_id : null;
        produced.color = material.color.slice();
        produced.metallic = material.metallic;
        produced.roughness = material.roughness;
        produced.surface = material.surface;
        const flags = partSpec.flags !== undefined ? partSpec.flags : [];
        const zone = zonesById.get(partSpec.zone);
        produced.hideBelowGround = flags.includes("hide_below_ground") || (zone !== undefined && zone.hideBelowGround === true);
        produced.lifted = !flags.includes("no_lift") && !(zone !== undefined && zone.lifted === false);
        const tris = produced.geometry.triangleCount;
        if (typeof tris !== "number" || !Number.isFinite(tris) || tris < 0) return fallo("geometria_invalida:" + partSpec.id, estadoVisual);
        triangles += tris;
        parts.push(produced);
      }
      if (triangles > spec.triangle_budget) return fallo("presupuesto_excedido:" + String(triangles) + ":" + String(spec.triangle_budget), estadoVisual);
      return { ok: true, reason: null, parts, state: estadoVisual };
    }

    return { construirEscena };
  })();
  __gtv3d_modules["bay.js"] = (function () {
    // packages/viewer-3d/src/bay.js
    // Vano motor y piezas de lubricación del GT86 en 3D: geometría procedural PROPIA, ILUSTRATIVA y de
    // detalle alto (formas realistas, sombreado suave donde toca y aristas vivas donde corresponde)
    // más el estado visual que se pinta a partir de lo que llega de fuera.
    //
    // Referencias de modelado (solo lectura; NO se copian ni incrustan, ni como texturas):
    //  - Fotos privadas de la unidad real del propietario (carpeta privada local, fuera del repo;
    //    GT-151 / ADR-0015): vano-02 general cenital, vano-03 lado derecho y vano-04 lado izquierdo.
    //    Solo son referencia de PRESENTACIÓN (disposición, volúmenes, proporciones y colores); no se
    //    derivan de ellas datos de seguridad ni del pack. La foto frontal con matrícula no se usa.
    //  - _assets/RM/U146691E03.png (despiece de filtro, unión, tapón de llenado y tapón de vaciado)
    //  - _assets/RM/A276915.png (unión con rosca, hexágono y asiento) y A276044.png (filtro y SST)
    //  - _assets/RM/I000453.png / I102194.png (SST de copa y vaso)
    //  - _assets/BRM/K139450E01.png / K139437E01.png (vano y bajos, cotas de referencia)
    //  - Silueta y hueco del vano medidos sobre el GLB fiel (CC BY 4.0, ver README §18) para que la
    //    cavidad y el motor queden DENTRO del hueco del capó y no atraviesen la carrocería.
    // La geometría es original de GarageTwin; las fotos e ilustraciones solo se han usado como
    // referencia interna de formas, proporciones y disposición. Ver README §18 y §24.
    //
    // Lados del coche (convención de src/math3d.js: +X frente, +Y arriba, +Z LADO DERECHO):
    //  - DERECHA (+Z): batería (esquina trasera, junto al cortafuegos), caja de fusibles/relés
    //    (delante de la torreta derecha), alternador (delante), varilla de nivel amarilla (delante,
    //    junto al alternador/conducto), torreta y depósito/cuello de refrigerante (delantero).
    //  - IZQUIERDA (−Z): caja de aire (delantera), tapón de llenado amarillo con la tapa redonda
    //    negra del filtro al lado, filtro y unión en el frente del motor, torreta y depósito de
    //    líquido de frenos (esquina trasera).
    //
    // IMPORTANTE (regla 3 de AGENTS.md): esto es una PROYECCIÓN de presentación.
    //  - No contiene reglas de dominio: no valida acciones, no decide si un paso es válido ni aplica
    //    nada. Los estados visuales (pieza extraída, junta nueva, filtro nuevo…) llegan ya decididos
    //    desde la interfaz, que los lee del estado que devuelve el núcleo.
    //  - No contiene datos del pack: ni pares, ni capacidades, ni cotas. Las posiciones y formas están
    //    alineadas con las posiciones aproximadas que ya usa el visor (marcadores del modelo técnico)
    //    y son ilustrativas: no son una referencia de taller ni una medida verificada.
    //  - Fail-closed: sin estado reconocible se pinta el coche con las piezas en su estado inicial
    //    (capó cerrado, tapón y filtro puestos, aceite sin vaciar).
    //  - Los colores son de PRESENTACIÓN realista por material (aluminio, acero, plástico negro, goma,
    //    cobre, azul de filtro, amarillo de tapa…): no representan una medición ni el acabado exacto de
    //    la unidad real.
    //  - Presupuesto de geometría: el vano completo con todas las piezas visibles se queda por debajo
    //    de BAY_TRIANGLE_BUDGET (ver README §18). Es una parte pequeña del modelo fiel (~1,15 M de
    //    triángulos) y se dibuja solo cuando el capó está abierto o la cámara mira por debajo del suelo.
    //    La geometría de cada pieza se memoriza por (pieza, estado) para que cambiar de herramienta o
    //    de paso no reconstruya el vano entero.

    const { createBuilder, addBox, addLoft, addQuad, buildGeometry, setMaterial } = __gtv3d_modules["geometry.js"];
    const { rayAabb, rayTriangle } = __gtv3d_modules["math3d.js"];
    const { SURFACES } = __gtv3d_modules["light-rig.js"];
    const { addBeam, addBolt, addChamferBox, addEllipsoid, addOrientedFan, addRevolve, addThreadedRod, addTorus, addTube, addWasher, roundedRectPoints } = __gtv3d_modules["detail.js"];
    const { BAY_GESTURES, BAY_GESTURE_MS, BAY_TOOL_KINDS, BAY_TOOL_PARTS, applyBayMotion, buildHandTool } = __gtv3d_modules["bay-tools.js"];
    const { GT86_BAY_SCENE } = __gtv3d_modules["scenes/gt86-bay.js"];
    const { construirEscena } = __gtv3d_modules["scene-builder.js"];

    // Aviso y licencia de presentación: viven en la especificación de la escena GT86
    // (src/scenes/gt86-bay.js, contrato garagetwin/scene-presentation@0.1) y se exportan tal cual para
    // mantener una única fuente; declaran la geometría como ilustrativa (nunca verificada ni fiel).
    const BAY_NOTICE = GT86_BAY_SCENE.notice;
    const BAY_LICENSE = GT86_BAY_SCENE.license;

    // Presupuesto de triángulos del vano completo (con todas las piezas visibles y herramienta en
    // mano). Guarda de presupuesto de presentación: una prueba comprueba que no se supera. Con el
    // modelado realista (GT-140) subió de 36 000 a 180 000; la tercera pasada de realismo (GT-141:
    // más segmentos, tornillería, bobinas, rampa de inyectores, PCV, estrías y detalles de herramientas)
    // lo deja holgado por debajo de 180 000 (medido en README §20): el vano sigue siendo una parte
    // pequeña del GLB fiel (~1,15 M de triángulos).
    const BAY_TRIANGLE_BUDGET = 180000;

    // Identificadores de pieza que se pueden pulsar en la escena (los mismos que los hotspots del visor).
    const BAY_PICK_IDS = Object.freeze([
      "tapa_llenado",
      "varilla_nivel",
      "filtro_aceite",
      "union_filtro",
      "carter",
      "tapon_vaciado",
      "motor",
    ]);

    const ACCENT = [1.0, 0.7, 0.14];

    // Paleta de presentación realista por material (valores lineales 0..1). Los materiales oscuros
    // (plástico negro, goma, cárter) se leen gracias a la luz de taller del vano (LIGHT_BAY) y a que
    // el renderizador suma un relleno emisivo suave a las piezas del vano.
    const C = Object.freeze({
      // Cavidad del vano: chapa interior clara con polvo (como en la unidad real, GT-151)
      bayWall: [0.52, 0.535, 0.555],
      bayFloor: [0.44, 0.455, 0.475],
      bayEmissive: [0.035, 0.037, 0.04],
      seal: [0.06, 0.063, 0.068],
      // Motor: aluminios, fundición y plásticos
      alu: [0.5, 0.52, 0.55],
      aluLight: [0.68, 0.7, 0.73],
      aluDark: [0.31, 0.33, 0.36],
      cast: [0.38, 0.39, 0.41],
      cover: [0.085, 0.09, 0.1],
      plastic: [0.08, 0.085, 0.095],
      plasticGray: [0.13, 0.136, 0.145],
      rubber: [0.045, 0.047, 0.052],
      hose: [0.06, 0.063, 0.07],
      // Metales
      steel: [0.8, 0.82, 0.86],
      chrome: [0.9, 0.92, 0.96],
      steelDark: [0.38, 0.4, 0.43],
      pan: [0.28, 0.295, 0.315],
      exhaust: [0.34, 0.27, 0.215],
      belt: [0.09, 0.085, 0.08],
      copper: [0.86, 0.5, 0.2],
      gold: [0.95, 0.78, 0.26],
      // Plásticos y consumibles
      battery: [0.1, 0.105, 0.118],
      batteryCap: [0.26, 0.27, 0.285],
      reservoir: [0.72, 0.74, 0.76],
      radiator: [0.11, 0.115, 0.125],
      fan: [0.075, 0.08, 0.09],
      vinyl: [0.07, 0.072, 0.078],
      red: [0.76, 0.14, 0.1],
      yellow: [0.95, 0.74, 0.1],
      gasketOld: [0.38, 0.4, 0.43],
      filterNew: [0.07, 0.42, 0.93],
      filterDirty: [0.15, 0.3, 0.58],
      gasketGreen: [0.16, 0.6, 0.3],
      oil: [0.74, 0.46, 0.08],
      oilDark: [0.4, 0.25, 0.07],
      tray: [0.16, 0.17, 0.19],
      rag: [0.8, 0.72, 0.56],
      hole: [0.05, 0.052, 0.058],
      // Consumibles, residuos y orden del taller (GT-133 visual; colores de presentación, sin marca)
      bottle: [0.2, 0.21, 0.23],
      bottleLabel: [0.82, 0.8, 0.74],
      cardboard: [0.56, 0.43, 0.27],
      cardboardDark: [0.38, 0.3, 0.2],
      blister: [0.22, 0.24, 0.27],
    });

    // --- Materiales PBR de presentación (color lineal, metallic 0..1, roughness 0..1, superficie) ---
    // SURFACES (src/light-rig.js): 0 liso, 1 aluminio fundido (grano), 2 plástico negro (grano fino),
    // 3 goma, 4 acero cepillado, 5 pintado/plástico de color, 6 pulido (cromo), 7 cristal/brillo.
    // Son valores de PRESENTACIÓN realistas (no una medición ni el acabado exacto de la unidad real).
    function material(color, metallic, roughness, surface, extra = {}) {
      return Object.freeze({ color, metallic, roughness, surface, ...extra });
    }
    const S = SURFACES;
    const MAT = Object.freeze({
      castAlu: material([0.46, 0.48, 0.51], 0.74, 0.58, S.castAlu),
      alu: material([0.56, 0.58, 0.61], 0.82, 0.48, S.brushed),
      aluLight: material([0.66, 0.68, 0.71], 0.84, 0.46, S.castAlu),
      aluDark: material([0.4, 0.42, 0.45], 0.76, 0.54, S.castAlu),
      cast: material([0.5, 0.52, 0.55], 0.6, 0.68, S.castAlu),
      cover: material([0.09, 0.094, 0.104], 0.02, 0.58, S.plastic),
      plastic: material([0.085, 0.09, 0.1], 0.02, 0.56, S.plastic),
      plasticGray: material([0.22, 0.23, 0.25], 0.03, 0.62, S.plastic),
      rubber: material([0.07, 0.072, 0.079], 0, 0.88, S.rubber),
      hose: material([0.085, 0.088, 0.097], 0, 0.86, S.rubber),
      steel: material([0.72, 0.74, 0.78], 0.94, 0.26, S.brushed),
      steelMid: material([0.56, 0.58, 0.62], 0.9, 0.34, S.brushed),
      chrome: material([0.9, 0.92, 0.95], 0.97, 0.1, S.polished),
      steelDark: material([0.4, 0.42, 0.45], 0.86, 0.44, S.brushed),
      pan: material([0.36, 0.38, 0.41], 0.66, 0.54, S.brushed),
      exhaust: material([0.38, 0.31, 0.25], 0.32, 0.8, S.castAlu),
      castIron: material([0.3, 0.27, 0.25], 0.4, 0.82, S.castAlu),
      belt: material([0.1, 0.098, 0.095], 0, 0.88, S.rubber),
      copper: material([0.82, 0.5, 0.26], 0.94, 0.34, S.brushed),
      brass: material([0.74, 0.59, 0.26], 0.9, 0.36, S.brushed),
      gold: material([0.86, 0.7, 0.28], 0.86, 0.28, S.brushed),
      battery: material([0.11, 0.115, 0.128], 0.04, 0.5, S.painted),
      batteryCap: material([0.3, 0.31, 0.33], 0.06, 0.5, S.painted),
      batteryCase: material([0.085, 0.09, 0.1], 0.03, 0.62, S.plastic),
      labelInk: material([0.14, 0.145, 0.16], 0.02, 0.72, S.smooth),
      zinc: material([0.62, 0.64, 0.67], 0.9, 0.4, S.brushed),
      lead: material([0.42, 0.43, 0.45], 0.72, 0.5, S.castAlu),
      reservoir: material([0.78, 0.8, 0.82], 0.02, 0.38, S.painted),
      radiator: material([0.11, 0.115, 0.125], 0.35, 0.58, S.castAlu),
      fan: material([0.075, 0.08, 0.09], 0.06, 0.62, S.plastic),
      fins: material([0.2, 0.21, 0.23], 0.62, 0.48, S.brushed),
      vinyl: material([0.13, 0.135, 0.145], 0.02, 0.66, S.plastic),
      red: material([0.76, 0.14, 0.1], 0.06, 0.44, S.painted),
      redMetal: material([0.7, 0.13, 0.09], 0.5, 0.4, S.painted),
      yellow: material([0.86, 0.68, 0.14], 0.03, 0.52, S.painted),
      gasketOld: material([0.4, 0.42, 0.45], 0.55, 0.55, S.smooth),
      filterNew: material([0.08, 0.36, 0.78], 0.1, 0.34, S.painted),
      filterDirty: material([0.16, 0.28, 0.5], 0.12, 0.44, S.painted),
      filterBase: material([0.4, 0.42, 0.45], 0.85, 0.36, S.brushed),
      gasketGreen: material([0.12, 0.46, 0.22], 0, 0.72, S.rubber),
      oil: material([0.62, 0.36, 0.08], 0, 0.12, S.polished),
      oilDark: material([0.34, 0.2, 0.05], 0, 0.16, S.polished),
      tray: material([0.16, 0.17, 0.19], 0.08, 0.62, S.plastic),
      rag: material([0.7, 0.63, 0.5], 0, 0.92, S.smooth),
      hole: material([0.06, 0.062, 0.068], 0.02, 0.85, S.smooth),
      bayWall: material([0.52, 0.535, 0.555], 0.32, 0.46, S.painted),
      bayFloor: material([0.44, 0.455, 0.475], 0.3, 0.52, S.painted),
      seal: material([0.1, 0.103, 0.11], 0, 0.88, S.rubber),
      grip: material([0.09, 0.092, 0.1], 0.04, 0.72, S.rubber),
      toolSteel: material([0.68, 0.7, 0.74], 0.94, 0.24, S.brushed),
      toolDark: material([0.24, 0.25, 0.27], 0.7, 0.5, S.brushed),
      bottle: material([0.2, 0.21, 0.23], 0.03, 0.5, S.plastic),
      bottleLabel: material([0.82, 0.8, 0.74], 0, 0.62, S.smooth),
      cardboard: material([0.56, 0.43, 0.27], 0, 0.88, S.smooth),
      cardboardDark: material([0.38, 0.3, 0.2], 0, 0.9, S.smooth),
      blister: material([0.22, 0.24, 0.27], 0.04, 0.42, S.plastic),
    });

    const HAND_TOOL_KINDS = BAY_TOOL_KINDS;
    const GESTURE_NAMES = BAY_GESTURES;

    // --- situación de las piezas en el vano (coordenadas del coche, metros de presentación) ------
    // Valores de PRESENTACIÓN (aproximados), alineados con la geometría que se pinta, con los hotspots
    // del visor (src/hotspots.js) y con las herramientas en mano. Calibración visual con las fotos
    // privadas de la unidad (GT-151): la boca de llenado amarilla y la tapa redonda negra del filtro
    // están en la bancada IZQUIERDA (−Z), junto al frente del motor; el filtro y su unión van en el
    // frente del motor en ese mismo lado (despiece U146691E03); la varilla amarilla está a la DERECHA
    // (+Z), delantera, junto al alternador y al conducto de admisión.
    // FUENTE ÚNICA de las anclas de presentación: estas constantes gobiernan a la vez la geometría
    // del vano, BAY_PART_POSITIONS (foco de cámara) y los hotspots del visor (src/hotspots.js importa
    // BAY_PART_POSITIONS; no duplica literales). Siguen siendo aproximaciones de presentación: no son
    // cotas verificadas ni una referencia de taller.
    const BAY_FILLER = Object.freeze({ x: 1.29, z: -0.41 });
    const BAY_DIPSTICK = Object.freeze({ x: 1.455, z: 0.25 });
    const BAY_FILTER_AXIS = Object.freeze({ y: 0.46, z: -0.18 });
    const BAY_UNION = Object.freeze({ x: 1.47, y: 0.46, z: -0.18 });
    const BAY_DRAIN = Object.freeze({ x: 1.09, z: 0 });
    const FILLER = BAY_FILLER;
    const DIPSTICK = BAY_DIPSTICK;
    const FILTER_AXIS = BAY_FILTER_AXIS;
    const UNION = BAY_UNION;
    const DRAIN = BAY_DRAIN;
    // Alturas de las anclas sobre la geometría (presentación): centro de la tapa amarilla, parte alta
    // del aro de la varilla y cabeza del tapón de vaciado. La ancla de la varilla va en y = 0,88 (parte
    // alta del aro cuando está extraído; el aro centrado en y = 0,765 con el tirador extraído queda por
    // encima del borde del vano y su hotspot se ve desde los encuadres de juego sin quedar oculto).
    const ANCHOR_Y = Object.freeze({ filler: 0.745, dipstick: 0.88, drain: 0.085 });

    // Hueco del vano: cotas de PRESENTACIÓN medidas sobre el GLB fiel tras separar el capó práctico
    // (hueco x 0,62..1,875 m, |z| ≤ 0,795 m). Las paredes quedan 2-4 cm por dentro para no asomar por
    // la carrocería; el borde sigue la caída del faldón.
    const BAY = Object.freeze({ x0: 0.68, x1: 1.84, halfZ: 0.755, floorY: 0.31 });
    const RIM_PROFILE = Object.freeze([[0.68, 0.845], [0.9, 0.815], [1.2, 0.775], [1.45, 0.725], [1.65, 0.675], [1.84, 0.66]]);

    function rimY(x) {
      for (let i = 1; i < RIM_PROFILE.length; i++) {
        const x1 = RIM_PROFILE[i][0];
        if (x <= x1) {
          const x0 = RIM_PROFILE[i - 1][0];
          const t = (x - x0) / (x1 - x0);
          return RIM_PROFILE[i - 1][1] + (RIM_PROFILE[i][1] - RIM_PROFILE[i - 1][1]) * t;
        }
      }
      return RIM_PROFILE[RIM_PROFILE.length - 1][1];
    }

    // Semianchura del hueco del vano según x: recta hasta el salpicadero y en cuña hacia el morro.
    // El GLB fiel cierra el vano por delante con el travesaño/parachoques (a la altura del borde del
    // capó el hueco libre pasa de |z| ≈ 0,68 m en x = 1,50 a |z| ≈ 0,41 m en x = 1,84); la pared
    // sigue esa envolvente con ~1,5-2,5 cm de margen para que ninguna pieza asome por la carrocería.
    const RIM_HALF_Z = Object.freeze([[0.68, 0.755], [1.4, 0.755], [1.5, 0.66], [1.6, 0.575], [1.7, 0.47], [1.78, 0.41], [1.84, 0.385]]);

    function rimHalfZ(x) {
      for (let i = 1; i < RIM_HALF_Z.length; i++) {
        const x1 = RIM_HALF_Z[i][0];
        if (x <= x1) {
          const x0 = RIM_HALF_Z[i - 1][0];
          const t = (x - x0) / (x1 - x0);
          return RIM_HALF_Z[i - 1][1] + (RIM_HALF_Z[i][1] - RIM_HALF_Z[i - 1][1]) * t;
        }
      }
      return RIM_HALF_Z[RIM_HALF_Z.length - 1][1];
    }

    // Curva suave (Catmull-Rom) por una polilínea de control; se usa para mangueras, mazos y para el
    // conducto de admisión corrugado. Determinista y sin azar.
    function smoothPath(control, count) {
      const out = [];
      const n = control.length;
      for (let i = 0; i < count; i++) {
        const t = count === 1 ? 0 : (i / (count - 1)) * (n - 1);
        const seg = Math.min(n - 2, Math.floor(t));
        const u = Math.min(1, Math.max(0, t - seg));
        const p0 = control[Math.max(0, seg - 1)];
        const p1 = control[seg];
        const p2 = control[seg + 1];
        const p3 = control[Math.min(n - 1, seg + 2)];
        const pt = [0, 0, 0];
        for (let k = 0; k < 3; k++) {
          const u2 = u * u;
          const u3 = u2 * u;
          pt[k] = 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u3);
        }
        out.push(pt);
      }
      return out;
    }

    // Tubo corrugado (fuelles): muestrea la curva y alterna radio de valle y de cresta; los extremos
    // quedan lisos para encajar en la mariposa o en la caja de aire.
    function addCorrugatedTube(b, control, options = {}) {
      const count = options.count ?? 40;
      const segments = options.segments ?? 18;
      const base = options.base ?? 0.045;
      const amp = options.amp ?? 0.007;
      const flatEnds = options.flatEnds ?? 2;
      const pts = smoothPath(control, count);
      const radii = pts.map((_, i) => (i <= flatEnds || i >= count - 1 - flatEnds ? base : base + (i % 2 === 0 ? amp : 0)));
      addTube(b, pts, base, { segments, radii });
    }

    function normalizeTool(value) {
      if (value === null || value === undefined || typeof value !== "object") return null;
      const kind = typeof value.kind === "string" && HAND_TOOL_KINDS.includes(value.kind) ? value.kind : null;
      const part = typeof value.part === "string" && BAY_PICK_IDS.includes(value.part) ? value.part : null;
      if (kind === null || part === null) return null;
      const allowed = BAY_TOOL_PARTS[kind];
      if (allowed === undefined || !allowed.includes(part)) return null;
      return { kind, part };
    }

    function normalizeUse(value) {
      if (value === null || value === undefined || typeof value !== "object") return null;
      const part = typeof value.part === "string" && BAY_PICK_IDS.includes(value.part) ? value.part : null;
      const gesture = typeof value.gesture === "string" && GESTURE_NAMES.includes(value.gesture) ? value.gesture : null;
      if (part === null || gesture === null) return null;
      const declaredKind = typeof value.toolKind === "string" ? value.toolKind : null;
      const toolKind = declaredKind !== null && (HAND_TOOL_KINDS.includes(declaredKind) || declaredKind === "embudo" || declaredKind === "bandeja")
        ? declaredKind
        : null;
      const seq = typeof value.seq === "number" && Number.isFinite(value.seq) ? Math.max(0, Math.trunc(value.seq)) : 0;
      return { part, gesture, toolKind, seq };
    }

    // Estado visual normalizado. Todo booleano por defecto es false (estado inicial) y activePart es
    // el identificador de la pieza que toca en el paso activo (o null). No se interpreta nada.
    // `tool` es la herramienta elegida que se muestra en reposo sobre la pieza; `use` es el gesto
    // ilustrativo de una acción ya aceptada (con su número de secuencia para no repetirlo).
    function resolveBayState(input) {
      const src = input !== null && typeof input === "object" ? input : {};
      const flag = (key) => src[key] === true;
      const activePart = typeof src.activePart === "string" && BAY_PICK_IDS.includes(src.activePart) ? src.activePart : null;
      return {
        known: src.known === true,
        lifted: src.lifted === true,
        liftY: typeof src.liftY === "number" && Number.isFinite(src.liftY) ? src.liftY : 0,
        activePart,
        capRemoved: flag("capRemoved"),
        dipstickPulled: flag("dipstickPulled"),
        filterRemoved: flag("filterRemoved"),
        filterNew: flag("filterNew"),
        filterTightened: flag("filterTightened"),
        unionRemoved: flag("unionRemoved"),
        unionTightened: flag("unionTightened"),
        gasketNew: flag("gasketNew"),
        plugInstalled: flag("plugInstalled"),
        plugTightened: flag("plugTightened"),
        draining: flag("draining"),
        oilDrained: flag("oilDrained"),
        filled: flag("filled"),
        filling: flag("filling"),
        engineRunning: flag("engineRunning"),
        trayOut: flag("trayOut"),
        // Consumibles, residuos y orden del taller (GT-133 visual): piezas de presentación en el
        // suelo que solo existen si la interfaz envía su bandera (derivada de estados del núcleo).
        oilBottle: flag("oilBottle"),
        filterBox: flag("filterBox"),
        gasketTray: flag("gasketTray"),
        rag: flag("rag"),
        tool: normalizeTool(src.tool),
        use: normalizeUse(src.use),
      };
    }

    function targetAnim(pivot, axis, spin, spinIn, slide) {
      return { role: "target", pivot: pivot.slice(), axis: axis.slice(), spin, spinIn, slide: slide.slice() };
    }

    // --- geometría: construcción y caché por pieza -------------------------------------------------
    // La geometría de una pieza solo depende de su clave de caché (pieza + estado que la cambia). Se
    // guarda ya construida (posiciones, normales suavizadas y caja) para no reconstruir el vano entero
    // cada vez que cambia la herramienta o el paso. Las piezas que suben con el elevador copian sus
    // posiciones al desplazarse, para no mutar la geometría memorizada.
    const GEOMETRY_CACHE = new Map();

    function geometryFor(cacheKey, builder) {
      if (cacheKey === null) return buildGeometry(builder);
      const cached = GEOMETRY_CACHE.get(cacheKey);
      if (cached !== undefined) return cached;
      const geometry = buildGeometry(builder);
      GEOMETRY_CACHE.set(cacheKey, geometry);
      return geometry;
    }

    function makePart(def) {
      const geometry = geometryFor(def.cacheKey ?? null, def.builder);
      const active = def.active === true;
      const baseEmissive = def.emissive ?? [0, 0, 0];
      const part = {
        id: def.id,
        label: def.label,
        geometry,
        color: (def.color ?? C.alu).slice(),
        alpha: 1,
        cull: false,
        bay: true,
        hideBelowGround: def.hideBelowGround === true,
        tint: ACCENT.slice(),
        tintAmount: active ? 0.42 : 0,
        // La pieza activa recibe un brillo cálido suave para que el objetivo se lea de un vistazo.
        emissive: active
          ? [baseEmissive[0] + 0.05, baseEmissive[1] + 0.04, baseEmissive[2] + 0.02]
          : baseEmissive.slice(),
        metallic: def.metallic ?? 0.25,
        roughness: def.roughness ?? 0.6,
        surface: def.surface ?? 0,
        toolIds: [],
        pickId: def.pickId ?? null,
        lifted: def.lifted !== false,
      };
      if (def.anim !== undefined && def.anim !== null) {
        part.anim = def.anim;
        part.motion = { pivot: def.anim.pivot.slice(), axis: def.anim.axis.slice(), angle: 0, offset: [0, 0, 0] };
      }
      return part;
    }

    function offsetPartY(part, dy) {
      if (dy === 0) return;
      // Copia de posiciones (la geometría puede venir de la caché y compartirse entre llamadas).
      const pos = new Float32Array(part.geometry.positions);
      for (let i = 1; i < pos.length; i += 3) pos[i] += dy;
      const box = { min: part.geometry.aabb.min.slice(), max: part.geometry.aabb.max.slice() };
      box.min[1] += dy;
      box.max[1] += dy;
      part.geometry = { ...part.geometry, positions: pos, aabb: box };
      if (part.motion !== undefined && part.motion !== null) part.motion.pivot[1] += dy;
    }

    // --- vano (cavidad que ocupa el hueco del capó) ----------------------------------------------
    // Se marca hideBelowGround: en la vista de bajos (cámara por debajo del suelo) se oculta para
    // poder ver el motor desde abajo, igual que el suelo del taller.

    function buildBayWalls() {
      const b = createBuilder();
      const inside = [1.26, 0.5, 0];
      // Estaciones de la pared: unión de los quiebres del borde (rimY) y de la semianchura (rimHalfZ).
      const xs = [0.68, 0.9, 1.2, 1.4, 1.45, 1.5, 1.6, 1.65, 1.7, 1.78, 1.84];
      const zOuter = rimHalfZ(BAY.x0);
      const zInner = zOuter - 0.02;
      setMaterial(b, MAT.bayWall);
      // Paredes laterales (chapa interior del vano) siguiendo la caída del faldón y la cuña del morro.
      for (const side of [-1, 1]) {
        // La cuña del morro solo se modela hasta x = 1,40; a partir de ahí la pared sigue rimHalfZ(x).
        for (let i = 0; i < xs.length - 1; i++) {
          const xa = xs[i];
          const xb = xs[i + 1];
          const za = side * rimHalfZ(xa);
          const zb = side * rimHalfZ(xb);
          const zain = side * (rimHalfZ(xa) - 0.02);
          const zbin = side * (rimHalfZ(xb) - 0.02);
          // Cara interior de la pared.
          addQuad(b, [xa, BAY.floorY - 0.02, za], [xb, BAY.floorY - 0.02, zb], [xb, rimY(xb), zb], [xa, rimY(xa), za], inside);
          // Pestaña superior (grosor de chapa) hacia dentro.
          addQuad(b, [xa, rimY(xa), za], [xb, rimY(xb), zb], [xb, rimY(xb), zbin], [xa, rimY(xa), zain], [1.26, 0.2, side * 0.5]);
          addQuad(b, [xa, rimY(xa) - 0.014, zain], [xb, rimY(xb) - 0.014, zbin], [xb, rimY(xb), zbin], [xa, rimY(xa), zain], inside);
        }
        // Nervios estampados horizontales de la chapa (dos por lado), solo en el tramo recto.
        for (const y of [0.44, 0.57]) {
          addChamferBox(b, [1.09, y, side * (zOuter - 0.012)], [0.62, 0.034, 0.022], 0.008);
        }
        // Refuerzos verticales junto a las torretas (siguen la pared en x = 1,06 y 1,44).
        for (const x of [1.06, 1.44]) {
          addChamferBox(b, [x, 0.5, side * (rimHalfZ(x) - 0.012)], [0.03, 0.24, 0.02], 0.006);
        }
        // Tuercas remachadas de la pestaña del faldón (tres por lado) y arandelas de apoyo.
        for (const x of [0.86, 1.24, 1.62]) {
          addBolt(b, [x, rimY(x) - 0.006, side * (rimHalfZ(x) - 0.024)], "y", { radius: 0.0075, height: 0.007, washerRadius: 0.012, washerHeight: 0.0025, washerSegments: 16 });
        }
      }
      // Pared trasera (cowl) y delantera (soporte del radiador, estrecha en el morro).
      const zFront = rimHalfZ(BAY.x1);
      addQuad(b, [BAY.x0, BAY.floorY - 0.02, -zOuter], [BAY.x0, BAY.floorY - 0.02, zOuter], [BAY.x0, rimY(BAY.x0), zOuter], [BAY.x0, rimY(BAY.x0), -zOuter], inside);
      addQuad(b, [BAY.x0, rimY(BAY.x0), -zOuter], [BAY.x0, rimY(BAY.x0), zOuter], [BAY.x0 + 0.02, rimY(BAY.x0), zInner], [BAY.x0 + 0.02, rimY(BAY.x0), -zInner], [1.26, 0.2, 0]);
      addQuad(b, [BAY.x1, BAY.floorY - 0.02, -zFront], [BAY.x1, BAY.floorY - 0.02, zFront], [BAY.x1, rimY(BAY.x1), zFront], [BAY.x1, rimY(BAY.x1), -zFront], inside);
      // Ledge superior del soporte del radiador (deja ver una banda de chapa delante del radiador).
      addQuad(b, [BAY.x1 - 0.06, rimY(BAY.x1), -zFront], [BAY.x1, rimY(BAY.x1), -zFront], [BAY.x1, rimY(BAY.x1), zFront], [BAY.x1 - 0.06, rimY(BAY.x1), zFront], [1.26, 0.2, 0]);
      // Panel del cowl con dos resaltes y tuercas de fijación.
      addChamferBox(b, [BAY.x0 + 0.03, 0.8, 0], [0.03, 0.09, 1.36], 0.008);
      setMaterial(b, MAT.steelMid);
      for (const z of [-0.5, 0.5]) addBolt(b, [BAY.x0 + 0.05, 0.8, z], "x", { radius: 0.009, height: 0.008, washerRadius: 0.014, washerHeight: 0.003 });
      return makePart({
        id: "bay_vano",
        label: "Vano motor (ilustrativo)",
        cacheKey: "bay_vano",
        builder: b,
        color: C.bayWall,
        pickId: null,
        roughness: 0.82,
        metallic: 0.05,
        surface: S.painted,
        emissive: C.bayEmissive,
        hideBelowGround: true,
      });
    }

    // Juntas de goma del borde del vano (labio del capó): tapan la unión entre la cavidad y la chapa.
    function buildBaySeals() {
      const b = createBuilder();
      setMaterial(b, MAT.seal);
      // Las juntas laterales siguen la cuña del hueco (rimHalfZ) y quedan 1 cm dentro de la pared
      // para no asomar por la carrocería en el morro.
      const xs = [0.68, 0.9, 1.2, 1.4, 1.5, 1.6, 1.7, 1.78, 1.84];
      for (const side of [-1, 1]) {
        const pts = xs.map((x) => [x, rimY(x) + 0.004, side * (rimHalfZ(x) - 0.014)]);
        addTube(b, pts, 0.012, { segments: 12 });
      }
      const z0 = rimHalfZ(BAY.x0);
      const z1 = rimHalfZ(BAY.x1) - 0.03;
      addTube(b, [[BAY.x0 + 0.004, rimY(BAY.x0) + 0.006, -z0], [BAY.x0 + 0.004, rimY(BAY.x0) + 0.006, 0], [BAY.x0 + 0.004, rimY(BAY.x0) + 0.006, z0]], 0.012, { segments: 12 });
      addTube(b, [[BAY.x1 - 0.012, rimY(BAY.x1) + 0.006, -z1], [BAY.x1 - 0.012, rimY(BAY.x1) + 0.006, 0], [BAY.x1 - 0.012, rimY(BAY.x1) + 0.006, z1]], 0.012, { segments: 12 });
      return makePart({
        id: "bay_juntas",
        label: "Juntas de goma del vano (ilustrativas)",
        cacheKey: "bay_juntas",
        builder: b,
        color: C.seal,
        pickId: null,
        roughness: 0.9,
        metallic: 0,
        surface: S.rubber,
        emissive: C.bayEmissive,
        hideBelowGround: true,
      });
    }

    function buildBayFloor() {
      const b = createBuilder();
      setMaterial(b, MAT.bayFloor);
      // Piso como tira de anchura variable que sigue la cuña del hueco (sin caras laterales: las
      // tapan las paredes, así no hay caras coplanares con ellas).
      const stations = [[0.7, 0], [1.4, 0], [1.5, 0], [1.6, 0], [1.7, 0], [1.78, 0], [1.82, 0]];
      const yTop = BAY.floorY;
      const yBot = BAY.floorY - 0.024;
      for (let i = 0; i < stations.length - 1; i++) {
        const xa = stations[i][0];
        const xb = stations[i + 1][0];
        const za = rimHalfZ(xa);
        const zb = rimHalfZ(xb);
        addQuad(b, [xa, yTop, za], [xb, yTop, zb], [xb, yTop, -zb], [xa, yTop, -za], [1.26, 0.9, 0]);
        addQuad(b, [xa, yBot, -za], [xb, yBot, -zb], [xb, yBot, zb], [xa, yBot, za], [1.26, 0.1, 0]);
      }
      // Tapas delantera y trasera del canto del piso.
      const zf = rimHalfZ(1.82);
      const zr = rimHalfZ(0.7);
      addQuad(b, [1.82, yBot, zf], [1.82, yBot, -zf], [1.82, yTop, -zf], [1.82, yTop, zf], [1.3, 0.5, 0]);
      addQuad(b, [0.7, yBot, -zr], [0.7, yBot, zr], [0.7, yTop, zr], [0.7, yTop, -zr], [1.2, 0.5, 0]);
      // Nervios del piso (longitudinales y transversales), dentro del tramo recto.
      for (const z of [-0.42, -0.14, 0.14, 0.42]) addChamferBox(b, [1.08, BAY.floorY + 0.004, z], [0.64, 0.012, 0.03], 0.004);
      for (const [x, half] of [[0.86, 0.72], [1.2, 0.72], [1.54, 0.6]]) addChamferBox(b, [x, BAY.floorY + 0.004, 0], [0.03, 0.012, half], 0.004);
      // Registros estampados del piso (dos tapas ciegas) y tornillos de fijación.
      for (const x of [1.02, 1.5]) {
        addChamferBox(b, [x, BAY.floorY + 0.002, -0.28], [0.14, 0.008, 0.1], 0.004);
        addChamferBox(b, [x, BAY.floorY + 0.002, 0.28], [0.14, 0.008, 0.1], 0.004);
      }
      setMaterial(b, MAT.steelDark);
      for (const [x, z] of [[0.95, -0.32], [1.09, -0.24], [1.43, 0.24], [1.57, 0.32]]) {
        addBolt(b, [x, BAY.floorY + 0.006, z], "y", { radius: 0.006, height: 0.005, washerRadius: 0.01, washerHeight: 0.002 });
      }
      return makePart({
        id: "bay_piso",
        label: "Piso del vano (ilustrativo)",
        cacheKey: "bay_piso",
        builder: b,
        color: C.bayFloor,
        pickId: null,
        roughness: 0.85,
        metallic: 0.05,
        surface: S.painted,
        emissive: C.bayEmissive,
        hideBelowGround: true,
      });
    }

    // --- radiador y soporte delantero -------------------------------------------------------------

    function buildRadiator() {
      const b = createBuilder();
      // Radiador más estrecho y atrasado que en la pasada anterior: el hueco real del GLB se cierra
      // en cuña hacia el morro (m38/m15) y el radiador anterior (x = 1,79, z = ±0,63, tapón a y = 0,718)
      // asomaba por el parachoques/faro. Aquí cabe dentro de |z| ≤ 0,4625, x ≤ 1,742 y y ≤ 0,718.
      const x = 1.68;
      setMaterial(b, MAT.radiator);
      // Núcleo con aletas finas horizontales entre los dos depósitos laterales.
      addChamferBox(b, [x, 0.48, 0], [0.042, 0.3, 0.78], 0.01);
      setMaterial(b, MAT.fins);
      for (let i = 0; i < 28; i++) addBox(b, [x + 0.022, 0.338 + i * 0.0106, 0], [0.012, 0.0045, 0.76]);
      // Depósitos laterales (cajas redondeadas verticales) con resalte y tapones de drenaje. El tope
      // queda en y = 0,65 (1 cm por debajo del borde del vano: sin cara coplanar con el ledge).
      setMaterial(b, MAT.radiator);
      for (const side of [-1, 1]) {
        addChamferBox(b, [x, 0.475, side * 0.41], [0.07, 0.35, 0.085], 0.02);
        addChamferBox(b, [x + 0.01, 0.475, side * 0.41], [0.055, 0.2, 0.05], 0.014);
        setMaterial(b, MAT.plastic);
        addBolt(b, [x, 0.305, side * 0.41], "y", { radius: 0.01, height: 0.01, washerSegments: 16 });
        setMaterial(b, MAT.radiator);
      }
      // Sin tapón de radiador en el depósito izquierdo: en la unidad real el tapón amarillo está en
      // el cuello/vaso de refrigerante delantero derecho (pieza bay_deposito, GT-151).
      // Soportes superiores del radiador con tornillo y silentblock (z = ±0,28, dentro de la cuña).
      setMaterial(b, MAT.steelDark);
      for (const z of [-0.27, 0.27]) {
        addChamferBox(b, [x, 0.654, z], [0.06, 0.028, 0.08], 0.007);
        setMaterial(b, MAT.rubber);
        addRevolve(b, { center: [x, 0.636, z], axis: "y", segments: 18, profile: [[0, 0], [0.022, 0], [0.024, 0.004], [0.024, 0.012], [0, 0.012]] });
        setMaterial(b, MAT.steel);
        addBolt(b, [x, 0.668, z], "y", { radius: 0.008, height: 0.008, washerRadius: 0.013, washerHeight: 0.003 });
        setMaterial(b, MAT.steelDark);
      }
      // Bridas inferiores de apoyo (dos orejetas con tornillo), 1 mm sobre el piso (sin cara coplanar).
      for (const z of [-0.27, 0.27]) {
        addChamferBox(b, [x, 0.326, z], [0.07, 0.03, 0.07], 0.006);
      }
      setMaterial(b, MAT.steel);
      for (const z of [-0.27, 0.27]) addBolt(b, [x - 0.02, 0.341, z], "y", { radius: 0.007, height: 0.007, washerRadius: 0.011, washerHeight: 0.0025 });
      // GT-167: panal con canalones verticales en la cara frontal (entre las aletas horizontales) y
      // tapones de drenaje de latón con arandela de goma en la cara frontal de cada depósito.
      // Presentación: los canalones quedan por debajo de la zona de manguitos/abrazaderas (y ≤ 0,578)
      // y dentro de |z| ≤ 0,367; los tapones no pasan de x 1,726 ni de |z| 0,4525.
      setMaterial(b, MAT.fins);
      for (let i = 0; i < 13; i++) {
        const z = -0.36 + i * 0.06;
        addChamferBox(b, [1.7085, 0.458, z], [0.007, 0.24, 0.012], 0.002);
      }
      for (const side of [-1, 1]) {
        setMaterial(b, MAT.rubber);
        addWasher(b, [1.715, 0.345, side * 0.41], "x", 0.008, 0.016, 0.003, { segments: 16, bevel: 0.001 });
        setMaterial(b, MAT.brass);
        addBolt(b, [1.718, 0.345, side * 0.41], "x", { radius: 0.009, height: 0.008, theta0: 0.3 });
      }
      return makePart({
        id: "bay_radiador",
        label: "Radiador (ilustrativo)",
        cacheKey: "bay_radiador",
        builder: b,
        color: C.radiator,
        pickId: null,
        metallic: 0.45,
        roughness: 0.48,
        surface: S.castAlu,
        hideBelowGround: true,
      });
    }


    // --- ventilador del radiador (electroventilador, presentación; brecha B-01 de GT-163) ---------
    // Va DETRÁS del radiador (su núcleo empieza en x = 1,659; soportes y bridas bajan a x = 1,645
    // solo en z = ±0,27) y por delante del motor, en la banda libre por ENCIMA del filtro de aceite
    // y de la unión (el filtro sobresale hasta x = 1,668 en z -0,24..-0,12, y ≤ 0,519), entre la caja
    // de aire (z ≤ -0,319 en toda su altura) y la caja del resonador (z ≥ -0,045, y ≤ 0,519; su
    // conducto corrugado pasa por debajo del ventilador): x 1,560..1,638, y 0,535..0,667,
    // z -0,317..-0,173. Geometría procedural propia e ilustrativa, sin textos ni marcas:
    // marco/carcasa rectangular, aro circular del conducto, buje con motor, 7 palas con torsión y
    // 4 tirantes que sujetan el motor al aro, con 4 fijaciones.
    const FAN = Object.freeze({ x: 1.619, y: 0.601, z: -0.245, halfW: 0.072, halfH: 0.066, border: 0.009, depth: 0.038, blades: 7 });

    function buildRadiatorFan() {
      const b = createBuilder();
      const { x: cx, y: cy, z: cz, halfW, halfH, border, depth, blades } = FAN;
      // Marco/carcasa: cuatro travesaños achaflanados. Los horizontales van de ancho completo y los
      // laterales encajan entre ambos con 2 mm de solape (sin caras coplanares visibles).
      setMaterial(b, MAT.fan);
      addChamferBox(b, [cx, cy + halfH - border / 2, cz], [depth, border, halfW * 2], 0.003);
      addChamferBox(b, [cx, cy - halfH + border / 2, cz], [depth, border, halfW * 2], 0.003);
      const sideH = (halfH - border) * 2 + 0.002;
      for (const side of [-1, 1]) {
        addChamferBox(b, [cx, cy, cz + side * (halfW - border / 2)], [depth, sideH, border], 0.003);
      }
      // Aro circular del conducto (radio exterior 0,060: queda 3 mm encajado en el marco; radio
      // interior 0,045 para que las palas barran justo por dentro).
      addRevolve(b, {
        center: [1.613, cy, cz], axis: "x", segments: 36, closed: true,
        profile: [[0.045, -0.016], [0.058, -0.016], [0.06, -0.014], [0.06, 0.014], [0.058, 0.016], [0.045, 0.016]],
      });
      // Buje y cuerpo del motor eléctrico (acero oscuro), detrás del plano de las palas: la carcasa
      // cilíndrica sobresale hacia el motor y el buje termina en punta cónica.
      setMaterial(b, MAT.steelDark);
      addRevolve(b, {
        center: [1.56, cy, cz], axis: "x", segments: 24,
        profile: [
          [0, 0], [0.014, 0], [0.017, 0.003], [0.019, 0.008], [0.019, 0.038], [0.016, 0.043],
          [0.016, 0.047], [0.02, 0.049], [0.02, 0.053], [0.014, 0.058], [0.009, 0.061], [0, 0.061],
        ],
      });
      // Junta tórica de acero de la carcasa del motor.
      setMaterial(b, MAT.steel);
      addTorus(b, [1.583, cy, cz], "x", 0.019, 0.002, { segments: 20, tubeSegments: 6 });
      // 7 palas con torsión (más tendidas hacia la punta), sección hexagonal fina y leve barrido axial.
      setMaterial(b, MAT.fan);
      const stations = [
        { r: 0.014, chord: 0.014, pitch: 0.62, x: 1.605 },
        { r: 0.022, chord: 0.015, pitch: 0.58, x: 1.607 },
        { r: 0.03, chord: 0.0145, pitch: 0.52, x: 1.609 },
        { r: 0.038, chord: 0.0125, pitch: 0.46, x: 1.611 },
        { r: 0.044, chord: 0.0095, pitch: 0.4, x: 1.612 },
      ];
      for (let k = 0; k < blades; k++) {
        const th = 0.25 + (k * Math.PI * 2) / blades;
        const er = [0, Math.cos(th), Math.sin(th)];
        const et = [0, -Math.sin(th), Math.cos(th)];
        const rings = stations.map((st) => {
          const cp = Math.cos(st.pitch);
          const sp = Math.sin(st.pitch);
          const u = [sp, cp * et[1], cp * et[2]];
          const v = [cp, -sp * et[1], -sp * et[2]];
          const t = 0.0018;
          const section = [
            [-st.chord, 0],
            [-0.62 * st.chord, t],
            [0.45 * st.chord, 0.7 * t],
            [st.chord, 0],
            [0.45 * st.chord, -0.7 * t],
            [-0.62 * st.chord, -t],
          ];
          const base = [st.x, cy + er[1] * st.r, cz + er[2] * st.r];
          return section.map(([cu, cv]) => [
            base[0] + cu * u[0] + cv * v[0],
            base[1] + cu * u[1] + cv * v[1],
            base[2] + cu * u[2] + cv * v[2],
          ]);
        });
        addLoft(b, rings, { capStart: true, capEnd: true });
      }
      // 4 tirantes en los huecos entre palas: unen el buje con el aro (anclan el motor al conducto).
      setMaterial(b, MAT.steelDark);
      for (const a of [0.7, 2.49, 4.29, 6.08]) {
        const ey = Math.cos(a);
        const ez = Math.sin(a);
        addBeam(b, [1.6, cy + ey * 0.014, cz + ez * 0.014], [1.6, cy + ey * 0.054, cz + ez * 0.054], 0.005, 0.007);
      }
      // 4 fijaciones de acero en las esquinas del marco (cara hacia el motor).
      setMaterial(b, MAT.steel);
      const by = cy + halfH - border / 2;
      const bz = cz + halfW - border / 2;
      for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
        addRevolve(b, {
          center: [cx - depth / 2, cy + sy * (by - cy), cz + sz * (bz - cz)], axis: "x", segments: 12,
          profile: [[0, -0.004], [0.003, -0.004], [0.004, -0.0028], [0.004, 0], [0, 0]],
        });
      }
      return makePart({
        id: "bay_ventilador",
        label: "Ventilador del radiador (ilustrativo)",
        cacheKey: "bay_ventilador",
        builder: b,
        color: C.fan,
        pickId: null,
        metallic: 0.08,
        roughness: 0.62,
        surface: S.plastic,
        hideBelowGround: true,
      });
    }

    // --- motor bóxer FA20 y componentes del vano --------------------------------------------------

    // Rectángulo redondeado en el plano YZ (sección de un loft a lo largo de X).
    function roundedSectionYZ(x, cy, cz, hy, hz, r, cornerSegments = 3) {
      const rr = Math.max(0.0005, Math.min(r, Math.min(hy, hz) * 0.95));
      const cs = Math.max(1, cornerSegments);
      const corners = [
        [cy + hy - rr, cz + hz - rr, 0],
        [cy - hy + rr, cz + hz - rr, Math.PI / 2],
        [cy - hy + rr, cz - hz + rr, Math.PI],
        [cy + hy - rr, cz - hz + rr, Math.PI * 1.5],
      ];
      const out = [];
      for (const [oy, oz, a0] of corners) {
        for (let k = 0; k <= cs; k++) {
          const a = a0 + (k / cs) * (Math.PI / 2);
          out.push([x, oy + Math.cos(a) * rr, oz + Math.sin(a) * rr]);
        }
      }
      return out;
    }

    function buildEngine(running) {
      const b = createBuilder();
      const cx = 1.1;
      // Bloque (cárter motor): sección redondeada, algo más estrecho en los extremos, aluminio fundido.
      setMaterial(b, MAT.castAlu);
      const blockRings = [
        roundedSectionYZ(0.845, 0.45, 0, 0.092, 0.17, 0.05, 5),
        roundedSectionYZ(0.9, 0.45, 0, 0.104, 0.2, 0.055, 5),
        roundedSectionYZ(1.1, 0.45, 0, 0.106, 0.205, 0.055, 5),
        roundedSectionYZ(1.3, 0.45, 0, 0.104, 0.2, 0.055, 5),
        roundedSectionYZ(1.35, 0.45, 0, 0.094, 0.175, 0.05, 5),
      ];
      addLoftRings(b, blockRings, true, true);
      // Bancadas de cilindros opuestos (bóxer) y culatas de aluminio con aletas de refrigeración.
      for (const side of [-1, 1]) {
        setMaterial(b, MAT.alu);
        addChamferBox(b, [cx, 0.535, side * 0.295], [0.43, 0.13, 0.21], 0.022);
        // Aletas de refrigeración en la cara exterior de la culata (bajo la tapa de balancines).
        for (let i = 0; i < 7; i++) {
          addChamferBox(b, [0.925 + i * 0.058, 0.505, side * 0.403], [0.018, 0.072, 0.02], 0.005);
        }
        // Costillas verticales de la bancada (entre el bloque y la culata).
        setMaterial(b, MAT.castAlu);
        for (let i = 0; i < 5; i++) {
          addChamferBox(b, [0.93 + i * 0.085, 0.47, side * 0.2], [0.024, 0.14, 0.02], 0.005);
        }
        // Tapones de galería (latón) en la cara inferior de la culata.
        setMaterial(b, MAT.brass);
        for (const x of [0.98, 1.1, 1.22]) {
          addRevolve(b, { center: [x, 0.468, side * 0.404], axis: "z", segments: 14, profile: [[0, 0], [0.013, 0], [0.015, 0.003], [0.015, 0.006], [0, 0.006]] });
        }
        // Soportes del motor (silentblocks) hacia los largueros del vano.
        setMaterial(b, MAT.steelDark);
        addChamferBox(b, [0.92, 0.435, side * 0.55], [0.085, 0.05, 0.34], 0.014);
        addChamferBox(b, [0.92, 0.4, side * 0.5], [0.1, 0.075, 0.1], 0.012);
        setMaterial(b, MAT.rubber);
        addRevolve(b, {
          center: [0.92, 0.375, side * 0.5], axis: "y", segments: 22,
          profile: [[0, 0], [0.036, 0], [0.04, 0.006], [0.04, 0.03], [0.034, 0.036], [0, 0.036]],
        });
        setMaterial(b, MAT.steel);
        addBolt(b, [0.92, 0.46, side * 0.72], "y", { radius: 0.01, height: 0.01, washerRadius: 0.016, washerHeight: 0.004 });
        addBolt(b, [0.92, 0.425, side * 0.6], "y", { radius: 0.009, height: 0.009, washerRadius: 0.014, washerHeight: 0.003 });
      }
      // Brida inferior (asiento del cárter de aceite) y refuerzo delantero.
      setMaterial(b, MAT.castAlu);
      addChamferBox(b, [cx, 0.34, 0], [0.53, 0.03, 0.41], 0.012);
      addChamferBox(b, [0.86, 0.38, 0], [0.05, 0.09, 0.2], 0.012);
      // Brida trasera (campana del cambio): une el bloque con la caja, dentro del vano.
      setMaterial(b, MAT.aluDark);
      addChamferBox(b, [0.8, 0.45, 0], [0.06, 0.2, 0.3], 0.03);
      // Sensor de detonación bajo la admisión, con conector y latiguillo.
      setMaterial(b, MAT.steelMid);
      addRevolve(b, { center: [1.17, 0.552, -0.12], axis: "y", segments: 16, profile: [[0, 0], [0.011, 0], [0.013, 0.004], [0.013, 0.012], [0.009, 0.016], [0, 0.016]] });
      setMaterial(b, MAT.plastic);
      addChamferBox(b, [1.17, 0.576, -0.12], [0.018, 0.016, 0.014], 0.003);
      setMaterial(b, MAT.hose);
      addTube(b, [[1.17, 0.585, -0.12], [1.14, 0.602, -0.135], [1.1, 0.612, -0.165], [1.07, 0.618, -0.19]], 0.003, { segments: 6 });
      // GT-167: nervios verticales y larguero inferior en la falda del bloque, dos nervios por culata,
      // tapones de galería en los costados del bloque y tornillería trasera de la campana.
      for (const side of [-1, 1]) {
        setMaterial(b, MAT.castAlu);
        for (const x of [0.9725, 1.0575, 1.1425, 1.2275]) addChamferBox(b, [x, 0.405, side * 0.209], [0.022, 0.1, 0.016], 0.004);
        addChamferBox(b, [1.11, 0.362, side * 0.209], [0.42, 0.02, 0.014], 0.004);
        setMaterial(b, MAT.alu);
        for (const x of [0.91, 1.3]) addChamferBox(b, [x, 0.53, side * 0.403], [0.016, 0.1, 0.018], 0.004);
        setMaterial(b, MAT.brass);
        for (const x of [0.97, 1.11, 1.25]) {
          addRevolve(b, {
            center: [x, 0.415, side === 1 ? 0.204 : -0.214], axis: "z", segments: 14,
            profile: side === 1
              ? [[0, 0], [0.013, 0], [0.013, 0.002], [0.017, 0.003], [0.019, 0.006], [0.019, 0.01], [0, 0.01]]
              : [[0, 0], [0.019, 0], [0.019, 0.004], [0.017, 0.007], [0.013, 0.008], [0.013, 0.01], [0, 0.01]],
          });
        }
      }
      setMaterial(b, MAT.steel);
      for (const y of [0.42, 0.48]) for (const z of [-0.09, 0.09]) {
        addBolt(b, [0.76, y, z], "x", { radius: 0.008, height: 0.008, washerRadius: 0.012, washerHeight: 0.003 });
      }
      const emissive = running === true ? [0.14, 0.055, 0.015] : [0, 0, 0];
      return makePart({
        id: "bay_motor",
        label: "Motor FA20 (ilustrativo)",
        cacheKey: "bay_motor",
        builder: b,
        color: C.alu,
        pickId: "motor",
        metallic: 0.55,
        roughness: 0.42,
        surface: S.castAlu,
        emissive,
      });
    }

    // Loft de anillos (lista de puntos) con tapas opcionales (usado por bloque y tapa de distribución).
    function addLoftRings(b, rings, capStart, capEnd) {
      const n = rings[0].length;
      const centroidOf = (ring) => {
        let x = 0, y = 0, z = 0;
        for (const p of ring) { x += p[0]; y += p[1]; z += p[2]; }
        return [x / ring.length, y / ring.length, z / ring.length];
      };
      const centroids = rings.map(centroidOf);
      for (let i = 0; i < rings.length - 1; i++) {
        const mid = [(centroids[i][0] + centroids[i + 1][0]) / 2, (centroids[i][1] + centroids[i + 1][1]) / 2, (centroids[i][2] + centroids[i + 1][2]) / 2];
        for (let j = 0; j < n; j++) {
          const k = (j + 1) % n;
          addQuad(b, rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j], mid);
        }
      }
      if (capStart && rings.length > 1) addOrientedFan(b, centroids[0], rings[0], [centroids[0][0] - 1, centroids[0][1], centroids[0][2]]);
      if (capEnd && rings.length > 1) addOrientedFan(b, centroids[rings.length - 1], rings[rings.length - 1], [centroids[rings.length - 1][0] + 1, centroids[rings.length - 1][1], centroids[rings.length - 1][2]]);
    }

    function buildEngineCovers() {
      const b = createBuilder();
      // Tapas de balancines de plástico negro, bajas y en su mayor parte ocultas bajo el colector y
      // los conductos (como en las fotos de la unidad, GT-151): junta de goma, cuerpo, resalte,
      // 2 bobinas de bujía por bancada (4 en total), canal de cables, PCV en la izquierda y tornillería.
      for (const side of [-1, 1]) {
        const zc = side * 0.39;
        // Brida perimetral (junta de goma) sobre la culata.
        setMaterial(b, MAT.rubber);
        addChamferBox(b, [1.095, 0.604, zc], [0.43, 0.016, 0.16], 0.008);
        // Cuerpo de la tapa (plástico moldeado) y resalte central.
        setMaterial(b, MAT.cover);
        addChamferBox(b, [1.095, 0.632, zc], [0.4, 0.04, 0.15], 0.016);
        addChamferBox(b, [1.095, 0.656, zc], [0.32, 0.016, 0.07], 0.008);
        for (const dz of [-0.024, 0.024]) addChamferBox(b, [1.095, 0.663, zc + dz], [0.28, 0.006, 0.01], 0.002);
        // Dos bobinas de bujía por bancada (cuatro en total): cuerpo, zapatilla de goma, conector y
        // latiguillo hasta el canal de cables.
        for (const x of [1.02, 1.17]) {
          setMaterial(b, MAT.plasticGray);
          addRevolve(b, {
            center: [x, 0.662, zc], axis: "y", segments: 20,
            profile: [[0, 0], [0.02, 0], [0.024, 0.006], [0.024, 0.018], [0.018, 0.024], [0.012, 0.027], [0.012, 0.036], [0, 0.036]],
          });
          setMaterial(b, MAT.rubber);
          addRevolve(b, { center: [x, 0.662, zc], axis: "y", segments: 18, closed: true, profile: [[0.0235, 0.004], [0.0252, 0.006], [0.0252, 0.012], [0.0235, 0.014]] });
          setMaterial(b, MAT.plastic);
          addChamferBox(b, [x, 0.684, zc - side * 0.026], [0.018, 0.014, 0.02], 0.003);
          setMaterial(b, MAT.hose);
          addTube(b, [[x, 0.682, zc - side * 0.036], [x + 0.004, 0.672, zc - side * 0.056], [x + 0.012, 0.658, zc - side * 0.07]], 0.003, { segments: 6 });
          setMaterial(b, MAT.steel);
          addBolt(b, [x, 0.698, zc], "y", { radius: 0.0055, height: 0.005, washerSegments: 12 });
        }
        // Canal de cables longitudinal junto al borde interior de la tapa.
        setMaterial(b, MAT.plastic);
        addChamferBox(b, [1.095, 0.646, zc - side * 0.064], [0.3, 0.012, 0.018], 0.004);
        // Tornillos perimetrales de la tapa (con arandela).
        setMaterial(b, MAT.steel);
        for (const x of [0.91, 1.095, 1.28]) {
          for (const dz of [-0.058, 0.058]) addBolt(b, [x, 0.622, zc + dz], "y", { radius: 0.006, height: 0.006, washerRadius: 0.009, washerHeight: 0.002 });
        }
        if (side === -1) {
          // Válvula PCV en la tapa izquierda con manguito en codo hacia la admisión.
          setMaterial(b, MAT.steelMid);
          addRevolve(b, { center: [0.93, 0.66, -0.32], axis: "y", segments: 18, profile: [[0, 0], [0.013, 0], [0.015, 0.004], [0.015, 0.02], [0.011, 0.024], [0.008, 0.032], [0, 0.032]] });
          setMaterial(b, MAT.hose);
          addTube(b, [[0.93, 0.69, -0.32], [0.936, 0.704, -0.28], [0.955, 0.704, -0.2], [0.99, 0.69, -0.12]], 0.006, { segments: 10 });
        }
      }
      // GT-167: nervios moldeados transversales y longitudinales, zócalo oscuro y orejeta con tornillo
      // en las bobinas (se omite la orejeta de la bobina derecha delantera, bajo el cable del borne).
      for (const side of [-1, 1]) {
        const zc = side * 0.39;
        setMaterial(b, MAT.cover);
        for (const x of side === -1 ? [0.955, 1.2] : [1.235]) addChamferBox(b, [x, 0.662, zc], [0.014, 0.03, 0.124], 0.004);
        for (const dz of [-0.05, 0.05]) addChamferBox(b, [1.0725, 0.6555, zc + dz], [0.235, 0.007, 0.008], 0.002);
        for (const x of [1.02, 1.17]) {
          setMaterial(b, MAT.hole);
          addBox(b, [x, 0.684, zc - side * 0.0368], [0.011, 0.007, 0.0025]);
          setMaterial(b, MAT.cover);
          addChamferBox(b, [x, 0.6925, zc - side * 0.024], [0.009, 0.004, 0.011], 0.0015);
          if (side === 1 && x === 1.02) continue;
          addChamferBox(b, [x, 0.6715, zc + side * 0.029], [0.014, 0.007, 0.014], 0.003);
          setMaterial(b, MAT.steel);
          addBolt(b, [x, 0.675, zc + side * 0.029], "y", { radius: 0.004, height: 0.004, washerSegments: 12 });
        }
      }
      return makePart({
        id: "bay_motor_tapas",
        label: "Tapas de balancines (ilustrativo)",
        cacheKey: "bay_motor_tapas",
        builder: b,
        color: C.cover,
        pickId: "motor",
        metallic: 0.08,
        roughness: 0.55,
        surface: S.plastic,
      });
    }

    function addCoilSpring(b, cx, cy, cz, axis, radius, turns, length, wire, steps = 36) {
      const pts = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const a = t * turns * Math.PI * 2;
        const h = (t - 0.5) * length;
        if (axis === "z") pts.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, cz + h]);
        else pts.push([cx + Math.cos(a) * radius, cy + h, cz + Math.sin(a) * radius]);
      }
      addTube(b, pts, wire, { segments: 6 });
    }

    function buildIntake() {
      const b = createBuilder();
      // Colector de admisión de plástico negro (FA20, GT-162): cámara abultada centrada y ancha en Z,
      // tapa superior moldeada TRANSVERSAL (más ancha que profunda, como en las fotos de la unidad) con
      // resalte central y panel genérico sin texto ni logotipo; 4 conductos curvos y gruesos (2 por
      // bancada) con brida y tornillería; cuerpo de mariposa de aluminio con actuador y conducto de
      // admisión corrugado de gran diámetro que baja desde la mariposa y gira hacia la caja de aire
      // (delantera izquierda) por delante del motor. Todo ilustrativo y sin textos de marca.
      setMaterial(b, MAT.plastic);
      const plenumRings = [
        roundedSectionYZ(0.925, 0.738, 0, 0.03, 0.085, 0.026, 4),
        roundedSectionYZ(0.975, 0.742, 0, 0.058, 0.158, 0.05, 5),
        roundedSectionYZ(1.07, 0.745, 0, 0.07, 0.185, 0.06, 6),
        roundedSectionYZ(1.16, 0.742, 0, 0.06, 0.166, 0.052, 5),
        roundedSectionYZ(1.205, 0.738, 0, 0.034, 0.095, 0.03, 4),
      ];
      addLoftRings(b, plenumRings, true, true);
      // Tapa moldeada superior transversal: placa de base, resalte central abultado con nervios.
      addChamferBox(b, [1.065, 0.806, 0], [0.225, 0.034, 0.35], 0.014);
      addChamferBox(b, [1.065, 0.833, 0], [0.165, 0.036, 0.24], 0.012);
      for (const x of [1.02, 1.065, 1.11]) {
        for (const z of [-0.098, 0.098]) addChamferBox(b, [x, 0.8505, z], [0.014, 0.005, 0.024], 0.002);
      }
      // Panel genérico moldeado en el resalte (sin texto ni marca).
      setMaterial(b, MAT.plasticGray);
      addChamferBox(b, [1.06, 0.853, 0], [0.1, 0.005, 0.15], 0.002);
      setMaterial(b, MAT.steelMid);
      for (const side of [-1, 1]) for (const x of [0.985, 1.145]) {
        addBolt(b, [x, 0.825, side * 0.152], "y", { radius: 0.0065, height: 0.005, washerRadius: 0.011, washerHeight: 0.002 });
      }
      // Cuatro conductos curvos y gruesos (dos por bancada) hacia las culatas, con brida y tornillos.
      setMaterial(b, MAT.plastic);
      for (const side of [-1, 1]) {
        for (const x of [0.99, 1.16]) {
          addTube(b, [
            [x, 0.732, side * 0.125],
            [x, 0.734, side * 0.172],
            [x, 0.722, side * 0.214],
            [x, 0.69, side * 0.248],
            [x, 0.655, side * 0.263],
            [x, 0.63, side * 0.27],
          ], 0.036, { segments: 20 });
          addChamferBox(b, [x, 0.6, side * 0.276], [0.078, 0.02, 0.03], 0.006);
          setMaterial(b, MAT.steel);
          for (const dz of [-0.025, 0.025]) addBolt(b, [x + dz, 0.612, side * 0.276], "y", { radius: 0.0055, height: 0.006, washerRadius: 0.009, washerHeight: 0.002 });
          setMaterial(b, MAT.plastic);
        }
      }
      // Cuello y cuerpo de mariposa (aluminio) en el centro-delante del colector.
      addTube(b, [[1.2, 0.735, 0], [1.245, 0.715, 0], [1.292, 0.7, 0]], 0.048, { segments: 20, radii: [0.054, 0.047, 0.052] });
      setMaterial(b, MAT.aluLight);
      addRevolve(b, {
        center: [1.292, 0.7, 0], axis: "x", segments: 36,
        profile: [
          [0, 0], [0.046, 0], [0.052, 0.006], [0.052, 0.014], [0.044, 0.018], [0.044, 0.048],
          [0.054, 0.052], [0.054, 0.064], [0.048, 0.068], [0, 0.068],
        ],
      });
      setMaterial(b, MAT.steelMid);
      addTube(b, [[1.326, 0.7, -0.048], [1.326, 0.7, 0.048]], 0.004, { segments: 10 });
      // Actuador de la mariposa (caja negra en el lado derecho, visible) con conector.
      setMaterial(b, MAT.plastic);
      addChamferBox(b, [1.315, 0.757, 0.042], [0.05, 0.036, 0.044], 0.008);
      addChamferBox(b, [1.315, 0.748, 0.069], [0.02, 0.016, 0.016], 0.003);
      setMaterial(b, MAT.steel);
      for (const dz of [-0.036, 0.036]) addBolt(b, [1.364, 0.7, dz], "x", { radius: 0.0075, height: 0.007, washerRadius: 0.011, washerHeight: 0.003 });
      for (const dy of [0.036, -0.036]) addBolt(b, [1.344, 0.7 + dy, -0.04], "x", { radius: 0.0065, height: 0.006, washerRadius: 0.01, washerHeight: 0.0025 });
      // Conducto de admisión corrugado (gran diámetro, con fuelles) desde la mariposa: baja y barre en
      // curva por delante del motor hasta la boca de la caja de aire delantera izquierda, pasando por
      // encima de la unión/filtro (sin tocarlos).
      setMaterial(b, MAT.rubber);
      addCorrugatedTube(b, [
        [1.36, 0.7, 0.0],
        [1.392, 0.701, -0.004],
        [1.422, 0.685, -0.03],
        [1.444, 0.648, -0.075],
        [1.456, 0.612, -0.135],
        [1.466, 0.588, -0.205],
        [1.476, 0.578, -0.275],
        [1.49, 0.577, -0.335],
      ], { count: 52, segments: 20, base: 0.048, amp: 0.008, flatEnds: 3 });
      return makePart({
        id: "bay_motor_admision",
        label: "Colector de admisión (ilustrativo)",
        cacheKey: "bay_motor_admision",
        builder: b,
        color: C.plastic,
        pickId: "motor",
        metallic: 0.06,
        roughness: 0.52,
        surface: S.plastic,
      });
    }

    function buildEngineFront() {
      const b = createBuilder();
      // Tapa de distribución (aluminio) en el frente del motor, con forma redondeada, nervios,
      // retén del cigüeñal, tornillos perimetrales y el soporte del filtro de aceite.
      setMaterial(b, MAT.aluLight);
      const rings = [
        roundedSectionYZ(1.36, 0.463, 0, 0.168, 0.325, 0.09, 6),
        roundedSectionYZ(1.41, 0.463, 0, 0.166, 0.322, 0.09, 6),
        roundedSectionYZ(1.43, 0.463, 0, 0.154, 0.305, 0.085, 6),
        roundedSectionYZ(1.44, 0.463, 0, 0.14, 0.29, 0.08, 6),
      ];
      addLoftRings(b, rings, false, true);
      // Nervios radiales de la tapa.
      for (const z of [-0.19, -0.06, 0.07, 0.24]) addChamferBox(b, [1.445, 0.47, z], [0.012, 0.2, 0.028], 0.004);
      addChamferBox(b, [1.445, 0.545, 0], [0.012, 0.03, 0.46], 0.005);
      for (const z of [-0.135, 0.145]) addChamferBox(b, [1.445, 0.385, z], [0.012, 0.07, 0.024], 0.004);
      // Caja del termostato (arriba a la izquierda) y bomba de agua (abajo a la derecha).
      setMaterial(b, MAT.aluDark);
      addChamferBox(b, [1.425, 0.598, -0.18], [0.06, 0.075, 0.085], 0.016);
      setMaterial(b, MAT.alu);
      addChamferBox(b, [1.425, 0.36, 0.29], [0.055, 0.07, 0.08], 0.014);
      // Interruptor de presión de aceite (lado izquierdo) con conector.
      setMaterial(b, MAT.steelMid);
      addRevolve(b, { center: [1.438, 0.405, -0.155], axis: "x", segments: 18, profile: [[0, 0], [0.012, 0], [0.013, 0.004], [0.013, 0.02], [0.009, 0.026], [0, 0.026]] });
      setMaterial(b, MAT.plastic);
      addChamferBox(b, [1.468, 0.405, -0.155], [0.016, 0.018, 0.014], 0.003);
      // Retén del cigüeñal (jefe circular) en la parte baja central, con labio de goma.
      setMaterial(b, MAT.steelDark);
      addRevolve(b, {
        center: [1.43, 0.325, 0], axis: "x", segments: 32,
        profile: [[0.03, 0], [0.056, 0], [0.06, 0.006], [0.06, 0.019], [0.054, 0.024], [0.034, 0.024], [0.03, 0.018]],
      });
      setMaterial(b, MAT.rubber);
      addTorus(b, [1.446, 0.325, 0], "x", 0.036, 0.0035, { segments: 28, tubeSegments: 8 });
      // Tornillos perimetrales de la tapa de distribución.
      setMaterial(b, MAT.steel);
      for (const [y, z] of [[0.34, -0.27], [0.34, 0.27], [0.47, -0.305], [0.47, 0.305], [0.59, -0.26], [0.59, 0.26], [0.605, -0.12], [0.605, 0.12], [0.32, -0.13], [0.32, 0.12], [0.43, -0.3], [0.43, 0.3]]) {
        addBolt(b, [1.441, y, z], "x", { radius: 0.0075, height: 0.008, washerRadius: 0.0115, washerHeight: 0.003 });
      }
      // Soporte del filtro: jefe mecanizado en el lado derecho del frente (donde asienta la unión).
      setMaterial(b, MAT.aluLight);
      addRevolve(b, {
        center: [1.435, FILTER_AXIS.y, FILTER_AXIS.z], axis: "x", segments: 40,
        profile: [[0, 0], [0.086, 0], [0.09, 0.006], [0.09, 0.036], [0.082, 0.046], [0.07, 0.05], [0, 0.05]],
      });
      setMaterial(b, MAT.steel);
      for (const a of [0.8, 2.35, 3.93, 5.48]) {
        addBolt(b, [1.482, FILTER_AXIS.y + Math.sin(a) * 0.074, FILTER_AXIS.z + Math.cos(a) * 0.074], "x", { radius: 0.007, height: 0.008, washerRadius: 0.0105, washerHeight: 0.0025 });
      }
      // GT-167: nervios verticales y transversal en el frente, dos nervios superiores siguiendo la
      // caída de la tapa y cuatro tornillos alrededor del retén (fuera de su radio y por detrás de la
      // cara posterior de la polea del cigüeñal).
      setMaterial(b, MAT.aluLight);
      for (const z of [0.105, 0.19]) addChamferBox(b, [1.445, 0.52, z], [0.012, 0.13, 0.02], 0.004);
      addChamferBox(b, [1.445, 0.585, 0.145], [0.012, 0.02, 0.12], 0.004);
      for (const z of [0.04, 0.18]) addBeam(b, [1.378, 0.6305, z], [1.436, 0.606, z], 0.016, 0.008);
      setMaterial(b, MAT.steel);
      for (const a of [0.62, 1.12, 2.02, 2.52]) {
        addBolt(b, [1.4395, 0.325 + Math.sin(a) * 0.072, Math.cos(a) * 0.072], "x", { radius: 0.006, height: 0.006, washerRadius: 0.0095, washerHeight: 0.0025 });
      }
      return makePart({
        id: "bay_motor_frente",
        label: "Tapa de distribución (ilustrativa)",
        cacheKey: "bay_motor_frente",
        builder: b,
        color: C.aluLight,
        pickId: "motor",
        metallic: 0.55,
        roughness: 0.4,
        surface: S.castAlu,
      });
    }

    function pulleyProfile(radius, halfLen, grooves) {
      const hub = radius * 0.34;
      const profile = [
        [0, -halfLen],
        [hub, -halfLen],
        [hub, -halfLen * 0.55],
        [radius * 0.96, -halfLen * 0.5],
      ];
      const rimStart = -halfLen * 0.5;
      const rimEnd = halfLen * 0.5;
      const span = rimEnd - rimStart;
      const count = Math.max(1, grooves);
      for (let g = 0; g < count; g++) {
        const a = rimStart + (g / count) * span;
        const b = rimStart + ((g + 1) / count) * span;
        const step = b - a;
        profile.push([radius * 0.9, a + step * 0.22]);
        profile.push([radius * 0.9, a + step * 0.74]);
        profile.push([radius, b - step * 0.14]);
      }
      profile.push([radius * 0.88, halfLen * 0.58]);
      profile.push([hub, halfLen * 0.55]);
      profile.push([hub, halfLen]);
      profile.push([0, halfLen]);
      return profile;
    }

    // Poleas del motor en el plano de la correa (x ≈ 1,48): cigüeñal, alternador (DERECHA, +z) y
    // rodillo tensor (entre ambos, también a la derecha; el lado izquierdo queda para el filtro/unión).
    const PULLEYS = Object.freeze([
      Object.freeze({ y: 0.325, z: 0, r: 0.084, halfLen: 0.024, grooves: 5, segments: 56 }),
      Object.freeze({ y: 0.585, z: 0.3, r: 0.05, halfLen: 0.018, grooves: 3, segments: 42 }),
      Object.freeze({ y: 0.49, z: 0.17, r: 0.044, halfLen: 0.016, grooves: 2, segments: 36 }),
    ]);
    const PULLEY_X = 1.482;

    function buildPulleys() {
      const b = createBuilder();
      for (const p of PULLEYS) {
        // GT-167: cubo trasero/delantero en acero oscuro y corona con gargantas en acero medio. Los
        // sub-perfiles comparten los puntos de corte: mismas bandas y mismos triángulos que antes.
        const prof = pulleyProfile(p.r, p.halfLen, p.grooves);
        const rimStart = 3;
        const rimEnd = 3 + p.grooves * 3;
        setMaterial(b, MAT.steelDark);
        addRevolve(b, { center: [PULLEY_X, p.y, p.z], axis: "x", segments: p.segments, profile: prof.slice(0, rimStart + 1) });
        setMaterial(b, MAT.steelMid);
        addRevolve(b, { center: [PULLEY_X, p.y, p.z], axis: "x", segments: p.segments, profile: prof.slice(rimStart, rimEnd + 1) });
        setMaterial(b, MAT.steelDark);
        addRevolve(b, { center: [PULLEY_X, p.y, p.z], axis: "x", segments: p.segments, profile: prof.slice(rimEnd) });
        if (p.grooves === 5) {
          // Aligeramientos de la polea del cigüeñal (taladros oscuros en la cara).
          setMaterial(b, MAT.hole);
          for (const a of [0.55, 2.12, 3.69, 5.26]) {
            addRevolve(b, {
              center: [PULLEY_X + p.halfLen + 0.0005, p.y + Math.sin(a) * 0.048, p.z + Math.cos(a) * 0.048],
              axis: "x", segments: 16,
              profile: [[0, 0], [0.011, 0], [0.011, 0.0015], [0, 0.0015]],
            });
          }
          // GT-167: dos marcas mecanizadas en la cara del cubo, fuera de la arandela del tornillo.
          setMaterial(b, MAT.hole);
          for (const side of [-1, 1]) {
            addRevolve(b, { center: [PULLEY_X + p.halfLen - 0.0004, p.y + 0.0085, p.z + side * 0.0219], axis: "x", segments: 12, profile: [[0, 0], [0.0028, 0], [0.0028, 0.0016], [0, 0.0016]] });
          }
        }
        setMaterial(b, MAT.steel);
        addBolt(b, [PULLEY_X + p.halfLen + 0.002, p.y, p.z], "x", { radius: Math.max(0.009, p.r * 0.16), height: 0.01, washerRadius: p.r * 0.24, washerHeight: 0.004, washerSegments: 18 });
      }
      // Eje del cigüeñal hacia la tapa (radio pequeño entre polea y retén).
      setMaterial(b, MAT.steelDark);
      addRevolve(b, { center: [1.43, 0.325, 0], axis: "x", segments: 28, profile: [[0, 0], [0.034, 0], [0.034, PULLEY_X - 1.43 - 0.024], [0, PULLEY_X - 1.43 - 0.024]] });
      return makePart({
        id: "bay_motor_poleas",
        label: "Poleas del motor (ilustrativas)",
        cacheKey: "bay_motor_poleas",
        builder: b,
        color: C.steelDark,
        pickId: "motor",
        metallic: 0.6,
        roughness: 0.38,
        surface: S.brushed,
      });
    }

    // Contorno convexo (2D) de un conjunto de círculos (y, z, r): envolvente de la correa.
    function beltHull(circles, samples = 28) {
      const pts = [];
      for (const c of circles) {
        for (let i = 0; i < samples; i++) {
          const a = (i / samples) * Math.PI * 2;
          pts.push([c.y + Math.sin(a) * c.r, c.z + Math.cos(a) * c.r]);
        }
      }
      pts.sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0] - b[0]));
      const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
      const lower = [];
      for (const p of pts) {
        while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
        lower.push(p);
      }
      const upper = [];
      for (let i = pts.length - 1; i >= 0; i--) {
        const p = pts[i];
        while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
        upper.push(p);
      }
      lower.pop();
      upper.pop();
      return lower.concat(upper);
    }

    function buildBelt() {
      const b = createBuilder();
      setMaterial(b, MAT.belt);
      // Correa poly-V: lazo cerrado alrededor de las poleas (cigüeñal, alternador y tensor).
      const hull = beltHull(PULLEYS.map((p) => ({ y: p.y, z: p.z, r: p.r * 0.9 + 0.006 })));
      const pts = hull.map((p) => [PULLEY_X, p[0], p[1]]);
      pts.push([PULLEY_X, hull[0][0], hull[0][1]]);
      addTube(b, pts, 0.012, { segments: 12, capStart: false, capEnd: false });
      // Nervio interior de la correa (más fino, en el borde del lazo).
      return makePart({
        id: "bay_motor_correa",
        label: "Correa de accesorios (ilustrativa)",
        cacheKey: "bay_motor_correa",
        builder: b,
        color: C.belt,
        pickId: null,
        metallic: 0.05,
        roughness: 0.88,
        surface: S.rubber,
      });
    }

    function buildExhaustDetails() {
      const b = createBuilder();
      // Colectores de escape (fundición oxidada): brida en la culata con tuercas de latón, dos
      // conductos por lado que bajan y se unen en un colector común bajo la culata, dentro del vano.
      for (const side of [-1, 1]) {
        for (const x of [0.98, 1.16]) {
          setMaterial(b, MAT.exhaust);
          addChamferBox(b, [x, 0.48, side * 0.415], [0.07, 0.09, 0.02], 0.008);
          addTube(b, [
            [x, 0.48, side * 0.42],
            [x, 0.455, side * 0.47],
            [x - 0.03, 0.415, side * 0.5],
            [x - 0.08, 0.385, side * 0.5],
            [x - 0.14, 0.375, side * 0.47],
          ], 0.024, { segments: 20 });
          setMaterial(b, MAT.brass);
          for (const dx of [-0.022, 0.022]) {
            addBolt(b, [x + dx, 0.506, side * 0.43], "z", { radius: 0.006, height: 0.006, washerSegments: 14 });
          }
        }
        setMaterial(b, MAT.castIron);
        addTube(b, [
          [1.0, 0.378, side * 0.47],
          [0.9, 0.365, side * 0.46],
          [0.81, 0.35, side * 0.43],
          [0.74, 0.325, side * 0.38],
          [0.725, 0.31, side * 0.34],
        ], 0.031, { segments: 22 });
      }
      // GT-167: pantallas térmicas sobre los colectores con refuerzo, soportes y tornillos, collares
      // de soldadura en los conductos, tuercas inferiores de brida y toma de sonda roscada.
      for (const side of [-1, 1]) {
        setMaterial(b, MAT.steelMid);
        addChamferBox(b, [1.04, 0.43, side * 0.455], [0.11, 0.008, 0.1], 0.003);
        addChamferBox(b, [1.04, 0.4225, side * 0.455], [0.1, 0.006, 0.02], 0.002);
        setMaterial(b, MAT.steelDark);
        for (const x of [0.99, 1.09]) addChamferBox(b, [x, 0.413, side * 0.455], [0.014, 0.028, 0.06], 0.003);
        setMaterial(b, MAT.steel);
        for (const x of [0.99, 1.09]) addBolt(b, [x, 0.434, side * 0.485], "y", { radius: 0.005, height: 0.004, washerRadius: 0.008, washerHeight: 0.002 });
      }
      setMaterial(b, MAT.steelMid);
      addWasher(b, [0.986, 0.3762, 0.469], "x", 0.0312, 0.0362, 0.012, { segments: 22, bevel: 0.0015 });
      addWasher(b, [0.986, 0.3762, -0.4686], "x", 0.0312, 0.0362, 0.012, { segments: 22, bevel: 0.0015 });
      setMaterial(b, MAT.brass);
      addBolt(b, [1.002, 0.455, 0.425], "z", { radius: 0.0055, height: 0.006, theta0: 0.3 });
      addBolt(b, [1.002, 0.455, -0.431], "z", { radius: 0.0055, height: 0.006, theta0: 0.3 });
      for (const x of [1.138, 1.182]) addBolt(b, [x, 0.455, 0.425], "z", { radius: 0.0055, height: 0.006, theta0: 0.3 });
      setMaterial(b, MAT.steelMid);
      addRevolve(b, { center: [0.84, 0.383, -0.44], axis: "y", segments: 6, theta0: 0.26, profile: [[0, 0], [0.012, 0], [0.012, 0.014], [0.009, 0.018], [0, 0.018]] });
      return makePart({
        id: "bay_motor_escape",
        label: "Colectores de escape (ilustrativos)",
        cacheKey: "bay_motor_escape",
        builder: b,
        color: C.exhaust,
        pickId: null,
        metallic: 0.35,
        roughness: 0.72,
        surface: S.castAlu,
      });
    }

    // Caja de aire (DELANTERA IZQUIERDA, delante de la torreta izquierda, junto al faro): volumen
    // mayor, tapa nervada gris oscuro con cierres metálicos, salida al conducto corrugado y soporte
    // al piso del vano (no flota).
    function buildAirbox() {
      const b = createBuilder();
      setMaterial(b, MAT.plastic);
      // Cuerpo x 1,41..1,605, y 0,478..0,634, z −0,549..−0,335 (dentro de la cuña del hueco).
      addChamferBox(b, [1.5075, 0.556, -0.442], [0.195, 0.156, 0.214], 0.03);
      setMaterial(b, MAT.plasticGray);
      // Tapa gris oscuro x 1,40..1,615, y 0,638..0,686, z −0,554..−0,33, con domo bajo y tres nervios
      // longitudinales suaves (relieve de ~7 mm, como la tapa moldeada de la foto; sin rejilla).
      addChamferBox(b, [1.5075, 0.662, -0.442], [0.215, 0.048, 0.224], 0.024);
      addChamferBox(b, [1.5075, 0.691, -0.442], [0.16, 0.014, 0.17], 0.01);
      for (const z of [-0.492, -0.442, -0.392]) addChamferBox(b, [1.5075, 0.6995, z], [0.15, 0.007, 0.012], 0.002);
      // Bisagras traseras de la tapa (dos orejetas con pasador, lado del cortafuegos).
      for (const z of [-0.492, -0.392]) addChamferBox(b, [1.4065, 0.662, z], [0.013, 0.024, 0.03], 0.004);
      setMaterial(b, MAT.steelMid);
      addTube(b, [[1.404, 0.662, -0.507], [1.404, 0.662, -0.377]], 0.0032, { segments: 8 });
      // Cierres metálicos perimetrales (clips de alambre con pestaña y gancho): dos por lado largo.
      // Lado interior (+z, cara z = −0,335) en x 1,445 y 1,575; lado exterior (−z, cara z = −0,549)
      // en x 1,445 y 1,550: el clip exterior delantero se retira 25 mm hacia atrás para no cruzar
      // la junta lateral de goma, que en la cuña del hueco pasa por z ≈ −0,56 en x ≈ 1,59. El alambre
      // baja desde la tapa, abraza el cuerpo y engancha en la pestaña inferior. Sin salir del vano.
      for (const x of [1.445, 1.575]) {
        // Lado interior (+z).
        setMaterial(b, MAT.zinc);
        addChamferBox(b, [x, 0.679, -0.3255], [0.034, 0.014, 0.013], 0.003);
        addChamferBox(b, [x, 0.564, -0.3335], [0.026, 0.012, 0.012], 0.003);
        addTube(b, smoothPath([
          [x, 0.681, -0.3285], [x, 0.671, -0.3255], [x, 0.648, -0.3235], [x, 0.607, -0.324],
          [x, 0.578, -0.327], [x, 0.567, -0.3325],
        ], 9), 0.0028, { segments: 8 });
        // Lado exterior (−z).
        const xo = x > 1.5 ? 1.55 : x;
        addChamferBox(b, [xo, 0.679, -0.5555], [0.034, 0.014, 0.011], 0.003);
        addChamferBox(b, [xo, 0.564, -0.553], [0.026, 0.012, 0.012], 0.003);
        addTube(b, smoothPath([
          [xo, 0.681, -0.5565], [xo, 0.671, -0.5585], [xo, 0.648, -0.5595], [xo, 0.607, -0.559],
          [xo, 0.578, -0.5565], [xo, 0.567, -0.551],
        ], 9), 0.0028, { segments: 8 });
      }
      // Boca de salida al conducto corrugado: collar escalonado con labio y garganta (toma el
      // conducto de admisión de gran diámetro que llega desde la mariposa).
      setMaterial(b, MAT.plastic);
      addRevolve(b, {
        center: [1.49, 0.577, -0.345], axis: "z", segments: 30,
        profile: [
          [0.046, 0], [0.059, 0], [0.06, 0.003], [0.056, 0.006], [0.056, 0.014],
          [0.06, 0.017], [0.059, 0.02], [0.05, 0.02], [0.05, 0.016], [0.046, 0.014],
        ],
      });
      // Soporte al piso del vano (no flota) con pata, pie y tornillo.
      setMaterial(b, MAT.steelDark);
      addChamferBox(b, [1.5, 0.405, -0.445], [0.1, 0.16, 0.08], 0.01);
      addChamferBox(b, [1.5, 0.323, -0.445], [0.14, 0.022, 0.12], 0.008);
      setMaterial(b, MAT.steel);
      addBolt(b, [1.555, 0.336, -0.445], "y", { radius: 0.007, height: 0.007, washerRadius: 0.011, washerHeight: 0.0025 });
      return makePart({ id: "bay_caja_aire", label: "Caja de aire (ilustrativa)", cacheKey: "bay_caja_aire", builder: b, color: C.plastic, pickId: null, metallic: 0.05, roughness: 0.68, surface: S.plastic});
    }

    // Resonador (caja acústica) delantero: caja negra mate alargada delante del motor, entre la
    // caja de aire y el centro, con boca al frente y tubo corrugado hasta la caja de aire.
    function buildResonator() {
      const b = createBuilder();
      setMaterial(b, MAT.plastic);
      // Caja x 1,46..1,655 (4 mm retirada del radiador), y 0,343..0,493, z −0,04..0,16.
      addChamferBox(b, [1.5575, 0.418, 0.06], [0.195, 0.15, 0.2], 0.028);
      addChamferBox(b, [1.56, 0.496, 0.06], [0.13, 0.008, 0.16], 0.004);
      for (const z of [0.02, 0.1]) addChamferBox(b, [1.56, 0.502, z], [0.09, 0.004, 0.022], 0.002);
      // Nervios moldeados laterales (±z) y placa genérica en la tapa (sin texto ni marca).
      for (const x of [1.5, 1.54, 1.58, 1.62]) {
        addChamferBox(b, [x, 0.418, 0.162], [0.014, 0.1, 0.006], 0.002);
        addChamferBox(b, [x, 0.418, -0.042], [0.014, 0.1, 0.006], 0.002);
      }
      setMaterial(b, MAT.plasticGray);
      addChamferBox(b, [1.56, 0.502, 0.06], [0.03, 0.005, 0.055], 0.002);
      // Boca frontal circular con labio (x 1,646..1,658, antes del radiador) y garganta oscura.
      setMaterial(b, MAT.plastic);
      addRevolve(b, {
        center: [1.646, 0.418, 0.06], axis: "x", segments: 26,
        profile: [[0.03, 0], [0.036, 0], [0.036, 0.004], [0.033, 0.008], [0.033, 0.012], [0.03, 0.012]],
      });
      setMaterial(b, MAT.hole);
      addRevolve(b, { center: [1.6465, 0.418, 0.06], axis: "x", segments: 22, profile: [[0, 0], [0.03, 0], [0.03, 0.0105], [0, 0.0105]] });
      // Conducto corrugado hasta la caja de aire.
      setMaterial(b, MAT.rubber);
      addCorrugatedTube(b, [
        [1.55, 0.44, -0.03],
        [1.535, 0.395, -0.11],
        [1.52, 0.362, -0.19],
        [1.512, 0.39, -0.27],
        [1.508, 0.472, -0.33],
      ], { count: 26, segments: 16, base: 0.022, amp: 0.005, flatEnds: 2 });
      // Sujeción: cuna con brida sobre el piso, dos tornillos, orejeta lateral con tornillo y
      // abrazadera superior sobre la tapa (entre nervios, libre del manguito del radiador). La cuna
      // ocupa x 1,524–1,645 (delante de la polea del cigüeñal, que llega a x ≈ 1,522) y va elevada
      // 11 mm: cara inferior en y 0,325, por encima del nervio del piso (y 0,320) y del techo del
      // piso con sus tornillos (y 0,323); tornillos sobre la cara superior (y 0,341).
      setMaterial(b, MAT.steelDark);
      addChamferBox(b, [1.5845, 0.333, 0.06], [0.121, 0.016, 0.17], 0.006);
      setMaterial(b, MAT.steel);
      for (const x of [1.55, 1.62]) addBolt(b, [x, 0.341, 0.06], "y", { radius: 0.006, height: 0.006, washerRadius: 0.0095, washerHeight: 0.002 });
      setMaterial(b, MAT.steelMid);
      addChamferBox(b, [1.56, 0.402, 0.166], [0.05, 0.06, 0.016], 0.006);
      setMaterial(b, MAT.steel);
      addBolt(b, [1.56, 0.402, 0.174], "z", { radius: 0.006, height: 0.006, washerRadius: 0.0095, washerHeight: 0.002 });
      setMaterial(b, MAT.steelMid);
      addChamferBox(b, [1.5, 0.502, 0.125], [0.016, 0.01, 0.03], 0.003);
      addChamferBox(b, [1.56, 0.502, 0.125], [0.016, 0.01, 0.03], 0.003);
      addBeam(b, [1.5, 0.509, 0.125], [1.56, 0.509, 0.125], 0.018, 0.005);
      setMaterial(b, MAT.steel);
      addBolt(b, [1.5, 0.5115, 0.125], "y", { radius: 0.005, height: 0.005, washerRadius: 0.008, washerHeight: 0.002, washerSegments: 12 });
      addBolt(b, [1.56, 0.5115, 0.125], "y", { radius: 0.005, height: 0.005, washerRadius: 0.008, washerHeight: 0.002, washerSegments: 12 });
      return makePart({ id: "bay_resonador", label: "Resonador de admisión (ilustrativo)", cacheKey: "bay_resonador", builder: b, color: C.plastic, pickId: null, metallic: 0.04, roughness: 0.7, surface: S.plastic});
    }

    // Batería (esquina TRASERA DERECHA, junto al cortafuegos y por dentro de la torreta derecha):
    // bandeja, caja, tapones de celda, brida, bornes de plomo, cable negativo y etiqueta genérica.
    function buildBattery() {
      const bx = 0.81;
      const bz = 0.44;
      const b = createBuilder();
      setMaterial(b, MAT.steelDark);
      addChamferBox(b, [bx, 0.337, bz], [0.25, 0.05, 0.19], 0.01);
      setMaterial(b, MAT.plastic);
      addChamferBox(b, [bx, 0.367, bz], [0.28, 0.024, 0.21], 0.008);
      // Caja de plástico negro satinado y tapa/labio moldeado.
      setMaterial(b, MAT.batteryCase);
      addChamferBox(b, [bx, 0.5, bz], [0.25, 0.24, 0.18], 0.022);
      setMaterial(b, MAT.battery);
      addChamferBox(b, [bx, 0.626, bz], [0.24, 0.016, 0.17], 0.008);
      addChamferBox(b, [bx, 0.638, bz], [0.18, 0.01, 0.055], 0.004);
      // Refuerzos verticales de la caja (cara interior).
      for (const x of [bx - 0.045, bx + 0.045]) addChamferBox(b, [x, 0.49, bz - 0.086], [0.02, 0.18, 0.008], 0.003);
      // Etiqueta genérica (sin texto ni marca): banda clara en la cubierta (fuera del labio central)
      // y etiqueta lateral en la cara exterior (+x), con recuadro amarillo de aviso y barras de tinta.
      setMaterial(b, MAT.bottleLabel);
      addChamferBox(b, [bx - 0.01, 0.6355, bz + 0.052], [0.11, 0.003, 0.042], 0.001);
      addChamferBox(b, [0.745, 0.5, 0.5315], [0.07, 0.085, 0.003], 0.001);
      setMaterial(b, MAT.labelInk);
      addBox(b, [bx + 0.007, 0.6372, bz + 0.063], [0.07, 0.0018, 0.004]);
      addBox(b, [bx - 0.0065, 0.6372, bz + 0.052], [0.097, 0.0018, 0.004]);
      addBox(b, [bx - 0.022, 0.6372, bz + 0.041], [0.066, 0.0018, 0.004]);
      addBox(b, [0.745, 0.532, 0.5334], [0.06, 0.006, 0.0015]);
      addBox(b, [0.745, 0.518, 0.5334], [0.045, 0.006, 0.0015]);
      addBox(b, [0.745, 0.504, 0.5334], [0.055, 0.006, 0.0015]);
      setMaterial(b, MAT.yellow);
      addBox(b, [bx - 0.045, 0.6372, bz + 0.063], [0.025, 0.0018, 0.014]);
      addBox(b, [0.727, 0.472, 0.5338], [0.026, 0.024, 0.002]);
      setMaterial(b, MAT.labelInk);
      addBox(b, [0.727, 0.472, 0.535], [0.016, 0.012, 0.0012]);
      // Tacos de goma de apoyo en las esquinas de la tapa (sin texto).
      setMaterial(b, MAT.rubber);
      for (const dx of [-0.085, 0.085]) addChamferBox(b, [bx + dx, 0.643, bz + 0.07], [0.03, 0.018, 0.022], 0.004);
      // Tapones de celda (seis) con ranura de destornillador y bornes de plomo.
      setMaterial(b, MAT.batteryCap);
      for (let i = 0; i < 6; i++) {
        const cx = bx - 0.07 + i * 0.028;
        addRevolve(b, { center: [cx, 0.643, bz], axis: "y", segments: 20, profile: [[0, 0], [0.016, 0], [0.018, 0.003], [0.018, 0.008], [0, 0.01]] });
        setMaterial(b, MAT.hole);
        addBox(b, [cx, 0.6536, bz], [0.014, 0.0012, 0.005]);
        setMaterial(b, MAT.batteryCap);
      }
      setMaterial(b, MAT.lead);
      for (const dz of [-0.065, 0.065]) {
        addRevolve(b, { center: [bx, 0.634, bz + dz], axis: "y", segments: 22, profile: [[0, 0], [0.016, 0], [0.017, 0.004], [0.015, 0.008], [0.015, 0.024], [0.011, 0.027], [0, 0.027]] });
      }
      // Brida de sujeción con barra y varillas en J hasta la bandeja (pie hacia dentro).
      setMaterial(b, MAT.steelDark);
      addBeam(b, [bx, 0.655, bz - 0.105], [bx, 0.655, bz + 0.105], 0.032, 0.008);
      for (const dz of [-0.105, 0.105]) {
        addBeam(b, [bx, 0.655, bz + dz], [bx, 0.352, bz + dz], 0.012, 0.012);
        addBeam(b, [bx, 0.348, bz + dz], [bx, 0.348, bz + dz - Math.sign(dz) * 0.03], 0.012, 0.006);
        setMaterial(b, MAT.steel);
        addBolt(b, [bx, 0.66, bz + dz], "y", { radius: 0.008, height: 0.008, washerRadius: 0.013, washerHeight: 0.003 });
        addBolt(b, [bx, 0.395, bz + dz], "y", { radius: 0.008, height: 0.008, washerRadius: 0.013, washerHeight: 0.003 });
        setMaterial(b, MAT.steelDark);
      }
      // Cable negativo con terminal (del borne exterior a la carrocería).
      setMaterial(b, MAT.hose);
      addTube(b, [[bx, 0.648, bz + 0.065], [0.765, 0.652, 0.53], [0.735, 0.59, 0.6], [0.715, 0.5, 0.64]], 0.008, { segments: 12 });
      return makePart({ id: "bay_bateria", label: "Batería (ilustrativa)", cacheKey: "bay_bateria", builder: b, color: C.battery, pickId: null, metallic: 0.1, roughness: 0.6, surface: S.painted});
    }

    // Borne positivo de la batería (interior): abrazadera de plomo, tapa roja, tornillo y cable al
    // mazo/caja de fusibles. Mismas constantes de posición que la batería (bx, bz y pz = bz − 0,065).
    function buildBatteryTerminal() {
      const bx = 0.81;
      const bz = 0.44;
      const r = createBuilder();
      // Borne positivo (interior): abrazadera de plomo, tapa roja, tornillo y cable al mazo/caja de fusibles.
      const pz = bz - 0.065;
      setMaterial(r, MAT.redMetal);
      addChamferBox(r, [bx, 0.668, pz], [0.07, 0.03, 0.062], 0.008);
      setMaterial(r, MAT.lead);
      addRevolve(r, { center: [bx, 0.655, pz], axis: "y", segments: 24, profile: [[0.015, 0], [0.03, 0], [0.032, 0.005], [0.032, 0.02], [0.024, 0.026], [0, 0.026]] });
      setMaterial(r, MAT.steel);
      addBolt(r, [bx, 0.682, pz - 0.026], "y", { radius: 0.007, height: 0.008, washerRadius: 0.011, washerHeight: 0.0025 });
      // Tapa roja aislante del borne: falda con cúpula, dos orejetas de bisagra con pasador y
      // lengüeta lateral (sin texto ni marca).
      setMaterial(r, MAT.red);
      addChamferBox(r, [bx, 0.687, pz + 0.01], [0.076, 0.018, 0.044], 0.007);
      addRevolve(r, {
        center: [bx, 0.695, pz + 0.01], axis: "y", segments: 26,
        profile: [[0, 0], [0.034, 0], [0.036, 0.004], [0.036, 0.012], [0.03, 0.02], [0.02, 0.025], [0.012, 0.027], [0.012, 0.022], [0, 0.022]],
      });
      for (const dx of [-0.02, 0.02]) addChamferBox(r, [bx + dx, 0.69, pz + 0.037], [0.012, 0.016, 0.012], 0.003);
      addChamferBox(r, [bx - 0.043, 0.686, pz - 0.006], [0.016, 0.01, 0.03], 0.003);
      setMaterial(r, MAT.steelMid);
      addTube(r, [[bx - 0.028, 0.692, pz + 0.037], [bx + 0.028, 0.692, pz + 0.037]], 0.0035, { segments: 8 });
      // Pasacables de goma a la salida del cable y brida de fijación del mazo.
      setMaterial(r, MAT.rubber);
      addChamferBox(r, [bx + 0.032, 0.674, pz + 0.004], [0.024, 0.028, 0.036], 0.005);
      addChamferBox(r, [0.95, 0.665, 0.36], [0.014, 0.022, 0.022], 0.005);
      setMaterial(r, MAT.hose);
      addTube(r, smoothPath([[bx, 0.672, pz + 0.008], [0.86, 0.678, 0.36], [0.95, 0.665, 0.36], [1.05, 0.62, 0.42], [1.14, 0.58, 0.5], [1.18, 0.56, 0.56]], 20), 0.009, { segments: 10 });
      setMaterial(r, MAT.rubber);
      addCorrugatedTube(r, [[0.9, 0.672, 0.36], [0.97, 0.655, 0.37], [1.03, 0.63, 0.41], [1.08, 0.6, 0.46]], { count: 16, segments: 10, base: 0.011, amp: 0.003, flatEnds: 1 });
      return makePart({ id: "bay_bateria_borne", label: "Borne positivo de la batería (ilustrativo)", cacheKey: "bay_bateria_borne", builder: r, color: C.red, pickId: null, metallic: 0.15, roughness: 0.5, surface: S.painted});
    }

    // Caja de fusibles y relés (DERECHA, por delante de la torreta derecha): caja grande negro mate
    // con tapa redondeada, etiqueta genérica sin texto y soporte al piso.
    function buildFuseBox() {
      const b = createBuilder();
      setMaterial(b, MAT.plastic);
      addChamferBox(b, [1.24, 0.57, 0.6], [0.2, 0.15, 0.15], 0.02);
      // Tapa con faldón perimetral y placa genérica (sin texto ni marca).
      addChamferBox(b, [1.24, 0.6445, 0.6], [0.218, 0.011, 0.168], 0.005);
      addChamferBox(b, [1.24, 0.655, 0.6], [0.21, 0.03, 0.16], 0.022);
      addChamferBox(b, [1.24, 0.675, 0.6], [0.15, 0.014, 0.11], 0.008);
      setMaterial(b, MAT.plasticGray);
      addChamferBox(b, [1.24, 0.6835, 0.6], [0.1, 0.006, 0.064], 0.003);
      // Dos barras de tinta sobre la placa (etiqueta genérica, sin solaparse).
      setMaterial(b, MAT.labelInk);
      addBox(b, [1.216, 0.687, 0.6], [0.045, 0.0016, 0.004]);
      addBox(b, [1.262, 0.687, 0.6], [0.04, 0.0016, 0.004]);
      // Cuatro cierres laterales de la tapa (dos por lado) y cuatro tornillos de esquina.
      setMaterial(b, MAT.steelMid);
      for (const x of [1.185, 1.295]) {
        addChamferBox(b, [x, 0.646, 0.686], [0.028, 0.03, 0.012], 0.003);
        addChamferBox(b, [x, 0.646, 0.514], [0.028, 0.03, 0.012], 0.003);
      }
      setMaterial(b, MAT.steel);
      for (const x of [1.18, 1.3]) for (const z of [0.56, 0.64]) addBolt(b, [x, 0.682, z], "y", { radius: 0.0045, height: 0.004 });
      // Soportes al piso: dos patas, base y tornillos.
      setMaterial(b, MAT.steelDark);
      addChamferBox(b, [1.2, 0.4035, 0.6], [0.05, 0.183, 0.11], 0.01);
      addChamferBox(b, [1.295, 0.4145, 0.6], [0.044, 0.161, 0.1], 0.008);
      addChamferBox(b, [1.24, 0.323, 0.6], [0.16, 0.022, 0.13], 0.008);
      setMaterial(b, MAT.steel);
      addBolt(b, [1.19, 0.336, 0.6], "y", { radius: 0.007, height: 0.007, washerRadius: 0.011, washerHeight: 0.0025 });
      addBolt(b, [1.29, 0.336, 0.6], "y", { radius: 0.007, height: 0.007, washerRadius: 0.011, washerHeight: 0.0025 });
      // Pasamazos de goma por donde entran los mazos a la caja (sin texto).
      setMaterial(b, MAT.rubber);
      addChamferBox(b, [1.18, 0.56, 0.522], [0.045, 0.045, 0.016], 0.005);
      addChamferBox(b, [1.245, 0.494, 0.585], [0.036, 0.014, 0.03], 0.005);
      addChamferBox(b, [1.137, 0.53, 0.6], [0.012, 0.04, 0.04], 0.004);
      return makePart({ id: "bay_caja_fusibles", label: "Caja de fusibles y relés (ilustrativa)", cacheKey: "bay_caja_fusibles", builder: b, color: C.plastic, pickId: null, metallic: 0.04, roughness: 0.68, surface: S.plastic});
    }

    // Torretas de suspensión (JUNTO AL CORTAFUEGOS, integradas en la chapa): copa estampada, tapa
    // negra central, 3 espárragos con tuerca y refuerzos hacia la pared.
    function buildStrutTowers() {
      const b = createBuilder();
      for (const side of [-1, 1]) {
        const tx = 0.98;
        const tz = side * 0.625;
        setMaterial(b, MAT.bayWall);
        addRevolve(b, {
          center: [tx, 0.31, tz], axis: "y", segments: 40,
          profile: [
            [0, 0], [0.098, 0], [0.098, 0.022], [0.09, 0.09], [0.078, 0.2], [0.07, 0.3], [0.068, 0.355],
            [0.078, 0.378], [0.086, 0.388], [0.086, 0.396], [0.072, 0.404], [0.05, 0.404], [0.05, 0.39], [0, 0.39],
          ],
        });
        // Cordón perimetral de la base (estampado) y dos nervios verticales en la cara delantera de
        // la copa, por delante de los soportes del motor (sin invadirlos).
        setMaterial(b, MAT.bayWall);
        addWasher(b, [tx, 0.3225, tz], "y", 0.094, 0.1, 0.007, { segments: 32, bevel: 0.002 });
        for (const dz of [-0.025, 0.025]) addChamferBox(b, [tx + 0.086, 0.405, tz + dz], [0.016, 0.075, 0.02], 0.004);
        // Tapa/vástago negro central.
        setMaterial(b, MAT.rubber);
        addRevolve(b, { center: [tx, 0.7, tz], axis: "y", segments: 30, profile: [[0, 0], [0.05, 0], [0.054, 0.006], [0.054, 0.02], [0.046, 0.026], [0.028, 0.028], [0, 0.028]] });
        // Tres espárragos con tuerca.
        setMaterial(b, MAT.steel);
        for (const a of [Math.PI / 2, Math.PI * 7 / 6, Math.PI * 11 / 6]) {
          addBolt(b, [tx + Math.cos(a) * 0.062, 0.714, tz + Math.sin(a) * 0.062], "y", { radius: 0.0085, height: 0.01, washerRadius: 0.013, washerHeight: 0.003, stud: 0.013, pitch: 0.004, studSegments: 14 });
        }
        // Refuerzos de la copa hacia la pared y hacia el cortafuegos.
        setMaterial(b, MAT.steelDark);
        addChamferBox(b, [tx, 0.52, side * 0.705], [0.05, 0.1, 0.04], 0.008);
        addChamferBox(b, [tx - 0.085, 0.52, side * 0.625], [0.03, 0.1, 0.06], 0.008);
      }
      return makePart({ id: "bay_torretas", label: "Torretas de suspensión (ilustrativas)", cacheKey: "bay_torretas", builder: b, color: C.aluDark, pickId: null, metallic: 0.35, roughness: 0.55, surface: S.painted});
    }

    // Depósito y cuello de refrigerante (DELANTEROS DERECHOS): cuello metálico con tapón amarillo,
    // vaso blanco translúcido redondeado, marcas de nivel y soportes al piso (no flota).
    function buildCoolantReservoir() {
      const b = createBuilder();
      const nx = 1.58;
      const nz = 0.5;
      setMaterial(b, MAT.steelDark);
      addChamferBox(b, [nx, 0.406, nz], [0.05, 0.188, 0.05], 0.008);
      addChamferBox(b, [nx, 0.321, nz], [0.09, 0.018, 0.09], 0.006);
      setMaterial(b, MAT.alu);
      addRevolve(b, {
        center: [nx, 0.5, nz], axis: "y", segments: 32,
        profile: [[0, 0], [0.032, 0], [0.032, 0.018], [0.025, 0.026], [0.025, 0.2], [0.03, 0.21], [0.032, 0.214], [0, 0.214]],
      });
      // Tapón grande amarillo estriado (doce estrías verticales) con falda y cúpula.
      setMaterial(b, MAT.yellow);
      addRevolve(b, {
        center: [nx, 0.712, nz], axis: "y", segments: 48,
        profile: [[0, 0], [0.034, 0], [0.037, 0.004], [0.037, 0.022], [0.034, 0.03], [0.027, 0.036], [0.018, 0.041], [0.012, 0.044], [0.012, 0.038], [0, 0.038]],
        radial: (theta, i) => (i >= 2 && i <= 5 ? 1 + 0.05 * Math.cos(theta * 12) : 1),
      });
      // Vaso translúcido redondeado (loft de sección redondeada) con tapa y tres marcas de nivel.
      setMaterial(b, MAT.reservoir);
      const cx = 1.555;
      const cz = 0.405;
      addLoft(b, [
        roundedRectPoints(cx, cz, 0.535, 0.036, 0.04, 0.018, 3),
        roundedRectPoints(cx, cz, 0.548, 0.048, 0.052, 0.024, 3),
        roundedRectPoints(cx, cz, 0.585, 0.05, 0.054, 0.025, 3),
        roundedRectPoints(cx, cz, 0.625, 0.05, 0.054, 0.025, 3),
        roundedRectPoints(cx, cz, 0.658, 0.044, 0.048, 0.022, 3),
        roundedRectPoints(cx, cz, 0.668, 0.034, 0.038, 0.018, 3),
      ], { capStart: true, capEnd: true });
      addChamferBox(b, [cx, 0.667, cz], [0.075, 0.01, 0.08], 0.01);
      setMaterial(b, MAT.labelInk);
      for (const [y, w] of [[0.59, 0.05], [0.605, 0.028], [0.62, 0.05]]) addBox(b, [1.6065, y, cz], [0.003, 0.005, w]);
      // Tapón pequeño amarillo estriado del vaso y niple de retorno (sin texto).
      setMaterial(b, MAT.yellow);
      addRevolve(b, {
        center: [cx, 0.672, cz], axis: "y", segments: 48,
        profile: [[0, 0], [0.024, 0], [0.027, 0.004], [0.027, 0.016], [0.022, 0.022], [0.01, 0.025], [0, 0.026]],
        radial: (theta, i) => (i >= 2 && i <= 4 ? 1 + 0.05 * Math.cos(theta * 12) : 1),
      });
      setMaterial(b, MAT.plastic);
      addRevolve(b, {
        center: [cx, 0.672, 0.442], axis: "y", segments: 12,
        profile: [[0, 0], [0.008, 0], [0.009, 0.003], [0.009, 0.012], [0.007, 0.016], [0, 0.016]],
      });
      setMaterial(b, MAT.steelDark);
      addChamferBox(b, [1.555, 0.4265, 0.405], [0.06, 0.227, 0.075], 0.01);
      addChamferBox(b, [1.555, 0.322, 0.405], [0.1, 0.02, 0.1], 0.006);
      setMaterial(b, MAT.steel);
      addBolt(b, [1.615, 0.332, nz], "y", { radius: 0.007, height: 0.007, washerRadius: 0.011, washerHeight: 0.0025 });
      addBolt(b, [1.6, 0.332, 0.445], "y", { radius: 0.007, height: 0.007, washerRadius: 0.011, washerHeight: 0.0025 });
      return makePart({ id: "bay_deposito", label: "Depósito y cuello de refrigerante (ilustrativo)", cacheKey: "bay_deposito", builder: b, color: C.reservoir, pickId: null, metallic: 0.05, roughness: 0.35, surface: S.painted});
    }

    // Manguitos del radiador (goma negra): superior al termostato, inferior a la bomba de agua y
    // retorno del depósito de refrigerante. Recorridos ajustados a la cuña del hueco.
    function buildRadiatorHoses() {
      const b = createBuilder();
      // Radios con leve ensanchamiento en los extremos (labio de encaje en el manguito), sin
      // cambiar el recorrido ni el diámetro nominal.
      const radiiFor = (count, base, flare) => {
        const out = [];
        for (let i = 0; i < count; i++) {
          const t = count === 1 ? 0 : i / (count - 1);
          const end = Math.min(t, 1 - t);
          const s = Math.max(0, 1 - end / 0.12);
          out.push(base + flare * s * s * (3 - 2 * s));
        }
        return out;
      };
      setMaterial(b, MAT.hose);
      // Manguito superior (termostato) y manguito inferior (bomba de agua): curvas suaves con
      // 20 segmentos de sección y extremos ligeramente abocinados.
      const upper = smoothPath([
        [1.69, 0.64, 0.375],
        [1.69, 0.635, 0.24],
        [1.675, 0.63, 0.16],
        [1.63, 0.585, 0.115],
        [1.56, 0.51, 0.08],
        [1.5, 0.495, 0.06],
        [1.445, 0.49, 0.05],
      ], 24);
      addTube(b, upper, 0.028, { segments: 20, radii: radiiFor(upper.length, 0.028, 0.002) });
      const lower = smoothPath([
        [1.685, 0.4, -0.41],
        [1.63, 0.395, -0.4],
        [1.57, 0.385, -0.38],
        [1.5, 0.375, -0.35],
        [1.45, 0.36, -0.3],
        [1.43, 0.35, -0.29],
      ], 22);
      addTube(b, lower, 0.026, { segments: 20, radii: radiiFor(lower.length, 0.026, 0.0015) });
      // Retorno del depósito de refrigerante y respiradero del cuello.
      const ret = smoothPath([[1.56, 0.655, 0.43], [1.6, 0.665, 0.45], [1.64, 0.64, 0.44], [1.675, 0.6, 0.42]], 14);
      addTube(b, ret, 0.008, { segments: 10, radii: radiiFor(ret.length, 0.008, 0.0006) });
      const breather = smoothPath([[1.555, 0.672, 0.44], [1.566, 0.702, 0.47], [1.578, 0.712, 0.488]], 10);
      addTube(b, breather, 0.007, { segments: 10, radii: radiiFor(breather.length, 0.007, 0.0005) });
      // Manguera de vacío del servofreno: arco desde la torreta izquierda hasta el colector (foto).
      const vac = smoothPath([[0.975, 0.735, -0.595], [1.0, 0.786, -0.5], [1.05, 0.796, -0.38], [1.1, 0.788, -0.28], [1.13, 0.77, -0.195]], 22);
      addTube(b, vac, 0.011, { segments: 14, radii: radiiFor(vac.length, 0.011, 0.0008) });
      // Manguera de refrigerante del cuello al motor, bordeando el alternador por su cara delantera (foto).
      const cool = smoothPath([[1.585, 0.70, 0.48], [1.615, 0.69, 0.41], [1.625, 0.675, 0.33], [1.6, 0.648, 0.25], [1.54, 0.605, 0.17], [1.47, 0.57, 0.1]], 22);
      addTube(b, cool, 0.013, { segments: 14, radii: radiiFor(cool.length, 0.013, 0.001) });
      return makePart({ id: "bay_mangueras", label: "Manguitos del radiador (ilustrativos)", cacheKey: "bay_mangueras", builder: b, color: C.hose, pickId: null, roughness: 0.78, metallic: 0, surface: S.rubber});
    }

    // Abrazaderas de manguito tipo resorte y de conducto (banda, orejas y tornillo de apriete).
    function buildHoseClamps() {
      const b = createBuilder();
      // Perfil del tornillo sinfín (vástago, cabeza y punta) a escala k según el diámetro del manguito.
      const screwProfile = (k) => [
        [0, 0], [0.0042 * k, 0], [0.0042 * k, 0.018 * k], [0.0062 * k, 0.020 * k],
        [0.0062 * k, 0.032 * k], [0.0048 * k, 0.036 * k], [0, 0.04 * k],
      ];
      const clampX = (center, radius) => {
        const k = radius > 0.04 ? 1.3 : 1;
        const hy = center[1] + radius + 0.012;
        setMaterial(b, MAT.zinc);
        addWasher(b, center, "x", radius, radius + 0.0065, 0.013, { segments: 30, bevel: 0.002 });
        addChamferBox(b, [center[0], center[1] + radius + 0.008, center[2] + 0.007], [0.013, 0.016, 0.006], 0.002);
        addChamferBox(b, [center[0], center[1] + radius + 0.008, center[2] - 0.007], [0.013, 0.016, 0.006], 0.002);
        // Carcasa del tornillo sinfín y tornillo tangencial (eje z) con ranura en la cabeza.
        setMaterial(b, MAT.steelMid);
        addChamferBox(b, [center[0], hy, center[2]], [0.018, 0.014, 0.036], 0.004);
        setMaterial(b, MAT.steel);
        addRevolve(b, { center: [center[0], hy, center[2] - 0.02 * k], axis: "z", segments: 10, profile: screwProfile(k) });
        setMaterial(b, MAT.hole);
        addBox(b, [center[0], hy, center[2] + 0.02 * k + 0.0006], [0.0018 * k, 0.007 * k, 0.0012]);
      };
      const clampZ = (center, radius) => {
        const k = radius > 0.04 ? 1.3 : 1;
        const hy = center[1] + radius + 0.012;
        setMaterial(b, MAT.zinc);
        addWasher(b, center, "z", radius, radius + 0.0065, 0.013, { segments: 30, bevel: 0.002 });
        addChamferBox(b, [center[0] + 0.007, center[1] + radius + 0.008, center[2]], [0.006, 0.016, 0.013], 0.002);
        addChamferBox(b, [center[0] - 0.007, center[1] + radius + 0.008, center[2]], [0.006, 0.016, 0.013], 0.002);
        setMaterial(b, MAT.steelMid);
        addChamferBox(b, [center[0], hy, center[2]], [0.036, 0.014, 0.018], 0.004);
        setMaterial(b, MAT.steel);
        addRevolve(b, { center: [center[0] - 0.02 * k, hy, center[2]], axis: "x", segments: 10, profile: screwProfile(k) });
        setMaterial(b, MAT.hole);
        addBox(b, [center[0] + 0.02 * k + 0.0006, hy, center[2]], [0.0012, 0.007 * k, 0.0018 * k]);
      };
      clampZ([1.677, 0.63, 0.18], 0.031);
      clampX([1.463, 0.498, 0.068], 0.031);
      clampX([1.632, 0.395, -0.4], 0.029);
      clampX([1.457, 0.36, -0.3], 0.029);
      clampX([1.392, 0.701, -0.006], 0.056);
      clampZ([1.482, 0.577, -0.3], 0.056);
      clampX([1.642, 0.638, 0.44], 0.011);
      clampX([1.572, 0.707, 0.479], 0.01);
      return makePart({ id: "bay_abrazaderas", label: "Abrazaderas de manguito (ilustrativas)", cacheKey: "bay_abrazaderas", builder: b, color: C.steelDark, pickId: null, metallic: 0.6, roughness: 0.4, surface: S.brushed});
    }

    // Alternador plateado a la DERECHA (+Z), delante, con su polea en el plano de la correa (la
    // polea la pinta bay_motor_poleas) y soportes al bloque; compresor auxiliar bajo la culata izquierda.
    function buildAlternator() {
      const b = createBuilder();
      setMaterial(b, MAT.aluLight);
      addRevolve(b, {
        center: [1.575, 0.585, 0.3], axis: "x", segments: 40,
        profile: [[0, -0.075], [0.05, -0.075], [0.06, -0.066], [0.066, -0.045], [0.07, 0.02], [0.06, 0.055], [0.04, 0.07], [0.02, 0.076], [0, 0.078]],
        radial: (theta, i) => (i >= 2 && i <= 4 ? 1 + 0.05 * (Math.sin(theta * 14) > 0.35 ? 1 : 0) : 1),
      });
      setMaterial(b, MAT.plastic);
      addRevolve(b, { center: [1.5, 0.585, 0.3], axis: "x", segments: 28, profile: [[0, 0], [0.058, 0], [0.062, 0.006], [0.062, 0.02], [0.05, 0.026], [0, 0.026]] });
      setMaterial(b, MAT.alu);
      for (let i = 0; i < 6; i++) addChamferBox(b, [1.555, 0.585 + Math.cos(i * 1.047) * 0.066, 0.3 + Math.sin(i * 1.047) * 0.066], [0.03, 0.012, 0.02], 0.003);
      // Segunda fila de aletas radiales girada 30° (se omite la que cae bajo el manguito de
      // refrigerante para no tocarlo).
      for (let i = 0; i < 6; i++) {
        if (i === 5) continue;
        const a = i * 1.047 + 0.5236;
        addChamferBox(b, [1.6, 0.585 + Math.cos(a) * 0.066, 0.3 + Math.sin(a) * 0.066], [0.03, 0.012, 0.02], 0.003);
      }
      // Faja perimetral y tapa trasera con cuatro ranuras oscuras de ventilación (x ≤ 1,650, sin
      // tocar el soporte superior del radiador en x ≥ 1,650).
      setMaterial(b, MAT.aluDark);
      addWasher(b, [1.618, 0.585, 0.3], "x", 0.056, 0.066, 0.008, { segments: 32, bevel: 0.002 });
      setMaterial(b, MAT.aluLight);
      addRevolve(b, {
        center: [1.641, 0.585, 0.3], axis: "x", segments: 32,
        profile: [[0, 0], [0.062, 0], [0.069, 0.004], [0.069, 0.008], [0.06, 0.008], [0, 0.008]],
      });
      setMaterial(b, MAT.hole);
      addBox(b, [1.649, 0.625, 0.3], [0.0012, 0.028, 0.008]);
      addBox(b, [1.649, 0.545, 0.3], [0.0012, 0.028, 0.008]);
      addBox(b, [1.649, 0.585, 0.34], [0.0012, 0.008, 0.028]);
      addBox(b, [1.649, 0.585, 0.26], [0.0012, 0.008, 0.028]);
      // Conector eléctrico con dos cavidades y lengüeta de anclaje (sin texto).
      setMaterial(b, MAT.plastic);
      addChamferBox(b, [1.535, 0.654, 0.262], [0.034, 0.026, 0.028], 0.006);
      addChamferBox(b, [1.535, 0.671, 0.274], [0.016, 0.008, 0.012], 0.003);
      setMaterial(b, MAT.hole);
      addBox(b, [1.5275, 0.6674, 0.262], [0.006, 0.002, 0.008]);
      addBox(b, [1.5425, 0.6674, 0.262], [0.006, 0.002, 0.008]);
      setMaterial(b, MAT.steelMid);
      addRevolve(b, { center: [PULLEY_X, 0.585, 0.3], axis: "x", segments: 22, profile: [[0, 0], [0.022, 0], [0.022, 0.03], [0, 0.03]] });
      setMaterial(b, MAT.steelDark);
      addChamferBox(b, [1.52, 0.52, 0.44], [0.06, 0.05, 0.16], 0.012);
      addChamferBox(b, [1.52, 0.54, 0.36], [0.05, 0.04, 0.08], 0.01);
      addChamferBox(b, [1.47, 0.56, 0.42], [0.1, 0.04, 0.07], 0.01);
      setMaterial(b, MAT.steel);
      addBolt(b, [1.52, 0.548, 0.42], "y", { radius: 0.007, height: 0.007, washerRadius: 0.011, washerHeight: 0.0025 });
      addBolt(b, [1.52, 0.548, 0.49], "y", { radius: 0.007, height: 0.007, washerRadius: 0.011, washerHeight: 0.0025 });
      // Compresor auxiliar bajo la culata izquierda.
      setMaterial(b, MAT.aluDark);
      addRevolve(b, { center: [1.32, 0.43, -0.46], axis: "x", segments: 32, profile: [[0, -0.07], [0.05, -0.07], [0.062, -0.05], [0.062, 0.04], [0.05, 0.06], [0.03, 0.07], [0, 0.072]] });
      setMaterial(b, MAT.steelDark);
      addChamferBox(b, [1.2, 0.44, -0.42], [0.16, 0.04, 0.08], 0.01);
      return makePart({ id: "bay_motor_accesorios", label: "Alternador y accesorios del motor (ilustrativos)", cacheKey: "bay_motor_accesorios", builder: b, color: C.alu, pickId: "motor", metallic: 0.55, roughness: 0.42, surface: S.castAlu});
    }

    // --- piezas de vano añadidas en el rework GT-151 (presentación) --------------------------------

    // Tapa redonda negra del filtro de aceite (bancada izquierda, junto al tapón de llenado): cuerpo
    // de aluminio y tapa de plástico negro estriada, sin texto ni marca.
    function buildFilterCap() {
      const b = createBuilder();
      const cx = 1.265;
      const cz = -0.285;
      setMaterial(b, MAT.aluDark);
      addRevolve(b, { center: [cx, 0.6, cz], axis: "y", segments: 32, profile: [[0, -0.006], [0.062, -0.006], [0.062, 0.048], [0.058, 0.06], [0.052, 0.066], [0, 0.066]] });
      setMaterial(b, MAT.cover);
      addRevolve(b, {
        center: [cx, 0.664, cz], axis: "y", segments: 40,
        profile: [[0, 0], [0.052, 0], [0.055, 0.005], [0.055, 0.03], [0.05, 0.04], [0.042, 0.048], [0.03, 0.052], [0.016, 0.054], [0.014, 0.06], [0, 0.06]],
        radial: (theta, i) => (i >= 2 && i <= 4 ? 1 + 0.05 * Math.cos(theta * 18) : 1),
      });
      return makePart({ id: "bay_filtro_tapa", label: "Tapa del filtro de aceite (ilustrativa)", cacheKey: "bay_filtro_tapa", builder: b, color: C.cover, pickId: null, metallic: 0.2, roughness: 0.5, surface: S.plastic });
    }

    // Barra de torretas: tubo negro entre ambas torretas, curvado hacia el cortafuegos por detrás del
    // colector, con abrazaderas y tornillos en cada torreta.
    function buildStrutBar() {
      const b = createBuilder();
      setMaterial(b, MAT.cover);
      const bar = smoothPath([
        [0.98, 0.75, 0.625], [0.9, 0.768, 0.55], [0.82, 0.786, 0.38], [0.776, 0.798, 0.16],
        [0.762, 0.802, 0], [0.776, 0.798, -0.16], [0.82, 0.786, -0.38], [0.9, 0.768, -0.55], [0.98, 0.75, -0.625],
      ], 44);
      addTube(b, bar, 0.0145, { segments: 16 });
      for (const side of [-1, 1]) {
        setMaterial(b, MAT.steelDark);
        addChamferBox(b, [0.98, 0.75, side * 0.625], [0.06, 0.034, 0.06], 0.008);
        setMaterial(b, MAT.steel);
        for (const dx of [-0.022, 0, 0.022]) {
          addBolt(b, [0.98 + dx, 0.768, side * 0.625], "y", { radius: 0.0065, height: 0.008, washerRadius: 0.0105, washerHeight: 0.003 });
        }
      }
      // Abrazadera central unida al panel del cowl (dos tornillos), como en la foto de la unidad.
      setMaterial(b, MAT.steelDark);
      addChamferBox(b, [0.722, 0.804, 0], [0.085, 0.02, 0.12], 0.006);
      addChamferBox(b, [0.762, 0.804, 0], [0.03, 0.03, 0.07], 0.006);
      setMaterial(b, MAT.steel);
      for (const dz of [-0.038, 0.038]) addBolt(b, [0.705, 0.818, dz], "y", { radius: 0.006, height: 0.007, washerRadius: 0.01, washerHeight: 0.0025 });
      // GT-167: puente central con dos tornillos, silletas bajo el tubo y cuatro collares abrazadera
      // en el tramo curvo (x >= 0,744: libres del panel del cowl, que termina en x = 0,725).
      setMaterial(b, MAT.steelDark);
      for (const side of [-1, 1]) addChamferBox(b, [0.762, 0.811, side * 0.028], [0.036, 0.012, 0.01], 0.002);
      setMaterial(b, MAT.steelMid);
      addChamferBox(b, [0.766, 0.8225, 0], [0.042, 0.009, 0.06], 0.002);
      setMaterial(b, MAT.zinc);
      for (const dz of [-0.018, 0.018]) addBolt(b, [0.766, 0.827, dz], "y", { radius: 0.005, height: 0.004 });
      for (const [z, cx, cy] of [[0.16, 0.7778, 0.798], [0.3, 0.804, 0.7904], [-0.16, 0.7778, 0.798], [-0.3, 0.804, 0.7904]]) {
        addWasher(b, [cx, cy, z - 0.013], "z", 0.0165, 0.0225, 0.026, { segments: 20, bevel: 0.002 });
      }
      return makePart({ id: "bay_barra_torretas", label: "Barra de torretas (ilustrativa)", cacheKey: "bay_barra_torretas", builder: b, color: C.cover, pickId: null, metallic: 0.25, roughness: 0.5, surface: S.painted });
    }

    // Depósito de líquido de frenos (esquina TRASERA IZQUIERDA, junto al cortafuegos y a la torreta
    // izquierda): vaso blanco/translúcido con tapón amarillo, marcas de nivel, soporte y manguera.
    function buildBrakeReservoir() {
      const b = createBuilder();
      setMaterial(b, MAT.reservoir);
      addChamferBox(b, [0.8, 0.64, -0.425], [0.1, 0.1, 0.075], 0.02);
      addChamferBox(b, [0.8, 0.585, -0.425], [0.085, 0.032, 0.06], 0.012);
      addRevolve(b, { center: [0.8, 0.69, -0.425], axis: "y", segments: 28, profile: [[0, 0], [0.028, 0], [0.03, 0.004], [0.03, 0.016], [0, 0.016]] });
      setMaterial(b, MAT.yellow);
      addRevolve(b, {
        center: [0.8, 0.705, -0.425], axis: "y", segments: 32,
        profile: [[0, 0], [0.034, 0], [0.037, 0.005], [0.037, 0.024], [0.032, 0.032], [0.022, 0.038], [0.01, 0.041], [0, 0.042]],
        radial: (theta, i) => (i >= 2 && i <= 4 ? 1 + 0.05 * Math.cos(theta * 16) : 1),
      });
      setMaterial(b, MAT.bottleLabel);
      for (const y of [0.628, 0.656]) addChamferBox(b, [0.8505, y, -0.425], [0.003, 0.005, 0.04], 0.001);
      setMaterial(b, MAT.steelDark);
      addChamferBox(b, [0.747, 0.47, -0.425], [0.012, 0.31, 0.07], 0.004);
      addChamferBox(b, [0.78, 0.323, -0.44], [0.08, 0.022, 0.07], 0.006);
      setMaterial(b, MAT.hose);
      addTube(b, [[0.8, 0.572, -0.425], [0.82, 0.53, -0.385], [0.86, 0.48, -0.325], [0.92, 0.46, -0.285]], 0.008, { segments: 12 });
      setMaterial(b, MAT.steel);
      addBolt(b, [0.79, 0.336, -0.44], "y", { radius: 0.006, height: 0.006, washerRadius: 0.009, washerHeight: 0.002 });
      // GT-167: cordón ecuatorial, nervios verticales, collarín bajo el tapón, placa de escala con
      // tercera marca y marcas de tinta, boquilla inferior con abrazadera, correa y banda del tapón y
      // cartela de soporte (geometría de presentación, sin textos ni datos técnicos).
      setMaterial(b, MAT.reservoir);
      addChamferBox(b, [0.8, 0.64, -0.425], [0.106, 0.012, 0.081], 0.004);
      for (const x of [0.782, 0.818]) addChamferBox(b, [x, 0.64, -0.4645], [0.012, 0.068, 0.006], 0.002);
      addChamferBox(b, [0.8, 0.694, -0.425], [0.066, 0.01, 0.066], 0.004);
      setMaterial(b, MAT.bottleLabel);
      addChamferBox(b, [0.8502, 0.6375, -0.425], [0.0026, 0.088, 0.062], 0.001);
      addChamferBox(b, [0.8505, 0.612, -0.425], [0.003, 0.005, 0.04], 0.001);
      setMaterial(b, MAT.labelInk);
      for (const y of [0.612, 0.628, 0.656]) {
        for (const z of [-0.444, -0.425, -0.406]) addBox(b, [0.8519, y, z], [0.0014, 0.01, 0.0035]);
      }
      setMaterial(b, MAT.reservoir);
      addRevolve(b, { center: [0.8, 0.548, -0.425], axis: "y", segments: 20, profile: [[0, 0], [0.011, 0], [0.011, 0.016], [0.008, 0.022], [0, 0.022]] });
      setMaterial(b, MAT.zinc);
      addTorus(b, [0.81, 0.554, -0.407], "y", 0.0105, 0.0022, { segments: 16, tubeSegments: 6 });
      setMaterial(b, MAT.plastic);
      addTube(b, smoothPath([[0.835, 0.726, -0.425], [0.846, 0.712, -0.425], [0.842, 0.697, -0.425], [0.83, 0.695, -0.425]], 10), 0.0028, { segments: 8 });
      setMaterial(b, MAT.plasticGray);
      addWasher(b, [0.8, 0.739, -0.425], "y", 0.021, 0.028, 0.006, { segments: 24, bevel: 0.001 });
      setMaterial(b, MAT.steelDark);
      addChamferBox(b, [0.755, 0.565, -0.425], [0.02, 0.036, 0.04], 0.004);
      return makePart({ id: "bay_deposito_frenos", label: "Depósito de líquido de frenos (ilustrativo)", cacheKey: "bay_deposito_frenos", builder: b, color: C.reservoir, pickId: null, metallic: 0.05, roughness: 0.35, surface: S.painted });
    }

    // Mazos eléctricos con forro corrugado (presentación): caja de fusibles → frente del motor y
    // bajada de la caja hacia el larguero derecho.
    function buildEngineLoom() {
      const b = createBuilder();
      setMaterial(b, MAT.rubber);
      addCorrugatedTube(b, [
        [1.24, 0.5, 0.555], [1.265, 0.47, 0.5], [1.3, 0.45, 0.42], [1.355, 0.47, 0.33], [1.4, 0.54, 0.22], [1.42, 0.57, 0.17],
      ], { count: 30, segments: 12, base: 0.012, amp: 0.003, flatEnds: 2 });
      addCorrugatedTube(b, [
        [1.15, 0.53, 0.6], [1.12, 0.5, 0.64], [1.1, 0.47, 0.68], [1.09, 0.44, 0.7],
      ], { count: 18, segments: 10, base: 0.011, amp: 0.003, flatEnds: 2 });
      return makePart({ id: "bay_mazos", label: "Mazos eléctricos con forro corrugado (ilustrativos)", cacheKey: "bay_mazos", builder: b, color: C.hose, pickId: null, metallic: 0.02, roughness: 0.8, surface: S.rubber });
    }

    // Soporte frontal superior (travesaño del morro) con agujeros de aligeramiento, tuercas, cierre
    // del capó y topes de goma: deja el radiador más oculto tras la chapa frontal.
    function buildFrontSupport() {
      const b = createBuilder();
      setMaterial(b, MAT.bayWall);
      addChamferBox(b, [1.8, 0.625, 0], [0.05, 0.05, 0.74], 0.01);
      setMaterial(b, MAT.hole);
      for (const z of [-0.28, -0.17, -0.06, 0.06, 0.17, 0.28]) addChamferBox(b, [1.8, 0.651, z], [0.027, 0.004, 0.04], 0.0015);
      setMaterial(b, MAT.steelDark);
      addChamferBox(b, [1.8, 0.652, 0], [0.06, 0.012, 0.065], 0.004);
      addChamferBox(b, [1.82, 0.638, 0], [0.012, 0.026, 0.03], 0.003);
      setMaterial(b, MAT.rubber);
      for (const z of [-0.25, 0.25]) addRevolve(b, { center: [1.805, 0.65, z], axis: "y", segments: 16, profile: [[0, 0], [0.016, 0], [0.016, 0.012], [0.012, 0.016], [0, 0.016]] });
      setMaterial(b, MAT.steel);
      for (const z of [-0.33, 0.33]) addBolt(b, [1.8, 0.65, z], "y", { radius: 0.008, height: 0.006, washerRadius: 0.012, washerHeight: 0.0025 });
      // GT-167: canal inferior bajo el travesaño, postes con cartelas, agujeros oscuros y tornillería
      // (franja y 0,581..0,649: libre de juntas y de la pestaña del vano, que empiezan en y = 0,65;
      // la caja de la pieza se mantiene en la banda del morro que fija bay.test).
      setMaterial(b, MAT.bayWall);
      addChamferBox(b, [1.8, 0.596, 0], [0.032, 0.03, 0.7], 0.004);
      for (const side of [-1, 1]) {
        addChamferBox(b, [1.8, 0.602, side * 0.335], [0.032, 0.042, 0.04], 0.004);
        addBeam(b, [1.8, 0.611, side * 0.285], [1.8, 0.632, side * 0.335], 0.026, 0.01, { up: [1, 0, 0] });
      }
      setMaterial(b, MAT.hole);
      for (const z of [-0.27, -0.18, -0.09, 0, 0.09, 0.18, 0.27]) addBox(b, [1.8165, 0.596, z], [0.002, 0.012, 0.055]);
      setMaterial(b, MAT.steel);
      for (const z of [-0.2, 0.2]) addBolt(b, [1.816, 0.596, z], "x", { radius: 0.006, height: 0.005, washerRadius: 0.009, washerHeight: 0.002 });
      for (const side of [-1, 1]) addBolt(b, [1.816, 0.602, side * 0.335], "x", { radius: 0.006, height: 0.005, washerRadius: 0.009, washerHeight: 0.002 });
      return makePart({ id: "bay_soporte_frontal", label: "Soporte frontal y cierre del capó (ilustrativo)", cacheKey: "bay_soporte_frontal", builder: b, color: C.bayWall, pickId: null, metallic: 0.25, roughness: 0.55, surface: S.painted, hideBelowGround: true });
    }

    // --- piezas de lubricación -----------------------------------------------------------------

    function buildFillerNeck(state) {
      const b = createBuilder();
      const x = FILLER.x;
      const z = FILLER.z;
      // Brida y cuello roscado sobre la tapa de balancines IZQUIERDA (−Z), en el frente del motor,
      // junto a la tapa redonda negra del filtro (foto de la unidad; presentación aproximada).
      setMaterial(b, MAT.aluDark);
      addWasher(b, [x, 0.668, z], "y", 0.03, 0.056, 0.012, { segments: 36, bevel: 0.004 });
      setMaterial(b, MAT.steel);
      for (const dz of [-0.045, 0.045]) {
        addBolt(b, [x, 0.68, z + dz], "y", { radius: 0.006, height: 0.006, washerRadius: 0.009, washerHeight: 0.0025 });
      }
      if (state.capRemoved) {
        // Boca abierta: cuello con labio, rosca interior y fondo oscuro.
        setMaterial(b, MAT.aluDark);
        addRevolve(b, {
          center: [x, 0.68, z], axis: "y", segments: 36,
          profile: [
            [0.028, 0], [0.042, 0], [0.045, 0.005], [0.045, 0.032], [0.041, 0.038], [0.037, 0.036],
            [0.036, 0.03], [0.032, 0.03], [0.03, 0.022], [0.028, 0.022], [0.028, 0.004],
          ],
        });
        setMaterial(b, MAT.hole);
        addRevolve(b, { center: [x, 0.684, z], axis: "y", segments: 24, profile: [[0, 0], [0.0275, 0], [0.0275, 0.002], [0, 0.002]] });
      } else {
        setMaterial(b, MAT.aluDark);
        addRevolve(b, { center: [x, 0.68, z], axis: "y", segments: 36, profile: [[0.028, 0], [0.042, 0], [0.044, 0.004], [0.044, 0.026], [0.038, 0.03], [0.028, 0.03], [0, 0.03]] });
        // Tapa amarilla de llenado: falda estriada, plato, aletas de agarre en cruz y cubo central.
        setMaterial(b, MAT.yellow);
        addRevolve(b, {
          center: [x, 0.705, z], axis: "y", segments: 48,
          profile: [
            [0, 0], [0.05, 0], [0.053, 0.005], [0.053, 0.026], [0.05, 0.032], [0.046, 0.04],
            [0.04, 0.046], [0.034, 0.05], [0, 0.05],
          ],
          radial: (theta, i) => (i >= 2 && i <= 4 ? 1 + 0.045 * Math.cos(theta * 24) : 1),
        });
        // Aleta de agarre en cruz (dos nervios con chaflán) y cubo central.
        addChamferBox(b, [x, 0.756, z], [0.094, 0.012, 0.02], 0.005);
        addChamferBox(b, [x, 0.756, z], [0.02, 0.012, 0.094], 0.005);
        addRevolve(b, { center: [x, 0.752, z], axis: "y", segments: 24, profile: [[0, 0], [0.015, 0], [0.017, 0.004], [0.017, 0.01], [0.013, 0.013], [0, 0.013]] });
        // Junta tórica de la tapa y lengüeta de sujeción (sin textos ni cifras).
        setMaterial(b, MAT.rubber);
        addTorus(b, [x, 0.706, z], "y", 0.041, 0.0035, { segments: 36, tubeSegments: 8 });
        setMaterial(b, MAT.plasticGray);
        addTube(b, [[x + 0.05, 0.716, z], [x + 0.062, 0.7, z + 0.012], [x + 0.056, 0.681, z + 0.028], [x + 0.046, 0.674, z + 0.036]], 0.0032, { segments: 8 });
      }
      return makePart({
        id: "bay_tapa_llenado",
        label: state.capRemoved ? "Boca de llenado (tapa extraída)" : "Tapa de llenado de aceite",
        cacheKey: "bay_tapa_llenado:" + (state.capRemoved ? "open" : "closed"),
        builder: b,
        color: state.capRemoved ? C.aluDark : C.yellow,
        pickId: "tapa_llenado",
        active: state.activePart === "tapa_llenado",
        metallic: state.capRemoved ? 0.4 : 0.12,
        roughness: 0.42,
        surface: state.capRemoved ? S.castAlu : S.painted,
        anim: state.capRemoved ? undefined : targetAnim([x, 0.74, z], [0, 1, 0], 0.1, 1.5, [0, 0.045, 0]),
      });
    }

    function buildDipstickTube() {
      const b = createBuilder();
      // Tubo guía de la varilla (acero oscuro): brida, tubo y boca reforzada en la zona DELANTERA
      // DERECHA, junto al alternador y al conducto de admisión, con orejeta de fijación al frente del
      // motor (posición aproximada de presentación; no es una cota verificada).
      setMaterial(b, MAT.steelDark);
      addRevolve(b, {
        center: [DIPSTICK.x, 0.57, DIPSTICK.z], axis: "y", segments: 32,
        profile: [
          [0, 0], [0.024, 0], [0.024, 0.008], [0.016, 0.012], [0.012, 0.016], [0.012, 0.128],
          [0.016, 0.132], [0.016, 0.142], [0.012, 0.146], [0, 0.146],
        ],
      });
      // Orejeta de fijación al frente del motor, con tornillo.
      addChamferBox(b, [DIPSTICK.x - 0.03, 0.63, DIPSTICK.z], [0.065, 0.012, 0.036], 0.004);
      setMaterial(b, MAT.steel);
      addBolt(b, [DIPSTICK.x + 0.014, 0.636, DIPSTICK.z], "y", { radius: 0.006, height: 0.006, washerRadius: 0.009, washerHeight: 0.0025 });
      return makePart({ id: "bay_varilla_tubo", label: "Tubo guía de la varilla", cacheKey: "bay_varilla_tubo", builder: b, color: C.steelDark, pickId: null, metallic: 0.45, roughness: 0.45, surface: S.brushed });
    }

    function buildDipstick(state) {
      const b = createBuilder();
      const x = DIPSTICK.x;
      const z = DIPSTICK.z;
      const lift = state.dipstickPulled ? 0.09 : 0;
      // Tirador amarillo en anilla sobre el cuello, con vástago de unión.
      setMaterial(b, MAT.yellow);
      addTorus(b, [x, 0.765 + lift, z], "z", 0.03, 0.0085, { segments: 36, tubeSegments: 14 });
      addChamferBox(b, [x, 0.742 + lift, z], [0.022, 0.04, 0.016], 0.005);
      return makePart({
        id: "bay_varilla_nivel",
        label: "Varilla de nivel de aceite",
        cacheKey: "bay_varilla_nivel:" + (state.dipstickPulled ? "pulled" : "in"),
        builder: b,
        color: C.yellow,
        pickId: "varilla_nivel",
        active: state.activePart === "varilla_nivel",
        metallic: 0.12,
        roughness: 0.42,
        surface: S.painted,
        anim: targetAnim([x, 0.73, z], [0, 1, 0], 0.25, 0.3, [0, 0.05, 0]),
      });
    }

    function buildDipstickCollar(state) {
      const b = createBuilder();
      // Cuello rojo roscado sobre el tubo (siempre presente).
      setMaterial(b, MAT.red);
      addWasher(b, [DIPSTICK.x, 0.702, DIPSTICK.z], "y", 0.013, 0.027, 0.02, { segments: 32, bevel: 0.005 });
      addRevolve(b, { center: [DIPSTICK.x, 0.722, DIPSTICK.z], axis: "y", segments: 28, profile: [[0, 0], [0.023, 0], [0.025, 0.004], [0.025, 0.012], [0.02, 0.016], [0, 0.016]] });
      return makePart({
        id: "bay_varilla_collar",
        label: "Cuello de la varilla",
        cacheKey: "bay_varilla_collar",
        builder: b,
        color: C.red,
        pickId: "varilla_nivel",
        active: state.activePart === "varilla_nivel",
        metallic: 0.2,
        roughness: 0.45,
        surface: S.painted,
        anim: targetAnim([DIPSTICK.x, 0.73, DIPSTICK.z], [0, 1, 0], 0.25, 0.3, [0, 0.05, 0]),
      });
    }

    function buildDipstickShaft(state) {
      if (!state.dipstickPulled) return null;
      const b = createBuilder();
      const x = DIPSTICK.x;
      const z = DIPSTICK.z;
      // Ástil metálico extraído: lámina plana con el extremo de lectura.
      setMaterial(b, MAT.steel);
      addChamferBox(b, [x, 0.755, z], [0.016, 0.15, 0.005], 0.0015);
      addChamferBox(b, [x, 0.684, z], [0.02, 0.03, 0.007], 0.002);
      for (const y of [0.676, 0.69]) addChamferBox(b, [x, y, z + 0.002], [0.014, 0.004, 0.004], 0.001);
      return makePart({
        id: "bay_varilla_astil",
        label: "Ástil extraído de la varilla",
        cacheKey: "bay_varilla_astil",
        builder: b,
        color: C.steel,
        pickId: "varilla_nivel",
        active: state.activePart === "varilla_nivel",
        metallic: 0.6,
        roughness: 0.3,
        surface: S.brushed,
        anim: targetAnim([x, 0.73, z], [0, 1, 0], 0.25, 0.3, [0, 0.05, 0]),
      });
    }

    function buildDipstickHandle(state) {
      if (!state.dipstickPulled) return null;
      const b = createBuilder();
      // Marca de aceite en la punta de la varilla (solo cuando está extraída).
      setMaterial(b, MAT.oil);
      addChamferBox(b, [DIPSTICK.x, 0.662, DIPSTICK.z], [0.021, 0.032, 0.0085], 0.002);
      return makePart({
        id: "bay_varilla_marca",
        label: "Marca de nivel en la varilla",
        cacheKey: "bay_varilla_marca",
        builder: b,
        color: C.oil,
        pickId: null,
        roughness: 0.3,
        metallic: 0,
        surface: S.polished,
        anim: targetAnim([DIPSTICK.x, 0.73, DIPSTICK.z], [0, 1, 0], 0.25, 0.3, [0, 0.05, 0]),
      });
    }

    function buildUnion(state) {
      const b = createBuilder();
      const [ux, uy, uz] = [UNION.x, UNION.y, UNION.z];
      if (state.unionRemoved) {
        // Unión extraída: base roscada con alojamiento (agujero) en la cara frontal.
        setMaterial(b, MAT.aluDark);
        addRevolve(b, {
          center: [ux, uy, uz], axis: "x", segments: 40,
          profile: [
            [0, -0.06], [0.052, -0.06], [0.058, -0.054], [0.058, -0.046], [0.052, -0.04], [0.05, -0.02],
            [0.05, 0.04], [0.05, 0.056], [0.046, 0.062], [0.034, 0.062], [0.031, 0.056], [0.031, 0.03],
            [0.026, 0.026], [0.026, 0.02], [0, 0.02],
          ],
        });
        setMaterial(b, MAT.hole);
        addRevolve(b, { center: [ux, uy, uz], axis: "x", segments: 24, profile: [[0, 0.026], [0.0255, 0.026], [0.0255, 0.02], [0, 0.02]] });
      } else {
        // Unión instalada: base, hexágono grande, espárrago roscado hacia el filtro y collarín.
        setMaterial(b, MAT.steelMid);
        addRevolve(b, {
          center: [ux, uy, uz], axis: "x", segments: 40,
          profile: [
            [0, -0.06], [0.052, -0.06], [0.058, -0.054], [0.058, -0.046], [0.052, -0.04], [0.05, -0.02],
            [0.05, 0.03], [0.046, 0.04], [0.036, 0.044], [0, 0.044],
          ],
        });
        setMaterial(b, MAT.steel);
        addRevolve(b, {
          center: [ux, uy, uz], axis: "x", segments: 6, theta0: Math.PI / 6,
          profile: [[0, 0.044], [0.044, 0.044], [0.05, 0.052], [0.05, 0.076], [0.044, 0.084], [0.026, 0.084], [0, 0.084]],
        });
        addThreadedRod(b, [ux, uy, uz], "x", 0.08, 0.118, 0.02, 0.0265, 0.0046, 28);
        addWasher(b, [ux + 0.033, uy, uz], "x", 0.026, 0.034, 0.008, { segments: 28, bevel: 0.002 });
      }
      return makePart({
        id: "bay_union_filtro",
        label: state.unionRemoved ? "Unión del filtro extraída" : "Unión del filtro de aceite",
        cacheKey: "bay_union_filtro:" + (state.unionRemoved ? "out" : "in"),
        builder: b,
        color: state.unionRemoved ? C.aluDark : C.steel,
        pickId: "union_filtro",
        active: state.activePart === "union_filtro",
        metallic: 0.72,
        roughness: 0.3,
        surface: state.unionRemoved ? S.castAlu : S.brushed,
        anim: targetAnim([ux + 0.03, uy, uz], [1, 0, 0], 0.14, 1.6, [0.075, 0, 0]),
      });
    }

    function buildUnionRing(state) {
      if (state.unionRemoved || !state.unionTightened) return null;
      const b = createBuilder();
      // Marca visual de unión apretada (aro dorado ilustrativo, no es un dato).
      addWasher(b, [UNION.x + 0.082, UNION.y, UNION.z], "x", 0.026, 0.052, 0.012, { segments: 32, bevel: 0.003 });
      return makePart({
        id: "bay_union_aro",
        label: "Marca visual de unión apretada",
        cacheKey: "bay_union_aro",
        builder: b,
        color: C.gold,
        pickId: "union_filtro",
        active: state.activePart === "union_filtro",
        metallic: 0.65,
        roughness: 0.25,
        emissive: [0.1, 0.08, 0.01],
        anim: targetAnim([UNION.x + 0.03, UNION.y, UNION.z], [1, 0, 0], 0.14, 1.6, [0.075, 0, 0]),
      });
    }

    const FILTER_CENTER_INSTALLED = 1.6;
    const FILTER_CENTER_PRESENTED = 1.635;

    function filterCenterFor(state) {
      if (!state.filterRemoved) return FILTER_CENTER_INSTALLED;
      return state.filterNew ? FILTER_CENTER_PRESENTED : null;
    }

    function buildFilterSeat(state) {
      const b = createBuilder();
      const [uy, uz] = [FILTER_AXIS.y, FILTER_AXIS.z];
      if (state.unionRemoved) {
        setMaterial(b, MAT.aluDark);
        addRevolve(b, { center: [UNION.x, uy, uz], axis: "x", segments: 30, profile: [[0, -0.02], [0.028, -0.02], [0.031, -0.014], [0.031, 0.04], [0.027, 0.046], [0, 0.046]] });
      } else {
        // Placa de montaje del filtro sobre el jefe de la tapa de distribución: brida, resalte y
        // refuerzos.
        setMaterial(b, MAT.aluDark);
        addRevolve(b, {
          center: [UNION.x, uy, uz], axis: "x", segments: 40,
          profile: [
            [0, -0.012], [0.064, -0.012], [0.07, -0.008], [0.07, -0.002], [0.062, 0.004], [0.054, 0.006],
            [0.048, 0.012], [0.046, 0.044], [0.042, 0.05], [0, 0.05],
          ],
        });
        setMaterial(b, MAT.steel);
        for (const a of [0.6, 2.2, 3.8, 5.4]) {
          addBolt(b, [UNION.x + 0.003, uy + Math.sin(a) * 0.059, uz + Math.cos(a) * 0.059], "x", { radius: 0.007, height: 0.006, washerRadius: 0.0105, washerHeight: 0.0025 });
        }
      }
      return makePart({
        id: "bay_filtro_asiento",
        label: "Asiento del filtro de aceite",
        cacheKey: "bay_filtro_asiento:" + (state.unionRemoved ? "open" : "closed"),
        builder: b,
        color: C.aluDark,
        pickId: "filtro_aceite",
        active: state.activePart === "filtro_aceite",
        metallic: 0.5,
        roughness: 0.42,
        surface: S.castAlu,
      });
    }

    function buildFilter(state) {
      const center = filterCenterFor(state);
      if (center === null) return null;
      const b = createBuilder();
      // Filtro de aceite tipo bote: base de montaje de acero, cordón de goma, cuerpo cilíndrico
      // pintado, banda acanalada en el extremo cerrado (donde agarra la SST) y tapa con resalte.
      const c0 = [center, FILTER_AXIS.y, FILTER_AXIS.z];
      setMaterial(b, MAT.filterBase);
      addRevolve(b, {
        center: c0, axis: "x", segments: 56,
        profile: [[0, -0.052], [0.05, -0.052], [0.054, -0.05], [0.054, -0.036], [0.052, -0.034]],
      });
      setMaterial(b, MAT.rubber);
      addRevolve(b, {
        center: c0, axis: "x", segments: 56,
        profile: [[0.052, -0.034], [0.0562, -0.03], [0.0562, -0.022], [0.052, -0.018]],
      });
      setMaterial(b, state.filterNew ? MAT.filterNew : MAT.filterDirty);
      addRevolve(b, {
        center: c0, axis: "x", segments: 72,
        profile: [
          [0.052, -0.018], [0.054, -0.016], [0.054, 0.026],
          [0.0565, 0.03], [0.0565, 0.038], [0.0565, 0.046], [0.0565, 0.052],
          [0.05, 0.055], [0.048, 0.058], [0.032, 0.061], [0.02, 0.062], [0.019, 0.066], [0.012, 0.0675], [0, 0.068],
        ],
        radial: (theta, i) => (i >= 3 && i <= 5 ? 1 + 0.045 * Math.cos(theta * 18) : 1),
      });
      const presented = state.filterRemoved && state.filterNew;
      const label = presented ? "Filtro nuevo listo para colocar" : state.filterRemoved ? "Asiento del filtro (filtro extraído)" : state.filterNew ? "Filtro de aceite nuevo" : "Filtro de aceite";
      return makePart({
        id: "bay_filtro_aceite",
        label,
        // Clave por pieza y estado visual (GT-155/P3-04): usado instalado ("in"), nuevo instalado
        // ("in-new") y nuevo presentado delante del asiento ("new") tienen colores por vértice
        // distintos (MAT.filterDirty / MAT.filterNew) y no deben compartir geometría memorizada.
        cacheKey: "bay_filtro_aceite:" + (center === FILTER_CENTER_PRESENTED ? "new" : state.filterNew ? "in-new" : "in"),
        builder: b,
        color: state.filterNew ? C.filterNew : C.filterDirty,
        pickId: "filtro_aceite",
        active: state.activePart === "filtro_aceite",
        metallic: 0.12,
        roughness: 0.42,
        surface: S.painted,
        anim: targetAnim([FILTER_CENTER_INSTALLED, FILTER_AXIS.y, FILTER_AXIS.z], [1, 0, 0], 0.3, 2.6, [0.038, 0, 0]),
      });
    }

    function buildFilterGasket(state) {
      const center = filterCenterFor(state);
      if (center === null) return null;
      const b = createBuilder();
      // Goma de sellado en la cara de montaje: verde si ya está lubricada, oscura si no.
      setMaterial(b, state.filterNew ? MAT.gasketGreen : MAT.rubber);
      addWasher(b, [center - 0.065, FILTER_AXIS.y, FILTER_AXIS.z], "x", 0.046, 0.06, 0.012, { segments: 40, bevel: 0.003 });
      return makePart({
        id: "bay_filtro_goma",
        label: "Goma de sellado del filtro",
        cacheKey: "bay_filtro_goma:" + (state.filterNew ? "lubed" : "dry"),
        builder: b,
        color: state.filterNew ? C.gasketGreen : C.rubber,
        pickId: "filtro_aceite",
        active: state.activePart === "filtro_aceite",
        roughness: 0.8,
        metallic: 0,
        surface: S.rubber,
        anim: targetAnim([center, FILTER_AXIS.y, FILTER_AXIS.z], [1, 0, 0], 0.3, 2.6, [0.038, 0, 0]),
      });
    }

    function buildFilterRing(state) {
      if (state.filterRemoved || !state.filterTightened) return null;
      const b = createBuilder();
      // Marca visual de filtro apretado (aro dorado ilustrativo).
      addWasher(b, [1.668, FILTER_AXIS.y, FILTER_AXIS.z], "x", 0.024, 0.042, 0.01, { segments: 32, bevel: 0.0025 });
      return makePart({
        id: "bay_filtro_aro",
        label: "Marca visual de filtro apretado",
        cacheKey: "bay_filtro_aro",
        builder: b,
        color: C.gold,
        pickId: "filtro_aceite",
        active: state.activePart === "filtro_aceite",
        metallic: 0.65,
        roughness: 0.25,
        emissive: [0.1, 0.08, 0.01],
        anim: targetAnim([FILTER_CENTER_INSTALLED, FILTER_AXIS.y, FILTER_AXIS.z], [1, 0, 0], 0.3, 2.6, [0.038, 0, 0]),
      });
    }

    // Cárter de aceite: caja de acero con brida atornillada al bloque, paredes escalonadas, cazoleta
    // profunda, nervios estampados y jefe roscado del tapón de vaciado.
    function buildOilPan(state) {
      const b = createBuilder();
      const cx = 1.165;
      const cz = 0;
      const ring = (y, hx, hz, r) => roundedRectPoints(cx, cz, y, hx, hz, r, 5);
      setMaterial(b, state.filled ? MAT.aluDark : MAT.pan);
      const outer = [
        ring(0.325, 0.255, 0.21, 0.05),
        ring(0.305, 0.255, 0.21, 0.05),
        ring(0.29, 0.24, 0.195, 0.05),
        ring(0.23, 0.23, 0.185, 0.05),
        ring(0.175, 0.222, 0.177, 0.05),
        ring(0.145, 0.214, 0.169, 0.048),
        ring(0.125, 0.196, 0.152, 0.045),
      ];
      addLoft(b, outer, { capEnd: true });
      // Cara superior de la brida, labio interior y fondo interior.
      const rimInner = ring(0.325, 0.214, 0.17, 0.045);
      addLoft(b, [outer[0], rimInner], {});
      const innerLower = ring(0.3, 0.21, 0.166, 0.045);
      addLoft(b, [rimInner, innerLower], {});
      addOrientedFan(b, [cx, 0.3, cz], innerLower, [0, 1, 0]);
      // Nervios laterales de refuerzo (estampados en los costados).
      for (const side of [-1, 1]) {
        for (const x of [0.99, 1.12, 1.25, 1.36]) addChamferBox(b, [x, 0.21, side * 0.198], [0.02, 0.11, 0.03], 0.006);
      }
      // Refuerzos del fondo (dos costillas longitudinales).
      for (const z of [-0.075, 0.075]) addChamferBox(b, [1.16, 0.118, z], [0.24, 0.014, 0.02], 0.004);
      // Jefe roscado del tapón de vaciado en el tercio delantero del cárter.
      setMaterial(b, MAT.steelDark);
      addRevolve(b, { center: [DRAIN.x, 0.1, DRAIN.z], axis: "y", segments: 40, profile: [[0, 0], [0.048, 0], [0.052, 0.006], [0.052, 0.036], [0.042, 0.05], [0, 0.05]] });
      addTorus(b, [DRAIN.x, 0.103, DRAIN.z], "y", 0.046, 0.004, { segments: 40, tubeSegments: 8 });
      return makePart({
        id: "bay_carter",
        label: "Cárter de aceite",
        cacheKey: "bay_carter:" + (state.filled ? "filled" : "dry"),
        builder: b,
        color: state.filled ? C.aluDark : C.pan,
        pickId: "carter",
        active: state.activePart === "carter",
        metallic: 0.6,
        roughness: 0.42,
        surface: S.brushed,
        anim: targetAnim([1.16, 0.2, 0], [0, 1, 0], 0.05, 0.3, [0, -0.02, 0]),
      });
    }

    function buildPanBolts() {
      const b = createBuilder();
      // Tornillería perimetral de la brida del cárter: cabezas hexagonales con brida y arandela.
      setMaterial(b, MAT.steelDark);
      const spots = [];
      for (const z of [-0.185, 0.185]) for (const x of [0.945, 1.055, 1.175, 1.3, 1.385]) spots.push([x, z]);
      for (const z of [-0.09, 0, 0.09]) for (const x of [0.925, 1.405]) spots.push([x, z]);
      for (const [x, z] of spots) {
        addBolt(b, [x, 0.294, z], "y", { radius: 0.0085, height: 0.009, washerRadius: 0.013, washerHeight: 0.003, washerSegments: 16 });
      }
      return makePart({
        id: "bay_carter_tornillos",
        label: "Tornillos de la brida del cárter",
        cacheKey: "bay_carter_tornillos",
        builder: b,
        color: C.steelDark,
        pickId: "carter",
        active: false,
        metallic: 0.65,
        roughness: 0.38,
        surface: S.brushed,
      });
    }

    function buildDrainPlug(state) {
      const b = createBuilder();
      const x = DRAIN.x;
      const cy = 0.093;
      if (state.plugInstalled) {
        // Tapón de vaciado: cabeza hexagonal con chaflán, brida de asiento y vástago roscado.
        setMaterial(b, MAT.steel);
        addRevolve(b, {
          center: [x, cy, 0], axis: "y", segments: 6, theta0: Math.PI / 6,
          profile: [[0, -0.03], [0.019, -0.03], [0.0235, -0.027], [0.027, -0.024], [0.027, -0.007], [0.0235, -0.004], [0, -0.004]],
        });
        addRevolve(b, {
          center: [x, cy, 0], axis: "y", segments: 36,
          profile: [[0, -0.004], [0.03, -0.004], [0.033, -0.002], [0.033, 0.001], [0.03, 0.004], [0.022, 0.004], [0, 0.004]],
        });
        addThreadedRod(b, [x, cy, 0], "y", 0.003, 0.026, 0.018, 0.0215, 0.0045, 26);
      } else {
        // Tapón extraído: orificio oscuro con rosca interior en el jefe del cárter.
        setMaterial(b, MAT.hole);
        addRevolve(b, {
          center: [x, 0.1, 0], axis: "y", segments: 32,
          profile: [[0.023, 0.02], [0.0245, 0.018], [0.0245, -0.002], [0.021, -0.006], [0.019, -0.006], [0, -0.006]],
        });
      }
      return makePart({
        id: "bay_tapon_vaciado",
        label: state.plugInstalled ? "Tapón de vaciado del cárter" : "Orificio de vaciado (tapón extraído)",
        cacheKey: "bay_tapon_vaciado:" + (state.plugInstalled ? "in" : "out"),
        builder: b,
        color: state.plugInstalled ? C.steel : C.hole,
        pickId: "tapon_vaciado",
        active: state.activePart === "tapon_vaciado",
        metallic: state.plugInstalled ? 0.75 : 0.05,
        roughness: state.plugInstalled ? 0.28 : 0.7,
        surface: state.plugInstalled ? S.brushed : S.smooth,
        anim: targetAnim([DRAIN.x, 0.088, DRAIN.z], [0, 1, 0], 0.14, 2.4, [0, -0.035, 0]),
      });
    }

    function buildPlugGasket(state) {
      if (!state.plugInstalled && !state.gasketNew) return null;
      const b = createBuilder();
      // Junta de aplastamiento: nueva cobriza, usada gris; se asienta entre la brida del tapón y el
      // jefe del cárter (también visible sola cuando ya está colocada y falta el tapón).
      setMaterial(b, state.gasketNew ? MAT.copper : MAT.gasketOld);
      addWasher(b, [DRAIN.x, 0.097, DRAIN.z], "y", 0.0235, 0.037, 0.009, { segments: 36, bevel: 0.0025 });
      return makePart({
        id: "bay_tapon_junta",
        label: state.gasketNew ? "Junta nueva del tapón (cobriza)" : "Junta del tapón de vaciado",
        cacheKey: "bay_tapon_junta:" + (state.gasketNew ? "new" : "old"),
        builder: b,
        color: state.gasketNew ? C.copper : C.gasketOld,
        pickId: "tapon_vaciado",
        active: state.activePart === "tapon_vaciado",
        metallic: state.gasketNew ? 0.7 : 0.4,
        roughness: 0.32,
        surface: state.gasketNew ? S.brushed : S.smooth,
        anim: targetAnim([DRAIN.x, 0.088, DRAIN.z], [0, 1, 0], 0.14, 2.4, [0, -0.035, 0]),
      });
    }

    function buildPlugRing(state) {
      if (!state.plugInstalled || !state.plugTightened) return null;
      const b = createBuilder();
      // Marca visual de tapón apretado (aro dorado ilustrativo, no es un dato).
      addWasher(b, [DRAIN.x, 0.063, DRAIN.z], "y", 0.029, 0.041, 0.01, { segments: 32, bevel: 0.0025 });
      return makePart({
        id: "bay_tapon_aro",
        label: "Marca visual de tapón apretado",
        cacheKey: "bay_tapon_aro",
        builder: b,
        color: C.gold,
        pickId: "tapon_vaciado",
        active: state.activePart === "tapon_vaciado",
        metallic: 0.65,
        roughness: 0.25,
        emissive: [0.1, 0.08, 0.01],
        anim: targetAnim([DRAIN.x, 0.088, DRAIN.z], [0, 1, 0], 0.14, 2.4, [0, -0.035, 0]),
      });
    }

    function buildFunnel(state, funnelOn) {
      if (!funnelOn) return null;
      const b = createBuilder();
      const cx = FILLER.x;
      const cz = FILLER.z;
      // Embudo sobre la boca de llenado (bancada izquierda, −Z): cono con borde enrollado,
      // cuello dentro del orificio y asa lateral.
      addRevolve(b, {
        center: [cx, 0, cz], axis: "y", segments: 40,
        profile: [
          [0.016, 0.7], [0.02, 0.708], [0.024, 0.735], [0.032, 0.755], [0.06, 0.815], [0.082, 0.85],
          [0.09, 0.86], [0.09, 0.872], [0.082, 0.878], [0.076, 0.872], [0.076, 0.862], [0.054, 0.825],
          [0.028, 0.782], [0.02, 0.76], [0.016, 0.74], [0.016, 0.7],
        ],
      });
      addTube(b, [
        [cx + 0.082, 0.858, cz],
        [cx + 0.12, 0.87, cz],
        [cx + 0.124, 0.848, cz],
        [cx + 0.102, 0.82, cz],
      ], 0.008, { segments: 12 });
      return makePart({
        id: "bay_embudo",
        label: "Embudo (ilustrativo)",
        cacheKey: "bay_embudo",
        builder: b,
        color: C.aluLight,
        pickId: null,
        metallic: 0.3,
        roughness: 0.45,
        anim: targetAnim([cx, 0.86, cz], [0, 0, 1], 0.06, 0.06, [0, 0, 0]),
      });
    }

    function buildFunnelOil(state, funnelOn) {
      if (!funnelOn) return null;
      const b = createBuilder();
      const cx = FILLER.x;
      const cz = FILLER.z;
      // Aceite nuevo: hilo de llenado y superficie dentro del cono (ilustrativo).
      addTube(b, [[cx, 0.888, cz], [cx, 0.86, cz], [cx, 0.835, cz]], 0.007, { segments: 12, radii: [0.0085, 0.0075, 0.006] });
      const pool = [];
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        pool.push([cx + Math.cos(a) * 0.066, 0.838, cz + Math.sin(a) * 0.066]);
      }
      addOrientedFan(b, [cx, 0.838, cz], pool, [0, 1, 0]);
      return makePart({
        id: "bay_embudo_aceite",
        label: "Aceite nuevo en el embudo (ilustrativo)",
        cacheKey: "bay_embudo_aceite",
        builder: b,
        color: C.oil,
        pickId: null,
        roughness: 0.22,
        metallic: 0,
        anim: targetAnim([cx, 0.86, cz], [0, 0, 1], 0.06, 0.06, [0, 0, 0]),
      });
    }

    // Bandeja y chorro de vaciado: van en el SUELO, no suben con el coche.
    function buildDrainTray(state, trayOn) {
      if (!trayOn) return null;
      const b = createBuilder();
      const cx = DRAIN.x;
      const cz = DRAIN.z;
      const ring = (y, hx, hz, r) => roundedRectPoints(cx, cz, y, hx, hz, r, 4);
      // Bandeja de recogida: cubeta con borde enrollado, asa y refuerzos.
      const outer = [
        ring(0.07, 0.275, 0.2, 0.05),
        ring(0.058, 0.272, 0.197, 0.05),
        ring(0.03, 0.262, 0.188, 0.045),
        ring(0.006, 0.25, 0.178, 0.04),
        ring(0.0, 0.244, 0.172, 0.038),
      ];
      addLoft(b, outer, { capEnd: true });
      const innerRim = ring(0.066, 0.262, 0.188, 0.045);
      addLoft(b, [outer[0], innerRim], {});
      const innerFloor = ring(0.022, 0.238, 0.166, 0.036);
      addLoft(b, [innerRim, innerFloor], {});
      addOrientedFan(b, [cx, 0.022, cz], innerFloor, [0, 1, 0]);
      // Asa en D en el lado derecho con agarre estriado.
      for (const z of [-0.09, 0.09]) addChamferBox(b, [cx + 0.302, 0.082, z], [0.05, 0.032, 0.022], 0.006);
      addBeam(b, [cx + 0.328, 0.09, -0.1], [cx + 0.328, 0.09, 0.1], 0.022, 0.022);
      addRevolve(b, {
        center: [cx + 0.328, 0.09, 0], axis: "z", segments: 24,
        profile: [[0, -0.06], [0.011, -0.06], [0.015, -0.052], [0.015, 0.052], [0.011, 0.06], [0, 0.06]],
        radial: (theta, i) => (i === 2 ? 1 + 0.12 * (Math.cos(theta * 12) > 0 ? 1 : -1) : 1),
      });
      // Refuerzos laterales y pico de vertido en una esquina.
      for (const side of [-1, 1]) {
        for (const dx of [-0.13, 0.04]) addChamferBox(b, [cx + dx, 0.045, side * 0.194], [0.1, 0.02, 0.012], 0.004);
      }
      addChamferBox(b, [cx - 0.262, 0.066, -0.16], [0.05, 0.02, 0.06], 0.006);
      return makePart({
        id: "bay_bandeja",
        label: "Bandeja de recogida de aceite usado",
        cacheKey: "bay_bandeja",
        builder: b,
        color: C.tray,
        pickId: null,
        lifted: false,
        metallic: 0.2,
        roughness: 0.65,
        anim: targetAnim([DRAIN.x, 0.05, 0], [1, 0, 0], 0.05, 0.05, [0, 0, 0]),
      });
    }

    function buildTrayOil(state, trayOn) {
      if (!trayOn || (!state.oilDrained && !state.draining && !state.oilInTray)) return null;
      const b = createBuilder();
      const y = 0.048;
      // Superficie de aceite usado en la bandeja.
      const ringPts = roundedRectPoints(DRAIN.x, DRAIN.z, y, 0.246, 0.172, 0.04, 4);
      addOrientedFan(b, [DRAIN.x, y, DRAIN.z], ringPts, [0, 1, 0]);
      // Un par de ondas concéntricas alrededor del punto de caída.
      addTorus(b, [DRAIN.x, y + 0.002, DRAIN.z], "y", 0.04, 0.004, { segments: 24, tubeSegments: 6 });
      return makePart({
        id: "bay_bandeja_aceite",
        label: "Aceite usado en la bandeja",
        cacheKey: "bay_bandeja_aceite",
        builder: b,
        color: C.oilDark,
        pickId: null,
        lifted: false,
        roughness: 0.22,
        metallic: 0,
        anim: targetAnim([DRAIN.x, 0.05, 0], [1, 0, 0], 0.05, 0.05, [0, 0, 0]),
      });
    }

    function buildDrainStream(state, trayOn, streamOn) {
      if (!streamOn || !trayOn) return null;
      const b = createBuilder();
      // Chorro de aceite usado desde el orificio del cárter hasta la bandeja (ilustrativo), con
      // ligera curvatura y ensanchamiento al caer.
      const top = (state.lifted ? state.liftY : 0) + 0.098;
      const bottom = 0.05;
      const mid = bottom + (top - bottom) * 0.45;
      addTube(b, [
        [DRAIN.x, top, DRAIN.z],
        [DRAIN.x - 0.0015, mid, 0.003],
        [DRAIN.x, bottom, 0],
      ], 0.008, { segments: 12, radii: [0.007, 0.008, 0.012] });
      return makePart({
        id: "bay_chorro_vaciado",
        label: "Chorro de aceite usado (ilustrativo)",
        cacheKey: "bay_chorro_vaciado:" + String(top),
        builder: b,
        color: C.oil,
        pickId: null,
        lifted: false,
        roughness: 0.22,
        metallic: 0,
      });
    }


    // --- Consumibles, residuos y orden del taller (GT-133 visual) --------------------------------
    // Piezas de PRESENTACIÓN en el suelo del puesto, fuera de la carrocería y sin subir con el
    // elevador (`lifted: false`). Solo se construyen si la interfaz envía su bandera (derivada de los
    // estados de dominio que devuelve el núcleo); si la bandera no llega, la pieza no existe y no se
    // inventa nada. Las posiciones son aproximadas de modelado (no son cotas ni un dato del pack),
    // no llevan marcas ni cifras y no contienen valores de aceite ni de consumibles.
    const CONSUMABLES = Object.freeze({
      bottle: Object.freeze([1.44, 1.06]),
      filterBox: Object.freeze([0.98, 1.06]),
      gasketTray: Object.freeze([1.42, 0.34]),
      rag: Object.freeze([1.68, 1.1]),
    });

    const BAY_CONSUMABLE_POSITIONS = Object.freeze({
      oilBottle: CONSUMABLES.bottle,
      filterBox: CONSUMABLES.filterBox,
      gasketTray: CONSUMABLES.gasketTray,
      rag: CONSUMABLES.rag,
    });

    function floorFlagBase(def) {
      return {
        ...def,
        pickId: null,
        lifted: false,
      };
    }

    // Garrafa de aceite nuevo: cuerpo con hombro y cuello, banda de etiqueta lisa (sin texto),
    // asa lateral y tapón estriado. Se retira cuando la interfaz deja de enviar `oilBottle`.
    function buildOilBottleNew(state) {
      if (!state.oilBottle) return null;
      const cx = CONSUMABLES.bottle[0];
      const cz = CONSUMABLES.bottle[1];
      const b = createBuilder();
      const ring = (y, hx, hz, r) => roundedRectPoints(cx, cz, y, hx, hz, r, 4);
      setMaterial(b, MAT.bottle);
      addLoft(b, [
        ring(0.008, 0.07, 0.046, 0.02),
        ring(0.03, 0.076, 0.05, 0.022),
        ring(0.185, 0.076, 0.05, 0.022),
        ring(0.215, 0.05, 0.036, 0.02),
        ring(0.232, 0.028, 0.026, 0.012),
      ], { capStart: true, capEnd: true });
      // Etiqueta lisa (banda clara, sin texto ni cifras).
      setMaterial(b, MAT.bottleLabel);
      addLoft(b, [ring(0.085, 0.0775, 0.051, 0.022), ring(0.155, 0.0775, 0.051, 0.022)], {});
      // Asa lateral: dos montantes y un travesaño.
      setMaterial(b, MAT.bottle);
      for (const dz of [-0.026, 0.026]) addBeam(b, [cx - 0.066, 0.2, cz + dz], [cx - 0.104, 0.205, cz + dz], 0.012, 0.012);
      addBeam(b, [cx - 0.104, 0.205, cz - 0.032], [cx - 0.104, 0.205, cz + 0.032], 0.014, 0.014);
      // Tapón estriado (presentación; sin marca).
      setMaterial(b, MAT.yellow);
      addRevolve(b, {
        center: [cx, 0.232, cz], axis: "y", segments: 24,
        profile: [[0, 0], [0.024, 0], [0.026, 0.004], [0.026, 0.018], [0.022, 0.024], [0, 0.024]],
        radial: (theta) => 1 + 0.06 * Math.max(0, Math.cos(theta * 12)),
      });
      return makePart(floorFlagBase({
        id: "bay_garrafa_aceite",
        label: "Garrafa de aceite nuevo (ilustrativa)",
        cacheKey: "bay_garrafa_aceite",
        builder: b,
        color: C.bottle,
        hideBelowGround: true,
        metallic: 0.03,
        roughness: 0.5,
        surface: S.plastic,
      }));
    }

    // Caja de cartón abierta con el filtro de aceite nuevo dentro (visible antes de instalarlo).
    function buildFilterBox(state) {
      if (!state.filterBox) return null;
      const cx = CONSUMABLES.filterBox[0];
      const cz = CONSUMABLES.filterBox[1];
      const b = createBuilder();
      const ring = (y, hx, hz, r) => roundedRectPoints(cx, cz, y, hx, hz, r, 3);
      // Caja: paredes exteriores, fondo y borde superior; sin tapa para que se vea el filtro.
      setMaterial(b, MAT.cardboard);
      addLoft(b, [
        ring(0.078, 0.1, 0.08, 0.012),
        ring(0.07, 0.1, 0.08, 0.012),
        ring(0.004, 0.1, 0.08, 0.012),
        ring(0, 0.1, 0.08, 0.012),
      ], { capEnd: true });
      // Solapas laterales abiertas (dos placas inclinadas) y refuerzo interior más oscuro.
      setMaterial(b, MAT.cardboardDark);
      addChamferBox(b, [cx, 0.081, cz - 0.084], [0.16, 0.008, 0.02], 0.003);
      addChamferBox(b, [cx, 0.081, cz + 0.084], [0.16, 0.008, 0.02], 0.003);
      addQuad(b, [cx - 0.09, 0.006, cz - 0.07], [cx + 0.09, 0.006, cz - 0.07], [cx + 0.09, 0.006, cz + 0.07], [cx - 0.09, 0.006, cz + 0.07], [0, 1, 0]);
      // Filtro nuevo asomando en la caja: base metálica, cuerpo azul y tapa con resalte.
      setMaterial(b, MAT.filterBase);
      addRevolve(b, { center: [cx, 0.008, cz], axis: "y", segments: 32, profile: [[0, 0], [0.044, 0], [0.046, 0.004], [0.046, 0.016], [0.042, 0.02], [0, 0.02]] });
      setMaterial(b, MAT.filterNew);
      addRevolve(b, {
        center: [cx, 0.02, cz], axis: "y", segments: 36,
        profile: [[0, 0], [0.042, 0], [0.044, 0.004], [0.044, 0.07], [0.041, 0.076], [0.026, 0.08], [0.014, 0.08], [0.012, 0.084], [0, 0.084]],
        radial: (theta, i) => (i >= 2 && i <= 3 ? 1 + 0.05 * Math.cos(theta * 16) : 1),
      });
      setMaterial(b, MAT.gasketGreen);
      addWasher(b, [cx, 0.018, cz], "y", 0.034, 0.045, 0.006, { segments: 28, bevel: 0.0015 });
      return makePart(floorFlagBase({
        id: "bay_caja_filtro",
        label: "Caja con filtro de aceite nuevo (ilustrativa)",
        cacheKey: "bay_caja_filtro",
        builder: b,
        color: C.cardboard,
        hideBelowGround: true,
        metallic: 0.04,
        roughness: 0.74,
        surface: S.smooth,
      }));
    }

    // Bandeja con la junta nueva del tapón (aro cobrizo) antes de colocarla. Se queda a ras de
    // suelo junto a la bandeja de vaciado y se ve también desde la cámara de bajos (la bandeja de
    // vaciado del vano tampoco tiene hideBelowGround).
    function buildGasketTray(state) {
      if (!state.gasketTray) return null;
      const cx = CONSUMABLES.gasketTray[0];
      const cz = CONSUMABLES.gasketTray[1];
      const b = createBuilder();
      const ring = (y, hx, hz, r) => roundedRectPoints(cx, cz, y, hx, hz, r, 3);
      setMaterial(b, MAT.blister);
      addLoft(b, [ring(0.014, 0.07, 0.055, 0.012), ring(0.011, 0.07, 0.055, 0.012), ring(0.002, 0.066, 0.051, 0.012), ring(0, 0.066, 0.051, 0.012)], { capEnd: true });
      // Hueco interior (fondo oscuro) y junta nueva cobriza.
      setMaterial(b, MAT.hole);
      addQuad(b, [cx - 0.056, 0.006, cz - 0.043], [cx + 0.056, 0.006, cz - 0.043], [cx + 0.056, 0.006, cz + 0.043], [cx - 0.056, 0.006, cz + 0.043], [0, 1, 0]);
      setMaterial(b, MAT.copper);
      addWasher(b, [cx, 0.008, cz], "y", 0.0235, 0.037, 0.009, { segments: 28, bevel: 0.002 });
      return makePart(floorFlagBase({
        id: "bay_bandeja_junta",
        label: "Bandeja con la junta nueva del tapón (ilustrativa)",
        cacheKey: "bay_bandeja_junta",
        builder: b,
        color: C.blister,
        hideBelowGround: false,
        metallic: 0.08,
        roughness: 0.46,
        surface: S.plastic,
      }));
    }

    // Trapo plegado en el suelo junto al puesto (presentación; se retira al recoger el taller).
    function buildWorkshopRag(state) {
      if (!state.rag) return null;
      const cx = CONSUMABLES.rag[0];
      const cz = CONSUMABLES.rag[1];
      const b = createBuilder();
      const ring = (y, hx, hz, ox, oz) => roundedRectPoints(cx + ox, cz + oz, y, hx, hz, 0.018, 3);
      setMaterial(b, MAT.rag);
      // Dos pliegues superpuestos con ligera torsión (sin ejes simétricos para que se lea como tela).
      addLoft(b, [ring(0.034, 0.08, 0.052, 0.006, 0.004), ring(0.026, 0.084, 0.056, 0.004, 0.002), ring(0.002, 0.09, 0.062, 0, 0), ring(0, 0.09, 0.062, 0, 0)], { capEnd: true });
      addLoft(b, [ring(0.03, 0.07, 0.036, -0.02, 0.03), ring(0.022, 0.074, 0.04, -0.018, 0.028), ring(0.012, 0.078, 0.044, -0.016, 0.026)], { capStart: true, capEnd: true });
      return makePart(floorFlagBase({
        id: "bay_trapo",
        label: "Trapo de taller plegado (ilustrativo)",
        cacheKey: "bay_trapo",
        builder: b,
        color: C.rag,
        hideBelowGround: true,
        metallic: 0,
        roughness: 0.92,
        surface: S.smooth,
      }));
    }

    // Vano actual (legado): construye todas las piezas del vano y de las piezas de lubricación con las
    // funciones procedurales de este módulo. Determinista: mismo estado de entrada, misma geometría.
    // Devuelve { parts, state }. Se conserva como respaldo fail-closed de la escena de presentación: si
    // la especificación no valida o el constructor falla, buildBay pinta este vano completo (nunca una
    // escena a medias).
    function buildBayLegado(input) {
      const state = resolveBayState(input);
      const gesture = state.use !== null ? state.use.gesture : null;
      const gestureToolKind = state.use !== null ? state.use.toolKind : null;
      const gestureUse = gesture !== null;
      const funnelOn = state.filling || (gesture === "llenar" && gestureToolKind === "embudo");
      const trayOn = state.trayOut || gesture === "vaciar";
      const streamOn = state.draining || gesture === "vaciar";
      const oilInTray = state.oilDrained || state.draining || gesture === "vaciar";
      // Herramienta en mano: la del gesto en curso (si tiene modelo propio) o, en reposo, la elegida.
      let hand = null;
      if (gestureUse && gestureToolKind !== null && HAND_TOOL_KINDS.includes(gestureToolKind)) {
        hand = { kind: gestureToolKind, part: state.use.part };
      } else if (state.tool !== null) {
        hand = { kind: state.tool.kind, part: state.tool.part };
      }
      const filterCenter = filterCenterFor(state);
      const toolDef = hand === null
        ? null
        : buildHandTool(hand.kind, hand.part, {
            filterCenterX: filterCenter === null ? FILTER_CENTER_INSTALLED : filterCenter,
            filterAxis: FILTER_AXIS,
            union: UNION,
            colors: { tool: C.steel, chrome: C.chrome, rag: C.rag },
            materials: { chrome: MAT.chrome, steel: MAT.steel, toolSteel: MAT.toolSteel, toolDark: MAT.toolDark, grip: MAT.grip, rag: MAT.rag, plastic: MAT.plastic },
          });
      const trayState = oilInTray && !state.oilDrained && !state.draining ? { ...state, oilDrained: true } : state;
      const parts = [
        buildBayWalls(),
        buildBaySeals(),
        buildBayFloor(),
        buildRadiator(),
        buildRadiatorFan(),
        buildFrontSupport(),
        buildEngine(state.engineRunning),
        buildEngineCovers(),
        buildFilterCap(),
        buildIntake(),
        buildEngineFront(),
        buildPulleys(),
        buildBelt(),
        buildExhaustDetails(),
        buildAirbox(),
        buildResonator(),
        buildBattery(),
        buildBatteryTerminal(),
        buildFuseBox(),
        buildStrutTowers(),
        buildCoolantReservoir(),
        buildRadiatorHoses(),
        buildHoseClamps(),
        buildAlternator(),
        buildStrutBar(),
        buildBrakeReservoir(),
        buildEngineLoom(),
        buildFillerNeck(state),
        buildDipstickTube(),
        buildDipstick(state),
        buildDipstickCollar(state),
        buildDipstickShaft(state),
        buildDipstickHandle(state),
        buildUnion(state),
        buildUnionRing(state),
        buildFilterSeat(state),
        buildFilter(state),
        buildFilterGasket(state),
        buildFilterRing(state),
        buildOilPan(state),
        buildPanBolts(),
        buildDrainPlug(state),
        buildPlugGasket(state),
        buildPlugRing(state),
        buildFunnel(state, funnelOn),
        buildFunnelOil(state, funnelOn),
        buildDrainTray(state, trayOn),
        buildTrayOil(trayState, trayOn),
        buildDrainStream(state, trayOn, streamOn),
        // Consumibles, residuos y orden del taller (GT-133 visual): solo si la interfaz los pide.
        buildOilBottleNew(state),
        buildFilterBox(state),
        buildGasketTray(state),
        buildWorkshopRag(state),
        toolDef === null
          ? null
          : makePart({
              id: toolDef.id,
              label: toolDef.label,
              cacheKey: "bay_herramienta:" + hand.kind + ":" + hand.part + ":" + String(filterCenter),
              builder: toolDef.builder,
              color: toolDef.color,
              pickId: null,
              active: false,
              metallic: toolDef.metallic,
              roughness: toolDef.roughness,
              surface: toolDef.surface ?? 0,
              anim: toolDef.anim,
            }),
      ].filter((p) => p !== null);
      if (state.lifted && state.liftY !== 0) {
        for (const part of parts) if (part.lifted) offsetPartY(part, state.liftY);
      }
      return { parts, state };
    }

    // --- Escena de presentación GT86 (contrato garagetwin/scene-presentation@0.1) ---------------------
    // La especificación src/scenes/gt86-bay.js describe zonas, piezas y orden, materiales de escena,
    // anclas y presets; el constructor puro (src/scene-builder.js) invoca los builders procedurales
    // registrados aquí y aplica esa presentación. La geometría sigue saliendo de las funciones de este
    // módulo (idéntica a la del vano legado). Fail-closed: si la especificación no valida o el
    // constructor falla, buildBay devuelve el vano legado completo y el motivo queda en ok/reason.

    // Contexto de presentación de un estado visual (misma prelude que buildBayLegado): decide qué
    // piezas condicionales se pintan (embudo, bandeja, chorro, consumibles, herramienta en mano).
    function bayContext(state) {
      const gesture = state.use !== null ? state.use.gesture : null;
      const gestureToolKind = state.use !== null ? state.use.toolKind : null;
      const gestureUse = gesture !== null;
      const funnelOn = state.filling || (gesture === "llenar" && gestureToolKind === "embudo");
      const trayOn = state.trayOut || gesture === "vaciar";
      const streamOn = state.draining || gesture === "vaciar";
      const oilInTray = state.oilDrained || state.draining || gesture === "vaciar";
      let hand = null;
      if (gestureUse && gestureToolKind !== null && HAND_TOOL_KINDS.includes(gestureToolKind)) {
        hand = { kind: gestureToolKind, part: state.use.part };
      } else if (state.tool !== null) {
        hand = { kind: state.tool.kind, part: state.tool.part };
      }
      const filterCenter = filterCenterFor(state);
      const toolDef = hand === null
        ? null
        : buildHandTool(hand.kind, hand.part, {
            filterCenterX: filterCenter === null ? FILTER_CENTER_INSTALLED : filterCenter,
            filterAxis: FILTER_AXIS,
            union: UNION,
            colors: { tool: C.steel, chrome: C.chrome, rag: C.rag },
            materials: { chrome: MAT.chrome, steel: MAT.steel, toolSteel: MAT.toolSteel, toolDark: MAT.toolDark, grip: MAT.grip, rag: MAT.rag, plastic: MAT.plastic },
          });
      const trayState = oilInTray && !state.oilDrained && !state.draining ? { ...state, oilDrained: true } : state;
      return { gesture, funnelOn, trayOn, streamOn, oilInTray, hand, filterCenter, toolDef, trayState };
    }

    function contextCached(state, ctx) {
      let cx = ctx.memo.get("bayContext");
      if (cx === undefined) {
        cx = bayContext(state);
        ctx.memo.set("bayContext", cx);
      }
      return cx;
    }

    // Pieza con variante de presentación (etiqueta/material por estado) declarada en part.states.
    function withVariant(part, variant) {
      if (part === null || part === undefined) return null;
      return { part, variant };
    }

    // Herramienta en mano: mismo makePart que usaba el vano legado (id/label/material según toolDef).
    function buildHandToolPart(cx) {
      if (cx.toolDef === null) return null;
      const hand = cx.hand;
      return makePart({
        id: cx.toolDef.id,
        label: cx.toolDef.label,
        cacheKey: "bay_herramienta:" + hand.kind + ":" + hand.part + ":" + String(cx.filterCenter),
        builder: cx.toolDef.builder,
        color: cx.toolDef.color,
        pickId: null,
        active: false,
        metallic: cx.toolDef.metallic,
        roughness: cx.toolDef.roughness,
        surface: cx.toolDef.surface ?? 0,
        anim: cx.toolDef.anim,
      });
    }

    function toolBuilder(kind) {
      return (state, partSpec, ctx) => {
        const cx = contextCached(state, ctx);
        if (cx.hand === null || cx.hand.kind !== kind) return null;
        return buildHandToolPart(cx);
      };
    }

    // Registro de builders procedurales de la escena GT86: nombre en la spec -> función (estado, pieza)
    // que devuelve una pieza, null (pieza no aplica en este estado) o { part, variant }.
    const BAY_SCENE_BUILDERS = Object.freeze({
      bayWalls: () => buildBayWalls(),
      baySeals: () => buildBaySeals(),
      bayFloor: () => buildBayFloor(),
      radiator: () => buildRadiator(),
      radiatorFan: () => buildRadiatorFan(),
      frontSupport: () => buildFrontSupport(),
      engine: (state) => buildEngine(state.engineRunning),
      engineCovers: () => buildEngineCovers(),
      filterCap: () => buildFilterCap(),
      intake: () => buildIntake(),
      engineFront: () => buildEngineFront(),
      pulleys: () => buildPulleys(),
      belt: () => buildBelt(),
      exhaustDetails: () => buildExhaustDetails(),
      airbox: () => buildAirbox(),
      resonator: () => buildResonator(),
      battery: () => buildBattery(),
      batteryTerminal: () => buildBatteryTerminal(),
      fuseBox: () => buildFuseBox(),
      strutTowers: () => buildStrutTowers(),
      coolantReservoir: () => buildCoolantReservoir(),
      radiatorHoses: () => buildRadiatorHoses(),
      hoseClamps: () => buildHoseClamps(),
      alternator: () => buildAlternator(),
      strutBar: () => buildStrutBar(),
      brakeReservoir: () => buildBrakeReservoir(),
      engineLoom: () => buildEngineLoom(),
      fillerNeck: (state) => withVariant(buildFillerNeck(state), state.capRemoved ? "removed" : null),
      dipstickTube: () => buildDipstickTube(),
      dipstick: (state) => buildDipstick(state),
      dipstickCollar: (state) => buildDipstickCollar(state),
      dipstickShaft: (state) => buildDipstickShaft(state),
      dipstickHandle: (state) => buildDipstickHandle(state),
      union: (state) => withVariant(buildUnion(state), state.unionRemoved ? "removed" : null),
      unionRing: (state) => buildUnionRing(state),
      filterSeat: (state) => buildFilterSeat(state),
      filter: (state) => withVariant(buildFilter(state), state.filterRemoved ? "presented_new" : state.filterNew ? "installed_new" : null),
      filterGasket: (state) => withVariant(buildFilterGasket(state), state.filterNew ? "new" : null),
      filterRing: (state) => buildFilterRing(state),
      oilPan: (state) => withVariant(buildOilPan(state), state.filled ? "filled" : null),
      panBolts: () => buildPanBolts(),
      drainPlug: (state) => withVariant(buildDrainPlug(state), state.plugInstalled ? null : "removed"),
      plugGasket: (state) => withVariant(buildPlugGasket(state), state.gasketNew ? "new" : null),
      plugRing: (state) => buildPlugRing(state),
      funnel: (state, partSpec, ctx) => buildFunnel(state, contextCached(state, ctx).funnelOn),
      funnelOil: (state, partSpec, ctx) => buildFunnelOil(state, contextCached(state, ctx).funnelOn),
      drainTray: (state, partSpec, ctx) => buildDrainTray(state, contextCached(state, ctx).trayOn),
      trayOil: (state, partSpec, ctx) => {
        const cx = contextCached(state, ctx);
        return buildTrayOil(cx.trayState, cx.trayOn);
      },
      drainStream: (state, partSpec, ctx) => {
        const cx = contextCached(state, ctx);
        return buildDrainStream(state, cx.trayOn, cx.streamOn);
      },
      oilBottle: (state) => buildOilBottleNew(state),
      filterBox: (state) => buildFilterBox(state),
      gasketTray: (state) => buildGasketTray(state),
      workshopRag: (state) => buildWorkshopRag(state),
      handToolLlaveDinamometrica: toolBuilder("llave_dinamometrica"),
      handToolLlaveEspecial: toolBuilder("llave_especial"),
      handToolLlave: toolBuilder("llave"),
      handToolTrapo: toolBuilder("trapo"),
    });

    // Elevación de presentación: las piezas elevables suben con el coche (copia de posiciones, sin
    // mutar la geometría memorizada). Mismo criterio que el final de buildBayLegado.
    function aplicarElevacion(parts, estado) {
      if (estado.lifted && estado.liftY !== 0) {
        for (const part of parts) if (part.lifted) offsetPartY(part, estado.liftY);
      }
      return parts;
    }

    // Única llamada a construirEscena compartida por la ruta pura y la de respaldo: valida la
    // especificación, construye con los builders del vano y aplica la elevación de presentación.
    // Devuelve { ok, reason, parts, state }; si falla, parts es [] (nunca a medias).
    function construirVanoInterno(spec, estado) {
      const scene = construirEscena(spec, estado, { builders: BAY_SCENE_BUILDERS, maxTriangleBudget: BAY_TRIANGLE_BUDGET });
      if (scene.ok) aplicarElevacion(scene.parts, estado);
      return { ok: scene.ok, reason: scene.reason, parts: scene.parts, state: scene.state };
    }

    // Intento puro de escena de presentación: resuelve el estado y delega en la llamada única.
    function construirVanoConEscena(spec, input) {
      const estado = resolveBayState(input);
      return construirVanoInterno(spec, estado);
    }

    // Escena de presentación con respaldo fail-closed: si la especificación no valida o el constructor
    // falla, se pinta el vano legado completo y se devuelve el motivo en reason. Reutiliza el
    // resultado/error de la llamada única a construirEscena (sin duplicarla).
    function construirVanoConRespaldo(spec, input) {
      const estado = resolveBayState(input);
      const scene = construirVanoInterno(spec, estado);
      if (scene.ok) return { ok: true, reason: null, parts: scene.parts, state: scene.state };
      const legado = buildBayLegado(estado);
      return { ok: false, reason: scene.reason, parts: legado.parts, state: legado.state };
    }

    // Construye todas las piezas del vano y de las piezas de lubricación a partir de la escena de
    // presentación GT86 (spec + constructor puro); si la escena no es válida cae al vano legado.
    // Determinista: mismo estado de entrada, misma geometría. Devuelve { parts, state }.
    function buildBay(input) {
      const resultado = construirVanoConRespaldo(GT86_BAY_SCENE, input);
      return { parts: resultado.parts, state: resultado.state };
    }

    // Picking por CPU sobre las piezas del vano: devuelve la pieza pulsable más cercana al rayo.
    function pickBay(parts, ray) {
      if (!Array.isArray(parts)) return null;
      let best = null;
      for (const part of parts) {
        if (part.pickId === null || part.pickId === undefined) continue;
        if (rayAabb(ray.origin, ray.dir, part.geometry.aabb) === null) continue;
        const pos = part.geometry.positions;
        for (let o = 0; o + 8 < pos.length; o += 9) {
          const t = rayTriangle(ray.origin, ray.dir, [pos[o], pos[o + 1], pos[o + 2]], [pos[o + 3], pos[o + 4], pos[o + 5]], [pos[o + 6], pos[o + 7], pos[o + 8]]);
          if (t !== null && (best === null || t < best.t)) best = { partId: part.pickId, part: part.id, label: part.label, t };
        }
      }
      return best;
    }

    // Posición ilustrativa del centro de cada pieza (coordenadas del coche, sin la elevación), para
    // que la interfaz pueda enfocar la cámara en el paso activo y para los hotspots del visor. Son
    // las mismas posiciones aproximadas de los marcadores; no son una medida verificada.
    // Tabla única de anclas de las piezas del vano: la usan el enfoque de cámara (getBayPartPosition),
    // los hotspots del modelo fiel (src/hotspots.js la importa tal cual) y las pruebas de anclaje.
    // Cada valor se deriva de las constantes de geometría (FILLER, DIPSTICK, FILTER_AXIS, UNION,
    // DRAIN) para que mover una pieza mueva con ella su ancla.
    const BAY_PART_POSITIONS = Object.freeze({
      tapa_llenado: Object.freeze([FILLER.x, ANCHOR_Y.filler, FILLER.z]),
      varilla_nivel: Object.freeze([DIPSTICK.x, ANCHOR_Y.dipstick, DIPSTICK.z]),
      filtro_aceite: Object.freeze([FILTER_CENTER_INSTALLED, FILTER_AXIS.y, FILTER_AXIS.z]),
      union_filtro: Object.freeze([UNION.x + 0.02, UNION.y, UNION.z]),
      carter: Object.freeze([1.16, 0.17, 0]),
      tapon_vaciado: Object.freeze([DRAIN.x, ANCHOR_Y.drain, DRAIN.z]),
      motor: Object.freeze([1.15, 0.6, 0]),
    });

    // La animación de gestos y las herramientas se exportan también desde aquí para quien use el
    // módulo del vano directamente (la API pública las reexporta en src/index.js).
    const BAY_HAND_TOOL_KINDS = HAND_TOOL_KINDS;
    const BAY_HAND_TOOL_PARTS = BAY_TOOL_PARTS;
    const BAY_HAND_GESTURES = GESTURE_NAMES;
    const BAY_HAND_GESTURE_MS = BAY_GESTURE_MS;





    return { resolveBayState, construirVanoConEscena, construirVanoConRespaldo, buildBay, pickBay, BAY_NOTICE, BAY_LICENSE, BAY_TRIANGLE_BUDGET, BAY_PICK_IDS, BAY_FILLER, BAY_DIPSTICK, BAY_FILTER_AXIS, BAY_UNION, BAY_DRAIN, BAY_CONSUMABLE_POSITIONS, BAY_SCENE_BUILDERS, BAY_PART_POSITIONS, BAY_HAND_TOOL_KINDS, BAY_HAND_TOOL_PARTS, BAY_HAND_GESTURES, BAY_HAND_GESTURE_MS, BAY_GESTURES, BAY_GESTURE_MS, BAY_TOOL_KINDS, BAY_TOOL_PARTS, applyBayMotion, buildHandTool };
  })();
  __gtv3d_modules["workshop-parts.js"] = (function () {
    // packages/viewer-3d/src/workshop-parts.js
    // Materiales (PBR por vértice) y constructores de geometría propia del ENTORNO de taller:
    // suelo, marcas, rejilla, ventanas, cartel, luminarias y bandeja de recogida.
    // Módulo puro y determinista (sin DOM, sin WebGL, sin reloj ni azar no determinista: la variación
    // procedural sale de hash31/valueNoise3 de light-rig.js). No contiene reglas de dominio ni
    // datos del vehículo: las cotas son de presentación y no sirven como referencia de taller.
    // Licencia: geometría procedural original de GarageTwin (ver WORKSHOP_LICENSE en workshop.js).

    const { createBuilder, setMaterial, addBox, addCylinder, addQuad, addTriangle, addLoft } = __gtv3d_modules["geometry.js"];
    const { addBeam, addChamferBox, addEllipsoid, addRevolve, addTube, addBolt, addWasher, addTorus, addRoundedRing, roundedRectPoints } = __gtv3d_modules["detail.js"];
    const { SURFACES, hash31, valueNoise3 } = __gtv3d_modules["light-rig.js"];

    // --- layout de presentación (m) -------------------------------------------------------------
    const ROOM = Object.freeze({ halfX: 8, halfZ: 6, height: 4.2, dado: 1.2, roofY: 4.2 });
    const POST_Z = 1.55;
    const POST_HEIGHT = 3.3;
    const CART = Object.freeze({ x: -1.75, z: 2.75, top: 0.99 });
    const JACK = Object.freeze({ x: 1.9, z: 2.65 });
    const TRAY = Object.freeze({ x: 1.15, z: 1.35 });
    const DRAIN = Object.freeze({ x0: -1.5, x1: 1.5, z0: 3.0, z1: 3.25, depth: 0.09 });
    const REAR_WHEEL = Object.freeze({ x: -1.265, z: 0.75, radius: 0.315 });

    // Ventanas altas de la nave (marcos en taller_paredes, cristal emisivo en taller_ventanas).
    // wall: lado de la nave; a..b: coordenada a lo largo de la pared (x en back/right-delante, z en left).
    const WINDOWS = Object.freeze([
      Object.freeze({ wall: "back", a: -6.1, b: -4.3, y0: 3.05, y1: 3.95 }),
      Object.freeze({ wall: "back", a: -3.1, b: -1.3, y0: 3.05, y1: 3.95 }),
      Object.freeze({ wall: "back", a: 0.2, b: 2.0, y0: 3.05, y1: 3.95 }),
      Object.freeze({ wall: "left", a: -4.9, b: -3.1, y0: 3.05, y1: 3.95 }),
      Object.freeze({ wall: "left", a: 2.6, b: 4.4, y0: 3.05, y1: 3.95 }),
      Object.freeze({ wall: "right", a: -4.4, b: -2.6, y0: 3.05, y1: 3.95 }),
    ]);

    // Hueco de la puerta enrollable en la pared del fondo (z = -halfZ).
    const DOOR = Object.freeze({ x0: 2.6, x1: 5.6, height: 2.85 });

    // --- materiales PBR (paleta display; el shader aplica pow(c, 2.2) -> lineal) ----------------
    // surface: SURFACES.{castAlu:1, plastic:2, rubber:3, brushed:4, painted:5, polished:6, brillo:7}
    const MATS = Object.freeze({
      concrete: { color: [0.37, 0.375, 0.38], metallic: 0, roughness: 0.9, surface: SURFACES.brushed },
      joint: { color: [0.13, 0.135, 0.14], metallic: 0, roughness: 0.94, surface: SURFACES.brushed },
      floorPaintYellow: { color: [0.84, 0.67, 0.14], metallic: 0.02, roughness: 0.62, surface: SURFACES.painted },
      floorPaintYellowWorn: { color: [0.73, 0.59, 0.15], metallic: 0.02, roughness: 0.7, surface: SURFACES.painted },
      floorPaintYellowFaded: { color: [0.62, 0.52, 0.19], metallic: 0.02, roughness: 0.78, surface: SURFACES.painted },
      floorPaintDark: { color: [0.1, 0.105, 0.11], metallic: 0.02, roughness: 0.72, surface: SURFACES.painted },
      drainSteel: { color: [0.42, 0.44, 0.47], metallic: 0.82, roughness: 0.44, surface: SURFACES.brushed },
      drainDark: { color: [0.07, 0.075, 0.08], metallic: 0.35, roughness: 0.72, surface: SURFACES.brushed },
      drainBars: { color: [0.5, 0.52, 0.55], metallic: 0.86, roughness: 0.38, surface: SURFACES.brushed },
      wallPanel: { color: [0.6, 0.62, 0.63], metallic: 0.02, roughness: 0.74, surface: SURFACES.painted },
      wallPanelAlt: { color: [0.56, 0.585, 0.6], metallic: 0.02, roughness: 0.76, surface: SURFACES.painted },
      wallPanelWarm: { color: [0.63, 0.64, 0.63], metallic: 0.02, roughness: 0.74, surface: SURFACES.painted },
      wallSeam: { color: [0.31, 0.33, 0.35], metallic: 0.25, roughness: 0.68, surface: SURFACES.brushed },
      dado: { color: [0.17, 0.25, 0.33], metallic: 0.08, roughness: 0.52, surface: SURFACES.painted },
      dadoAlt: { color: [0.155, 0.23, 0.31], metallic: 0.08, roughness: 0.54, surface: SURFACES.painted },
      dadoRail: { color: [0.1, 0.12, 0.14], metallic: 0.45, roughness: 0.42, surface: SURFACES.painted },
      kick: { color: [0.065, 0.07, 0.075], metallic: 0.1, roughness: 0.82, surface: SURFACES.rubber },
      steelDark: { color: [0.11, 0.12, 0.14], metallic: 0.55, roughness: 0.5, surface: SURFACES.brushed },
      steelBlue: { color: [0.2, 0.27, 0.36], metallic: 0.4, roughness: 0.48, surface: SURFACES.painted },
      steelZinc: { color: [0.58, 0.6, 0.63], metallic: 0.82, roughness: 0.42, surface: SURFACES.brushed },
      steelBright: { color: [0.66, 0.68, 0.72], metallic: 0.92, roughness: 0.26, surface: SURFACES.brushed },
      chrome: { color: [0.88, 0.9, 0.94], metallic: 0.97, roughness: 0.12, surface: SURFACES.polished },
      aluminum: { color: [0.7, 0.72, 0.75], metallic: 0.9, roughness: 0.3, surface: SURFACES.brushed },
      postBlue: { color: [0.12, 0.26, 0.47], metallic: 0.3, roughness: 0.44, surface: SURFACES.painted },
      postBlueDark: { color: [0.09, 0.2, 0.37], metallic: 0.3, roughness: 0.48, surface: SURFACES.painted },
      rubber: { color: [0.06, 0.062, 0.07], metallic: 0.02, roughness: 0.92, surface: SURFACES.rubber },
      rubberGrey: { color: [0.16, 0.165, 0.175], metallic: 0.02, roughness: 0.88, surface: SURFACES.rubber },
      plasticDark: { color: [0.07, 0.075, 0.085], metallic: 0.02, roughness: 0.6, surface: SURFACES.plastic },
      plasticBlue: { color: [0.16, 0.36, 0.62], metallic: 0.02, roughness: 0.5, surface: SURFACES.plastic },
      plasticYellow: { color: [0.78, 0.62, 0.14], metallic: 0.02, roughness: 0.5, surface: SURFACES.plastic },
      plasticGrey: { color: [0.42, 0.44, 0.47], metallic: 0.02, roughness: 0.58, surface: SURFACES.plastic },
      safetyYellow: { color: [0.86, 0.68, 0.14], metallic: 0.05, roughness: 0.52, surface: SURFACES.painted },
      safetyYellowWorn: { color: [0.72, 0.58, 0.16], metallic: 0.08, roughness: 0.62, surface: SURFACES.painted },
      safetyOrange: { color: [0.86, 0.46, 0.08], metallic: 0.02, roughness: 0.82, surface: SURFACES.rubber },
      safetyOrangeDark: { color: [0.62, 0.34, 0.07], metallic: 0.02, roughness: 0.86, surface: SURFACES.rubber },
      paintRed: { color: [0.68, 0.13, 0.12], metallic: 0.18, roughness: 0.46, surface: SURFACES.painted },
      paintRedDark: { color: [0.52, 0.11, 0.11], metallic: 0.18, roughness: 0.5, surface: SURFACES.painted },
      paintWorn: { color: [0.62, 0.6, 0.58], metallic: 0.55, roughness: 0.42, surface: SURFACES.brushed },
      cartRed: { color: [0.64, 0.13, 0.12], metallic: 0.16, roughness: 0.44, surface: SURFACES.painted },
      cartRedDark: { color: [0.48, 0.1, 0.1], metallic: 0.16, roughness: 0.5, surface: SURFACES.painted },
      cartDrawer: { color: [0.15, 0.16, 0.18], metallic: 0.2, roughness: 0.56, surface: SURFACES.painted },
      cartDrawerInset: { color: [0.12, 0.13, 0.15], metallic: 0.25, roughness: 0.52, surface: SURFACES.painted },
      signBlue: { color: [0.1, 0.26, 0.48], metallic: 0.08, roughness: 0.48, surface: SURFACES.painted },
      signBlueLight: { color: [0.15, 0.34, 0.58], metallic: 0.08, roughness: 0.46, surface: SURFACES.painted },
      signYellow: { color: [0.85, 0.68, 0.14], metallic: 0.04, roughness: 0.5, surface: SURFACES.painted },
      signWhite: { color: [0.86, 0.87, 0.85], metallic: 0.02, roughness: 0.5, surface: SURFACES.painted },
      signRed: { color: [0.72, 0.14, 0.12], metallic: 0.04, roughness: 0.5, surface: SURFACES.painted },
      signGreen: { color: [0.1, 0.42, 0.22], metallic: 0.04, roughness: 0.52, surface: SURFACES.painted },
      lampHousing: { color: [0.13, 0.14, 0.16], metallic: 0.5, roughness: 0.44, surface: SURFACES.brushed },
      lampFin: { color: [0.17, 0.18, 0.2], metallic: 0.55, roughness: 0.48, surface: SURFACES.brushed },
      lampGlass: { color: [0.95, 0.94, 0.86], metallic: 0, roughness: 0.35, surface: 0 },
      doorPanel: { color: [0.45, 0.49, 0.53], metallic: 0.25, roughness: 0.46, surface: SURFACES.painted },
      doorPanelAlt: { color: [0.4, 0.44, 0.48], metallic: 0.25, roughness: 0.48, surface: SURFACES.painted },
      doorFrame: { color: [0.17, 0.19, 0.22], metallic: 0.45, roughness: 0.46, surface: SURFACES.painted },
      doorGlass: { color: [0.1, 0.13, 0.16], metallic: 0.3, roughness: 0.15, surface: SURFACES.polished },
      pegboard: { color: [0.26, 0.28, 0.3], metallic: 0.15, roughness: 0.62, surface: SURFACES.painted },
      pegHole: { color: [0.06, 0.065, 0.07], metallic: 0.1, roughness: 0.7, surface: SURFACES.plastic },
      hose: { color: [0.13, 0.13, 0.14], metallic: 0.02, roughness: 0.8, surface: SURFACES.rubber },
      hoseOrange: { color: [0.78, 0.34, 0.08], metallic: 0.02, roughness: 0.72, surface: SURFACES.rubber },
      extinguisher: { color: [0.72, 0.12, 0.1], metallic: 0.2, roughness: 0.4, surface: SURFACES.painted },
      extinguisherLabel: { color: [0.84, 0.82, 0.74], metallic: 0, roughness: 0.6, surface: SURFACES.painted },
      conduit: { color: [0.56, 0.58, 0.61], metallic: 0.78, roughness: 0.44, surface: SURFACES.brushed },
      socketBox: { color: [0.78, 0.79, 0.78], metallic: 0.05, roughness: 0.55, surface: SURFACES.plastic },
      tray: { color: [0.1, 0.11, 0.13], metallic: 0.42, roughness: 0.58, surface: SURFACES.painted },
      trayRim: { color: [0.16, 0.18, 0.21], metallic: 0.55, roughness: 0.46, surface: SURFACES.painted },
      trayOil: { color: [0.2, 0.13, 0.05], metallic: 0, roughness: 0.08, surface: 0 },
      glass: { color: [0.78, 0.85, 0.92], metallic: 0, roughness: 0.3, surface: 0 },
      roofDeck: { color: [0.16, 0.18, 0.21], metallic: 0.35, roughness: 0.58, surface: SURFACES.brushed },
      shelfSteel: { color: [0.34, 0.36, 0.39], metallic: 0.6, roughness: 0.48, surface: SURFACES.brushed },
      shelfSteelLight: { color: [0.5, 0.52, 0.54], metallic: 0.62, roughness: 0.42, surface: SURFACES.brushed },
      cardboard: { color: [0.5, 0.4, 0.28], metallic: 0, roughness: 0.86, surface: SURFACES.plastic },
      drum: { color: [0.14, 0.22, 0.26], metallic: 0.35, roughness: 0.52, surface: SURFACES.painted },
      drumBand: { color: [0.84, 0.67, 0.14], metallic: 0.08, roughness: 0.55, surface: SURFACES.painted },
    });

    // --- helpers de construcción con material por zona -------------------------------------------
    function use(b, m) {
      setMaterial(b, m);
    }
    function box(b, m, center, size, chamfer = 0) {
      setMaterial(b, m);
      if (chamfer > 1e-6) addChamferBox(b, center, size, chamfer);
      else addBox(b, center, size);
    }
    function cyl(b, m, center, radius, length, axis = "y", segments = 16) {
      setMaterial(b, m);
      addCylinder(b, center, radius, length, axis, segments);
    }
    function rev(b, m, options) {
      setMaterial(b, m);
      addRevolve(b, options);
    }
    function tube(b, m, points, radius, options = {}) {
      setMaterial(b, m);
      addTube(b, points, radius, options);
    }
    function beam(b, m, from, to, width, thickness, options = {}) {
      setMaterial(b, m);
      addBeam(b, from, to, width, thickness, options);
    }
    function quad(b, m, p0, p1, p2, p3, out) {
      setMaterial(b, m);
      addQuad(b, p0, p1, p2, p3, out);
    }
    function tri(b, m, a, c, d, out) {
      setMaterial(b, m);
      addTriangle(b, a, c, d, out);
    }
    function bolt(b, m, center, axis, options = {}) {
      setMaterial(b, m);
      addBolt(b, center, axis, options);
    }
    function torus(b, m, center, axis, R, r, options = {}) {
      setMaterial(b, m);
      addTorus(b, center, axis, R, r, options);
    }
    function washer(b, m, center, axis, rIn, rOut, thickness, options = {}) {
      setMaterial(b, m);
      addWasher(b, center, axis, rIn, rOut, thickness, options);
    }
    function loft(b, m, rings, options = {}) {
      setMaterial(b, m);
      addLoft(b, rings, options);
    }
    function ellipsoid(b, m, center, radii, options = {}) {
      setMaterial(b, m);
      addEllipsoid(b, center, radii, options);
    }

    function smoothstep(e0, e1, x) {
      const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    }

    // Pendiente muy suave del suelo hacia la rejilla (m): solo en la franja próxima al desagüe.
    function floorYAt(x, z) {
      if (z <= 2.55 || z >= 3.3) return 0;
      const tz = smoothstep(2.55, 3.0, z);
      const tx = 1 - smoothstep(1.4, 2.6, Math.abs(x));
      return -0.01 * tz * tx;
    }

    function addFlatRoundedRect(b, m, cx, cz, y, hx, hz, radius, cornerSegments = 3) {
      const ring = roundedRectPoints(cx, cz, y, hx, hz, radius, cornerSegments);
      setMaterial(b, m);
      const out = [cx, y - 1, cz];
      for (let j = 0; j < ring.length; j++) addTriangle(b, [cx, y, cz], ring[j], ring[(j + 1) % ring.length], out);
    }

    // --- 1. Suelo: losa de hormigón con juntas de dilatación hundidas, pendiente y manchas --------
    function buildFloor(b) {
      const { halfX, halfZ } = ROOM;
      const SLAB = 2;
      const JOINT = 0.022;
      const NC = 5;
      const dx0 = DRAIN.x0;
      const dx1 = DRAIN.x1;
      const dz0 = DRAIN.z0;
      const dz1 = DRAIN.z1;
      const emitCell = (xa, xb, za, zb) => {
        if (xb - xa < 1e-5 || zb - za < 1e-5) return;
        const p0 = [xa, floorYAt(xa, za), za];
        const p1 = [xb, floorYAt(xb, za), za];
        const p2 = [xb, floorYAt(xb, zb), zb];
        const p3 = [xa, floorYAt(xa, zb), zb];
        const cx = (xa + xb) / 2;
        const cz = (za + zb) / 2;
        addQuad(b, p0, p1, p2, p3, [cx, floorYAt(cx, cz) - 1, cz]);
      };
      setMaterial(b, MATS.concrete);
      for (let ix = 0; ix < 8; ix++) {
        for (let iz = 0; iz < 6; iz++) {
          const sx0 = -halfX + ix * SLAB + JOINT / 2;
          const sx1 = -halfX + (ix + 1) * SLAB - JOINT / 2;
          const sz0 = -halfZ + iz * SLAB + JOINT / 2;
          const sz1 = -halfZ + (iz + 1) * SLAB - JOINT / 2;
          const cw = (sx1 - sx0) / NC;
          const cd = (sz1 - sz0) / NC;
          for (let gx = 0; gx < NC; gx++) {
            for (let gz = 0; gz < NC; gz++) {
              const xa = sx0 + gx * cw;
              const xb = xa + cw;
              const za = sz0 + gz * cd;
              const zb = za + cd;
              if (xb <= dx0 || xa >= dx1 || zb <= dz0 || za >= dz1) {
                emitCell(xa, xb, za, zb);
                continue;
              }
              // Celda recortada por el hueco de la rejilla: hasta cuatro piezas rectangulares.
              if (xa < dx0) emitCell(xa, Math.min(xb, dx0), za, zb);
              if (xb > dx1) emitCell(Math.max(xa, dx1), xb, za, zb);
              const mx0 = Math.max(xa, dx0);
              const mx1 = Math.min(xb, dx1);
              if (za < dz0) emitCell(mx0, mx1, za, Math.min(zb, dz0));
              if (zb > dz1) emitCell(mx0, mx1, Math.max(za, dz1), zb);
            }
          }
        }
      }
      // Juntas de dilatación: ranuras hundidas y oscuras entre losas de 2 m.
      setMaterial(b, MATS.joint);
      for (const jx of [-6, -4, -2, 0, 2, 4, 6]) {
        for (let z = -halfZ; z < halfZ - 1e-6; z += 0.75) {
          const z1 = Math.min(halfZ, z + 0.75);
          if (jx > dx0 && jx < dx1 && z1 > dz0 && z < dz1) continue;
          const xa = jx - JOINT / 2;
          const xb = jx + JOINT / 2;
          const y0 = floorYAt(jx, z) - 0.011;
          const y1 = floorYAt(jx, z1) - 0.011;
          addQuad(b, [xa, y0, z], [xb, y0, z], [xb, y1, z1], [xa, y1, z1], [jx, -2, (z + z1) / 2]);
        }
      }
      for (const jz of [-4, -2, 0, 2, 4]) {
        for (let x = -halfX; x < halfX - 1e-6; x += 1) {
          const x1 = Math.min(halfX, x + 1);
          if (jz > dz0 && jz < dz1 && x1 > dx0 && x < dx1) continue;
          const za = jz - JOINT / 2;
          const zb = jz + JOINT / 2;
          const y0 = floorYAt(x, jz) - 0.011;
          const y1 = floorYAt(x1, jz) - 0.011;
          addQuad(b, [x, y0, za], [x1, y0, za], [x1, y1, zb], [x, y1, zb], [(x + x1) / 2, -2, jz]);
        }
      }
    }

    function stainField(x, z) {
      const spots = [
        [0.98, 0.12, 0.7, 0.46],
        [1.15, 1.35, 0.46, 0.34],
        [-0.8, -0.08, 0.42, 0.3],
        [2.2, 2.55, 0.38, 0.32],
      ];
      let s = 0;
      for (let i = 0; i < spots.length; i++) {
        const sp = spots[i];
        const nx = (x - sp[0]) / sp[2];
        const nz = (z - sp[1]) / sp[3];
        const d2 = nx * nx + nz * nz;
        if (d2 > 2.9) continue;
        const n = valueNoise3(x * 2.1 + i * 3.7, 0.5, z * 2.1 - i * 1.9);
        const d = Math.sqrt(d2) + (n - 0.5) * 0.6;
        const v = 1 - smoothstep(0.5, 1.0, d);
        if (v > s) s = v;
      }
      return s;
    }

    // Variación procedural determinista del hormigón (albedo y rugosidad por vértice), manchas de
    // aceite/desgaste en la zona de trabajo y sombra de contacto bajo el coche (el coche no flota).
    function bakeFloorGeometry(geometry) {
      const pos = geometry.positions;
      const colors = geometry.colors;
      const mats = geometry.mats;
      if (colors === undefined || mats === undefined) return;
      const count = pos.length / 3;
      for (let v = 0; v < count; v++) {
        const x = pos[v * 3];
        const z = pos[v * 3 + 2];
        const cr = colors[v * 3];
        const cg = colors[v * 3 + 1];
        const cb = colors[v * 3 + 2];
        // Sombra de contacto bajo la carrocería (elipse suave) y bajo cada neumático.
        const dcx = (x - 0.02) / 2.35;
        const dcz = z / 1.1;
        const dc2 = dcx * dcx + dcz * dcz;
        const contact = dc2 >= 1.3 ? 0 : 1 - smoothstep(0.58, 1.14, Math.sqrt(dc2));
        let spot = 0;
        if (contact > 0 || (Math.abs(z) < 1.02)) {
          for (const wx of [-1.285, 1.285]) {
            const sxx = (x - wx) / 0.44;
            const szz = (z - 0.76) / 0.24;
            const d1 = sxx * sxx + szz * szz;
            if (d1 < 1) { const s = 1 - smoothstep(0.3, 1.0, Math.sqrt(d1)); if (s > spot) spot = s; }
            const sz2 = (z + 0.76) / 0.24;
            const d2 = sxx * sxx + sz2 * sz2;
            if (d2 < 1) { const s = 1 - smoothstep(0.3, 1.0, Math.sqrt(d2)); if (s > spot) spot = s; }
          }
        }
        if (cr < 0.2) {
          // Junta oscura: solo se oscurece bajo el coche para que la ranura siga leyéndose.
          const k = 1 - 0.55 * contact - 0.35 * spot;
          colors[v * 3] = cr * k;
          colors[v * 3 + 1] = cg * k;
          colors[v * 3 + 2] = cb * k;
          continue;
        }
        const n1 = valueNoise3(x * 0.33, 0.0, z * 0.33);
        const n2 = valueNoise3(x * 1.15, 7.3, z * 1.15);
        const shade = 0.82 + 0.26 * n1 + 0.11 * (n2 - 0.5);
        const stain = stainField(x, z);
        const k = shade * (1 - 0.62 * contact - 0.5 * spot) * (1 - 0.4 * stain);
        colors[v * 3] = cr * k * (1 + 0.14 * stain);
        colors[v * 3 + 1] = cg * k * (1 - 0.02 * stain);
        colors[v * 3 + 2] = cb * k * (1 - 0.3 * stain);
        const rough = mats[v * 4 + 1] + (n2 - 0.5) * 0.14 - 0.5 * stain;
        mats[v * 4 + 1] = rough < 0.2 ? 0.2 : rough > 0.98 ? 0.98 : rough;
      }
    }

    // --- 2. Marcas del puesto: líneas pintadas con desgaste y rayado de seguridad ---------------
    function clipPolyToRect(poly, x0, x1, z0, z1) {
      let out = poly;
      const clip = (pts, inside, intersect) => {
        const res = [];
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i];
          const c = pts[(i + 1) % pts.length];
          const ia = inside(a);
          const ic = inside(c);
          if (ia) res.push(a);
          if (ia !== ic) res.push(intersect(a, c));
        }
        return res;
      };
      const ix = (a, c, x) => [x, a[1] + ((c[1] - a[1]) * (x - a[0])) / (c[0] - a[0])];
      const iz = (a, c, z) => [a[0] + ((c[0] - a[0]) * (z - a[1])) / (c[1] - a[1]), z];
      out = clip(out, (p) => p[0] >= x0, (a, c) => ix(a, c, x0));
      out = clip(out, (p) => p[0] <= x1, (a, c) => ix(a, c, x1));
      out = clip(out, (p) => p[1] >= z0, (a, c) => iz(a, c, z0));
      out = clip(out, (p) => p[1] <= z1, (a, c) => iz(a, c, z1));
      return out;
    }

    function addFlatPoly(b, m, poly, y, up = true) {
      if (poly.length < 3) return;
      setMaterial(b, m);
      const out = up ? [poly[0][0], y - 1, poly[0][1]] : [poly[0][0], y + 1, poly[0][1]];
      for (let i = 1; i < poly.length - 1; i++) {
        addTriangle(b, [poly[0][0], y, poly[0][1]], [poly[i][0], y, poly[i][1]], [poly[i + 1][0], y, poly[i + 1][1]], out);
      }
    }

    function buildMarkings(b) {
      const y = 0.0045;
      const halfX = 3.2;
      const halfZ = 2.2;
      const line = 0.1;
      const variants = [MATS.floorPaintYellow, MATS.floorPaintYellowWorn, MATS.floorPaintYellowFaded];
      const strip = (x0, z0, x1, z1, alongX) => {
        const len = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
        const parts = Math.max(1, Math.round(len / 0.4));
        for (let i = 0; i < parts; i++) {
          const t0 = i / parts;
          const t1 = (i + 1) / parts;
          const px0 = alongX ? x0 + (x1 - x0) * t0 : x0;
          const px1 = alongX ? x0 + (x1 - x0) * t1 : x1;
          const pz0 = alongX ? z0 : z0 + (z1 - z0) * t0;
          const pz1 = alongX ? z1 : z0 + (z1 - z0) * t1;
          const pick = hash31(px0 * 3.1, 1.7, pz0 * 2.3);
          const m = pick < 0.56 ? variants[0] : pick < 0.86 ? variants[1] : variants[2];
          quad(b, m, [px0, y, pz0], [px1, y, pz0], [px1, y, pz1], [px0, y, pz1], [(px0 + px1) / 2, -1, (pz0 + pz1) / 2]);
        }
      };
      strip(-halfX, -halfZ, halfX, -halfZ + line, true);
      strip(-halfX, halfZ - line, halfX, halfZ, true);
      strip(-halfX, -halfZ + line, -halfX + line, halfZ - line, false);
      strip(halfX - line, -halfZ + line, halfX, halfZ - line, false);
      // Zona de rayado de seguridad delante de la rejilla (franjas diagonales amarillo/negro).
      const hx0 = -1.7;
      const hx1 = 1.7;
      const hz0 = 3.42;
      const hz1 = 3.84;
      const py = 0.004;
      quad(b, MATS.floorPaintYellow, [hx0, py, hz0], [hx1, py, hz0], [hx1, py, hz1], [hx0, py, hz1], [0, -1, 3.6]);
      const step = 0.24;
      const w = 0.115;
      for (let c = hx0 - hz1; c < hx1 - hz0; c += step) {
        const poly = [
          [c + hz0, hz0],
          [c + w + hz0, hz0],
          [c + w + hz1, hz1],
          [c + hz1, hz1],
        ];
        const clipped = clipPolyToRect(poly, hx0, hx1, hz0, hz1);
        addFlatPoly(b, MATS.floorPaintDark, clipped, py + 0.0004);
      }
      // Pequeñas marcas de esquina interiores (sin texto).
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const cx = sx * (halfX - line - 0.24);
          const cz = sz * (halfZ - line - 0.24);
          quad(b, MATS.floorPaintYellowWorn, [cx - 0.1, y, cz - 0.025], [cx + 0.1, y, cz - 0.025], [cx + 0.1, y, cz + 0.025], [cx - 0.1, y, cz + 0.025], [cx, -1, cz]);
        }
      }
    }

    // --- 3. Rejilla de desagüe: marco de acero, cubeta hundida y barras -------------------------
    function buildDrain(b) {
      const { x0, x1, z0, z1, depth } = DRAIN;
      const frameW = 0.05;
      const topY = 0.004;
      const bottomY = -depth;
      // Marco perimetral (pletina de acero con chaflán).
      box(b, MATS.drainSteel, [0, topY - 0.016, z0 + frameW / 2], [x1 - x0 + frameW * 2, 0.036, frameW], 0.008);
      box(b, MATS.drainSteel, [0, topY - 0.016, z1 - frameW / 2], [x1 - x0 + frameW * 2, 0.036, frameW], 0.008);
      box(b, MATS.drainSteel, [x0 + frameW / 2, topY - 0.016, (z0 + z1) / 2], [frameW, 0.036, z1 - z0 - frameW * 2], 0.008);
      box(b, MATS.drainSteel, [x1 - frameW / 2, topY - 0.016, (z0 + z1) / 2], [frameW, 0.036, z1 - z0 - frameW * 2], 0.008);
      // Paredes interiores de la cubeta y fondo.
      const ix0 = x0 + frameW;
      const ix1 = x1 - frameW;
      const iz0 = z0 + frameW;
      const iz1 = z1 - frameW;
      const wallH = topY - 0.006 - bottomY;
      const wy = bottomY + wallH / 2;
      box(b, MATS.drainDark, [0, wy, iz0 + 0.012], [ix1 - ix0, wallH, 0.024], 0);
      box(b, MATS.drainDark, [0, wy, iz1 - 0.012], [ix1 - ix0, wallH, 0.024], 0);
      box(b, MATS.drainDark, [ix0 + 0.012, wy, (iz0 + iz1) / 2], [0.024, wallH, iz1 - iz0], 0);
      box(b, MATS.drainDark, [ix1 - 0.012, wy, (iz0 + iz1) / 2], [0.024, wallH, iz1 - iz0], 0);
      quad(b, MATS.drainDark, [ix0, bottomY, iz0], [ix1, bottomY, iz0], [ix1, bottomY, iz1], [ix0, bottomY, iz1], [0, bottomY - 1, (iz0 + iz1) / 2]);
      // Sedimento y brillo de aceite en el fondo.
      quad(b, MATS.trayOil, [ix0 + 0.05, bottomY + 0.002, iz0 + 0.035], [ix1 - 0.05, bottomY + 0.002, iz0 + 0.035], [ix1 - 0.05, bottomY + 0.002, iz1 - 0.035], [ix0 + 0.05, bottomY + 0.002, iz1 - 0.035], [0, bottomY - 1, (iz0 + iz1) / 2]);
      // Tornillos de fijación del marco en las cuatro esquinas.
      for (const sx of [x0 + 0.027, x1 - 0.027]) {
        for (const sz of [z0 + 0.027, z1 - 0.027]) {
          bolt(b, MATS.steelDark, [sx + (sx < 0 ? -frameW * 0.35 : frameW * 0.35), topY + 0.002, sz], "y", { radius: 0.009, height: 0.007, washerRadius: 0.015, washerHeight: 0.003, washerSegments: 10 });
        }
      }
    }

    function buildDrainBars(b) {
      const { x0, x1, z0, z1 } = DRAIN;
      const barZ = (z0 + z1) / 2;
      const len = z1 - z0 - 0.13;
      setMaterial(b, MATS.drainBars);
      for (let x = x0 + 0.105; x <= x1 - 0.1; x += 0.13) {
        addChamferBox(b, [x, -0.002, barZ], [0.045, 0.014, len], 0.004);
      }
      // Travesaños de refuerzo bajo las barras.
      box(b, MATS.drainDark, [0, -0.022, barZ - 0.055], [x1 - x0 - 0.16, 0.014, 0.024], 0);
      box(b, MATS.drainDark, [0, -0.022, barZ + 0.055], [x1 - x0 - 0.16, 0.014, 0.024], 0);
    }

    // --- 4. Ventanas altas: cristal emisivo suave (los marcos van en taller_paredes) ------------
    function buildWindows(b) {
      setMaterial(b, MATS.glass);
      for (const w of WINDOWS) {
        const ya = w.y0 + 0.05;
        const yb = w.y1 - 0.05;
        const mid = (w.a + w.b) / 2;
        const gap = 0.035;
        const panes = [
          [w.a + 0.05, mid - gap],
          [mid + gap, w.b - 0.05],
        ];
        for (const [a, c] of panes) {
          if (c - a < 0.05) continue;
          if (w.wall === "back") {
            const z = -ROOM.halfZ + 0.035;
            addQuad(b, [a, ya, z], [c, ya, z], [c, yb, z], [a, yb, z], [mid, (ya + yb) / 2, -ROOM.halfZ - 2]);
          } else if (w.wall === "left") {
            const x = -ROOM.halfX + 0.035;
            addQuad(b, [x, ya, a], [x, ya, c], [x, yb, c], [x, yb, a], [-ROOM.halfX - 2, (ya + yb) / 2, mid]);
          } else {
            const x = ROOM.halfX - 0.035;
            addQuad(b, [x, ya, a], [x, ya, c], [x, yb, c], [x, yb, a], [ROOM.halfX + 2, (ya + yb) / 2, mid]);
          }
        }
      }
    }

    // --- 5. Cartel de zona: marco con relieve y bisel, panel pintado con franja y pictograma -----
    function buildSign(b) {
      const x = -ROOM.halfX + 0.05;
      // Marco con relieve (cuatro barras achaflanadas).
      box(b, MATS.steelBlue, [x - 0.015, 3.03, 0], [0.11, 0.09, 2.34], 0.012);
      box(b, MATS.steelBlue, [x - 0.015, 2.27, 0], [0.11, 0.09, 2.34], 0.012);
      box(b, MATS.steelBlue, [x - 0.015, 2.65, -1.105], [0.11, 0.85, 0.09], 0.012);
      box(b, MATS.steelBlue, [x - 0.015, 2.65, 1.105], [0.11, 0.85, 0.09], 0.012);
      // Panel pintado con bisel.
      box(b, MATS.signBlue, [x, 2.65, 0], [0.05, 0.64, 2.06], 0.012);
      box(b, MATS.signBlueLight, [x + 0.03, 2.69, 0], [0.014, 0.5, 1.9], 0.005);
      // Pictograma genérico (propio, sin texto): coche sobre elevador de dos columnas.
      const px = x + 0.042;
      const pz = -0.12;
      for (const side of [-1, 1]) {
        box(b, MATS.signWhite, [px, 2.68, pz + side * 0.44], [0.012, 0.3, 0.05], 0.004);
        box(b, MATS.signWhite, [px, 2.535, pz + side * 0.44], [0.016, 0.035, 0.12], 0.004);
        box(b, MATS.signYellow, [px + 0.004, 2.625, pz + side * 0.3], [0.012, 0.032, 0.22], 0.004);
      }
      box(b, MATS.signWhite, [px + 0.008, 2.74, pz], [0.014, 0.1, 0.58], 0.03);
      box(b, MATS.signWhite, [px + 0.008, 2.805, pz], [0.014, 0.06, 0.32], 0.025);
      for (const dz of [-0.19, 0.19]) {
        cyl(b, MATS.plasticDark, [px + 0.012, 2.695, pz + dz], 0.05, 0.016, "x", 18);
        washer(b, MATS.signWhite, [px + 0.02, 2.695, pz + dz], "x", 0.024, 0.04, 0.006, { segments: 16 });
      }
    }

    function buildSignStripe(b) {
      const x = -ROOM.halfX + 0.085;
      box(b, MATS.signYellow, [x, 2.4, 0], [0.016, 0.1, 1.92], 0.004);
      // Pequeños tornillos del panel en las esquinas.
      for (const sz of [-0.93, 0.93]) {
        washer(b, MATS.steelZinc, [x + 0.009, 2.4, sz], "x", 0.008, 0.018, 0.005, { segments: 10 });
      }
    }

    // --- 6. Luminarias: carcasa con aletas, tirantes y rejilla; difusor emisivo aparte ----------
    function buildLamps(b) {
      for (const z of [-2.8, 2.8]) {
        box(b, MATS.lampHousing, [0, 3.94, z], [2.4, 0.09, 0.3], 0.025);
        for (const sx of [-1, 1]) box(b, MATS.lampFin, [sx * 1.2, 3.93, z], [0.055, 0.13, 0.33], 0.012);
        for (let i = 0; i < 11; i++) {
          const fx = -1.05 + i * 0.21;
          box(b, MATS.lampFin, [fx, 4.015, z], [0.028, 0.06, 0.26], 0);
        }
        // Tirantes roscados con tuerca y placa de anclaje al techo.
        for (const sx of [-0.85, 0.85]) {
          cyl(b, MATS.steelZinc, [sx, 4.125, z], 0.008, 0.17, "y", 8);
          cyl(b, MATS.steelDark, [sx, 4.035, z], 0.017, 0.02, "y", 6);
          box(b, MATS.steelDark, [sx, 4.19, z], [0.11, 0.02, 0.08], 0.004);
        }
        // Rejilla/parrilla de protección bajo la carcasa.
        box(b, MATS.lampFin, [0, 3.885, z - 0.13], [2.3, 0.024, 0.018], 0);
        box(b, MATS.lampFin, [0, 3.885, z + 0.13], [2.3, 0.024, 0.018], 0);
        box(b, MATS.lampFin, [-1.15, 3.885, z], [0.018, 0.024, 0.26], 0);
        box(b, MATS.lampFin, [1.15, 3.885, z], [0.018, 0.024, 0.26], 0);
        for (const dz of [-0.065, 0, 0.065]) box(b, MATS.lampFin, [0, 3.884, z + dz], [2.2, 0.014, 0.012], 0);
        for (let i = 0; i < 9; i++) {
          box(b, MATS.lampFin, [-1.0 + i * 0.25, 3.887, z], [0.012, 0.012, 0.24], 0);
        }
      }
    }

    function buildLampDiffuser(b) {
      for (const z of [-2.8, 2.8]) {
        box(b, MATS.lampGlass, [0, 3.905, z], [2.22, 0.018, 0.22], 0.006);
      }
    }

    // --- 7. Bandeja de recogida de aceite con borde enrollado, asa y pico -----------------------
    function buildTray(b) {
      const cx = TRAY.x;
      const cz = TRAY.z;
      const rr = (y, hx, hz, r) => roundedRectPoints(cx, cz, y, hx, hz, r, 3);
      const rings = [
        rr(0.006, 0.228, 0.162, 0.05),
        rr(0.03, 0.258, 0.186, 0.058),
        rr(0.088, 0.266, 0.192, 0.06),
        rr(0.1, 0.279, 0.205, 0.066),
        rr(0.108, 0.276, 0.202, 0.064),
        rr(0.1, 0.258, 0.186, 0.058),
        rr(0.03, 0.244, 0.172, 0.054),
        rr(0.022, 0.224, 0.154, 0.05),
      ];
      loft(b, MATS.tray, rings, { capStart: true, capEnd: true });
      // Borde superior reforzado.
      setMaterial(b, MATS.trayRim);
      addRoundedRing(b, [cx, 0.104, cz], "y", 0.236, 0.008, 0.008, { segments: 28, tubeSegments: 8 });
      // Pico vertedor en la esquina +x/+z.
      beam(b, MATS.trayRim, [cx + 0.2, 0.104, cz + 0.155], [cx + 0.33, 0.118, cz + 0.25], 0.1, 0.022);
      beam(b, MATS.tray, [cx + 0.235, 0.112, cz + 0.178], [cx + 0.31, 0.122, cz + 0.238], 0.064, 0.01);
      // Asa tubular en el lado opuesto con funda de goma.
      const hx = cx - 0.255;
      tube(b, MATS.steelZinc, [
        [hx, 0.072, cz - 0.085],
        [hx - 0.065, 0.09, cz - 0.075],
        [hx - 0.085, 0.095, cz],
        [hx - 0.065, 0.09, cz + 0.075],
        [hx, 0.072, cz + 0.085],
      ], 0.011, { segments: 10, capStart: false, capEnd: false });
      tube(b, MATS.rubber, [
        [hx - 0.078, 0.0936, cz - 0.045],
        [hx - 0.085, 0.095, cz],
        [hx - 0.078, 0.0936, cz + 0.045],
      ], 0.015, { segments: 10, radii: [0.014, 0.016, 0.014] });
      // Refuerzos laterales del casco.
      for (const sz of [-1, 1]) {
        box(b, MATS.trayRim, [cx, 0.06, cz + sz * 0.205], [0.28, 0.012, 0.018], 0.004);
      }
    }

    function buildTrayOil(b) {
      addFlatRoundedRect(b, MATS.trayOil, TRAY.x, TRAY.z, 0.055, 0.235, 0.165, 0.05, 3);
    }

    return { use, box, cyl, rev, tube, beam, quad, tri, bolt, torus, washer, loft, ellipsoid, floorYAt, buildFloor, bakeFloorGeometry, buildMarkings, buildDrain, buildDrainBars, buildWindows, buildSign, buildSignStripe, buildLamps, buildLampDiffuser, buildTray, buildTrayOil, ROOM, POST_Z, POST_HEIGHT, CART, JACK, TRAY, DRAIN, REAR_WHEEL, WINDOWS, DOOR, MATS };
  })();
  __gtv3d_modules["workshop-room.js"] = (function () {
    // packages/viewer-3d/src/workshop-room.js
    // Constructores propios de la nave: paredes con paneles y juntas, zócalo con bisel, puerta
    // enrollable, marcos de ventanas, conductos, manguera de aire, extintor, paneles de herramientas,
    // señalización con pictogramas propios (sin texto), estructura de cubierta y almacén de taller.
    // Módulo puro y determinista; geometría procedural original de GarageTwin.

    const { ROOM, WINDOWS, DOOR, MATS, box, cyl, rev, tube, beam, quad, tri, bolt, torus, washer, loft, ellipsoid, floorYAt } = __gtv3d_modules["workshop-parts.js"];
    const { addChamferBox } = __gtv3d_modules["detail.js"];
    const { hash31 } = __gtv3d_modules["light-rig.js"];

    const HX = ROOM.halfX;
    const HZ = ROOM.halfZ;
    const WALL_IN = 0.016;

    // Punto sobre una pared empujado hacia el interior de la nave (inset en m).
    function wallPoint(wall, u, y, inset = 0) {
      if (wall === "left") return [-HX + inset, y, u];
      if (wall === "right") return [HX - inset, y, u];
      if (wall === "back") return [u, y, -HZ + inset];
      return [u, y, HZ - inset];
    }

    function wallLength(wall) {
      return wall === "back" || wall === "front" ? HX * 2 : HZ * 2;
    }

    // Punto exterior (detrás del muro) para orientar la normal hacia el interior de la nave: el
    // parámetro `outwardFrom` de addQuad indica el lado opuesto a la normal resultante.
    function wallOutside(wall, u, y) {
      if (wall === "left") return [-HX - 2, y, u];
      if (wall === "right") return [HX + 2, y, u];
      if (wall === "back") return [u, y, -HZ - 2];
      return [u, y, HZ + 2];
    }

    function wallPanelQuad(b, m, wall, u0, u1, y0, y1, inset) {
      const p0 = wallPoint(wall, u0, y0, inset);
      const p1 = wallPoint(wall, u1, y0, inset);
      const p2 = wallPoint(wall, u1, y1, inset);
      const p3 = wallPoint(wall, u0, y1, inset);
      quad(b, m, p0, p1, p2, p3, wallOutside(wall, (u0 + u1) / 2, (y0 + y1) / 2));
    }

    // Caja alineada con una pared: largo a lo largo de la pared, fondo (profundidad) hacia dentro.
    function wallBox(b, m, wall, u, y, sizeAlong, height, depth, inset, chamfer = 0.01) {
      const c = wallPoint(wall, u, y, inset + depth / 2);
      const size = wall === "left" || wall === "right" ? [depth, height, sizeAlong] : [sizeAlong, height, depth];
      box(b, m, c, size, chamfer);
    }

    // --- Paredes --------------------------------------------------------------------------------
    function buildWalls(b) {
      const walls = ["left", "right", "back", "front"];
      const palette = [MATS.wallPanel, MATS.wallPanelAlt, MATS.wallPanelWarm];
      const dado = ROOM.dado;
      const midY = 2.25;

      for (const wall of walls) {
        const len = wallLength(wall);
        const n = Math.round(len);
        const u0 = -len / 2;
        for (let i = 0; i < n; i++) {
          const ua = u0 + i;
          const ub = ua + 1;
          const pick = hashPick(ua * 1.7 + (wall === "left" ? 3 : wall === "right" ? 5 : wall === "back" ? 7 : 9));
          const m = palette[pick];
          wallPanelQuad(b, m, wall, ua + 0.014, ub - 0.014, dado + 0.003, midY - 0.028, WALL_IN);
          wallPanelQuad(b, m, wall, ua + 0.014, ub - 0.014, midY + 0.028, ROOM.height, WALL_IN);
          // Junta vertical oscura entre paneles.
          wallPanelQuad(b, MATS.wallSeam, wall, ub - 0.014, ub + 0.014, dado, ROOM.height, WALL_IN - 0.008);
        }
        // Junta horizontal intermedia (perfil metálico).
        wallBox(b, MATS.steelBlue, wall, 0, midY, len, 0.055, 0.045, WALL_IN - 0.012, 0.008);
        // Zócalo superior de transición de la pared pintada.
        wallBox(b, MATS.steelDark, wall, 0, dado + 0.015, len, 0.03, 0.03, WALL_IN - 0.005, 0.006);
      }

      // Pilastras de esquina.
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          box(b, MATS.steelBlue, [sx * (HX - 0.1), (dado + ROOM.height) / 2, sz * (HZ - 0.1)], [0.22, ROOM.height - dado, 0.22], 0.015);
          box(b, MATS.steelDark, [sx * (HX - 0.1), dado / 2 + 0.01, sz * (HZ - 0.1)], [0.26, dado - 0.02, 0.26], 0.015);
        }
      }

      buildWindowFrames(b);
      buildRollDoor(b);
      buildConduits(b);
      buildHoseReel(b);
      buildExtinguisher(b);
      buildPegboards(b);
      buildWallSigns(b);
    }

    function hashPick(v) {
      // Determinista (hash31 de light-rig.js), sin azar no determinista.
      const f = hash31(v, 3.1, 7.7);
      return f < 0.34 ? 0 : f < 0.67 ? 1 : 2;
    }

    function buildWindowFrames(b) {
      for (const w of WINDOWS) {
        const wall = w.wall;
        const mid = (w.a + w.b) / 2;
        const width = w.b - w.a;
        const ymid = (w.y0 + w.y1) / 2;
        const h = w.y1 - w.y0;
        // Marco exterior con alféizar y dintel; parteluz central.
        wallBox(b, MATS.doorFrame, wall, mid, w.y0 - 0.02, width + 0.18, 0.075, 0.15, WALL_IN, 0.012);
        wallBox(b, MATS.steelZinc, wall, mid, w.y0 - 0.06, width + 0.26, 0.028, 0.2, WALL_IN + 0.02, 0);
        wallBox(b, MATS.doorFrame, wall, mid, w.y1 + 0.025, width + 0.14, 0.06, 0.13, WALL_IN, 0);
        wallBox(b, MATS.doorFrame, wall, w.a - 0.03, ymid, 0.06, h + 0.08, 0.12, WALL_IN, 0);
        wallBox(b, MATS.doorFrame, wall, w.b + 0.03, ymid, 0.06, h + 0.08, 0.12, WALL_IN, 0);
        wallBox(b, MATS.doorFrame, wall, mid, ymid, 0.045, h, 0.085, WALL_IN + 0.005, 0);
        // Travesaño horizontal a 2/3 de altura.
        wallBox(b, MATS.doorFrame, wall, mid, w.y0 + h * 0.66, width, 0.04, 0.075, WALL_IN + 0.005, 0);
      }
    }

    function buildRollDoor(b) {
      const x0 = DOOR.x0;
      const x1 = DOOR.x1;
      const mid = (x0 + x1) / 2;
      const width = x1 - x0;
      const h = DOOR.height;
      const wall = "back";
      // Guías laterales y carcasa superior del enrollado.
      wallBox(b, MATS.doorFrame, wall, x0 - 0.075, h / 2, 0.15, h + 0.04, 0.16, WALL_IN, 0.014);
      wallBox(b, MATS.doorFrame, wall, x1 + 0.075, h / 2, 0.15, h + 0.04, 0.16, WALL_IN, 0.014);
      wallBox(b, MATS.doorFrame, wall, mid, h + 0.18, width + 0.36, 0.36, 0.24, WALL_IN, 0.045);
      // Motor y eje lateral del enrollado.
      box(b, MATS.steelDark, [x1 + 0.16, h + 0.19, -HZ + 0.24], [0.3, 0.22, 0.22], 0.04);
      cyl(b, MATS.steelZinc, [x1 + 0.345, h + 0.19, -HZ + 0.2], 0.07, 0.16, "x", 16);
      // Lamas horizontales (16 lamas de 0,165 m con junta).
      const slatH = 0.165;
      for (let k = 0; k < 16; k++) {
        const yc = 0.075 + slatH / 2 + k * (slatH + 0.006);
        const m = k % 2 === 0 ? MATS.doorPanel : MATS.doorPanelAlt;
        box(b, m, [mid, yc, -HZ + 0.045 + (k % 2) * 0.006], [width - 0.05, slatH, 0.045], 0.014);
      }
      // Ventanas de la puerta (fila superior) y junta de goma inferior.
      for (const dx of [-0.95, 0, 0.95]) {
        box(b, MATS.doorGlass, [mid + dx, 2.205, -HZ + 0.073], [0.56, 0.1, 0.016], 0.006);
        box(b, MATS.doorFrame, [mid + dx, 2.205, -HZ + 0.066], [0.6, 0.13, 0.012], 0.004);
      }
      box(b, MATS.rubber, [mid, 0.028, -HZ + 0.05], [width - 0.05, 0.05, 0.065], 0.01);
      // Asidero y cerradura.
      box(b, MATS.steelBright, [mid, 0.2, -HZ + 0.085], [0.24, 0.035, 0.03], 0.008);
      cyl(b, MATS.steelZinc, [mid + 0.2, 0.2, -HZ + 0.08], 0.025, 0.03, "z", 14);
      // Rieles de guía inferiores.
      wallBox(b, MATS.steelZinc, wall, x0 - 0.075, 0.02, 0.2, 0.04, 0.2, WALL_IN + 0.005, 0.008);
      wallBox(b, MATS.steelZinc, wall, x1 + 0.075, 0.02, 0.2, 0.04, 0.2, WALL_IN + 0.005, 0.008);
    }

    function buildConduits(b) {
      const yRun = 2.13;
      // Línea principal en la pared del fondo.
      tube(b, MATS.conduit, [
        [-HX + 0.2, yRun, -HZ + 0.05],
        [HX - 0.2, yRun, -HZ + 0.05],
      ], 0.02, { segments: 10, capStart: false, capEnd: false });
      for (const jx of [-5.6, -2.2, 1.1, 6.9]) {
        box(b, MATS.steelZinc, [jx, yRun, -HZ + 0.075], [0.16, 0.14, 0.07], 0);
      }
      // Derivaciones verticales y cajas de enchufe en la pared del fondo.
      for (const sx of [-0.55, 6.75]) {
        tube(b, MATS.conduit, [
          [sx, yRun, -HZ + 0.05],
          [sx, 1.53, -HZ + 0.05],
        ], 0.016, { segments: 8, capStart: false, capEnd: false });
        box(b, MATS.socketBox, [sx, 1.46, -HZ + 0.06], [0.17, 0.11, 0.045], 0.012);
        cyl(b, MATS.plasticDark, [sx, 1.46, -HZ + 0.088], 0.035, 0.014, "z", 16);
        box(b, MATS.plasticGrey, [sx + 0.055, 1.46, -HZ + 0.086], [0.025, 0.045, 0.012], 0.004);
      }
      // Línea en la pared izquierda y bajada junto al cartel.
      tube(b, MATS.conduit, [
        [-HX + 0.05, yRun, -HZ + 0.2],
        [-HX + 0.05, yRun, HZ - 0.2],
      ], 0.02, { segments: 10, capStart: false, capEnd: false });
      for (const jz of [-4.6, -1.5, 2.2, 4.8]) {
        box(b, MATS.steelZinc, [-HX + 0.075, yRun, jz], [0.07, 0.14, 0.16], 0);
      }
      tube(b, MATS.conduit, [
        [-HX + 0.05, yRun, 1.35],
        [-HX + 0.05, 1.53, 1.35],
      ], 0.016, { segments: 8, capStart: false, capEnd: false });
      box(b, MATS.socketBox, [-HX + 0.06, 1.46, 1.35], [0.045, 0.11, 0.17], 0.012);
      cyl(b, MATS.plasticDark, [-HX + 0.088, 1.46, 1.35], 0.035, 0.014, "x", 16);
      // Abrazaderas del conducto.
      for (const cx of [-4.0, 0.2, 3.1, 5.0]) {
        box(b, MATS.steelDark, [cx, yRun, -HZ + 0.045], [0.035, 0.065, 0.055], 0);
      }
      for (const cz of [-3.2, 0.1, 3.4]) {
        box(b, MATS.steelDark, [-HX + 0.045, yRun, cz], [0.055, 0.065, 0.035], 0);
      }
    }

    function buildHoseReel(b) {
      const rx = -3.72;
      const ry = 1.86;
      const wall = "back";
      // Soporte mural y brazo.
      wallBox(b, MATS.doorFrame, wall, rx, ry, 0.2, 0.56, 0.05, WALL_IN, 0.012);
      box(b, MATS.steelDark, [rx, ry + 0.02, -HZ + 0.12], [0.11, 0.14, 0.18], 0.015);
      // Discos laterales y tambor.
      cyl(b, MATS.paintRed, [rx, ry, -HZ + 0.235], 0.175, 0.016, "z", 12);
      cyl(b, MATS.paintRed, [rx, ry, -HZ + 0.345], 0.175, 0.016, "z", 12);
      cyl(b, MATS.steelDark, [rx, ry, -HZ + 0.29], 0.11, 0.1, "z", 12);
      // Manguera enrollada (anillos) y tramo colgante con boquilla.
      for (let k = 0; k < 2; k++) {
        torus(b, MATS.hose, [rx, ry, -HZ + 0.272 + k * 0.032], "z", 0.125 + k * 0.011, 0.016, { segments: 14, tubeSegments: 5 });
      }
      tube(b, MATS.hose, [
        [rx - 0.04, ry - 0.09, -HZ + 0.3],
        [rx - 0.06, ry - 0.26, -HZ + 0.33],
        [rx - 0.04, ry - 0.44, -HZ + 0.36],
        [rx - 0.01, ry - 0.6, -HZ + 0.38],
        [rx + 0.02, ry - 0.72, -HZ + 0.4],
      ], 0.012, { segments: 8 });
      rev(b, MATS.steelZinc, {
        center: [rx + 0.02, ry - 0.9, -HZ + 0.4],
        axis: "y",
        segments: 12,
        profile: [[0, 0], [0.012, 0], [0.022, 0.05], [0.022, 0.09], [0.014, 0.1], [0.014, 0.17], [0, 0.17]],
      });
      // Manivela.
      tube(b, MATS.steelZinc, [
        [rx + 0.12, ry + 0.05, -HZ + 0.37],
        [rx + 0.21, ry + 0.05, -HZ + 0.39],
        [rx + 0.21, ry + 0.13, -HZ + 0.39],
      ], 0.011, { segments: 8 });
    }

    function buildExtinguisher(b) {
      const ex = -HX + 0.115;
      const ez = 1.98;
      const y0 = 1.17;
      // Soporte mural con abrazadera.
      box(b, MATS.steelDark, [ex - 0.045, 1.5, ez], [0.05, 0.52, 0.16], 0.01);
      box(b, MATS.steelDark, [ex, 1.58, ez], [0.2, 0.045, 0.2], 0.012);
      box(b, MATS.steelDark, [ex, 1.2, ez], [0.19, 0.35, 0.21], 0.02);
      // Cuerpo rojo con hombro y cuello.
      rev(b, MATS.extinguisher, {
        center: [ex, y0, ez],
        axis: "y",
        segments: 16,
        profile: [
          [0, 0],
          [0.068, 0],
          [0.078, 0.018],
          [0.078, 0.37],
          [0.068, 0.44],
          [0.044, 0.5],
          [0.03, 0.52],
          [0.03, 0.57],
          [0, 0.57],
        ],
      });
      cyl(b, MATS.extinguisherLabel, [ex, y0 + 0.21, ez], 0.0795, 0.085, "y", 16);
      // Válvula, mango y pasador.
      box(b, MATS.steelDark, [ex, y0 + 0.6, ez], [0.075, 0.085, 0.11], 0.012);
      beam(b, MATS.steelZinc, [ex, y0 + 0.62, ez - 0.02], [ex + 0.02, y0 + 0.6, ez + 0.16], 0.05, 0.018);
      beam(b, MATS.steelDark, [ex, y0 + 0.645, ez - 0.01], [ex, y0 + 0.635, ez + 0.12], 0.04, 0.014);
      cyl(b, MATS.chrome, [ex + 0.045, y0 + 0.6, ez], 0.02, 0.035, "x", 14);
      // Manguera y boquilla.
      tube(b, MATS.rubber, [
        [ex, y0 + 0.58, ez - 0.05],
        [ex + 0.02, y0 + 0.5, ez - 0.09],
        [ex + 0.02, y0 + 0.36, ez - 0.1],
        [ex + 0.01, y0 + 0.24, ez - 0.085],
      ], 0.013, { segments: 8 });
      rev(b, MATS.plasticDark, {
        center: [ex + 0.01, y0 + 0.17, ez - 0.085],
        axis: "y",
        segments: 12,
        profile: [[0, 0], [0.016, 0.01], [0.026, 0.06], [0.02, 0.07], [0, 0.07]],
      });
    }

    function buildPegboards(b) {
      const boards = [
        { wall: "back", u: 6.68, y: 2.0, w: 1.48, h: 1.05 },
        { wall: "left", u: -1.45, y: 1.76, w: 1.3, h: 0.78 },
      ];
      for (const bd of boards) {
        const { wall, u, y, w, h } = bd;
        wallBox(b, MATS.doorFrame, wall, u, y + h / 2 + 0.025, w + 0.1, 0.055, 0.055, WALL_IN, 0.01);
        wallBox(b, MATS.doorFrame, wall, u, y - h / 2 - 0.025, w + 0.1, 0.055, 0.055, WALL_IN, 0.01);
        wallBox(b, MATS.doorFrame, wall, u - w / 2 - 0.025, y, 0.055, h, 0.055, WALL_IN, 0.01);
        wallBox(b, MATS.doorFrame, wall, u + w / 2 + 0.025, y, 0.055, h, 0.055, WALL_IN, 0.01);
        wallBox(b, MATS.pegboard, wall, u, y, w, h, 0.028, WALL_IN + 0.01, 0.008);
        // Taladros de la placa perforada (muestra ordenada).
        for (let i = 0; i < 4; i++) {
          for (let j = 0; j < 3; j++) {
            const pu = u - w / 2 + 0.16 + i * ((w - 0.32) / 3);
            const py = y - h / 2 + 0.15 + j * ((h - 0.28) / 2);
            wallPanelQuad(b, MATS.pegHole, wall, pu - 0.009, pu + 0.009, py - 0.009, py + 0.009, WALL_IN + 0.042);
          }
        }
        // Herramientas colgadas (pictogramas propios en relieve) solo en el panel del fondo.
        const toolMat = MATS.steelBright;
        const p = (du, dy) => wallPoint(wall, u + du, y + dy, WALL_IN + 0.052);
        if (wall === "back") {
          const zAxis = "z";
          washer(b, toolMat, p(-0.42, 0.02), zAxis, 0.022, 0.042, 0.014, { segments: 10 });
          beam(b, toolMat, p(-0.42, 0.0), p(-0.3, -0.18), 0.014, 0.038, { up: [0, 0, 1] });
          beam(b, toolMat, p(-0.3, -0.18), p(-0.24, -0.1), 0.02, 0.016, { up: [0, 0, 1] });
          // Segunda llave (estrella).
          washer(b, toolMat, p(0.05, 0.12), zAxis, 0.018, 0.036, 0.014, { segments: 10 });
          beam(b, toolMat, p(0.07, 0.09), p(0.22, -0.12), 0.014, 0.034, { up: [0, 0, 1] });
          washer(b, toolMat, p(0.24, -0.15), zAxis, 0.018, 0.036, 0.014, { segments: 10 });
          // Destornillador (mango + vástago).
          box(b, MATS.plasticYellow, [p(0.47, 0.05)[0] + 0.02, p(0.47, 0.05)[1], p(0.47, 0.05)[2] + 0.02], [0.035, 0.14, 0.03], 0.012);
          beam(b, toolMat, p(0.47, -0.03), p(0.47, -0.25), 0.012, 0.026, { up: [0, 0, 1] });
        }
      }
    }

    function buildWallSigns(b) {
      // 1) Señal de uso obligatorio (azul) en la pared izquierda, junto al cartel.
      {
        const x = -HX + 0.04;
        box(b, MATS.steelZinc, [x - 0.01, 2.55, -2.35], [0.02, 0.36, 0.36], 0.008);
        cyl(b, MATS.plasticBlue, [x + 0.012, 2.55, -2.35], 0.145, 0.016, "x", 24);
        cyl(b, MATS.signWhite, [x + 0.022, 2.57, -2.35], 0.045, 0.012, "x", 16);
        box(b, MATS.signWhite, [x + 0.024, 2.622, -2.35], [0.012, 0.048, 0.13], 0.014);
        box(b, MATS.signWhite, [x + 0.024, 2.5, -2.35], [0.012, 0.075, 0.17], 0.02);
      }
      // 2) Señal de extintor (roja) en la pared izquierda sobre el extintor.
      {
        const x = -HX + 0.04;
        box(b, MATS.signRed, [x, 2.52, 1.98], [0.024, 0.38, 0.32], 0.008);
        box(b, MATS.signWhite, [x + 0.018, 2.5, 1.98], [0.012, 0.19, 0.075], 0.016);
        box(b, MATS.signWhite, [x + 0.018, 2.63, 1.98], [0.012, 0.045, 0.03], 0.006);
        tube(b, MATS.signWhite, [
          [x + 0.028, 2.6, 1.945],
          [x + 0.028, 2.55, 1.915],
          [x + 0.028, 2.45, 1.91],
        ], 0.011, { segments: 6 });
      }
      // 3) Señal de advertencia (triángulo amarillo con exclamación) en la pared del fondo.
      {
        const z = -HZ + 0.04;
        const cx = 1.1;
        const cy = 2.55;
        const r = 0.2;
        const a = [cx - r, cy - 0.13, z];
        const c = [cx + r, cy - 0.13, z];
        const t = [cx, cy + 0.2, z];
        tri(b, MATS.plasticDark, [a[0] - 0.014, a[1] - 0.012, z - 0.006], [c[0] + 0.014, c[1] - 0.012, z - 0.006], [t[0], t[1] + 0.012, z - 0.006], [cx, cy, z - 1]);
        tri(b, MATS.signYellow, a, c, t, [cx, cy, z - 1]);
        box(b, MATS.plasticDark, [cx, cy + 0.03, z + 0.012], [0.032, 0.13, 0.014], 0.004);
        cyl(b, MATS.plasticDark, [cx, cy - 0.085, z + 0.014], 0.018, 0.014, "z", 12);
      }
      // 4) Señal de primeros auxilios (verde con cruz blanca) junto a la puerta.
      {
        const z = -HZ + 0.04;
        box(b, MATS.signGreen, [2.12, 2.42, z], [0.3, 0.3, 0.024], 0.01);
        box(b, MATS.signWhite, [2.12, 2.42, z + 0.016], [0.16, 0.05, 0.012], 0.004);
        box(b, MATS.signWhite, [2.12, 2.42, z + 0.016], [0.05, 0.16, 0.012], 0.004);
      }
    }

    // --- Zócalo ---------------------------------------------------------------------------------
    function buildZocalo(b) {
      const walls = ["left", "right", "back", "front"];
      const dado = ROOM.dado;
      const kickH = 0.1;
      const top = dado;
      for (const wall of walls) {
        const len = wallLength(wall);
        const n = Math.round(len);
        const u0 = -len / 2;
        // Zócalo rígido y banda superior con bisel.
        if (wall !== "back") {
          wallBox(b, MATS.kick, wall, 0, kickH / 2, len, kickH, 0.045, WALL_IN, 0.012);
          wallBox(b, MATS.dadoRail, wall, 0, top - 0.03, len, 0.06, 0.07, WALL_IN, 0.014);
          wallBox(b, MATS.dadoRail, wall, 0, 0.64, len, 0.022, 0.04, WALL_IN, 0.006);
        } else {
          const gapL = DOOR.x0 - 0.15;
          const gapR = DOOR.x1 + 0.15;
          for (const [a, c] of [[-len / 2, gapL], [gapR, len / 2]]) {
            const mid = (a + c) / 2;
            const w = c - a;
            wallBox(b, MATS.kick, wall, mid, kickH / 2, w, kickH, 0.045, WALL_IN, 0.012);
            wallBox(b, MATS.dadoRail, wall, mid, top - 0.03, w, 0.06, 0.07, WALL_IN, 0.014);
            wallBox(b, MATS.dadoRail, wall, mid, 0.64, w, 0.022, 0.04, WALL_IN, 0.006);
          }
        }
        for (let i = 0; i < n; i++) {
          const ua = u0 + i;
          const ub = ua + 1;
          if (wall === "back") {
            const midBa = (ua + ub) / 2;
            if (midBa > DOOR.x0 - 0.16 && midBa < DOOR.x1 + 0.16) continue;
          }
          const pick = hashPick(ua * 2.3 + (wall === "left" ? 1 : wall === "right" ? 2 : wall === "back" ? 3 : 4));
          const m = pick % 2 === 0 ? MATS.dado : MATS.dadoAlt;
          wallPanelQuad(b, m, wall, ua + 0.012, ub - 0.012, kickH + 0.004, top - 0.064, WALL_IN + 0.022);
          wallPanelQuad(b, MATS.wallSeam, wall, ub - 0.012, ub + 0.012, kickH, top - 0.06, WALL_IN + 0.014);
        }
      }
    }

    // --- Estructura de cubierta y segunda crujía al fondo ---------------------------------------
    function buildStructure(b) {
      const frames = [-4.75, -2.35];
      for (const zf of frames) {
        for (const sx of [-1, 1]) {
          const cx = sx * (HX - 0.48);
          // Pilar en H con placa base.
          box(b, MATS.steelBlue, [cx, 2.1, zf], [0.055, 4.2, 0.22], 0.01);
          box(b, MATS.steelBlue, [cx, 2.1, zf - 0.1], [0.17, 4.2, 0.04], 0);
          box(b, MATS.steelBlue, [cx, 2.1, zf + 0.1], [0.17, 4.2, 0.04], 0);
          box(b, MATS.steelDark, [cx, 0.018, zf], [0.36, 0.036, 0.36], 0.012);
          // Cartelas al arranque de la cercha.
          box(b, MATS.steelBlue, [cx - sx * 0.22, 4.13, zf], [0.42, 0.07, 0.07], 0.01);
        }
        // Cercha: cordón superior e inferior con montantes y diagonales.
        box(b, MATS.steelBlue, [0, 4.55, zf], [HX * 2 - 0.86, 0.09, 0.1], 0.012);
        box(b, MATS.steelBlue, [0, 4.22, zf], [HX * 2 - 1.1, 0.075, 0.08], 0.012);
        const xs = [-6.9, -5.3, -3.7, -2.1, -0.7, 0.7, 2.1, 3.7, 5.3, 6.9];
        for (let i = 0; i < xs.length; i++) {
          const x = xs[i];
          beam(b, MATS.steelBlue, [x, 4.26, zf], [x, 4.5, zf], 0.06, 0.06);
          if (i < xs.length - 1) {
            const x2 = xs[i + 1];
            if (i % 2 === 0) beam(b, MATS.steelBlue, [x, 4.26, zf], [x2, 4.5, zf], 0.045, 0.045);
            else beam(b, MATS.steelBlue, [x, 4.5, zf], [x2, 4.26, zf], 0.045, 0.045);
          }
        }
      }
      // Cubierta de chapa nervada solo sobre el fondo (deja libre la vertical del puesto y la vista cenital).
      const zBack = -HZ + 0.02;
      const zDeck = -2.5;
      const yDeck = 4.67;
      for (let i = 0; i < 8; i++) {
        const za = zBack + ((zDeck - zBack) * i) / 8;
        const zb = zBack + ((zDeck - zBack) * (i + 1)) / 8;
        quad(
          b,
          MATS.roofDeck,
          [-HX + 0.02, yDeck, za],
          [HX - 0.02, yDeck, za],
          [HX - 0.02, yDeck, zb],
          [-HX + 0.02, yDeck, zb],
          [0, 3.5, (za + zb) / 2],
        );
        // Nervio de la chapa.
        box(b, MATS.steelDark, [0, yDeck - 0.025, za + 0.02], [HX * 2 - 0.1, 0.05, 0.035], 0);
      }
      // Correas sobre las cerchas.
      for (const cx of [-6.2, -3.1, 0, 3.1, 6.2]) {
        box(b, MATS.steelDark, [cx, yDeck - 0.08, (zBack + zDeck) / 2], [0.075, 0.11, zDeck - zBack - 0.1], 0);
      }
      // Bajante de aguas junto al pilar del fondo izquierdo.
      tube(b, MATS.steelZinc, [
        [-HX + 0.36, 4.55, -4.55],
        [-HX + 0.36, 0.06, -4.55],
      ], 0.055, { segments: 12 });
      for (const yy of [1.1, 2.4, 3.7]) {
        box(b, MATS.steelDark, [-HX + 0.22, yy, -4.55], [0.26, 0.035, 0.16], 0.006);
      }
    }

    // --- Almacén de taller (orden y residuos; visual ilustrativo, sin datos) --------------------
    function addJug(b, x, y, z, r, h, mat, handle = true) {
      rev(b, mat, {
        center: [x, y, z],
        axis: "y",
        segments: 12,
        profile: [
          [0, 0],
          [r * 0.94, 0],
          [r, r * 0.16],
          [r, h * 0.72],
          [r * 0.72, h * 0.86],
          [r * 0.32, h * 0.92],
          [r * 0.32, h * 0.99],
          [0, h],
        ],
      });
      cyl(b, MATS.plasticDark, [x, y + h + 0.012, z], r * 0.36, 0.03, "y", 8);
      if (handle) {
        tube(b, mat, [
          [x + r * 0.75, y + h * 0.72, z],
          [x + r * 1.12, y + h * 0.82, z],
          [x + r * 1.05, y + h * 0.94, z],
          [x + r * 0.45, y + h * 0.9, z],
        ], r * 0.16, { segments: 6 });
      }
    }

    function buildStorage(b) {
      const sx = -6.42;
      const sz = -5.56;
      const w = 1.95;
      const d = 0.44;
      // Estantería metálica de 4 baldas.
      for (const ux of [-1, 1]) {
        for (const uz of [-1, 1]) {
          box(b, MATS.shelfSteel, [sx + ux * (w / 2 - 0.025), 0.95, sz + uz * (d / 2 - 0.025)], [0.05, 1.9, 0.05], 0.008);
        }
      }
      const shelfY = [0.24, 0.76, 1.26, 1.76];
      for (const sy of shelfY) {
        box(b, MATS.shelfSteelLight, [sx, sy, sz], [w, 0.035, d], 0);
        // Refuerzo frontal.
        box(b, MATS.shelfSteel, [sx, sy - 0.035, sz + d / 2 - 0.01], [w - 0.08, 0.05, 0.025], 0);
      }
      // Cruces traseros.
      beam(b, MATS.shelfSteel, [sx - w / 2 + 0.05, 0.26, sz - d / 2 + 0.02], [sx + w / 2 - 0.05, 1.7, sz - d / 2 + 0.02], 0.03, 0.02);
      beam(b, MATS.shelfSteel, [sx + w / 2 - 0.05, 0.26, sz - d / 2 + 0.02], [sx - w / 2 + 0.05, 1.7, sz - d / 2 + 0.02], 0.03, 0.02);
      // Bidones/garrafas y cajas (genéricos, sin etiquetas ni texto).
      addJug(b, sx - 0.62, shelfY[1] + 0.02, sz + 0.02, 0.09, 0.28, MATS.plasticBlue, true);
      addJug(b, sx - 0.32, shelfY[1] + 0.02, sz - 0.03, 0.08, 0.25, MATS.plasticYellow, true);

      box(b, MATS.cardboard, [sx + 0.55, shelfY[1] + 0.19, sz], [0.56, 0.34, 0.36], 0);
      box(b, MATS.cardboard, [sx - 0.45, shelfY[2] + 0.15, sz], [0.68, 0.26, 0.34], 0);
      box(b, MATS.cardboard, [sx + 0.42, shelfY[2] + 0.17, sz + 0.01], [0.52, 0.3, 0.34], 0);
      cyl(b, MATS.plasticGrey, [sx + 0.0, shelfY[3] + 0.19, sz], 0.14, 0.34, "y", 16);
      cyl(b, MATS.safetyYellow, [sx + 0.0, shelfY[3] + 0.185, sz], 0.142, 0.06, "y", 16);
      addJug(b, sx - 0.55, shelfY[0] + 0.02, sz + 0.02, 0.085, 0.26, MATS.plasticGrey, true);
      box(b, MATS.plasticDark, [sx + 0.46, shelfY[0] + 0.13, sz], [0.62, 0.22, 0.32], 0.02);
      // Bidón de residuos en el rincón del fondo derecho.
      const dx = 7.18;
      const dz = -5.36;
      const y0 = floorYAt(dx, dz);
      rev(b, MATS.drum, {
        center: [dx, y0, dz],
        axis: "y",
        segments: 16,
        profile: [
          [0, 0],
          [0.285, 0],
          [0.295, 0.03],
          [0.285, 0.06],
          [0.285, 0.3],
          [0.3, 0.32],
          [0.3, 0.35],
          [0.285, 0.37],
          [0.285, 0.6],
          [0.3, 0.62],
          [0.3, 0.65],
          [0.285, 0.67],
          [0.285, 0.84],
          [0.27, 0.88],
          [0.24, 0.885],
          [0.24, 0.9],
          [0, 0.9],
        ],
      });
      cyl(b, MATS.drumBand, [dx, y0 + 0.56, dz], 0.292, 0.11, "y", 16);
      cyl(b, MATS.steelZinc, [dx + 0.14, y0 + 0.905, dz + 0.05], 0.035, 0.025, "y", 12);
      cyl(b, MATS.steelZinc, [dx - 0.17, y0 + 0.905, dz - 0.06], 0.022, 0.025, "y", 10);
    }

    return { buildWalls, buildZocalo, buildStructure, buildStorage };
  })();
  __gtv3d_modules["workshop-equipment.js"] = (function () {
    // packages/viewer-3d/src/workshop-equipment.js
    // Constructores propios del equipamiento de taller: elevador de dos columnas (columnas, carros
    // móviles, brazos telescópicos y apoyos), soportes de seguridad, calzos, gato de taller, carro
    // de herramientas con cajones y tiradores, y herramientas del carro.
    // Módulo puro y determinista; geometría procedural original de GarageTwin.
    // Las alturas y posiciones son de PRESENTACIÓN: no son cotas del pack ni de un elevador real.

    const { CART, JACK, POST_Z, POST_HEIGHT, REAR_WHEEL, MATS, box, cyl, rev, tube, beam, quad, tri, bolt, torus, washer, loft, ellipsoid, floorYAt } = __gtv3d_modules["workshop-parts.js"];
    const { SURFACES } = __gtv3d_modules["light-rig.js"];
    const { addBeam } = __gtv3d_modules["detail.js"];

    const COL_W = 0.26;
    const COL_D = 0.2;
    const COL_T = 0.024;

    const CLOTH = { color: [0.8, 0.76, 0.66], metallic: 0, roughness: 0.92, surface: 0 };
    const CLOTH_DARK = { color: [0.66, 0.62, 0.52], metallic: 0, roughness: 0.92, surface: 0 };
    const GLOVE = { color: [0.18, 0.34, 0.58], metallic: 0, roughness: 0.78, surface: SURFACES.plastic };
    const GLOVE_DARK = { color: [0.1, 0.16, 0.28], metallic: 0, roughness: 0.82, surface: SURFACES.plastic };
    const PPE_BLUE = { color: [0.17, 0.34, 0.56], metallic: 0, roughness: 0.84, surface: SURFACES.plastic };
    const PPE_DARK = { color: [0.1, 0.2, 0.36], metallic: 0, roughness: 0.86, surface: SURFACES.plastic };
    const HOSE_RED = { color: [0.62, 0.12, 0.1], metallic: 0.1, roughness: 0.6, surface: SURFACES.rubber };

    // --- Elevador: columnas ---------------------------------------------------------------------
    function buildLiftPosts(b) {
      const H = POST_HEIGHT;
      for (const side of [-1, 1]) {
        const z = side * POST_Z;
        const zOuter = z + side * (COL_D / 2);
        const zInner = z - side * (COL_D / 2);
        // Perfil en C abierto hacia el coche: alma, dos alas y labios.
        box(b, MATS.postBlue, [0, H / 2, zOuter - side * (COL_T / 2)], [COL_W, H, COL_T], 0.008);
        for (const sx of [-1, 1]) {
          box(b, MATS.postBlue, [sx * (COL_W / 2 - COL_T / 2), H / 2, z], [COL_T, H, COL_D], 0.008);
          box(b, MATS.postBlueDark, [sx * (COL_W / 2 - COL_T - 0.028), H / 2, zInner + side * (COL_T / 2 + 0.002)], [0.058, H, COL_T], 0.006);
          // Guías interiores de acero.
          box(b, MATS.steelBright, [sx * 0.078, H / 2, zOuter - side * (COL_D * 0.56)], [0.04, H - 0.1, 0.028], 0.004);
        }
        // Cilindro hidráulico interior y vástago cromado.
        rev(b, MATS.postBlueDark, {
          center: [0, 0.28, zOuter - side * (COL_D * 0.38)],
          axis: "y",
          segments: 14,
          profile: [[0, 0], [0.04, 0], [0.04, 2.36], [0.03, 2.42], [0.03, 2.5], [0, 2.5]],
        });
        cyl(b, MATS.chrome, [0, 3.0, zOuter - side * (COL_D * 0.38)], 0.018, 0.42, "y", 12);
        // Rigidizadores del alma (costillas exteriores).
        for (let k = 0; k < 6; k++) {
          const y = 0.55 + k * 0.48;
          box(b, MATS.postBlueDark, [0, y, zOuter + side * 0.012], [COL_W - 0.03, 0.034, 0.024], 0);
        }
        // Placa base con pernos de anclaje.
        box(b, MATS.steelDark, [0, 0.0195, z + side * 0.01], [0.5, 0.039, 0.56], 0.012);
        for (const sx of [-0.19, 0.19]) {
          for (const sz of [-0.21, 0.21]) {
            bolt(b, MATS.steelZinc, [sx, 0.039, z + side * 0.01 + sz], "y", {
              radius: 0.017, height: 0.028, washerRadius: 0.032, washerHeight: 0.006, washerSegments: 10,
            });
          }
        }
        // Cartelas de refuerzo en la base.
        for (const sx of [-1, 1]) {
          box(b, MATS.postBlueDark, [sx * 0.165, 0.09, z + side * 0.02], [0.06, 0.14, 0.16], 0.01);
        }
        // Tapa superior y franjas de seguridad propias en el alma exterior.
        box(b, MATS.postBlueDark, [0, H + 0.018, z], [0.3, 0.036, 0.26], 0.008);
        for (let k = 0; k < 8; k++) {
          const m = k % 2 === 0 ? MATS.safetyYellow : MATS.plasticDark;
          box(b, m, [0, 0.085 + k * 0.125, zOuter + side * 0.005], [COL_W - 0.02, 0.115, 0.01], 0);
        }
      }
      // Viga superior de unión entre columnas y latiguillo hidráulico.
      box(b, MATS.postBlue, [0, H + 0.16, 0], [0.22, 0.16, POST_Z * 2 + 0.22], 0.02);
      tube(b, MATS.hose, [
        [0.13, H + 0.2, -POST_Z + 0.35],
        [0.14, H + 0.27, -0.6],
        [0.14, H + 0.27, 0.6],
        [0.13, H + 0.2, POST_Z - 0.35],
      ], 0.012, { segments: 8 });
    }

    // --- Elevador: detalles fijos (central hidráulica, cuadro de mando, finales de carrera) -----
    function buildLiftDetails(b) {
      const pz = -POST_Z - 0.44;
      // Central hidráulica: depósito, motor con aletas y tapón de llenado.
      box(b, MATS.steelDark, [0.02, 0.28, pz], [0.42, 0.52, 0.32], 0.03);
      box(b, MATS.postBlueDark, [0.02, 0.545, pz], [0.44, 0.03, 0.34], 0.008);
      rev(b, MATS.steelBlue, {
        center: [-0.09, 0.62, pz],
        axis: "x",
        segments: 18,
        profile: [[0, 0], [0.085, 0], [0.085, 0.2], [0.07, 0.22], [0, 0.22]],
      });
      for (let i = 0; i < 5; i++) cyl(b, MATS.lampFin, [0.01 + i * 0.03, 0.62, pz], 0.096, 0.012, "x", 18);
      cyl(b, MATS.steelZinc, [0.15, 0.58, pz + 0.08], 0.03, 0.035, "y", 12);
      cyl(b, MATS.plasticDark, [0.15, 0.6, pz + 0.08], 0.038, 0.014, "y", 12);
      // Latiguillo de presión hacia la columna y viga superior.
      tube(b, MATS.hose, [
        [0.02, 0.57, pz + 0.12],
        [0.1, 0.85, pz + 0.25],
        [0.13, 1.5, -POST_Z - 0.08],
        [0.14, 2.6, -POST_Z - 0.06],
        [0.12, H_TOP() + 0.06, -POST_Z + 0.12],
      ], 0.012, { segments: 8 });
      // Cuadro de mando en la columna +z (pulsadores de subida/bajada, sin texto).
      const cz = POST_Z + COL_D / 2 + 0.06;
      box(b, MATS.steelDark, [0, 1.45, cz], [0.2, 0.3, 0.1], 0.018);
      box(b, MATS.plasticGrey, [0, 1.45, cz + 0.052], [0.16, 0.26, 0.016], 0.006);
      cyl(b, MATS.plasticBlue, [0, 1.52, cz + 0.07], 0.022, 0.02, "z", 14);
      cyl(b, MATS.paintRed, [0, 1.43, cz + 0.07], 0.022, 0.02, "z", 14);
      cyl(b, MATS.signYellow, [-0.05, 1.39, cz + 0.064], 0.012, 0.012, "z", 10);
      // Conducto del cuadro de mando hasta el suelo.
      tube(b, MATS.conduit, [
        [0.04, 1.3, cz + 0.02],
        [0.04, 0.25, cz + 0.02],
        [0.06, 0.06, cz + 0.06],
        [0.35, 0.045, POST_Z + 0.35],
      ], 0.014, { segments: 8 });
      // Finales de carrera en la parte alta de cada columna.
      for (const side of [-1, 1]) {
        box(b, MATS.steelZinc, [0.0, POST_HEIGHT - 0.35, side * (POST_Z - COL_D / 2 - 0.05)], [0.08, 0.1, 0.05], 0.008);
        box(b, MATS.plasticDark, [0.0, POST_HEIGHT - 0.35, side * (POST_Z - COL_D / 2 - 0.08)], [0.03, 0.03, 0.03], 0.004);
      }
      // Cableado fijado al suelo entre columnas (canaleta).
      box(b, MATS.plasticDark, [0.0, 0.016, -POST_Z + 0.8], [0.07, 0.03, 1.1], 0.006);
      box(b, MATS.plasticDark, [0.0, 0.016, POST_Z - 0.8], [0.07, 0.03, 1.1], 0.006);
    }

    function H_TOP() {
      return POST_HEIGHT;
    }

    // --- Elevador: carros móviles (suben y bajan con los brazos) --------------------------------
    function buildLiftCarriages(b, armTopY) {
      const armPivotY = armTopY - 0.055;
      // El carro se apoya por encima del pivote para no bajar del suelo con el elevador recogido.
      const cy = armPivotY + 0.14;
      for (const side of [-1, 1]) {
        const z = side * POST_Z;
        const zInner = z - side * (COL_D / 2);
        const zPlate = zInner - side * 0.03;
        // Placa frontal del carro y abrazaderas laterales que envuelven la columna.
        box(b, MATS.postBlue, [0, cy, zPlate], [0.36, 0.34, 0.032], 0.012);
        box(b, MATS.postBlueDark, [0, cy, zPlate - side * 0.02], [0.24, 0.24, 0.02], 0.008);
        for (const sx of [-1, 1]) {
          box(b, MATS.postBlue, [sx * 0.168, cy, zInner + side * 0.045], [0.034, 0.34, 0.18], 0.01);
          // Ruedas de rodadura del carro.
          for (const dy of [-0.12, 0.12]) {
            cyl(b, MATS.steelBright, [sx * 0.195, cy + dy, zInner + side * 0.055], 0.036, 0.036, "x", 14);
            cyl(b, MATS.steelDark, [sx * 0.218, cy + dy, zInner + side * 0.055], 0.014, 0.016, "x", 10);
          }
        }
        // Orejeta de pivote del brazo (sale hacia el coche).
        box(b, MATS.postBlueDark, [0, armPivotY + 0.035, zInner - side * 0.085], [0.17, 0.11, 0.12], 0.015);
        box(b, MATS.postBlue, [0, armPivotY + 0.09, zInner - side * 0.07], [0.2, 0.03, 0.09], 0.008);
        // Engrasador.
        cyl(b, MATS.steelZinc, [0.1, cy + 0.125, zPlate - side * 0.02], 0.012, 0.025, "z", 8);
      }
    }

    // --- Elevador: brazos oscilantes telescópicos -----------------------------------------------
    function buildLiftArms(b, armTopY, points) {
      const armPivotY = armTopY - 0.055;
      for (const point of points) {
        const side = point.z > 0 ? 1 : -1;
        const pivot = [0, armPivotY, side * (POST_Z - COL_D / 2 - 0.115)];
        const end = [point.x, armPivotY, point.z];
        const dx = end[0] - pivot[0];
        const dz = end[2] - pivot[2];
        const L = Math.hypot(dx, dz);
        if (L < 1e-4) continue;
        const ux = dx / L;
        const uz = dz / L;
        const at = (s) => [pivot[0] + ux * s, armPivotY, pivot[2] + uz * s];
        // Tramo exterior (funda) y tramo interior telescópico.
        beam(b, MATS.safetyYellow, at(0.02), at(L * 0.58), 0.105, 0.075);
        beam(b, MATS.steelBright, at(L * 0.45), at(L * 0.985), 0.075, 0.055);
        beam(b, MATS.safetyYellowWorn, at(L * 0.555), at(L * 0.59), 0.12, 0.088);
        // Tope interior y bloque de montaje del apoyo.
        const pe = at(L * 0.985);
        box(b, MATS.steelZinc, [pe[0], armPivotY + 0.008, pe[2]], [0.085, 0.075, 0.085], 0.012);
        // Bulón de giro con tuerca y arandela en el pivote del carro (no baja del suelo recogido).
        cyl(b, MATS.chrome, [pivot[0], armPivotY + 0.0425, pivot[2]], 0.024, 0.165, "y", 14);
        cyl(b, MATS.steelZinc, [pivot[0], armPivotY + 0.086, pivot[2]], 0.042, 0.01, "y", 14);
        rev(b, MATS.steelZinc, {
          center: [pivot[0], armPivotY + 0.092, pivot[2]],
          axis: "y",
          segments: 6,
          profile: [[0, 0], [0.034, 0], [0.034, 0.026], [0.028, 0.03], [0, 0.03]],
        });
        // Taladros de ajuste del tramo exterior (discos oscuros en la cara superior).
        for (let k = 0; k < 5; k++) {
          const s = L * (0.2 + k * 0.075);
          const p = at(s);
          cyl(b, MATS.plasticDark, [p[0], armPivotY + 0.0385, p[2]], 0.0125, 0.005, "y", 8);
        }
      }
    }

    // --- Elevador: apoyos de goma giratorios con tetones ----------------------------------------
    function buildLiftPads(b, armTopY, points) {
      for (const point of points) {
        const x = point.x;
        const z = point.z;
        const base = armTopY;
        // Plato giratorio metálico.
        rev(b, MATS.steelZinc, {
          center: [x, base - 0.07, z],
          axis: "y",
          segments: 14,
          profile: [[0, 0], [0.07, 0], [0.082, 0.007], [0.082, 0.016], [0.068, 0.023], [0.056, 0.03], [0, 0.03]],
        });
        // Goma con estrías radiales.
        rev(b, MATS.rubberGrey, {
          center: [x, base - 0.04, z],
          axis: "y",
          segments: 16,
          profile: [[0, 0], [0.068, 0], [0.074, 0.008], [0.074, 0.02], [0.064, 0.03], [0, 0.03]],
          radial: (theta, i) => (i === 2 || i === 3 ? 1 + 0.035 * Math.cos(theta * 10) : 1),
        });
        // Tetones antideslizante y tornillo central.
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          cyl(b, MATS.rubberGrey, [x + Math.cos(a) * 0.044, base - 0.005, z + Math.sin(a) * 0.044], 0.012, 0.01, "y", 6);
        }
        cyl(b, MATS.chrome, [x, base - 0.008, z], 0.012, 0.014, "y", 10);
      }
    }

    // --- Soportes de seguridad ------------------------------------------------------------------
    function buildStands(b, placed, topY, points) {
      points.forEach((point, index) => {
        const x = placed ? point.x : -0.75 + index * 0.32;
        const z = placed ? point.z : -(POST_Z + 0.55);
        const top = placed ? topY : 0.32;
        // Base con aristas desgastadas y cartelas.
        box(b, MATS.paintRed, [x, 0.0225, z], [0.25, 0.045, 0.25], 0.012);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            box(b, MATS.paintWorn, [x + sx * 0.105, 0.043, z + sz * 0.105], [0.042, 0.012, 0.042], 0);
          }
        }
        for (const sx of [-1, 1]) {
          box(b, MATS.paintRedDark, [x + sx * 0.07, 0.072, z], [0.022, 0.075, 0.15], 0.004);
        }
        // Tubo exterior, columna interior y taladros de altura.
        const colBottom = 0.045;
        const saddleBottom = top - 0.1;
        const hTotal = Math.max(0.08, saddleBottom - colBottom);
        const hOuter = hTotal * 0.56;
        box(b, MATS.paintRed, [x, colBottom + hOuter / 2, z], [0.086, hOuter, 0.086], 0.008);
        box(b, MATS.paintRedDark, [x, saddleBottom - (hTotal - hOuter + 0.03) / 2, z], [0.06, hTotal - hOuter + 0.03, 0.06], 0.006);
        for (let k = 0; k < 2; k++) {
          const hy = colBottom + hOuter * (0.38 + k * 0.34);
          cyl(b, MATS.plasticDark, [x, hy, z + 0.0435], 0.011, 0.005, "z", 6);
          cyl(b, MATS.plasticDark, [x + 0.0435, hy, z], 0.011, 0.005, "x", 6);
        }
        for (let k = 0; k < 2; k++) {
          const hy = colBottom + hOuter + (hTotal - hOuter) * (0.35 + k * 0.35);
          cyl(b, MATS.plasticDark, [x, hy, z + 0.031], 0.009, 0.004, "z", 6);
        }
        // Pasador de bloqueo con palanca.
        const yPin = colBottom + hOuter * 0.84;
        cyl(b, MATS.steelBright, [x, yPin, z], 0.011, 0.17, "x", 10);
        beam(b, MATS.steelBright, [x + 0.085, yPin, z], [x + 0.145, yPin + 0.055, z], 0.018, 0.014);
        // Cabezal en U: placa de asiento y orejetas (la cima llega exactamente a top).
        box(b, MATS.steelDark, [x, top - 0.085, z], [0.16, 0.03, 0.14], 0.006);
        for (const sz of [-1, 1]) {
          box(b, MATS.paintRed, [x, top - 0.035, z + sz * 0.062], [0.13, 0.07, 0.022], 0.006);
        }
        cyl(b, MATS.steelBright, [x, top - 0.035, z], 0.012, 0.18, "z", 10);
      });
    }

    function buildStandPads(b, placed, topY, points) {
      points.forEach((point, index) => {
        const x = placed ? point.x : -0.75 + index * 0.32;
        const z = placed ? point.z : -(POST_Z + 0.55);
        const top = placed ? topY : 0.32;
        // Goma estriada: huella exacta 130 × 90 mm (alineada con SUPPORT_POINTS).
        box(b, MATS.rubber, [x, top - 0.019, z], [0.13, 0.03, 0.09], 0.006);
        for (let k = -2; k <= 2; k++) {
          box(b, MATS.rubberGrey, [x + k * 0.022, top - 0.001, z], [0.011, 0.006, 0.08], 0.002);
        }
      });
    }

    // --- Calzos de rueda ------------------------------------------------------------------------
    function addChockWedge(b, cx, cz, dir) {
      const hx = 0.105;
      const hz = 0.105;
      const H = 0.145;
      const L = 0.026;
      const c = 0.02;
      const lowX = cx - dir * hx;
      const highX = cx + dir * hx;
      const ringAt = (zv) => [
        [lowX, 0, zv],
        [highX, 0, zv],
        [highX, H - c, zv],
        [highX - dir * c, H, zv],
        [lowX + dir * c, L + c * 0.5, zv],
        [lowX, L, zv],
      ];
      loft(b, MATS.safetyOrange, [ringAt(cz - hz), ringAt(cz + hz)], { capStart: true, capEnd: true });
      // Nervios antideslizantes sobre la rampa.
      const xS = lowX + dir * c;
      const yS = L + c * 0.5;
      const xE = highX - dir * c;
      const yE = H;
      for (const f of [0.22, 0.36, 0.5, 0.64, 0.78]) {
        const rx = xS + (xE - xS) * f;
        const ry = yS + (yE - yS) * f + 0.006;
        beam(b, MATS.safetyOrangeDark, [rx, ry, cz - hz + 0.024], [rx, ry, cz + hz - 0.024], 0.024, 0.014);
      }
      // Agujero pasante de agarre.
      cyl(b, MATS.plasticDark, [highX - dir * 0.042, 0.083, cz], 0.02, hz * 2 + 0.008, "z", 12);
    }

    function buildChocks(b) {
      for (const side of [1, -1]) {
        const z = side * REAR_WHEEL.z;
        addChockWedge(b, REAR_WHEEL.x + REAR_WHEEL.radius + 0.1, z, -1);
        addChockWedge(b, REAR_WHEEL.x - REAR_WHEEL.radius - 0.1, z, 1);
      }
    }

    // --- Gato de taller: parte pintada y goma ----------------------------------------------------
    function buildJack(b) {
      const jx = JACK.x;
      const jz = JACK.z;
      const yb = floorYAt(jx, jz);
      // Chasis en U: dos largueros, travesaños y refuerzo central.
      for (const sz of [-1, 1]) {
        box(b, MATS.paintRed, [jx, yb + 0.085, jz + sz * 0.115], [0.62, 0.07, 0.032], 0.012);
      }
      box(b, MATS.paintRed, [jx - 0.285, yb + 0.085, jz], [0.06, 0.07, 0.26], 0.01);
      box(b, MATS.paintRed, [jx + 0.285, yb + 0.085, jz], [0.07, 0.07, 0.26], 0.01);
      box(b, MATS.paintRedDark, [jx + 0.02, yb + 0.068, jz], [0.42, 0.04, 0.1], 0.008);
      // Brazo elevador (dos barras) y bloque del platillo.
      for (const sz of [-1, 1]) {
        beam(b, MATS.paintRed, [jx + 0.16, yb + 0.155, jz + sz * 0.046], [jx - 0.265, yb + 0.31, jz + sz * 0.046], 0.03, 0.05);
      }
      box(b, MATS.paintRed, [jx - 0.248, yb + 0.306, jz], [0.07, 0.055, 0.14], 0.01);
      // Bomba: cuerpo, culata y volante de descarga.
      rev(b, MATS.paintRed, {
        center: [jx + 0.07, yb + 0.115, jz - 0.055],
        axis: "y",
        segments: 16,
        profile: [[0, 0], [0.045, 0], [0.045, 0.028], [0.038, 0.04], [0.038, 0.15], [0.047, 0.158], [0.047, 0.18], [0.02, 0.19], [0, 0.19]],
      });
      rev(b, MATS.paintRedDark, {
        center: [jx + 0.215, yb + 0.15, jz + 0.075],
        axis: "y",
        segments: 12,
        profile: [[0, 0], [0.022, 0], [0.022, 0.02], [0.014, 0.026], [0.014, 0.06], [0, 0.06]],
        radial: (theta, i) => (i === 1 ? 1 + 0.08 * Math.cos(theta * 8) : 1),
      });
      // Empuñadura de goma del mango.
      const A = [jx + 0.34, yb + 0.42, jz];
      const C = [jx + 0.72, yb + 1.06, jz];
      const P = (t) => [A[0] + (C[0] - A[0]) * t, A[1] + (C[1] - A[1]) * t, jz];
      tube(b, MATS.rubber, [P(0.56), P(0.7), P(0.83), P(0.94)], 0.026, { segments: 14, radii: [0.024, 0.03, 0.03, 0.024] });
    }

    function buildJackSteel(b) {
      const jx = JACK.x;
      const jz = JACK.z;
      const yb = floorYAt(jx, jz);
      // Bulón de giro del brazo con tuercas hexagonales.
      cyl(b, MATS.steelZinc, [jx + 0.16, yb + 0.155, jz], 0.018, 0.3, "z", 12);
      for (const sz of [-1, 1]) {
        rev(b, MATS.steelZinc, {
          center: [jx + 0.16, yb + 0.155, jz + sz * 0.158],
          axis: "z",
          segments: 6,
          profile: sz > 0 ? [[0, 0], [0.03, 0], [0.03, 0.018], [0, 0.018]] : [[0, 0], [0.03, 0], [0.03, -0.018], [0, -0.018]],
        });
      }
      // Platillo dentado giratorio y soporte.
      box(b, MATS.steelZinc, [jx - 0.27, yb + 0.33, jz], [0.09, 0.03, 0.11], 0.008);
      rev(b, MATS.steelBright, {
        center: [jx - 0.27, yb + 0.338, jz],
        axis: "y",
        segments: 24,
        profile: [[0, 0], [0.062, 0], [0.075, 0.008], [0.075, 0.022], [0.066, 0.03], [0, 0.032]],
        radial: (theta, i) => (i === 2 || i === 3 ? 1 + 0.055 * (Math.cos(theta * 12) > 0 ? 1 : -1) : 1),
      });
      // Vástago cromado de la bomba, biela y mango tubular.
      cyl(b, MATS.chrome, [jx + 0.07, yb + 0.39, jz - 0.055], 0.013, 0.16, "y", 12);
      beam(b, MATS.steelZinc, [jx + 0.075, yb + 0.455, jz - 0.05], [jx + 0.295, yb + 0.32, jz], 0.028, 0.02);
      box(b, MATS.steelZinc, [jx + 0.075, yb + 0.455, jz - 0.05], [0.045, 0.035, 0.045], 0.008);
      tube(b, MATS.steelBright, [
        [jx + 0.3, yb + 0.3, jz],
        [jx + 0.34, yb + 0.42, jz],
        [jx + 0.72, yb + 1.06, jz],
      ], 0.016, { segments: 12 });
      ellipsoid(b, MATS.chrome, [jx + 0.72, yb + 1.06, jz], [0.028, 0.028], { axis: "y", segments: 14, rings: 6 });
      // Ruedas delanteras fijas (toro de goma + buje de acero).
      for (const sz of [-1, 1]) {
        rev(b, MATS.rubber, {
          center: [jx - 0.24, yb + 0.058, jz + sz * 0.145],
          axis: "z",
          segments: 14,
          profile: [[0, -0.022], [0.02, -0.022], [0.045, -0.022], [0.058, -0.012], [0.058, 0.012], [0.045, 0.022], [0.02, 0.022], [0, 0.022]],
        });
        cyl(b, MATS.steelDark, [jx - 0.24, yb + 0.058, jz + sz * 0.145], 0.025, 0.05, "z", 12);
      }
      cyl(b, MATS.steelZinc, [jx - 0.24, yb + 0.058, jz], 0.01, 0.34, "z", 10);
      for (const sz of [-1, 1]) {
        rev(b, MATS.steelZinc, {
          center: [jx - 0.24, yb + 0.058, jz + sz * 0.172],
          axis: "z",
          segments: 6,
          profile: sz > 0 ? [[0, 0], [0.017, 0], [0.017, 0.012], [0, 0.012]] : [[0, 0], [0.017, 0], [0.017, -0.012], [0, -0.012]],
        });
      }
      // Ruedas traseras orientables con horquilla.
      for (const sz of [-1, 1]) {
        const rz = jz + sz * 0.13;
        rev(b, MATS.rubber, {
          center: [jx + 0.25, yb + 0.045, rz],
          axis: "z",
          segments: 12,
          profile: [[0, -0.017], [0.018, -0.017], [0.036, -0.017], [0.045, -0.009], [0.045, 0.009], [0.036, 0.017], [0.018, 0.017], [0, 0.017]],
        });
        cyl(b, MATS.steelDark, [jx + 0.25, yb + 0.045, rz], 0.02, 0.038, "z", 10);
        for (const dz of [-0.024, 0.024]) {
          box(b, MATS.steelZinc, [jx + 0.25, yb + 0.088, rz + dz], [0.08, 0.07, 0.012], 0.004);
        }
        box(b, MATS.steelDark, [jx + 0.25, yb + 0.128, rz], [0.085, 0.014, 0.075], 0.004);
        cyl(b, MATS.steelZinc, [jx + 0.25, yb + 0.115, rz], 0.012, 0.04, "y", 8);
        cyl(b, MATS.steelZinc, [jx + 0.25, yb + 0.045, rz], 0.007, 0.062, "z", 8);
      }
    }

    // --- Carro de herramientas ------------------------------------------------------------------
    const DRAWER_HEIGHTS = [0.1, 0.13, 0.13, 0.16, 0.2];
    function drawerCenters() {
      const out = [];
      let y = 0.16;
      for (const h of DRAWER_HEIGHTS) {
        out.push({ y: y + h / 2, h });
        y += h + 0.014;
      }
      return out;
    }

    function buildCart(b) {
      const { x, z, top } = CART;
      // Cuerpo de chapa con bordes redondeados.
      box(b, MATS.cartRed, [x, 0.551, z], [0.9, 0.822, 0.48], 0.025);
      // Encimera con pestaña trasera y laterales.
      box(b, MATS.cartRed, [x, top - 0.025, z], [0.98, 0.05, 0.56], 0.018);
      box(b, MATS.cartRed, [x, top + 0.03, z - 0.265], [0.96, 0.06, 0.03], 0.008);
      for (const sx of [-1, 1]) {
        box(b, MATS.cartRed, [x + sx * 0.472, top + 0.022, z], [0.035, 0.045, 0.5], 0.008);
        // Refuerzos estampados del lateral.
        for (const dz of [-0.14, 0.14]) {
          box(b, MATS.cartRedDark, [x + sx * 0.452, 0.5, z + dz], [0.018, 0.64, 0.034], 0.006);
        }
        // Cantoneras de goma.
        box(b, MATS.rubber, [x + sx * 0.462, top - 0.006, z - 0.255], [0.06, 0.05, 0.06], 0.012);
        box(b, MATS.rubber, [x + sx * 0.462, top - 0.006, z + 0.255], [0.06, 0.05, 0.06], 0.012);
      }
      // Alfombrilla de goma en la tapa con nervios.
      box(b, MATS.rubber, [x, top + 0.004, z], [0.88, 0.008, 0.46], 0.004);
      for (const dz of [-0.08, 0.08]) {
        box(b, MATS.rubberGrey, [x, top + 0.011, z + dz], [0.84, 0.006, 0.012], 0.002);
      }
      // Asidero lateral tubular con funda de goma.
      tube(b, MATS.steelBright, [
        [x + 0.46, 0.88, z - 0.2],
        [x + 0.55, 0.9, z - 0.2],
        [x + 0.57, 1.03, z - 0.16],
        [x + 0.57, 1.03, z + 0.16],
        [x + 0.55, 0.9, z + 0.2],
        [x + 0.46, 0.88, z + 0.2],
      ], 0.016, { segments: 10 });
      tube(b, MATS.rubber, [
        [x + 0.57, 1.03, z - 0.13],
        [x + 0.57, 1.03, z],
        [x + 0.57, 1.03, z + 0.13],
      ], 0.022, { segments: 12, radii: [0.02, 0.023, 0.02] });
      for (const sz of [-1, 1]) {
        box(b, MATS.steelDark, [x + 0.465, 0.885, z + sz * 0.2], [0.05, 0.08, 0.07], 0.01);
      }
    }

    function buildCartDrawers(b) {
      const { x, z } = CART;
      const centers = drawerCenters();
      centers.forEach((d, index) => {
        // Frente de cajón con panel interior en relieve.
        box(b, MATS.cartDrawer, [x, d.y, z + 0.252], [0.84, d.h, 0.026], 0.008);
        box(b, MATS.cartDrawerInset, [x, d.y, z + 0.268], [0.76, d.h - 0.034, 0.014], 0.006);
        if (index === centers.length - 1) {
          cyl(b, MATS.chrome, [x + 0.33, d.y, z + 0.278], 0.012, 0.012, "z", 12);
        }
      });
      // Cuatro ruedas con horquilla.
      for (const sx of [-0.36, 0.36]) {
        for (const sz of [-0.18, 0.18]) {
          const cx = x + sx;
          const cz = z + sz;
          box(b, MATS.steelDark, [cx, 0.134, cz], [0.09, 0.014, 0.09], 0);
          cyl(b, MATS.steelZinc, [cx, 0.114, cz], 0.016, 0.04, "y", 10);
          for (const dz of [-0.026, 0.026]) {
            box(b, MATS.steelZinc, [cx, 0.086, cz + dz], [0.085, 0.07, 0.012], 0);
          }
          rev(b, MATS.rubber, {
            center: [cx, 0.06, cz],
            axis: "z",
            segments: 12,
            profile: [[0, -0.02], [0.022, -0.02], [0.048, -0.02], [0.06, -0.011], [0.06, 0.011], [0.048, 0.02], [0.022, 0.02], [0, 0.02]],
          });
          cyl(b, MATS.steelDark, [cx, 0.06, cz], 0.026, 0.046, "z", 8);
          cyl(b, MATS.steelZinc, [cx, 0.06, cz], 0.008, 0.07, "z", 8);
        }
      }
    }

    function buildCartHandles(b) {
      const { x, z } = CART;
      for (const d of drawerCenters()) {
        box(b, MATS.aluminum, [x, d.y, z + 0.265 + 0.022], [0.6, 0.02, 0.016], 0.006);
        for (const sx of [-0.25, 0.25]) {
          box(b, MATS.aluminum, [x + sx, d.y, z + 0.265 + 0.009], [0.022, 0.022, 0.022], 0.004);
        }
      }
    }

    // --- Herramientas del carro (formas propias y detalladas; caben en la celda 0,20 × 0,16 m) ---
    function drawCartTool(b, kind, at) {
      const [x, y, z] = at;
      switch (kind) {
        case "llave_dinamometrica": {
          // Cabezal de carraca, cuadradillo de arrastre, vástago con ventana de escala y empuñadura.
          rev(b, MATS.chrome, {
            center: [x + 0.072, y + 0.012, z], axis: "y", segments: 20,
            profile: [[0, 0], [0.019, 0], [0.024, 0.004], [0.024, 0.016], [0.019, 0.022], [0, 0.022]],
          });
          cyl(b, MATS.steelDark, [x + 0.072, y + 0.024, z], 0.0075, 0.014, "y", 8);
          box(b, MATS.steelDark, [x + 0.056, y + 0.026, z + 0.014], [0.02, 0.008, 0.008], 0.002);
          box(b, MATS.chrome, [x - 0.004, y + 0.012, z], [0.11, 0.011, 0.024], 0.003);
          box(b, MATS.steelDark, [x - 0.004, y + 0.0185, z], [0.056, 0.003, 0.013], 0.001);
          for (let i = 0; i < 5; i++) {
            box(b, MATS.aluminum, [x - 0.024 + i * 0.01, y + 0.0205, z], [0.003, 0.002, 0.011], 0);
          }
          rev(b, MATS.rubber, {
            center: [x - 0.06, y + 0.013, z], axis: "x", segments: 18,
            profile: [[0, -0.038], [0.013, -0.038], [0.016, -0.032], [0.016, 0.032], [0.013, 0.038], [0, 0.038]],
            radial: (theta, i) => (i === 3 ? 1 + 0.1 * (Math.cos(theta * 12) > 0 ? 1 : -1) : 1),
          });
          cyl(b, MATS.chrome, [x - 0.101, y + 0.013, z], 0.014, 0.012, "x", 12);
          break;
        }
        case "llave_especial": {
          // Copa estriada con hexágono de arrastre, carraca y mango con empuñadura.
          rev(b, MATS.chrome, {
            center: [x - 0.07, y + 0.041, z], axis: "x", segments: 20,
            profile: [[0.03, 0], [0.038, 0], [0.038, 0.018], [0.04, 0.02], [0.04, 0.05], [0.034, 0.056], [0.012, 0.058], [0.012, 0.072], [0, 0.072]],
            radial: (theta, i) => (i === 3 || i === 4 ? 1 + 0.04 * Math.cos(theta * 14) : 1),
          });
          rev(b, MATS.steelDark, {
            center: [x + 0.004, y + 0.041, z], axis: "x", segments: 6,
            profile: [[0, 0], [0.014, 0], [0.014, 0.02], [0, 0.02]],
          });
          box(b, MATS.chrome, [x + 0.036, y + 0.036, z], [0.046, 0.03, 0.034], 0.006);
          box(b, MATS.chrome, [x + 0.066, y + 0.018, z], [0.06, 0.016, 0.022], 0.004);
          rev(b, MATS.rubber, {
            center: [x + 0.062, y + 0.018, z], axis: "x", segments: 16,
            profile: [[0, -0.03], [0.014, -0.03], [0.016, -0.024], [0.016, 0.024], [0.014, 0.03], [0, 0.03]],
          });
          break;
        }
        case "llave": {
          // Llave de estrella con anilla y boca abierta.
          box(b, MATS.chrome, [x - 0.004, y + 0.008, z], [0.11, 0.01, 0.022], 0.003);
          washer(b, MATS.chrome, [x - 0.068, y + 0.004, z], "y", 0.016, 0.031, 0.011, { segments: 18 });
          box(b, MATS.chrome, [x + 0.048, y + 0.008, z], [0.02, 0.011, 0.036], 0.003);
          for (const sz of [-1, 1]) {
            beam(b, MATS.chrome, [x + 0.05, y + 0.008, z + sz * 0.012], [x + 0.088, y + 0.008, z + sz * 0.024], 0.011, 0.012);
          }
          break;
        }
        case "embudo": {
          rev(b, MATS.plasticBlue, {
            center: [x, y, z], axis: "y", segments: 20,
            profile: [
              [0, 0.002], [0.018, 0.002], [0.018, 0.03], [0.024, 0.036], [0.06, 0.1],
              [0.066, 0.105], [0.066, 0.112], [0.058, 0.114], [0.052, 0.102], [0.02, 0.04],
              [0.013, 0.036], [0.013, 0.004], [0, 0.004],
            ],
          });
          box(b, MATS.plasticBlue, [x - 0.068, y + 0.108, z], [0.024, 0.014, 0.014], 0.005);
          break;
        }
        case "trapo": {
          box(b, CLOTH, [x, y + 0.008, z], [0.15, 0.016, 0.11], 0.006);
          box(b, CLOTH_DARK, [x - 0.008, y + 0.019, z + 0.004], [0.126, 0.012, 0.09], 0.005);
          box(b, CLOTH, [x + 0.012, y + 0.029, z - 0.006], [0.095, 0.01, 0.072], 0.004);
          break;
        }
        case "guantes": {
          for (const dx of [-0.036, 0.036]) {
            const gx = x + dx;
            box(b, GLOVE, [gx, y + 0.01, z], [0.062, 0.018, 0.082], 0.012);
            for (let k = 0; k < 4; k++) {
              box(b, GLOVE, [gx + 0.044, y + 0.01, z - 0.03 + k * 0.02], [0.036, 0.014, 0.015], 0.006);
            }
            box(b, GLOVE_DARK, [gx + 0.008, y + 0.011, z + 0.046], [0.032, 0.015, 0.022], 0.008);
            box(b, GLOVE_DARK, [gx - 0.042, y + 0.011, z], [0.026, 0.02, 0.08], 0.008);
          }
          break;
        }
        case "ropa": {
          box(b, PPE_BLUE, [x, y + 0.016, z], [0.165, 0.032, 0.112], 0.012);
          box(b, PPE_DARK, [x - 0.004, y + 0.037, z], [0.142, 0.012, 0.096], 0.008);
          box(b, MATS.plasticDark, [x + 0.006, y + 0.044, z], [0.12, 0.006, 0.012], 0.002);
          box(b, MATS.steelBright, [x - 0.05, y + 0.0445, z], [0.02, 0.006, 0.06], 0.002);
          break;
        }
        default: {
          box(b, MATS.aluminum, [x, y + 0.02, z], [0.12, 0.04, 0.08], 0.01);
          box(b, MATS.steelDark, [x, y + 0.045, z], [0.07, 0.012, 0.018], 0.004);
        }
      }
    }

    return { buildLiftPosts, buildLiftDetails, buildLiftCarriages, buildLiftArms, buildLiftPads, buildStands, buildStandPads, buildChocks, buildJack, buildJackSteel, buildCart, buildCartDrawers, buildCartHandles, drawCartTool };
  })();
  __gtv3d_modules["workshop.js"] = (function () {
    // packages/viewer-3d/src/workshop.js
    // Escena de taller 3D (GT-130/131/132): nave, elevador de dos columnas, gato, soportes, calzos,
    // carro de herramientas, bandeja y rejilla. Geometría procedural propia (sin assets de terceros).
    //
    // IMPORTANTE (regla 3 de AGENTS.md): esto es una PROYECCIÓN de presentación.
    //  - No contiene reglas de dominio: no valida acciones, no decide gates, no aplica efectos y no
    //    comprueba si un paso es seguro. El estado llega ya decidido desde fuera (setWorkshopState).
    //  - No contiene datos del pack: ni pares, ni capacidades, ni cotas de taller. Las posiciones
    //    (apoyos en los faldones, ejes, alturas) son APROXIMADAS e ILUSTRATIVAS, pensadas para que
    //    la escena se lea como un taller; no deben usarse como guía de taller real.
    //  - Fail-closed: si el estado de sesión no está disponible (supported !== true/false), la escena
    //    se queda ESTÁTICA y segura: vehículo en el suelo, elevador bajado, soportes apartados.
    //  - Presupuesto de malla del entorno: WORKSHOP_TRIANGLE_BUDGET (se mide en las pruebas). El vano
    //    motor tiene su propio presupuesto (BAY_TRIANGLE_BUDGET en bay.js) y va aparte.

    const { createBuilder, buildGeometry } = __gtv3d_modules["geometry.js"];
    const { SURFACES } = __gtv3d_modules["light-rig.js"];
    const { ROOM, CART, MATS, buildFloor, bakeFloorGeometry, buildMarkings, buildDrain, buildDrainBars, buildWindows, buildSign, buildSignStripe, buildLamps, buildLampDiffuser, buildTray, buildTrayOil } = __gtv3d_modules["workshop-parts.js"];
    const { buildWalls, buildZocalo, buildStructure, buildStorage } = __gtv3d_modules["workshop-room.js"];
    const { buildLiftPosts, buildLiftDetails, buildLiftCarriages, buildLiftArms, buildLiftPads, buildStands, buildStandPads, buildChocks, buildJack, buildJackSteel, buildCart, buildCartDrawers, buildCartHandles, drawCartTool } = __gtv3d_modules["workshop-equipment.js"];

    const WORKSHOP_SCENE_MODES = Object.freeze(["estudio", "taller"]);

    // Altura ilustrativa de la elevación (m). No es una cota de taller ni un dato del pack.
    const WORKSHOP_LIFT_HEIGHT = 0.45;

    // Altura ilustrativa del borde inferior del faldón sobre el suelo en los puntos de apoyo (m).
    // Aproximación de modelado calibrada sobre el GLB fiel (borde del faldón a y ≈ 0,17-0,20 m):
    // no procede del pack ni está verificada.
    const WORKSHOP_SILL_Y = 0.185;

    // Presupuesto de triángulos del ENTORNO de taller (todas sus piezas juntas, sin el vano motor ni
    // las piezas del coche). Se mide en test/workshop.test.ts y se documenta en README §22.
    const WORKSHOP_TRIANGLE_BUDGET = 120000;

    const WORKSHOP_NOTICE =
      "Escena de taller ilustrativa y sin escala: nave, elevador, gato, soportes, calzos, carro, bandeja y rejilla son geometría propia de presentación. " +
      "Las posiciones son aproximadas, no son un dato del pack y no sirven como referencia de taller. " +
      "El visor no decide nada del procedimiento: solo pinta el estado que recibe.";

    const WORKSHOP_LICENSE =
      "Geometría procedural original de GarageTwin (Diseñador de Taller 3D) para la escena de taller; no procede de terceros ni de Toyota; uso interno; sin licencia pública elegida.";

    // Color de acento de la interfaz (#ffb224) para resaltar la herramienta del paso activo.
    const ACCENT = [1.0, 0.7, 0.14];

    // Puntos de apoyo aproximados (faldones): se usan para colocar brazos, gomas y soportes, y son
    // la FUENTE ÚNICA de las anclas de los hotspots de apoyo (src/hotspots.js los importa: anchor
    // es el id del marcador e y la altura de presentación del marcador sobre el borde inferior del
    // faldón). Calibrados sobre el GLB fiel: entre los pasos de rueda (x ≈ +0,79 / −0,79 m) y en el
    // borde exterior del faldón (|z| ≈ 0,845 m); borde inferior y ≈ 0,17 m delante y 0,20 m detrás.
    const SUPPORT_POINTS = Object.freeze([
      Object.freeze({ key: "delantero_derecho", anchor: "apoyo_del_der", x: 0.79, y: 0.18, z: 0.845 }),
      Object.freeze({ key: "delantero_izquierdo", anchor: "apoyo_del_izq", x: 0.79, y: 0.18, z: -0.845 }),
      Object.freeze({ key: "trasero_derecho", anchor: "apoyo_tras_der", x: -0.79, y: 0.2, z: 0.845 }),
      Object.freeze({ key: "trasero_izquierdo", anchor: "apoyo_tras_izq", x: -0.79, y: 0.2, z: -0.845 }),
    ]);

    // Formas con las que se dibuja una herramienta. Son formas de presentación, sin vocabulario del
    // pack: quien integra el visor puede indicar la forma con `kind` y, si no, se elige por el nombre.
    const TOOL_SHAPES = Object.freeze([
      "llave_dinamometrica",
      "llave_especial",
      "llave",
      "bandeja",
      "embudo",
      "trapo",
      "guantes",
      "ropa",
      "gato",
      "soportes",
      "calzos",
      "generica",
    ]);

    // Elige la forma de una herramienta. No decide nada del procedimiento: solo cómo se dibuja.
    function toolKind(tool) {
      if (tool === null || typeof tool !== "object") return "generica";
      if (typeof tool.kind === "string" && TOOL_SHAPES.includes(tool.kind)) return tool.kind;
      const name = typeof tool.label === "string" ? tool.label : typeof tool.name === "string" ? tool.name : "";
      if (/guante/i.test(name)) return "guantes";
      if (/ropa|vestimenta|mono/i.test(name)) return "ropa";
      if (/dinamom/i.test(name)) return "llave_dinamometrica";
      if (/sst|especial/i.test(name)) return "llave_especial";
      if (/bandeja|recipiente|contenci/i.test(name)) return "bandeja";
      if (/embudo/i.test(name)) return "embudo";
      if (/trapo|toallita|pa[ñn]uelo/i.test(name)) return "trapo";
      if (/calzo/i.test(name)) return "calzos";
      if (/soporte/i.test(name)) return "soportes";
      if (/gato/i.test(name)) return "gato";
      if (/llave|vaso|carraca/i.test(name)) return "llave";
      return "generica";
    }

    function normalizeTools(tools) {
      if (!Array.isArray(tools)) return [];
      const out = [];
      for (const tool of tools) {
        if (tool === null || typeof tool !== "object") continue;
        const id = typeof tool.id === "string" ? tool.id : null;
        if (id === null || id.length === 0) continue;
        const label = typeof tool.label === "string" ? tool.label : typeof tool.name === "string" ? tool.name : id;
        out.push({ id, label, kind: toolKind(tool) });
      }
      return out;
    }

    // Estado de la escena de taller derivado de lo que llega de fuera. Fail-closed: sin un booleano
    // explícito, la escena no eleva nada.
    function resolveWorkshopState(input) {
      const src = input !== null && typeof input === "object" ? input : {};
      const supported = src.supported === true ? true : src.supported === false ? false : null;
      const tools = normalizeTools(src.tools);
      const activeToolId = typeof src.activeToolId === "string" && src.activeToolId.length > 0 ? src.activeToolId : null;
      return {
        known: supported !== null,
        supported,
        raised: supported === true,
        liftY: supported === true ? WORKSHOP_LIFT_HEIGHT : 0,
        activeToolId,
        tools,
      };
    }

    // --- piezas ---------------------------------------------------------------------------------

    function makePart(id, label, build, color, extra = {}) {
      const builder = createBuilder();
      build(builder);
      const { bake, ao, ...rest } = extra;
      const geometry = buildGeometry(builder, ao === false ? { ao: false } : {});
      if (bake === "floor") bakeFloorGeometry(geometry);
      return {
        id,
        label,
        geometry,
        color: Array.isArray(color) ? color.slice() : color,
        alpha: 1,
        cull: false,
        hideBelowGround: false,
        tint: ACCENT.slice(),
        tintAmount: 0,
        metallic: 0,
        roughness: 0.75,
        surface: SURFACES.painted,
        emissive: [0, 0, 0],
        toolIds: [],
        ...rest,
      };
    }

    // --- herramientas del carro -----------------------------------------------------------------

    const TOOL_SLOTS = 11; // 4 columnas × 3 filas sobre la alfombrilla

    function slotPosition(index) {
      const column = index % 4;
      const row = Math.floor(index / 4);
      return [CART.x - 0.3 + column * 0.2, CART.top + 0.016, CART.z - 0.16 + row * 0.16];
    }

    function toolPartColor(kind) {
      if (kind === "guantes") return [0.18, 0.34, 0.58];
      if (kind === "ropa") return [0.17, 0.34, 0.56];
      if (kind === "trapo") return [0.8, 0.76, 0.66];
      if (kind === "embudo") return [0.16, 0.36, 0.62];
      return MATS.aluminum.color;
    }

    function toolFallbackMaterial(kind) {
      if (kind === "llave_dinamometrica" || kind === "llave_especial" || kind === "llave") {
        return { metallic: 0.85, roughness: 0.24, surface: SURFACES.brushed };
      }
      if (kind === "guantes" || kind === "ropa" || kind === "embudo") return { metallic: 0.02, roughness: 0.7, surface: SURFACES.plastic };
      if (kind === "trapo") return { metallic: 0, roughness: 0.92, surface: 0 };
      return { metallic: 0.5, roughness: 0.5, surface: SURFACES.brushed };
    }

    function buildCartTools(tools, activeToolId) {
      const onCart = tools.filter((tool) => tool.kind !== "gato" && tool.kind !== "soportes" && tool.kind !== "calzos" && tool.kind !== "bandeja");
      const drawn = onCart.slice(0, TOOL_SLOTS);
      const parts = drawn.map((tool, index) => {
        const active = activeToolId !== null && activeToolId === tool.id;
        const fb = toolFallbackMaterial(tool.kind);
        return makePart(
          "herramienta_" + tool.id,
          tool.label,
          (b) => drawCartTool(b, tool.kind, slotPosition(index)),
          toolPartColor(tool.kind),
          {
            toolIds: [tool.id],
            tintAmount: active ? 0.65 : 0,
            // Resaltado de presentación de la herramienta activa (además del tinte cálido).
            emissive: active ? [0.1, 0.07, 0.02] : [0, 0, 0],
            metallic: fb.metallic,
            roughness: fb.roughness,
            surface: fb.surface,
          },
        );
      });
      return { parts, drawnToolIds: drawn.map((tool) => tool.id), skippedToolIds: onCart.slice(TOOL_SLOTS).map((tool) => tool.id) };
    }

    function buildTrayTool(tools, activeToolId) {
      const tray = tools.find((tool) => tool.kind === "bandeja") ?? null;
      return makePart(
        "bandeja_aceite",
        tray === null ? "Bandeja de recogida (forma ilustrativa)" : tray.label,
        buildTray,
        MATS.tray.color,
        {
          toolIds: tray === null ? [] : [tray.id],
          tintAmount: tray !== null && activeToolId === tray.id ? 0.45 : 0,
          metallic: 0.42,
          roughness: 0.56,
          surface: SURFACES.painted,
        },
      );
    }

    function buildTrayOilPart() {
      return makePart(
        "bandeja_aceite_contenido",
        "Interior de la bandeja de recogida",
        buildTrayOil,
        MATS.trayOil.color,
        { metallic: 0, roughness: 0.08, surface: 0 },
      );
    }

    function equipmentToolIds(tools, kind) {
      return tools.filter((tool) => tool.kind === kind).map((tool) => tool.id);
    }

    function highlightFor(toolIds, activeToolId) {
      return activeToolId !== null && toolIds.indexOf(activeToolId) !== -1 ? 0.55 : 0;
    }

    // Construye el entorno completo de la escena de taller. Es determinista: con el mismo estado
    // devuelve siempre la misma geometría.
    function buildWorkshopEnvironment(input) {
      const state = resolveWorkshopState(input);
      const raised = state.raised;
      const liftY = state.liftY;
      const active = state.activeToolId;
      const standTop = WORKSHOP_SILL_Y + liftY;
      const armTop = raised ? standTop - 0.03 : 0.1;
      const armPivotY = armTop - 0.055;
      const carriageY = armPivotY + 0.14;
      const standToolIds = equipmentToolIds(state.tools, "soportes");
      const chockToolIds = equipmentToolIds(state.tools, "calzos");
      const jackToolIds = equipmentToolIds(state.tools, "gato");
      const cart = buildCartTools(state.tools, active);

      const parts = [
        makePart("taller_suelo", "Suelo de hormigón del puesto (juntas y manchas)", buildFloor, MATS.concrete.color, {
          hideBelowGround: true, bake: "floor", ao: false, roughness: 0.9, surface: SURFACES.brushed,
        }),
        makePart("taller_marcas", "Marcas del puesto (líneas y rayado de seguridad)", buildMarkings, MATS.floorPaintYellow.color, {
          hideBelowGround: true, ao: false, roughness: 0.62, surface: SURFACES.painted,
        }),
        makePart("taller_desague", "Rejilla de desagüe (marco y cubeta)", buildDrain, MATS.drainSteel.color, {
          hideBelowGround: true, metallic: 0.7, roughness: 0.48, surface: SURFACES.brushed,
        }),
        makePart("taller_desague_barras", "Barras de la rejilla", buildDrainBars, MATS.drainBars.color, {
          hideBelowGround: true, ao: false, metallic: 0.86, roughness: 0.38, surface: SURFACES.brushed,
        }),
        makePart("taller_paredes", "Paredes de la nave (paneles y equipamiento mural)", buildWalls, MATS.wallPanel.color, {
          cull: true, roughness: 0.76, surface: SURFACES.painted,
        }),
        makePart("taller_zocalo", "Zócalo de las paredes", buildZocalo, MATS.dado.color, {
          cull: true, roughness: 0.54, surface: SURFACES.painted,
        }),
        makePart("taller_ventanas", "Ventanas altas de la nave", buildWindows, MATS.glass.color, {
          cull: true, ao: false, emissive: [0.42, 0.48, 0.56], roughness: 0.3, surface: 0,
        }),
        makePart("taller_cartel", "Cartel de zona del puesto", buildSign, MATS.signBlue.color, {
          cull: true, roughness: 0.48, surface: SURFACES.painted,
        }),
        makePart("taller_cartel_franja", "Franja del cartel de zona", buildSignStripe, MATS.signYellow.color, {
          cull: true, roughness: 0.5, surface: SURFACES.painted,
        }),
        makePart("taller_luminarias", "Luminarias del puesto (carcasas y rejillas)", buildLamps, MATS.lampHousing.color, {
          metallic: 0.5, roughness: 0.46, surface: SURFACES.brushed,
        }),
        makePart("taller_luminarias_difusor", "Difusor de las luminarias", buildLampDiffuser, MATS.lampGlass.color, {
          ao: false, emissive: [0.52, 0.5, 0.42], roughness: 0.35, surface: 0,
        }),
        makePart("taller_estructura", "Estructura de cubierta y cerchas del fondo", buildStructure, MATS.steelBlue.color, {
          metallic: 0.4, roughness: 0.5, surface: SURFACES.painted,
        }),
        makePart("taller_almacen", "Estantería, consumibles y bidón de residuos", buildStorage, MATS.shelfSteel.color, {
          metallic: 0.4, roughness: 0.58, surface: SURFACES.brushed,
        }),
        makePart("elevador_columnas", "Elevador de dos columnas (columnas)", buildLiftPosts, MATS.postBlue.color, {
          metallic: 0.3, roughness: 0.44, surface: SURFACES.painted,
        }),
        makePart("elevador_detalles", "Elevador de dos columnas (central y cuadro de mando)", buildLiftDetails, MATS.steelDark.color, {
          metallic: 0.4, roughness: 0.5, surface: SURFACES.brushed,
        }),
        makePart("elevador_carros", "Elevador de dos columnas (carros móviles)", (b) => buildLiftCarriages(b, armTop), MATS.postBlue.color, {
          liftFollow: true, metallic: 0.3, roughness: 0.44, surface: SURFACES.painted,
        }),
        makePart("elevador_brazos", "Elevador de dos columnas (brazos oscilantes)", (b) => buildLiftArms(b, armTop, SUPPORT_POINTS), MATS.safetyYellow.color, {
          liftFollow: true, metallic: 0.2, roughness: 0.46, surface: SURFACES.painted,
        }),
        makePart("elevador_apoyos", "Apoyos de goma de los brazos del elevador", (b) => buildLiftPads(b, armTop, SUPPORT_POINTS), MATS.rubberGrey.color, {
          liftFollow: true, roughness: 0.88, surface: SURFACES.rubber,
        }),
        makePart("soportes_seguridad", raised ? "Soportes de seguridad bajo los puntos de apoyo (ilustrativo)" : "Soportes de seguridad apartados (vehículo en el suelo)", (b) => buildStands(b, raised, standTop, SUPPORT_POINTS), MATS.paintRed.color, {
          toolIds: standToolIds, metallic: 0.25, roughness: 0.5, surface: SURFACES.painted,
        }),
        makePart("soportes_goma", "Protecciones de goma de los soportes", (b) => buildStandPads(b, raised, standTop, SUPPORT_POINTS), MATS.rubber.color, {
          roughness: 0.92, surface: SURFACES.rubber,
        }),
        // Calzos solo con el vehículo en el suelo: con el coche elevado ninguna rueda queda apoyada.
        ...(raised ? [] : [makePart("calzos_rueda", "Calzos de rueda (vehículo en el suelo)", buildChocks, MATS.safetyOrange.color, {
          toolIds: chockToolIds, roughness: 0.82, surface: SURFACES.rubber,
        })]),
        makePart("gato_taller", "Gato de taller (apartado, no sostiene el vehículo)", buildJack, MATS.paintRed.color, {
          toolIds: jackToolIds, metallic: 0.2, roughness: 0.46, surface: SURFACES.painted,
        }),
        makePart("gato_taller_acero", "Gato de taller (acero, cromo y ruedas)", buildJackSteel, MATS.steelZinc.color, {
          metallic: 0.82, roughness: 0.32, surface: SURFACES.brushed,
        }),
        makePart("carro_herramientas", "Carro de herramientas", buildCart, MATS.cartRed.color, {
          metallic: 0.16, roughness: 0.44, surface: SURFACES.painted,
        }),
        makePart("carro_cajones", "Cajones del carro de herramientas", buildCartDrawers, MATS.cartDrawer.color, {
          metallic: 0.2, roughness: 0.56, surface: SURFACES.painted,
        }),
        makePart("carro_tiradores", "Tiradores del carro de herramientas", buildCartHandles, MATS.aluminum.color, {
          metallic: 0.9, roughness: 0.3, surface: SURFACES.brushed,
        }),
        buildTrayTool(state.tools, active),
        buildTrayOilPart(),
        ...cart.parts,
      ];
      for (const p of parts) {
        if (p.tintAmount === 0 && p.toolIds.length > 0) p.tintAmount = highlightFor(p.toolIds, active);
      }

      return {
        parts,
        state,
        raised,
        liftY,
        armTopY: armTop,
        carriageY,
        standTopY: raised ? standTop : 0.32,
        drawnToolIds: cart.drawnToolIds,
        skippedToolIds: cart.skippedToolIds,
        toolKinds: state.tools.map((tool) => ({ id: tool.id, kind: tool.kind })),
      };
    }

    // Texto de estado de la escena para la región viva y la etiqueta accesible del lienzo.
    function describeWorkshopState(state) {
      if (state.known === false) {
        return "Escena de taller sin estado de sesión: vehículo en el suelo, elevador bajado y soportes apartados (estático).";
      }
      return state.raised
        ? "Escena de taller: el estado de sesión dice que el vehículo está apoyado sobre soportes; se muestra elevado (ilustrativo)."
        : "Escena de taller: el estado de sesión dice que el vehículo está en el suelo; elevador bajado y soportes apartados (ilustrativo).";
    }

    return { toolKind, resolveWorkshopState, buildWorkshopEnvironment, describeWorkshopState, WORKSHOP_SCENE_MODES, WORKSHOP_LIFT_HEIGHT, WORKSHOP_SILL_Y, WORKSHOP_TRIANGLE_BUDGET, WORKSHOP_NOTICE, WORKSHOP_LICENSE, SUPPORT_POINTS, TOOL_SHAPES };
  })();
  __gtv3d_modules["hotspots.js"] = (function () {
    // packages/viewer-3d/src/hotspots.js
    // Hotspots del modelo fiel. Se construyen a partir de los marcadores del modelo técnico, que está
    // en la misma escala de presentación y con el mismo origen que el modelo de terceros ya colocado.
    // Son posiciones APROXIMADAS: el modelo técnico es ilustrativo y la proyección sobre el modelo fiel
    // es una calibración de presentación, no una verificación. Aquí no se decide nada del procedimiento.
    //
    // FUENTE ÚNICA DE LAS ANCLAS: este módulo no repite coordenadas. Las piezas del vano usan tal cual
    // la tabla publicada por el vano (BAY_PART_POSITIONS de src/bay.js, derivada de las constantes de
    // geometría FILLER/DIPSTICK/FILTER_AXIS/UNION/DRAIN y usada también para enfocar la cámara), y los
    // puntos de apoyo usan los mismos SUPPORT_POINTS con los que la escena de taller coloca soportes,
    // brazos y gomas (src/workshop.js). Si una pieza se mueve en la geometría, su ancla se mueve con
    // ella; las pruebas comparan por igualdad exacta, no por pertenencia a una caja.

    const { poseOffset } = __gtv3d_modules["scene.js"];
    const { BAY_PART_POSITIONS } = __gtv3d_modules["bay.js"];
    const { SUPPORT_POINTS } = __gtv3d_modules["workshop.js"];

    const HOTSPOT_STATES = Object.freeze(["idle", "available", "active", "done", "blocked"]);

    // Correspondencia con los node_id del esquema 2D del pack GT86 (assets/gt86-lubrication-2d.svg).
    // Es una correspondencia de presentación para enlazar la pieza con su nodo 2D; no decide reglas.
    const NODE_BY_MARKER = Object.freeze({
      tapa_llenado: "oil_filler_cap",
      filtro_aceite: "oil_filter",
      union_filtro: "oil_filter_union",
      carter: "oil_pan",
      tapon_vaciado: "oil_drain_plug",
      varilla_nivel: "oil_level_dipstick",
    });

    const APPROXIMATE_NOTE =
      "Posición aproximada: procede del modelo técnico (ilustrativo) y se proyecta sobre el modelo fiel con la misma escala de presentación. No es una posición verificada.";

    // Anclas de los puntos de apoyo: derivadas de SUPPORT_POINTS (mismos puntos que los soportes del
    // taller). Claves = id del marcador (apoyo_del_der, …).
    const SUPPORT_ANCHORS = Object.freeze(
      Object.fromEntries(SUPPORT_POINTS.map((p) => [p.anchor, Object.freeze([p.x, p.y, p.z])])),
    );

    // Posición base de presentación de un marcador: piezas del vano → BAY_PART_POSITIONS; apoyos →
    // SUPPORT_POINTS; el resto (cárter, etc.) conserva la posición de su marcador técnico.
    //  - Tapa de llenado: bancada izquierda (−Z), frente del motor. Varilla: derecha (+Z), delantera.
    //  - Filtro / unión: eje y hexágono de la pieza que pinta el vano y que se puede pulsar.
    //  - Apoyos: borde inferior del faldón del GLB fiel (medido: |z| ≈ 0,845 m, y ≈ 0,18/0,20 m,
    //    entre los pasos de rueda x ≈ ±0,79 m).
    function presentationBase(markerId) {
      if (Object.prototype.hasOwnProperty.call(BAY_PART_POSITIONS, markerId)) return BAY_PART_POSITIONS[markerId];
      if (Object.prototype.hasOwnProperty.call(SUPPORT_ANCHORS, markerId)) return SUPPORT_ANCHORS[markerId];
      return null;
    }

    // La varilla de nivel no tiene marcador en el modelo técnico: se añade con la posición de su pieza
    // en el vano y marcada como aproximada, para no presentarla como verificada. Su ancla se calibró
    // visualmente con las fotos privadas de la unidad (presentación, GT-151; no se versionan).
    const EXTRA = [
      {
        id: "varilla_nivel",
        label: "Varilla de nivel",
        focusDistance: 1.5,
        group: "lubricacion",
        note: "Posición aproximada: calibración visual con las fotos privadas de la unidad (presentación, GT-151). El pack GT86 no tiene una posición verificada de la varilla; no es una cota de taller.",
      },
    ];

    function buildHotspots(scene, options = {}) {
      const offset = poseOffset(scene, "suelo");
      const out = [];
      for (const marker of scene.markers) {
        if (options.only !== undefined && options.only !== null && !options.only.includes(marker.id)) continue;
        const support = marker.id.indexOf("apoyo_") === 0;
        const base = presentationBase(marker.id) ?? marker.position;
        out.push({
          id: marker.id,
          label: marker.label,
          nodeId: NODE_BY_MARKER[marker.id] ?? null,
          group: marker.zone === "bajos_lubricacion" ? "lubricacion" : "otros",
          position: [base[0] + offset[0], base[1] + offset[1], base[2] + offset[2]],
          focusDistance: marker.focusDistance ?? 2.0,
          approximate: true,
          support,
          note: support
            ? "Punto de apoyo ilustrativo: estas coordenadas no proceden del pack ni están verificadas (el pack describe las posiciones sin coordenadas). No usar como guía."
            : APPROXIMATE_NOTE,
        });
      }
      for (const extra of EXTRA) {
        if (options.only !== undefined && options.only !== null && !options.only.includes(extra.id)) continue;
        const base = BAY_PART_POSITIONS[extra.id];
        out.push({
          id: extra.id,
          label: extra.label,
          nodeId: NODE_BY_MARKER[extra.id] ?? null,
          group: extra.group,
          position: [base[0] + offset[0], base[1] + offset[1], base[2] + offset[2]],
          focusDistance: extra.focusDistance,
          approximate: true,
          support: false,
          note: extra.note,
        });
      }
      return out;
    }

    function hotspotById(hotspots, id) {
      if (!Array.isArray(hotspots)) return null;
      return hotspots.find((h) => h.id === id) ?? null;
    }

    // Aplica un estado de sesión ya decidido fuera (paso activo, completado, bloqueado). No valida nada:
    // solo pinta lo que recibe.
    function applyHotspotStates(hotspots, states) {
      const map = states !== null && typeof states === "object" ? states : {};
      return hotspots.map((h) => ({
        ...h,
        state: HOTSPOT_STATES.includes(map[h.id]) ? map[h.id] : "idle",
      }));
    }

    // ¿Queda oculto un punto de apoyo por la carrocería desde la cámara? Los cuatro puntos de apoyo
    // están en los faldones (|z| ≈ 0,845 m). Visto desde un lado, los del lado opuesto quedan detrás
    // del coche: se ocultan para que el marcador no flote sobre la chapa (solo presentación).
    function supportHiddenByBody(position, eye) {
      if (!Array.isArray(position) || !Array.isArray(eye)) return false;
      const ez = eye[2];
      if (!(Math.abs(ez) > 0.9)) return false;
      return position[2] * ez < 0;
    }

    return { buildHotspots, hotspotById, applyHotspotStates, supportHiddenByBody, HOTSPOT_STATES };
  })();
  __gtv3d_modules["occluder.js"] = (function () {
    // packages/viewer-3d/src/occluder.js
    // Oclusión aproximada de hotspots por la carrocería del modelo fiel (solo presentación).
    // Módulo puro y determinista, sin DOM ni WebGL: voxeliza la superficie opaca del GLB en una
    // rejilla regular (una celda por triángulo, centrada en su centroide) y responde si el segmento
    // cámara→hotspot atraviesa alguna celda ocupada. Sirve para no pintar anillos/rótulos de piezas
    // que quedan detrás del techo, capó, puerta o parachoques al girar la cámara. No decide nada del
    // procedimiento ni contiene datos del vehículo.

    const { appearanceFor } = __gtv3d_modules["materials.js"];

    const OCCLUDER_CELL = 0.055;

    // Construye la rejilla de ocupación a partir de las mallas opacas del modelo (se excluye el capó
    // practicable: en modo juego está abierto y girado; también los cristales y pilotos translúcidos).
    function buildOccluder(model, options = {}) {
      if (model === null || model === undefined || typeof model !== "object" || model.ok !== true || !Array.isArray(model.meshes)) return null;
      const cell = typeof options.cell === "number" && options.cell > 0.02 && options.cell < 0.3 ? options.cell : OCCLUDER_CELL;
      const paint = options.paint;
      const meshes = [];
      for (const mesh of model.meshes) {
        if (mesh === null || typeof mesh !== "object") continue;
        if (mesh.hood === true) continue;
        const look = appearanceFor(mesh.material, { paint });
        if (look.transparent) continue;
        if (!mesh.positions || !mesh.indices) continue;
        meshes.push(mesh);
      }
      if (meshes.length === 0) return null;
      const bounds = model.bounds && Array.isArray(model.bounds.min) && Array.isArray(model.bounds.max) ? model.bounds : null;
      let minX = bounds ? bounds.min[0] : Infinity;
      let minY = bounds ? bounds.min[1] : Infinity;
      let minZ = bounds ? bounds.min[2] : Infinity;
      let maxX = bounds ? bounds.max[0] : -Infinity;
      let maxY = bounds ? bounds.max[1] : -Infinity;
      let maxZ = bounds ? bounds.max[2] : -Infinity;
      if (bounds === null) {
        for (const mesh of meshes) {
          const a = mesh.aabb;
          if (!a) continue;
          if (a.min[0] < minX) minX = a.min[0];
          if (a.min[1] < minY) minY = a.min[1];
          if (a.min[2] < minZ) minZ = a.min[2];
          if (a.max[0] > maxX) maxX = a.max[0];
          if (a.max[1] > maxY) maxY = a.max[1];
          if (a.max[2] > maxZ) maxZ = a.max[2];
        }
      }
      if (!(minX < maxX) || !(minY < maxY) || !(minZ < maxZ)) return null;
      // Margen de una celda para que ningún índice se salga.
      minX -= cell; minY -= cell; minZ -= cell;
      maxX += cell; maxY += cell; maxZ += cell;
      const nx = Math.max(1, Math.min(160, Math.ceil((maxX - minX) / cell)));
      const ny = Math.max(1, Math.min(120, Math.ceil((maxY - minY) / cell)));
      const nz = Math.max(1, Math.min(120, Math.ceil((maxZ - minZ) / cell)));
      const grid = new Uint8Array(nx * ny * nz);
      const mark = (x, y, z) => {
        const ix = Math.floor((x - minX) / cell);
        const iy = Math.floor((y - minY) / cell);
        const iz = Math.floor((z - minZ) / cell);
        if (ix < 0 || iy < 0 || iz < 0 || ix >= nx || iy >= ny || iz >= nz) return;
        grid[(iz * ny + iy) * nx + ix] = 1;
      };
      for (const mesh of meshes) {
        const pos = mesh.positions;
        const idx = mesh.indices;
        for (let t = 0; t + 2 < idx.length; t += 3) {
          const a = idx[t] * 3;
          const b = idx[t + 1] * 3;
          const c = idx[t + 2] * 3;
          const ax = pos[a], ay = pos[a + 1], az = pos[a + 2];
          const bx = pos[b], by = pos[b + 1], bz = pos[b + 2];
          const cx = pos[c], cy = pos[c + 1], cz = pos[c + 2];
          mark((ax + bx + cx) / 3, (ay + by + cy) / 3, (az + bz + cz) / 3);
          // Puntos medios de las aristas: refuerzan paneles grandes con pocos triángulos.
          mark((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
          mark((bx + cx) / 2, (by + cy) / 2, (bz + cz) / 2);
          mark((cx + ax) / 2, (cy + ay) / 2, (cz + az) / 2);
        }
      }
      return { cell, min: [minX, minY, minZ], nx, ny, nz, grid };
    }

    // ¿El segmento from→to atraviesa la rejilla? Se ignoran los extremos (clearance en metros) para
    // no contar la propia pieza del hotspot ni el plano de la cámara.
    function occluderBlocks(occluder, from, to, clearance = 0.06) {
      if (occluder === null || occluder === undefined) return false;
      const dx = to[0] - from[0];
      const dy = to[1] - from[1];
      const dz = to[2] - from[2];
      const len = Math.hypot(dx, dy, dz);
      if (!(len > 1e-6)) return false;
      const clr = Math.max(0, clearance);
      const start = clr;
      const end = len - clr;
      if (end <= start) return false;
      const step = occluder.cell * 0.5;
      const steps = Math.max(1, Math.ceil((end - start) / step));
      const ux = dx / len;
      const uy = dy / len;
      const uz = dz / len;
      const { cell, min, nx, ny, nz, grid } = occluder;
      for (let i = 0; i <= steps; i++) {
        const t = start + ((end - start) * i) / steps;
        const x = from[0] + ux * t;
        const y = from[1] + uy * t;
        const z = from[2] + uz * t;
        const ix = Math.floor((x - min[0]) / cell);
        const iy = Math.floor((y - min[1]) / cell);
        const iz = Math.floor((z - min[2]) / cell);
        if (ix < 0 || iy < 0 || iz < 0 || ix >= nx || iy >= ny || iz >= nz) continue;
        if (grid[(iz * ny + iy) * nx + ix] === 1) return true;
      }
      return false;
    }

    // Decisión de presentación para un hotspot: ¿lo tapa la carrocería y hay que ocultarlo?
    //  - enabled=false (filtro de paso apagado o fuera de pantalla) → no se pinta.
    //  - PIEZA ACTIVA del paso (active=true): NUNCA se oculta por la rejilla; si la carrocería se
    //    interpone se marca shellOccluded=true y el visor lo pinta atenuado (borde discontinuo) para
    //    que siga siendo pulsable y la sesión no se quede bloqueada (p. ej. paso 22, varilla).
    //  - Resto de piezas ocluidas → hidden=true (no flotan sobre el techo/capó/parachoques).
    function hotspotOcclusion({ occluder = null, eye, point, active = false, enabled = true, clearance = 0.06 } = {}) {
      if (enabled !== true) return { shellOccluded: false, hidden: false };
      const shellOccluded = occluder !== null && occluder !== undefined && occluderBlocks(occluder, eye, point, clearance);
      return { shellOccluded, hidden: shellOccluded && active !== true };
    }

    return { buildOccluder, occluderBlocks, hotspotOcclusion, OCCLUDER_CELL };
  })();
  __gtv3d_modules["presets.js"] = (function () {
    // packages/viewer-3d/src/presets.js
    // Presets de cámara del modelo fiel. Son posiciones de cámara de presentación: no describen
    // cómo se realiza ningún trabajo ni contienen datos técnicos del vehículo.
    // «distance: null» significa «encuadra el modelo completo» (se calcula con su caja envolvente).

    const { DEG, DEFAULT_FOV_Y, cameraForBounds, createCamera } = __gtv3d_modules["math3d.js"];

    const VIEW_PRESETS = Object.freeze([
      Object.freeze({ id: "general", label: "General 3/4", target: [0, 0.62, 0], yaw: 35 * DEG, pitch: 16 * DEG, distance: null }),
      Object.freeze({ id: "frontal", label: "Frontal", target: [0, 0.6, 0], yaw: 90 * DEG, pitch: 7 * DEG, distance: 5.4 }),
      Object.freeze({ id: "trasera", label: "Trasera", target: [0, 0.6, 0], yaw: -90 * DEG, pitch: 9 * DEG, distance: 5.4 }),
      Object.freeze({ id: "lateral", label: "Lateral", target: [0, 0.6, 0], yaw: 0 * DEG, pitch: 6 * DEG, distance: 5.8 }),
      Object.freeze({ id: "hueco_motor", label: "Hueco motor", target: [1.15, 0.72, 0], yaw: 62 * DEG, pitch: 34 * DEG, distance: 3.2 }),
      Object.freeze({ id: "bajos", label: "Bajos y lubricación", target: [1.1, 0.25, 0], yaw: 38 * DEG, pitch: -16 * DEG, distance: 3.4 }),
      Object.freeze({ id: "ruedas", label: "Ruedas y frenos", target: [1.25, 0.33, 0.78], yaw: 62 * DEG, pitch: 8 * DEG, distance: 2.5 }),
      Object.freeze({ id: "interior", label: "Interior", target: [-0.1, 0.78, 0], yaw: 18 * DEG, pitch: 20 * DEG, distance: 2.8 }),
    ]);

    // Límites de cámara del modelo fiel: más amables que los del modelo técnico (no se puede atravesar
    // el suelo ni alejarse tanto como para perder el coche).
    const FAITHFUL_CAMERA_LIMITS = Object.freeze({
      minPitch: -25 * DEG,
      maxPitch: 80 * DEG,
      minDistance: 1.2,
      maxDistance: 12,
    });

    function presetById(id) {
      return VIEW_PRESETS.find((p) => p.id === id) ?? null;
    }

    // «opts.margin» permite a quien integra el visor acercar el encuadre de la vista general (solo
    // presentación de cámara: 1 = la caja envolvente justa; por defecto 1,25).
    function presetCamera(preset, bounds, opts = {}) {
      if (preset === null || preset === undefined) return null;
      if (preset.distance === null && bounds !== null && bounds !== undefined) {
        return cameraForBounds(bounds, { yaw: preset.yaw, pitch: preset.pitch, margin: opts.margin ?? 1.25, fovY: DEFAULT_FOV_Y });
      }
      return createCamera({
        target: preset.target.slice(),
        yaw: preset.yaw,
        pitch: preset.pitch,
        distance: preset.distance ?? 6,
        fovY: DEFAULT_FOV_Y,
      });
    }

    return { presetById, presetCamera, VIEW_PRESETS, FAITHFUL_CAMERA_LIMITS };
  })();
  __gtv3d_modules["game-camera.js"] = (function () {
    // packages/viewer-3d/src/game-camera.js
    // Presets de cámara del modo juego (presentación). No contienen datos técnicos del vehículo ni
    // reglas del procedimiento: son encuadres pensados para que el paso activo se lea de un vistazo.
    //  - «General»: coche entero en la nave, en la zona libre del HUD (a la derecha de la tarjeta de
    //    paso y por encima del cinturón de herramientas).
    //  - «Motor»: vano completo desde arriba-delante, con el capó abierto y las piezas visibles.
    //  - «Bajos»: cárter, tapón, filtro y unión desde abajo, con el coche elevado (o en el suelo).
    //  - «Perfil»: lateral 3/4 para ver elevador, soportes y puntos de apoyo del faldón.
    //  - «Motor en marcha»: 3/4 delantero algo más abierto para arrancar/parar y revisar fugas.
    // El target está en coordenadas del coche en el suelo; el visor suma la altura del elevador si
    // procede (withLift). Son valores de PRESENTACIÓN: no son cotas ni una referencia de taller.
    //
    // El HUD del modo juego ocupa la esquina inferior izquierda (tarjeta de paso, ~480 px) y una
    // franja inferior (cinturón + línea de seguridad). Para que el sujeto no quede debajo, cada
    // preset puede declarar un desplazamiento de encuadre shiftX/shiftY en coordenadas NDC
    // (+x = mover el sujeto a la derecha, +y = hacia arriba), expresado como fracción de la mitad
    // del viewport de referencia 16:9 (1280×720). Se aplica trasladando a la vez objetivo y ojo
    // (misma orientación y distancia): la órbita y el zoom manuales siguen funcionando igual.

    const { DEG, DEFAULT_FOV_Y, cameraBasis, cameraEye, cameraForBounds, createCamera } = __gtv3d_modules["math3d.js"];
    const { GT86_BAY_SCENE } = __gtv3d_modules["scenes/gt86-bay.js"];

    // Viewport de referencia del HUD del modo juego (16:9). El desplazamiento es una fracción de su
    // media anchura/altura: a otros tamaños el sujeto se mueve proporcionalmente.
    const GAME_HUD_REFERENCE = Object.freeze({ width: 1280, height: 720 });

    // Fuente única: los cinco presets de la escena GT86 (GT-152/F1). Aquí solo se congelan con la
    // misma forma que consumían el visor y las pruebas (target congelado; zoom/shiftX/shiftY solo si
    // la especificación los declara). General: 3/4 delantero derecho; Motor: vano desde arriba-delante;
    // Bajos: cárter y tapón desde abajo; Perfil: coche entero con elevador y soportes; Motor en marcha:
    // 3/4 delantero abierto. Son valores de PRESENTACIÓN, no cotas.
    const GAME_CAMERA_PRESETS = Object.freeze(
      GT86_BAY_SCENE.presets.map((preset) =>
        Object.freeze({
          id: preset.id,
          key: preset.key,
          label: preset.label,
          target: Object.freeze(preset.target.slice()),
          yaw: preset.yaw,
          pitch: preset.pitch,
          distance: preset.distance,
          ...(preset.zoom !== undefined ? { zoom: preset.zoom } : {}),
          ...(preset.shiftX !== undefined ? { shiftX: preset.shiftX } : {}),
          ...(preset.shiftY !== undefined ? { shiftY: preset.shiftY } : {}),
        }),
      ),
    );

    function gamePresetById(id) {
      return GAME_CAMERA_PRESETS.find((p) => p.id === id) ?? null;
    }

    function gamePresetByKey(key) {
      return GAME_CAMERA_PRESETS.find((p) => p.key === key) ?? null;
    }

    // Desplaza objetivo y ojo en el plano de la pantalla para recolocar el sujeto en el encuadre sin
    // cambiar orientación ni distancia. shiftX/shiftY en fracciones de la media anchura/altura NDC.
    function applyGameShift(cam, preset) {
      if (cam === null || cam === undefined) return cam;
      const sx = preset !== null && preset !== undefined && Number.isFinite(preset.shiftX) ? preset.shiftX : 0;
      const sy = preset !== null && preset !== undefined && Number.isFinite(preset.shiftY) ? preset.shiftY : 0;
      if (sx === 0 && sy === 0) return cam;
      const basis = cameraBasis(cam);
      const aspect = GAME_HUD_REFERENCE.width / GAME_HUD_REFERENCE.height;
      const halfH = cam.distance * Math.tan(cam.fovY / 2);
      const halfW = halfH * aspect;
      const dx = -basis.right[0] * sx * halfW - basis.up[0] * sy * halfH;
      const dy = -basis.right[1] * sx * halfW - basis.up[1] * sy * halfH;
      const dz = -basis.right[2] * sx * halfW - basis.up[2] * sy * halfH;
      return { ...cam, target: [cam.target[0] + dx, cam.target[1] + dy, cam.target[2] + dz] };
    }

    // Cámara de un preset de juego. Si el preset no tiene distancia propia («General»), encuadra la
    // caja envolvente del modelo fiel con el margen indicado (el mismo criterio que la vista general).
    // El desplazamiento de encuadre del HUD se aplica siempre al final.
    function gamePresetCamera(preset, bounds, opts = {}) {
      if (preset === null || preset === undefined) return null;
      if (preset.distance === null && bounds !== null && bounds !== undefined) {
        const framed = cameraForBounds(bounds, { yaw: preset.yaw, pitch: preset.pitch, margin: opts.margin ?? 1.25, fovY: DEFAULT_FOV_Y });
        // «zoom» acerca el encuadre de caja envolvente sin cambiar la orientación (solo presentación).
        const zoom = Number.isFinite(preset.zoom) && preset.zoom > 0 ? preset.zoom : 1;
        return applyGameShift(zoom === 1 ? framed : { ...framed, distance: framed.distance / zoom }, preset);
      }
      return applyGameShift(
        createCamera({
          target: preset.target.slice(),
          yaw: preset.yaw,
          pitch: preset.pitch,
          distance: preset.distance ?? 5.8,
          fovY: DEFAULT_FOV_Y,
        }),
        preset,
      );
    }


    // --- Límites de cámara del modo juego (solo presentación) ------------------------------------
    // El gesto de arrastre/rueda del visor no puede meter la cámara dentro de la carrocería, del capó
    // abierto ni del parabrisas, ni alejarla tanto que se pierda el coche. Cada preset declara su
    // rango de giro respecto a su yaw, de inclinación y de distancia (absoluta o relativa a la
    // distancia base del preset). Son valores de PRESENTACIÓN, no cotas del vehículo.
    const GAME_CAMERA_LIMITS = Object.freeze({
      // General y Perfil encuadran el coche entero: permiten acercar hasta ~0,6× la distancia base.
      juego_general: Object.freeze({ zoomMin: 0.6, zoomMax: 1.5, pitchMin: 6 * DEG, pitchMax: 58 * DEG, yawSpan: 70 * DEG }),
      // Motor: distancia mínima/máxima absolutas (la base es 2,8 m, GT-162) y giro acotado alrededor de 26°.
      juego_motor: Object.freeze({ minDistance: 1.95, maxDistance: 4.6, pitchMin: 27 * DEG, pitchMax: 68 * DEG, yawSpan: 55 * DEG }),
      // Bajos: cámara por debajo del suelo, más cerca; sin subir por encima de -6° para no cruzar el piso.
      juego_bajos: Object.freeze({ minDistance: 1.35, maxDistance: 3.0, pitchMin: -45 * DEG, pitchMax: -6 * DEG, yawSpan: 60 * DEG }),
      juego_perfil: Object.freeze({ zoomMin: 0.6, zoomMax: 1.5, pitchMin: -10 * DEG, pitchMax: 55 * DEG, yawSpan: 80 * DEG }),
      juego_marcha: Object.freeze({ zoomMin: 0.6, zoomMax: 1.5, pitchMin: 4 * DEG, pitchMax: 55 * DEG, yawSpan: 75 * DEG }),
    });

    // Límites efectivos { minYaw, maxYaw, minPitch, maxPitch, minDistance, maxDistance } para una
    // cámara base de preset (la que devuelve gamePresetCamera, ya con elevación aplicada).
    function gameCameraLimitsFor(presetOrId, baseCamera) {
      const preset = typeof presetOrId === "string" ? gamePresetById(presetOrId) : presetOrId;
      if (preset === null || preset === undefined || baseCamera === null || baseCamera === undefined) return null;
      const def = GAME_CAMERA_LIMITS[preset.id] ?? GAME_CAMERA_LIMITS.juego_general;
      const base = Number.isFinite(baseCamera.distance) && baseCamera.distance > 0 ? baseCamera.distance : 5;
      const minDistance = Number.isFinite(def.minDistance) ? def.minDistance : base * (def.zoomMin ?? 0.6);
      const maxDistance = Number.isFinite(def.maxDistance) ? def.maxDistance : base * (def.zoomMax ?? 1.5);
      return {
        minYaw: baseCamera.yaw - def.yawSpan,
        maxYaw: baseCamera.yaw + def.yawSpan,
        minPitch: def.pitchMin,
        maxPitch: def.pitchMax,
        minDistance: Math.min(minDistance, maxDistance),
        maxDistance: Math.max(minDistance, maxDistance),
      };
    }

    // Volúmenes de exclusión del ojo (coordenadas locales del coche, sin elevación): la caja de la
    // carrocería (de los bajos al techo, con margen) y, con el capó abierto, la losa del capó girado
    // alrededor de su bisagra (mismo ángulo de apertura que usa el visor: 55°).
    const GAME_KEEP_OUT = Object.freeze({
      body: Object.freeze({ min: Object.freeze([-2.2, 0.16, -1.0]), max: Object.freeze([2.22, 1.42, 1.0]) }),
      hood: Object.freeze({ pivot: Object.freeze([0.685, 0.87]), angle: (55 * Math.PI) / 180, uMin: -0.08, uMax: 1.36, vMin: -0.1, vMax: 0.1, halfWidth: 0.82 }),
    });

    // Salida de un rayo origen+d·dir de una caja AABB (distancia t del punto de salida) o null.
    function rayExitAabb(origin, dir, min, max) {
      let tmax = Infinity;
      for (let i = 0; i < 3; i++) {
        if (Math.abs(dir[i]) < 1e-9) {
          if (origin[i] < min[i] || origin[i] > max[i]) return null;
          continue;
        }
        const t1 = (min[i] - origin[i]) / dir[i];
        const t2 = (max[i] - origin[i]) / dir[i];
        const hi = Math.max(t1, t2);
        if (hi < tmax) tmax = hi;
      }
      return Number.isFinite(tmax) ? tmax : null;
    }

    function insideHoodSlab(p) {
      const h = GAME_KEEP_OUT.hood;
      const dx = p[0] - h.pivot[0];
      const dy = p[1] - h.pivot[1];
      const c = Math.cos(h.angle);
      const s = Math.sin(h.angle);
      const u = dx * c + dy * s;
      const v = -dx * s + dy * c;
      return u >= h.uMin && u <= h.uMax && v >= h.vMin && v <= h.vMax && Math.abs(p[2]) <= h.halfWidth;
    }

    // Si el ojo de la cámara cae dentro de la carrocería o del capó abierto, aleja la cámara a lo
    // largo de la recta objetivo→ojo lo justo para salir (sin pasar del máximo). Si no cabe, devuelve
    // la cámara tal cual (el visor mantendrá la última posición válida). Determinista y pura.
    function clearGameCamera(cam, limits, opts = {}) {
      if (cam === null || cam === undefined) return cam;
      const lift = typeof opts.lift === "number" && Number.isFinite(opts.lift) ? opts.lift : 0;
      const hoodOpen = opts.hoodOpen === true;
      let distance = cam.distance;
      const maxDistance = limits && Number.isFinite(limits.maxDistance) ? limits.maxDistance : distance;
      for (let iter = 0; iter < 4; iter++) {
        const probe = cameraEye({ ...cam, distance });
        const local = [probe[0], probe[1] - lift, probe[2]];
        const inBody = local[0] >= GAME_KEEP_OUT.body.min[0] && local[0] <= GAME_KEEP_OUT.body.max[0] && local[1] >= GAME_KEEP_OUT.body.min[1] && local[1] <= GAME_KEEP_OUT.body.max[1] && local[2] >= GAME_KEEP_OUT.body.min[2] && local[2] <= GAME_KEEP_OUT.body.max[2];
        const inHood = hoodOpen && insideHoodSlab(local);
        if (!inBody && !inHood) break;
        // Dirección unitaria objetivo→ojo.
        const len = Math.hypot(probe[0] - cam.target[0], probe[1] - cam.target[1], probe[2] - cam.target[2]) || 1;
        const unit = [(probe[0] - cam.target[0]) / len, (probe[1] - cam.target[1]) / len, (probe[2] - cam.target[2]) / len];
        let need = distance;
        if (inBody) {
          const originLocal = [cam.target[0], cam.target[1] - lift, cam.target[2]];
          const tExit = rayExitAabb(originLocal, unit, GAME_KEEP_OUT.body.min, GAME_KEEP_OUT.body.max);
          if (tExit !== null) need = Math.max(need, tExit + 0.03);
        }
        if (hoodOpen && (inHood || need > distance)) {
          // Muestreo corto a lo largo del rayo para salir también de la losa del capó.
          let t = Math.min(need, maxDistance);
          let guard = 0;
          while (guard < 40) {
            const pt = [cam.target[0] + unit[0] * t, cam.target[1] - lift + unit[1] * t, cam.target[2] + unit[2] * t];
            const badBody = pt[0] >= GAME_KEEP_OUT.body.min[0] && pt[0] <= GAME_KEEP_OUT.body.max[0] && pt[1] >= GAME_KEEP_OUT.body.min[1] && pt[1] <= GAME_KEEP_OUT.body.max[1] && pt[2] >= GAME_KEEP_OUT.body.min[2] && pt[2] <= GAME_KEEP_OUT.body.max[2];
            if (!badBody && !insideHoodSlab(pt)) break;
            t += 0.1;
            guard += 1;
          }
          need = Math.max(need, Math.min(t, maxDistance));
        }
        if (need <= distance + 1e-6) break;
        distance = Math.min(need, maxDistance);
      }
      return distance === cam.distance ? cam : { ...cam, distance };
    }

    return { gamePresetById, gamePresetByKey, applyGameShift, gamePresetCamera, gameCameraLimitsFor, clearGameCamera, GAME_HUD_REFERENCE, GAME_CAMERA_PRESETS, GAME_CAMERA_LIMITS, GAME_KEEP_OUT };
  })();
  __gtv3d_modules["viewer.js"] = (function () {
    // packages/viewer-3d/src/viewer.js
    // Controlador del visor 3D por zonas (capa de navegador). Presenta la escena y la selección;
    // no valida acciones ni aplica reglas: el estado de sesión y los bindings llegan desde fuera.
    // Si WebGL no está disponible, el contexto se pierde o el rendimiento cae, usa el modo 2D
    // esquemático (fallback permanente) sin bloquear nada.

    const { DEG, cameraEye, cameraFit, cameraForBounds, cameraLerp, cameraOrbit, cameraPan, cameraViewProj, cameraZoom, dot3, projectToScreen, rayAabb, screenRay } = __gtv3d_modules["math3d.js"];
    const { aabbOffset } = __gtv3d_modules["geometry.js"];
    const { cameraForMarker, cameraForScene, cameraForSelection, clearMarker, createSelection, describeSelection, isPartVisible, markerById, markersOfZone, poseOffset, resolveGhostParts, resolvePose, selectMarker, selectView, selectZone, zoneBounds, zoneById } = __gtv3d_modules["scene.js"];
    const { isOccluded, pickPart } = __gtv3d_modules["picking.js"];
    const { buildSideSchematic, schematicToSvg } = __gtv3d_modules["schematic2d.js"];
    const { layoutChips } = __gtv3d_modules["layout.js"];
    const { DEFAULT_PERF, averageMs, pushSample, shouldDegrade } = __gtv3d_modules["perf.js"];
    const { createWebglRenderer } = __gtv3d_modules["renderer-webgl.js"];
    const { pickGlbMesh } = __gtv3d_modules["glb.js"];
    const { HOTSPOT_STATES, supportHiddenByBody } = __gtv3d_modules["hotspots.js"];
    const { buildOccluder, hotspotOcclusion } = __gtv3d_modules["occluder.js"];
    const { FAITHFUL_CAMERA_LIMITS, VIEW_PRESETS, presetById, presetCamera } = __gtv3d_modules["presets.js"];
    const { clearGameCamera, gameCameraLimitsFor, gamePresetById, gamePresetCamera } = __gtv3d_modules["game-camera.js"];
    const { WORKSHOP_NOTICE, buildWorkshopEnvironment, describeWorkshopState, resolveWorkshopState } = __gtv3d_modules["workshop.js"];

    // Duración de la animación ilustrativa de subida/bajada del elevador (ms). Con movimiento
    // reducido no se anima: el coche y los carros pasan directamente a la altura del estado.
    const LIFT_ANIM_MS = 650;
    const { BAY_GESTURE_MS, BAY_NOTICE, BAY_PART_POSITIONS, applyBayMotion, buildBay, pickBay } = __gtv3d_modules["bay.js"];

    const ACCENT = [1.0, 0.7, 0.14]; // #ffb224
    const MARKER_HALF = 14;
    // Aviso fijo cuando se muestra un modelo de terceros: no tiene zonas ni marcadores del proyecto.
    // Sobre él solo se pintan hotspots de pieza con posiciones aproximadas (ilustrativas), que no son
    // dato del pack ni una referencia de taller.
    const EXTERNAL_NOTICE =
      "Modelo fiel de terceros (CC BY 4.0): no tiene zonas ni marcadores del proyecto. Los hotspots que se pintan encima son posiciones aproximadas e ilustrativas, no un dato del pack ni una referencia de taller. La atribución y la licencia están en la página.";
    const TECHNICAL_CANVAS_LABEL = "Modelo 3D esquemático del vehículo por zonas. Ilustrativo y sin escala.";
    const EXTERNAL_CANVAS_LABEL =
      "Modelo fiel de terceros (CC BY 4.0): sin zonas ni marcadores del proyecto; los hotspots son posiciones aproximadas e ilustrativas. No es una referencia de taller.";
    // Vista general 3/4 propia del modelo fiel. No se hereda la cámara de la zona técnica: el modelo de
    // terceros no tiene zonas ni vistas, y heredar «Desde abajo» lo deja oscuro y con la panza a la vista.
    const EXTERNAL_VIEW = Object.freeze({ yaw: 35 * DEG, pitch: 16 * DEG, margin: 1.25 });
    const HOTSPOT_HALF = 14;
    // Ángulo de apertura del capó practicable (presentación): el capó gira hacia arriba sobre su
    // bisagra del lado del parabrisas y deja ver el vano motor.
    const HOOD_OPEN_ANGLE = 55 * DEG;
    // Velocidad del modo exhibición (celebración sobria al completar): giro lento de la cámara
    // alrededor del coche (rad/s). Solo presentación: se detiene al interactuar y con movimiento
    // reducido no se activa.
    const SHOWCASE_YAW_RATE = 0.16;
    // Fondo de la escena de taller (la nave se dibuja como geometría: no hay suelo de estudio).
    const WORKSHOP_STUDIO = Object.freeze({
      top: [0.1, 0.12, 0.15],
      bottom: [0.04, 0.045, 0.05],
      glow: [0.04, 0.045, 0.05],
      floor: [0.33, 0.35, 0.37],
      shadow: [0.05, 0.05, 0.06],
    });
    const WORKSHOP_CANVAS_LABEL =
      "Escena de taller ilustrativa: nave, elevador, gato, soportes, calzos y carro de herramientas. Las posiciones son aproximadas y no es una referencia de taller.";
    // Fondo y suelo de estudio del modelo fiel (degradado, halo central y sombra de contacto).
    const STUDIO = Object.freeze({
      top: [0.17, 0.2, 0.25],
      bottom: [0.05, 0.06, 0.08],
      glow: [0.1, 0.11, 0.13],
      floor: [0.09, 0.1, 0.12],
      shadow: [0.02, 0.02, 0.03],
    });

    function el(tag, props = {}, children = []) {
      const node = document.createElement(tag);
      for (const [key, value] of Object.entries(props)) {
        if (value === null || value === undefined || value === false) continue;
        if (key === "className") node.className = value;
        else if (key === "text") node.textContent = value;
        else node.setAttribute(key, String(value));
      }
      for (const child of children) node.appendChild(child);
      return node;
    }

    function hotspotAria(hotspot) {
      return "Pieza: " + hotspot.label + " (posición aproximada" + (hotspot.support ? ", punto de apoyo ilustrativo" : "") + ")";
    }

    function markerAria(marker, occluded) {
      return "Marcador: " + marker.label + " (ilustrativo" + (occluded ? ", tapado por la carrocería" : "") + ")";
    }

    function createViewer3D(options) {
      const container = options.container;
      const scene = options.scene;
      if (!container || !scene) throw new Error("createViewer3D necesita { container, scene }");
      if (typeof document === "undefined") throw new Error("createViewer3D solo funciona en un navegador con DOM");

      const perfConfig = { ...DEFAULT_PERF, ...(options.perf ?? {}) };
      // Modo de hotspots del juego: sin selección persistente ni salto de cámara al pulsar; las
      // etiquetas solo se ven en el paso activo (si es único) y con puntero o foco. Se puede cambiar
      // en caliente con setCompactHotspots(bool) (la vista clásica usa el modo normal).
      let compactHotspots = options.compactHotspots === true;
      const reducedMotion =
        typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const animate = options.animate !== false && !reducedMotion;

      const root = el("div", { className: "gtv3d" });
      const stage = el("div", { className: "gtv3d-stage" });
      const canvas = el("canvas", {
        className: "gtv3d-canvas",
        tabindex: "0",
        role: "img",
        "aria-label": TECHNICAL_CANVAS_LABEL,
        "aria-describedby": "gtv3d-help",
      });
      const schematicBox = el("div", { className: "gtv3d-schematic" });
      const overlay = el("div", { className: "gtv3d-overlay" });
      const status = el("p", { className: "gtv3d-status", role: "status", "aria-live": "polite" });
      const help = el("p", { className: "gtv3d-help", id: "gtv3d-help" });
      help.textContent =
        "Controles: arrastra para orbitar; rueda para zoom; Shift + arrastrar (o botón secundario) para desplazar; " +
        "flechas para orbitar, Shift + flechas para desplazar, + y - para zoom, Inicio para la vista general, 1 a 6 para elegir zona, Esc para quitar el marcador. " +
        "También puedes usar la lista de zonas y marcadores.";
      stage.append(canvas, schematicBox, overlay);
      root.append(stage, status, help);
      container.replaceChildren(root);

      const renderer = createWebglRenderer(canvas, scene);
      const initialSelection = createSelection(scene);
      const state = {
        model: "tecnico",
        external: null,
        mode: renderer.ok ? "3d" : "2d",
        modeReason: renderer.ok ? "inicial" : "webgl",
        webgl: renderer.ok,
        webglReason: renderer.ok ? null : renderer.reason,
        selection: initialSelection,
        camera: cameraForSelection(scene, initialSelection),
        perfSamples: [],
        degraded: false,
        degradeReason: null,
        simulateSlow: false,
        lastFrameAt: null,
        hotspots: Array.isArray(options.hotspots) ? options.hotspots.slice() : [],
        // Modo de escena: «estudio» (el de siempre) o «taller» (GT-130/131/132). El estado de la
        // escena de taller llega ya decidido desde fuera; aquí solo se pinta.
        sceneMode: "estudio",
        workshopInput: {},
        workshopInputKey: null,
        workshop: resolveWorkshopState({}),
        environment: null,
        // Altura de elevación que se está dibujando (puede ir animada hacia state.workshop.liftY).
        liftDisplay: 0,
        liftAnim: null,
        hotspotId: null,
        hotspotStates: {},
        // Lista de hotspots visibles en este momento (null = todos). Solo presentación: la decide
        // quien integra el visor según el paso activo.
        hotspotFilter: null,
        // Contexto de cámara del modo juego: { preset, limits } mientras el último encuadre pedido sea
        // un preset juego_*; null en el resto de vistas (modelo fiel libre o modelo técnico).
        game: null,
        // Rejilla de oclusión de hotspots por la carrocería del modelo fiel (src/occluder.js).
        occluder: null,
        goal: null,
        lastEaseAt: null,
        // Vano motor y capó practicable (GT86). El estado visual llega ya decidido desde fuera.
        bayInput: null,
        bayInputKey: null,
        bay: null,
        bayParts: [],
        bayDrawn: false,
        hoodOpen: false,
        hoodAngle: 0,
        hoodAnim: null,
        // Gesto ilustrativo en curso (GT-138): se dispara cuando llega un `use` con secuencia nueva.
        // Solo presentación: no decide nada del procedimiento ni contiene valores técnicos.
        gestureAnim: null,
        gestureUse: null,
        // Modo exhibición al completar (solo presentación): giro lento de cámara; se detiene al
        // interactuar, con movimiento reducido no se activa y la degradación lo cancela.
        showcase: false,
        lastShowcaseAt: null,
      };

      let anim = null;
      let drag = null;
      let rafId = 0;
      let pending = false;
      let destroyed = false;
      let schematic = null;
      const markerNodes = new Map();
      const zoneNodes = new Map();
      const hotspotNodes = new Map();

      function setStatus(text) {
        status.textContent = text;
      }

      // --- Escena de taller (presentación; no decide nada del procedimiento) ----------------

      function tallerActive() {
        return state.sceneMode === "taller";
      }

      // Altura a la que se muestra el coche por el estado recibido (0 si no se sabe o está en el suelo).
      function carLift() {
        return tallerActive() ? state.liftDisplay : 0;
      }

      // En la escena de taller manda el estado recibido, no la pose de la zona técnica: el coche
      // solo se eleva si el estado de sesión lo dice (y el elevador y los soportes van con él).
      function effectivePose() {
        return tallerActive() ? "suelo" : resolvePose(scene, state.selection);
      }

      function carOffset() {
        const offset = poseOffset(scene, effectivePose());
        return [offset[0], offset[1] + carLift(), offset[2]];
      }

      function syncEnvironment() {
        if (!tallerActive()) {
          state.environment = null;
          state.bayParts = [];
          renderer.setEnvironment(null);
          return;
        }
        state.environment = buildWorkshopEnvironment(state.workshopInput);
        // Vano motor y piezas de lubricación: solo si la interfaz ha enviado su estado (setBayState).
        // Se construyen con la elevación ya aplicada a las piezas que suben con el coche; la bandeja
        // y el chorro de vaciado se quedan en el suelo.
        // Durante un gesto ilustrativo se construye con el `use` en curso (herramienta en mano,
        // embudo/bandeja/chorro del gesto); en reposo se ignora el `use` recibido y manda `tool`.
        const bay = state.bayInput === null
          ? null
          : buildBay({ ...state.bayInput, use: state.gestureUse, lifted: state.workshop.raised, liftY: state.workshop.liftY });
        state.bay = bay === null ? null : bay.state;
        state.bayParts = bay === null ? [] : bay.parts;
        renderer.setEnvironment(state.bayParts.length === 0 ? state.environment.parts : state.environment.parts.concat(state.bayParts));
      }

      // El vano motor solo se dibuja cuando se ve: con el capó practicable abierto (o abriéndose) o
      // con la cámara por debajo del suelo (vista de bajos). Con el capó cerrado y la cámara arriba se
      // omite: así ninguna pieza asoma por la carrocería y no se gasta dibujo.
      function bayVisibleNow(eye) {
        return state.bayParts.length > 0 && (state.hoodOpen || state.hoodAngle > 0.02 || eye[1] <= 0.03);
      }

      // Desplaza una pieza en vertical sin tocar su geometría (solo presentación): se usa durante la
      // animación ilustrativa de subida/bajada para que carros, brazos, apoyos y vano sigan al coche.
      function withLiftOffset(part, dy) {
        const base = part.motion;
        const offset = base !== undefined && base !== null && Array.isArray(base.offset)
          ? [base.offset[0], base.offset[1] + dy, base.offset[2]]
          : [0, dy, 0];
        if (base !== undefined && base !== null) return { ...part, motion: { ...base, offset } };
        return { ...part, motion: { pivot: [0, 0, 0], axis: [0, 1, 0], angle: 0, offset } };
      }

      function envPartsForDraw(eye) {
        if (state.environment === null) return null;
        let all = bayVisibleNow(eye) ? state.environment.parts.concat(state.bayParts) : state.environment.parts;
        // Animación ilustrativa de elevación: las piezas que suben con el coche se desplazan lo que
        // falte entre la altura dibujada y la del estado (sin reconstruir geometría).
        const dy = state.liftAnim !== null ? state.liftDisplay - state.workshop.liftY : 0;
        if (Math.abs(dy) > 1e-6) {
          all = all.map((p) => (p.liftFollow === true || (p.bay === true && p.lifted === true) ? withLiftOffset(p, dy) : p));
        }
        // Si la cámara baja del suelo (vista de bajos), no se dibuja el suelo ni lo que va a ras de él.
        if (eye[1] <= 0.03) return all.filter((p) => p.hideBelowGround !== true);
        return all;
      }

      function workshopStudio() {
        return {
          top: WORKSHOP_STUDIO.top,
          bottom: WORKSHOP_STUDIO.bottom,
          glow: WORKSHOP_STUDIO.glow,
          floor: WORKSHOP_STUDIO.floor,
          shadow: WORKSHOP_STUDIO.shadow,
          footprint: [0, 0, 1, 1],
          ground: false,
        };
      }

      // Cámaras calculadas desde cero (presets, caja envolvente, marcadores): se les suma la altura
      // a la que se muestra el coche para que siga centrado.
      function withLift(camera) {
        const lift = carLift();
        if (lift === 0 || camera === null || camera === undefined) return camera;
        return { ...camera, target: [camera.target[0], camera.target[1] + lift, camera.target[2]] };
      }

      // Cámara de la zona técnica. En la escena de taller no se aplica el desplazamiento de la pose
      // de la zona (la elevación la decide el estado recibido).
      function technicalCamera(selection) {
        const marker = selection.markerId === null ? null : markerById(scene, selection.markerId);
        const camera = marker === null ? cameraForSelection(scene, selection) : cameraForMarker(scene, marker);
        if (!tallerActive()) return camera;
        const poseOff = poseOffset(scene, resolvePose(scene, selection));
        return {
          ...camera,
          target: [camera.target[0] - poseOff[0], camera.target[1] - poseOff[1], camera.target[2] - poseOff[2]],
        };
      }

      function describeTechnical(selection) {
        if (!tallerActive()) return describeSelection(scene, selection);
        const zone = zoneById(scene, selection.zoneId);
        const parts = [];
        if (zone !== null) {
          parts.push("Zona: " + zone.label);
          const view = zone.views.find((v) => v.id === selection.viewId) ?? zone.views[0];
          if (zone.views.length > 1 && view !== undefined) parts.push("Vista: " + view.label);
        }
        if (selection.markerId !== null) {
          const marker = markerById(scene, selection.markerId);
          if (marker !== null) parts.push("Marcador: " + marker.label + " (posición ilustrativa)");
        }
        return parts.join(". ") + ".";
      }

      function statusText() {
        const base = isFaithful() ? EXTERNAL_NOTICE : describeTechnical(state.selection);
        return tallerActive() ? base + " " + WORKSHOP_NOTICE + " " + describeWorkshopState(state.workshop) : base;
      }

      // Al cambiar la altura del coche se desplaza el encuadre lo mismo, para no perderlo de vista.
      function shiftCamera(delta) {
        if (delta === 0) return;
        anim = null;
        state.camera = { ...state.camera, target: [state.camera.target[0], state.camera.target[1] + delta, state.camera.target[2]] };
        if (state.goal !== null) {
          state.goal = { ...state.goal, target: [state.goal.target[0], state.goal.target[1] + delta, state.goal.target[2]] };
        }
      }

      function notifyScene() {
        if (typeof options.onSceneModeChange === "function") options.onSceneModeChange(state.sceneMode, { ...state.workshop });
      }

      // El modelo fiel no tiene zonas, vistas ni marcadores: su estado nunca describe la selección
      // técnica (zona, vista y «vehículo elevado sobre soportes»), solo el aviso del modelo de terceros.
      function isFaithful() {
        return state.model === "fiel" && state.external !== null;
      }

      // Margen del encuadre por defecto del modelo fiel (solo presentación de cámara; 1 = la caja
      // envolvente justa). Por defecto es el del visor (1,25); quien integra puede acercarlo.
      let viewMargin = EXTERNAL_VIEW.margin;

      function clampViewMargin(value) {
        return typeof value === "number" && Number.isFinite(value) && value >= 1 && value <= 2 ? value : EXTERNAL_VIEW.margin;
      }

      function externalCamera() {
        return cameraForBounds(state.external.model.bounds, { yaw: EXTERNAL_VIEW.yaw, pitch: EXTERNAL_VIEW.pitch, margin: viewMargin });
      }

      function updateCanvasLabel() {
        const label = (isFaithful() ? EXTERNAL_CANVAS_LABEL : TECHNICAL_CANVAS_LABEL) + (tallerActive() ? " " + WORKSHOP_CANVAS_LABEL : "");
        if (canvas.getAttribute("aria-label") !== label) canvas.setAttribute("aria-label", label);
      }

      function notifyHotspot() {
        if (typeof options.onHotspotChange !== "function") return;
        const hotspot = state.hotspotId === null ? null : state.hotspots.find((h) => h.id === state.hotspotId) ?? null;
        options.onHotspotChange(hotspot === null ? null : { ...hotspot, state: state.hotspotStates[hotspot.id] ?? "idle" });
      }

      // Límites de cámara: en modo juego los del preset activo (órbita/zoom acotados y sin atravesar
      // la carrocería ni el capó abierto); si no, los amables del modelo fiel o los del modelo técnico.
      function inputLimits() {
        if (!isFaithful()) return undefined;
        return state.game !== null ? state.game.limits : FAITHFUL_CAMERA_LIMITS;
      }

      // Entrada de cámara: en el modelo técnico es inmediata; en el modelo fiel se suaviza con un
      // objetivo (goal) y una interpolación exponencial por fotograma (órbita, zoom y desplazamiento).
      function applyInput(update) {
        if (destroyed) return;
        if (!isFaithful()) {
          state.camera = update(state.camera);
          requestRender();
          return;
        }
        let next = update(state.goal ?? state.camera);
        if (state.game !== null) next = clearGameCamera(next, state.game.limits, { lift: carLift(), hoodOpen: state.hoodOpen });
        state.goal = next;
        anim = null;
        requestRender();
      }

      function easeCamera(from, to, now) {
        const dt = state.lastEaseAt === null ? 16 : Math.max(1, Math.min(64, now - state.lastEaseAt));
        state.lastEaseAt = now;
        const k = 1 - Math.exp(-dt / 70);
        return {
          target: [
            from.target[0] + (to.target[0] - from.target[0]) * k,
            from.target[1] + (to.target[1] - from.target[1]) * k,
            from.target[2] + (to.target[2] - from.target[2]) * k,
          ],
          yaw: from.yaw + (to.yaw - from.yaw) * k,
          pitch: from.pitch + (to.pitch - from.pitch) * k,
          distance: from.distance + (to.distance - from.distance) * k,
          fovY: to.fovY,
        };
      }

      function cameraClose(a, b) {
        return (
          Math.abs(a.yaw - b.yaw) < 1e-4 &&
          Math.abs(a.pitch - b.pitch) < 1e-4 &&
          Math.abs(a.distance - b.distance) < 1e-3 &&
          Math.abs(a.target[0] - b.target[0]) < 1e-3 &&
          Math.abs(a.target[1] - b.target[1]) < 1e-3 &&
          Math.abs(a.target[2] - b.target[2]) < 1e-3
        );
      }

      function studioFrame(eye) {
        const b = state.external.model.bounds;
        return {
          top: STUDIO.top,
          bottom: STUDIO.bottom,
          glow: STUDIO.glow,
          floor: STUDIO.floor,
          shadow: STUDIO.shadow,
          footprint: [
            (b.min[0] + b.max[0]) / 2,
            (b.min[2] + b.max[2]) / 2,
            (b.max[0] - b.min[0]) / 2 + 0.25,
            (b.max[2] - b.min[2]) / 2 + 0.25,
          ],
          // Si la cámara baja del suelo (vista de bajos), no se dibuja el suelo: taparía el coche.
          ground: eye[1] > 0.03,
        };
      }

      function hotspotAllowed(id) {
        return state.hotspotFilter === null || state.hotspotFilter.includes(id);
      }

      function updateHotspots(viewProj, viewport, eye) {
        const points = [];
        const lift = carLift();
        const eyeLocal = [eye[0], eye[1] - lift, eye[2]];
        for (const node of hotspotNodes.values()) {
          const p = node.hotspot.position;
          const s = projectToScreen(viewProj, [p[0], p[1] + lift, p[2]], viewport);
          const inside = s.x >= 0 && s.x <= viewport.width && s.y >= 0 && s.y <= viewport.height;
          // Los puntos de apoyo del lado opuesto a la cámara quedan tapados por la carrocería: no se
          // pintan flotando sobre la chapa (solo presentación).
          const hiddenByBody = node.hotspot.support === true && supportHiddenByBody(p, eye);
          // Oclusión por la carrocería del GLB: si el segmento cámara→pieza atraviesa chapa, techo,
          // capó o parachoques, el anillo y el rótulo no se pintan (no flotan sobre el coche).
          // Excepción: la PIEZA ACTIVA del paso nunca se oculta por la rejilla; si queda detrás de la
          // chapa se pinta atenuada (borde discontinuo) para que siga siendo pulsable y no bloquee la
          // sesión (p. ej. la varilla del paso 22 o la unión desde General).
          // (Los puntos de apoyo del faldón conservan su regla propia: quedan bajo el saliente de la
          // carrocería y desde el lateral se verían siempre tapados por la rejilla; se rigen por supportHiddenByBody.)
          const st = state.hotspotStates[node.hotspot.id] ?? "idle";
          const shell = node.hotspot.support === true
            ? { shellOccluded: false, hidden: false }
            : hotspotOcclusion({ occluder: state.occluder, eye: eyeLocal, point: [p[0], p[1], p[2]], active: st === "active" });
          points.push({ hotspot: node.hotspot, x: s.x, y: s.y, shellOccluded: shell.shellOccluded, visible: hotspotAllowed(node.hotspot.id) && s.visible && inside && !hiddenByBody && !shell.hidden });
        }
        const visible = points.filter((p) => p.visible);
        // En modo compacto (juego) solo se pinta la etiqueta del paso activo cuando hay UN único
        // objetivo; si hay varios (p. ej. los cuatro apoyos), solo con puntero o foco. Así no se
        // amontonan etiquetas largas sobre el coche.
        let activeCount = 0;
        for (const p of visible) if ((state.hotspotStates[p.hotspot.id] ?? "idle") === "active") activeCount += 1;
        const chipOf = (p) => {
          const node = hotspotNodes.get(p.hotspot.id);
          if (node === undefined) return false;
          const st = state.hotspotStates[p.hotspot.id] ?? "idle";
          if (node.hover === true || node.focus === true) return true;
          if (compactHotspots) return st === "active" && activeCount === 1;
          return state.hotspotId === p.hotspot.id || st === "active";
        };
        const withChip = visible.filter((p) => chipOf(p));
        let maxLabel = 0;
        for (const p of withChip) maxLabel = Math.max(maxLabel, p.hotspot.label.length);
        // En modo compacto (juego) el rótulo del objetivo va ENCIMA del anillo (centrado y retranqueado
        // 26 px) para no comerse la herramienta en mano sobre la pieza; en la vista clásica va al lado.
        const chipWidth = Math.min(300, 44 + maxLabel * 7.4);
        const layout = withChip.length === 0
          ? []
          : layoutChips(
            withChip.map((p) => ({ id: p.hotspot.id, x: p.x, y: p.y })),
            viewport,
            compactHotspots
              ? { chipWidth, chipHeight: 24, offsetX: -chipWidth / 2, offsetY: -(24 + 26) }
              : { chipWidth, chipHeight: 24 },
          );
        const byId = new Map(layout.map((l) => [l.id, l]));
        for (const p of points) {
          const node = hotspotNodes.get(p.hotspot.id);
          if (node === undefined) continue;
          if (!p.visible) {
            node.button.hidden = true;
            if (node.chip.hidden !== true) node.chip.hidden = true;
            continue;
          }
          node.button.hidden = false;
          node.button.style.left = p.x - HOTSPOT_HALF + "px";
          node.button.style.top = p.y - HOTSPOT_HALF + "px";
          const l = byId.get(p.hotspot.id);
          if (l !== undefined) {
            node.chip.style.left = l.chipX - p.x + HOTSPOT_HALF + "px";
            node.chip.style.top = l.chipY - p.y + HOTSPOT_HALF + "px";
          }
          const selected = state.hotspotId === p.hotspot.id;
          node.button.classList.toggle("gtv3d-selected", selected);
          node.button.setAttribute("aria-pressed", selected ? "true" : "false");
          const st = state.hotspotStates[p.hotspot.id] ?? "idle";
          if (node.button.getAttribute("data-gt-state") !== st) node.button.setAttribute("data-gt-state", st);
          // Objetivo activo detrás de la carrocería: se pinta atenuado y discontinuo (no se depende
          // solo del color: también cambia el borde y el texto accesible).
          const shellOccluded = p.shellOccluded === true;
          node.button.classList.toggle("gtv3d-shell-occluded", shellOccluded);
          if (shellOccluded) node.button.setAttribute("data-shell-occluded", "true");
          else if (node.button.getAttribute("data-shell-occluded") !== null) node.button.removeAttribute("data-shell-occluded");
          const aria = hotspotAria(node.hotspot) + (shellOccluded ? " (detrás de la carrocería: se muestra atenuado porque es la pieza del paso)" : "");
          if (node.button.getAttribute("aria-label") !== aria) node.button.setAttribute("aria-label", aria);
          const showChip = chipOf(p);
          if (node.chip.hidden === showChip) node.chip.hidden = !showChip;
        }
      }

      function notify() {
        if (typeof options.onSelectionChange === "function") {
          options.onSelectionChange(state.selection, describeTechnical(state.selection));
        }
        if (typeof options.onModeChange === "function") {
          options.onModeChange(state.mode, state.modeReason);
        }
        if (typeof options.onModelChange === "function") {
          options.onModelChange(state.model, state.external === null ? null : state.external.meta);
        }
      }

      function viewportSize() {
        return { width: Math.max(1, stage.clientWidth), height: Math.max(1, stage.clientHeight) };
      }

      // --- Overlay de marcadores (botones reales: foco, lector de pantalla y clic) -------------

      function rebuildOverlay() {
        overlay.replaceChildren();
        markerNodes.clear();
        zoneNodes.clear();
        hotspotNodes.clear();
        // El modelo de terceros no tiene zonas ni marcadores del proyecto: sobre él solo se pintan los
        // hotspots que se le pasan (posiciones aproximadas), nunca los marcadores técnicos.
        if (state.model === "fiel") {
          if (state.external === null || state.mode === "2d") return;
          for (const hotspot of state.hotspots) {
            if (!hotspotAllowed(hotspot.id)) continue;
            const button = el("button", {
              type: "button",
              className: "gtv3d-hotspot" + (compactHotspots ? " gtv3d-hotspot-compact" : ""),
              "data-hotspot-id": hotspot.id,
              "data-gt-state": state.hotspotStates[hotspot.id] ?? "idle",
              "aria-pressed": "false",
              "aria-label": hotspotAria(hotspot),
            });
            const dot = el("span", { className: "gtv3d-hotspot-dot", "aria-hidden": "true" });
            // La etiqueta visible se oculta en la vista general para no amontonar nombres: solo se
            // muestra al pasar el puntero, con el foco de teclado, en el hotspot seleccionado o en el
            // que la sesión marca como paso activo. El nombre accesible (aria-label del botón) y el
            // panel de pieza no cambian: la etiqueta es un refuerzo visual, no la única vía de acceso.
            const chip = el("span", { className: "gtv3d-hotspot-chip", "aria-hidden": "true" });
            chip.textContent = hotspot.label;
            chip.hidden = true;
            button.append(dot, chip);
            const node = { button, chip, hotspot, hover: false, focus: false };
            const chipByDefault = () => {
              const st = state.hotspotStates[hotspot.id] ?? "idle";
              if (compactHotspots) {
                if (st !== "active") return false;
                let activeCount = 0;
                for (const h of state.hotspots) if ((state.hotspotStates[h.id] ?? "idle") === "active") activeCount += 1;
                return activeCount === 1;
              }
              return state.hotspotId === hotspot.id || st === "active";
            };
            button.addEventListener("pointerenter", () => {
              node.hover = true;
              chip.hidden = false;
            });
            button.addEventListener("pointerleave", () => {
              node.hover = false;
              chip.hidden = !(chipByDefault() || node.focus === true);
            });
            button.addEventListener("focus", () => {
              node.focus = true;
              chip.hidden = false;
            });
            button.addEventListener("blur", () => {
              node.focus = false;
              chip.hidden = !(chipByDefault() || node.hover === true);
            });
            button.addEventListener("click", (ev) => {
              ev.stopPropagation();
              // En modo compacto (juego) pulsar un hotspot no lo deja «seleccionado» ni mueve la
              // cámara: la interfaz decide qué hacer con el clic y el paso activo manda.
              if (!compactHotspots) api.selectHotspot(hotspot.id);
              if (typeof options.onHotspotClick === "function") options.onHotspotClick({ ...hotspot, state: state.hotspotStates[hotspot.id] ?? "idle" });
            });
            overlay.appendChild(button);
            hotspotNodes.set(hotspot.id, node);
          }
          return;
        }
        const zone = zoneById(scene, state.selection.zoneId);
        for (const marker of markersOfZone(scene, state.selection.zoneId)) {
          // En 3D, cada vista muestra solo sus marcadores; en 2D (vista lateral) se muestran todos los de la zona.
          if (state.mode === "3d" && zone !== null && zone.views.length > 1 && marker.view !== state.selection.viewId) continue;
          const button = el("button", {
            type: "button",
            className: "gtv3d-marker",
            "data-marker-id": marker.id,
            "aria-pressed": "false",
            "aria-label": markerAria(marker, false),
          });
          const dot = el("span", { className: "gtv3d-marker-dot", "aria-hidden": "true" });
          const chip = el("span", { className: "gtv3d-marker-chip" });
          chip.textContent = marker.label;
          button.append(dot, chip);
          button.addEventListener("click", (ev) => {
            ev.stopPropagation();
            api.selectMarker(marker.id);
          });
          overlay.appendChild(button);
          markerNodes.set(marker.id, { button, chip, marker });
        }
        if (state.mode === "2d" && zone !== null) {
          for (const z of scene.zones) {
            const button = el("button", {
              type: "button",
              className: "gtv3d-zone-hotspot",
              "data-zone-id": z.id,
              "aria-pressed": z.id === state.selection.zoneId ? "true" : "false",
            });
            button.textContent = z.label;
            button.addEventListener("click", (ev) => {
              ev.stopPropagation();
              api.selectZone(z.id);
            });
            overlay.appendChild(button);
            zoneNodes.set(z.id, { button, zone: z });
          }
        }
      }

      function placeMarkers(points, viewport) {
        const visible = points.filter((p) => p.visible);
        let maxLabel = 0;
        for (const p of visible) maxLabel = Math.max(maxLabel, p.marker.label.length);
        const layout = layoutChips(
          visible.map((p) => ({ id: p.marker.id, x: p.x, y: p.y })),
          viewport,
          { chipWidth: Math.min(300, 44 + maxLabel * 7.4), chipHeight: 24 },
        );
        const byId = new Map(layout.map((l) => [l.id, l]));
        for (const p of points) {
          const node = markerNodes.get(p.marker.id);
          if (node === undefined) continue;
          if (!p.visible) {
            node.button.hidden = true;
            continue;
          }
          node.button.hidden = false;
          node.button.style.left = p.x - MARKER_HALF + "px";
          node.button.style.top = p.y - MARKER_HALF + "px";
          const l = byId.get(p.marker.id);
          if (l !== undefined) {
            node.chip.style.left = l.chipX - p.x + MARKER_HALF + "px";
            node.chip.style.top = l.chipY - p.y + MARKER_HALF + "px";
          }
          const selected = state.selection.markerId === p.marker.id;
          node.button.classList.toggle("gtv3d-selected", selected);
          node.button.classList.toggle("gtv3d-occluded", p.occluded);
          node.button.setAttribute("aria-pressed", selected ? "true" : "false");
          const label = markerAria(p.marker, p.occluded);
          if (node.button.getAttribute("aria-label") !== label) node.button.setAttribute("aria-label", label);
          const text = p.marker.label + (p.occluded ? " (tapado)" : "");
          if (node.chip.textContent !== text) node.chip.textContent = text;
        }
      }

      function updateOverlay3d(viewProj, viewport, offset, ghostIds) {
        const eye = cameraEye(state.camera);
        const pose = effectivePose();
        const points = [];
        for (const node of markerNodes.values()) {
          const world = [node.marker.position[0] + offset[0], node.marker.position[1] + offset[1], node.marker.position[2] + offset[2]];
          const s = projectToScreen(viewProj, world, viewport);
          let occluded = false;
          if (s.visible) {
            occluded = isOccluded(scene, eye, world, { offset, pose, skipPartIds: ghostIds.concat([node.marker.partId]) });
          }
          const inside = s.x >= 0 && s.x <= viewport.width && s.y >= 0 && s.y <= viewport.height;
          points.push({ marker: node.marker, x: s.x, y: s.y, visible: s.visible && inside, occluded });
        }
        placeMarkers(points, viewport);
      }

      function schematicTransform(viewport) {
        if (schematic === null) schematic = buildSideSchematic(scene);
        const scale = Math.min(viewport.width / schematic.width, viewport.height / schematic.height);
        const ox = (viewport.width - schematic.width * scale) / 2;
        const oy = (viewport.height - schematic.height * scale) / 2;
        return { scale, map: (x, y) => ({ x: ox + x * scale, y: oy + y * scale }) };
      }

      function renderSchematic() {
        if (schematic === null) schematic = buildSideSchematic(scene);
        const marker = state.selection.markerId === null ? null : markerById(scene, state.selection.markerId);
        schematicBox.innerHTML = schematicToSvg(schematic, {
          activeZoneId: state.selection.zoneId,
          selectedPartId: marker === null ? null : marker.partId,
          desc: "Vista lateral esquemática sin escala del vehículo por zonas. Los marcadores de la zona activa se muestran como botones.",
        });
      }

      function updateOverlay2d(viewport) {
        const t = schematicTransform(viewport);
        const points = [];
        for (const node of markerNodes.values()) {
          const m = schematic.markers.find((sm) => sm.markerId === node.marker.id);
          if (m === undefined) continue;
          const p = t.map(m.x, m.y);
          points.push({ marker: node.marker, x: p.x, y: p.y, visible: true, occluded: false });
        }
        placeMarkers(points, viewport);
        for (const node of zoneNodes.values()) {
          const z = schematic.zones.find((sz) => sz.zoneId === node.zone.id);
          if (z === undefined) continue;
          const p = t.map(z.hotspotX, z.hotspotY);
          const halfWidth = Math.max(40, node.button.offsetWidth / 2);
          const y = node.zone.hotspot === "bottom" ? p.y + 6 : p.y - 34;
          node.button.style.left = Math.max(4, p.x - halfWidth) + "px";
          node.button.style.top = y + "px";
        }
      }

      // --- Dibujo ------------------------------------------------------------------------------

      function draw(now) {
        if (destroyed) return;
        const viewport = viewportSize();
        if (state.mode === "2d") {
          updateOverlay2d(viewport);
          state.lastFrameAt = null;
          return;
        }
        if (state.simulateSlow) {
          const until = performance.now() + 90;
          while (performance.now() < until) {
            // espera activa solo para la prueba de fallback (opción "Simular rendimiento bajo")
          }
        }
        // Animación ilustrativa de subida/bajada del elevador: interpolación suave y la cámara
        // acompaña al coche lo mismo que sube (con movimiento reducido nunca hay animación).
        if (state.liftAnim !== null) {
          const a = state.liftAnim;
          if (a.start === null) a.start = now;
          const t = Math.min(1, Math.max(0, (now - a.start) / a.duration));
          const eased = t * t * (3 - 2 * t);
          const next = a.from + (a.to - a.from) * eased;
          const delta = next - state.liftDisplay;
          if (Math.abs(delta) > 1e-9) {
            state.liftDisplay = next;
            shiftCamera(delta);
          }
          if (t >= 1) {
            state.liftDisplay = a.to;
            state.liftAnim = null;
          }
        }
        // Apertura/cierre animado del capó practicable (con movimiento reducido se salta el animado).
        if (state.hoodAnim !== null) {
          const t = Math.min(1, (now - state.hoodAnim.start) / state.hoodAnim.duration);
          const eased = t * t * (3 - 2 * t);
          state.hoodAngle = state.hoodAnim.from + (state.hoodAnim.to - state.hoodAnim.from) * eased;
          if (t >= 1) {
            state.hoodAngle = state.hoodAnim.to;
            state.hoodAnim = null;
          }
        }
        // Modo exhibición: giro lento y continuo de la cámara alrededor del coche. Se detiene al
        // interactuar (puntero, rueda o teclado) y nunca corre mientras hay una transición de cámara.
        if (state.showcase && state.mode === "3d" && anim === null && state.goal === null) {
          if (state.lastShowcaseAt === null) state.lastShowcaseAt = now;
          const dt = Math.min(0.05, Math.max(0, (now - state.lastShowcaseAt) / 1000));
          state.lastShowcaseAt = now;
          if (dt > 0) state.camera = { ...state.camera, yaw: state.camera.yaw + SHOWCASE_YAW_RATE * dt };
        } else {
          state.lastShowcaseAt = null;
        }
        const hoodPivot = state.external !== null && state.external.model && state.external.model.hood ? state.external.model.hood.pivot : [0, 0];
        renderer.setHoodState({ angle: state.hoodAngle, pivot: hoodPivot });
        // Gesto ilustrativo en curso: avanza con el reloj de los fotogramas (sin bloquear la UI) y
        // mueve herramientas/piezas con transformaciones por pieza (sin resubir geometría).
        if (state.gestureAnim !== null) {
          const g = state.gestureAnim;
          if (g.start === null) g.start = now;
          const t = Math.min(1, Math.max(0, (now - g.start) / g.duration));
          if (t >= 1) {
            state.gestureAnim = null;
            state.gestureUse = null;
            if (tallerActive()) syncEnvironment();
          } else {
            applyBayMotion(state.bayParts, state.gestureUse, t);
          }
        }
        const continuous = drag !== null || anim !== null || state.simulateSlow || state.goal !== null || state.hoodAnim !== null || state.gestureAnim !== null || state.liftAnim !== null || state.showcase === true;
        if (continuous && state.lastFrameAt !== null) {
          state.perfSamples = pushSample(state.perfSamples, Math.min(1000, now - state.lastFrameAt), perfConfig.windowSize);
        }
        state.lastFrameAt = continuous ? now : null;

        // El modelo fiel pesa ~1,15 M triángulos: se limita el DPR para no perder fluidez.
        const dpr = Math.min(isFaithful() ? 1.5 : 2, (typeof window !== "undefined" && window.devicePixelRatio) || 1);
        renderer.resize(viewport.width, viewport.height, dpr);
        const aspect = viewport.width / viewport.height;
        const cam = cameraFit(state.camera, aspect);
        const viewProj = cameraViewProj(cam, aspect);
        const pose = effectivePose();
        const offset = carOffset();
        const ghostIds = resolveGhostParts(scene, state.selection);
        const ghost = new Set(ghostIds);
        const marker = state.selection.markerId === null ? null : markerById(scene, state.selection.markerId);
        const faithful = state.model === "fiel" && state.external !== null;
        const items = [];
        if (!faithful) {
          for (const part of scene.parts) {
            if (!isPartVisible(part, pose)) continue;
            items.push({
              part,
              alpha: ghost.has(part.id) ? 0.16 : 1,
              tint: ACCENT,
              tintAmount: marker !== null && marker.partId === part.id ? 0.6 : 0,
              dim: part.zone === state.selection.zoneId ? 0 : 0.6,
            });
          }
        }
        const box = faithful ? null : zoneBounds(scene, state.selection.zoneId);
        const eye = cameraEye(cam);
        state.bayDrawn = bayVisibleNow(eye);
        const drawn = renderer.draw({
          viewProj,
          eye,
          offset,
          carOffset: offset,
          items,
          external: faithful,
          grid: !faithful && !tallerActive(),
          box: box === null ? null : aabbOffset(box, offset),
          studio: tallerActive() ? workshopStudio() : faithful ? studioFrame(eye) : null,
          env: tallerActive(),
          envParts: envPartsForDraw(eye),
          // Luz extra de taller en el vano siempre que el vano se dibuja (capó abierto o vista de bajos).
          bayLight: state.bayDrawn === true,
          // Ángulo por píxel del búfer de dibujo (rad/px) para el filtro LOD del detalle procedural.
          pixelAngle: (2 * Math.tan(cam.fovY / 2)) / Math.max(1, Math.round(viewport.height * dpr)),
        });
        if (drawn === false) {
          setMode("2d", "contexto");
          return;
        }
        if (faithful) updateHotspots(viewProj, viewport, eye);
        else updateOverlay3d(viewProj, viewport, offset, ghostIds);

        if (shouldDegrade(state.perfSamples, perfConfig)) {
          state.degraded = true;
          if (faithful) {
            // Degradación progresiva: con el modelo fiel se vuelve primero al modelo técnico,
            // que sigue siendo 3D; solo si vuelve a caer se pasa a 2D.
            stopShowcase();
            state.degradeReason = "rendimiento_modelo_fiel";
            state.perfSamples = [];
            state.model = "tecnico";
            state.hotspotId = null;
            rebuildOverlay();
            updateCanvasLabel();
            setStatus("Rendimiento por debajo del umbral con el modelo fiel: se vuelve al modelo técnico. " + describeTechnical(state.selection));
            notify();
            requestRender();
            return;
          }
          state.degradeReason = "rendimiento";
          setMode("2d", "rendimiento");
          return;
        }
        if (continuous) requestRender();
      }

      function frame(now) {
        pending = false;
        if (destroyed) return;
        if (anim !== null) {
          const t = Math.min(1, (now - anim.start) / anim.duration);
          const eased = t * t * (3 - 2 * t);
          state.camera = cameraLerp(anim.from, anim.to, eased);
          state.goal = null;
          if (t >= 1) anim = null;
        } else if (state.goal !== null) {
          state.camera = easeCamera(state.camera, state.goal, now);
          if (cameraClose(state.camera, state.goal)) {
            state.camera = state.goal;
            state.goal = null;
          }
        } else {
          state.lastEaseAt = null;
        }
        draw(now);
      }

      function requestRender() {
        if (pending || destroyed) return;
        pending = true;
        rafId = requestAnimationFrame(frame);
      }

      // Detiene el modo exhibición. Al detenerlo por interacción de la persona se olvidan los
      // límites del preset de juego: la órbita manual continúa desde el ángulo actual sin saltos.
      function stopShowcase() {
        if (!state.showcase) return;
        state.showcase = false;
        state.lastShowcaseAt = null;
        state.game = null;
      }

      function moveCamera(to, durationMs = 320) {
        if (destroyed) return;
        // Cualquier transición de cámara pedida por la interfaz (paso, preset, foco) detiene el
        // modo exhibición; quien quiera reactivarlo lo vuelve a pedir con setShowcase(true).
        state.showcase = false;
        state.lastShowcaseAt = null;
        state.goal = null;
        if (!animate || durationMs <= 0) {
          anim = null;
          state.camera = to;
          requestRender();
          return;
        }
        anim = { from: state.camera, to, start: performance.now(), duration: durationMs };
        requestRender();
      }

      // --- Selección y modo --------------------------------------------------------------------

      function applySelection(next, opts = {}) {
        if (destroyed) return;
        state.selection = next;
        if (opts.focus !== false) moveCamera(withLift(technicalCamera(next)));
        rebuildOverlay();
        if (state.mode === "2d") renderSchematic();
        setStatus(statusText());
        notify();
        requestRender();
      }

      function setMode(mode, reason = "usuario") {
        if (destroyed) return;
        const next = mode === "3d" && !renderer.ok ? "2d" : mode;
        if (next !== "3d") stopShowcase();
        if (next === "3d" && state.mode !== "3d") {
          state.perfSamples = [];
          state.degraded = false;
          state.degradeReason = null;
        }
        state.mode = next;
        state.modeReason = next === "3d" ? reason : reason === "inicial" ? "inicial" : reason;
        root.setAttribute("data-mode", next);
        canvas.hidden = next !== "3d";
        schematicBox.hidden = next !== "2d";
        rebuildOverlay();
        if (next === "2d") {
          renderSchematic();
          if (isFaithful()) {
            setStatus("Modo 2D esquemático del modelo técnico: el modelo fiel de terceros solo se dibuja en 3D. " + EXTERNAL_NOTICE);
          } else if (reason === "webgl") setStatus("WebGL no está disponible: se usa el modo 2D esquemático. " + describeTechnical(state.selection));
          else if (reason === "rendimiento") setStatus("Rendimiento por debajo del umbral: se usa el modo 2D esquemático. " + describeTechnical(state.selection));
          else if (reason === "contexto") setStatus("Se perdió el contexto WebGL: se usa el modo 2D esquemático. " + describeTechnical(state.selection));
          else setStatus("Modo 2D esquemático. " + describeTechnical(state.selection));
        } else {
          setStatus(statusText());
        }
        notify();
        requestRender();
      }

      function pickAt(sx, sy) {
        const viewport = viewportSize();
        const aspect = viewport.width / viewport.height;
        const ray = screenRay(cameraFit(state.camera, aspect), aspect, sx, sy, viewport);
        const pose = effectivePose();
        return pickPart(scene, ray, {
          offset: carOffset(),
          pose,
          skipPartIds: resolveGhostParts(scene, state.selection),
        });
      }

      // Picking de la escena con vano motor: piezas del vano, capó practicable (cerrado) y puntos de
      // apoyo. Compara distancias con el modelo fiel para no atravesar la carrocería. No decide nada
      // del procedimiento: solo dice QUÉ se ha pulsado y avisa a quien integra el visor (onPick).
      function pickFaithful(ray) {
        const glbHit = pickGlbMesh(state.external.model, ray);
        const glbT = glbHit === null ? Infinity : glbHit.t;
        let best = null;
        const consider = (hit, slack) => {
          if (hit === null || hit.t > glbT + slack) return;
          if (best === null || hit.t < best.t) best = hit;
        };
        const bayHit = state.bayParts.length > 0 ? pickBay(state.bayParts, ray) : null;
        if (bayHit !== null) consider({ kind: "part", partId: bayHit.partId, part: bayHit.part, label: bayHit.label, t: bayHit.t }, 0.03);
        // Puntos de apoyo: proximidad del rayo al punto de apoyo (botón del hotspot en la escena).
        const lift = carLift();
        for (const hotspot of state.hotspots) {
          if (hotspot.support !== true) continue;
          if (supportHiddenByBody(hotspot.position, ray.origin)) continue;
          const p = [hotspot.position[0], hotspot.position[1] + lift, hotspot.position[2]];
          const rel = [p[0] - ray.origin[0], p[1] - ray.origin[1], p[2] - ray.origin[2]];
          const t = dot3(rel, ray.dir);
          if (t <= 0.05) continue;
          const cx = ray.origin[0] + ray.dir[0] * t - p[0];
          const cy = ray.origin[1] + ray.dir[1] * t - p[1];
          const cz = ray.origin[2] + ray.dir[2] * t - p[2];
          if (Math.hypot(cx, cy, cz) > 0.13) continue;
          consider({ kind: "support", hotspotId: hotspot.id, label: hotspot.label, t }, 0.28);
        }
        // Capó practicable cerrado: caja de la región del capó.
        const hood = state.external.model.hood;
        if (hood !== undefined && hood !== null && !state.hoodOpen) {
          const r = hood.region;
          const box = { min: [r.x0, r.yMin, -r.halfWidth], max: [r.x1, hood.pivot[1] + 0.05, r.halfWidth] };
          const tHood = rayAabb(ray.origin, ray.dir, box);
          if (tHood !== null) consider({ kind: "hood", label: "Capó", t: tHood }, 0.06);
        }
        return { best, glbHit };
      }

      function onCanvasClick(sx, sy) {
        if (state.mode !== "3d") return;
        if (state.model === "fiel" && state.external !== null) {
          // Picking sobre el modelo de terceros: informa del nombre de la malla, que es el del fichero
          // de terceros y no corresponde a ninguna zona ni pieza del proyecto. Si la escena tiene vano
          // motor, capó practicable o puntos de apoyo, esas piezas tienen prioridad y se avisa con
          // onPick (la interfaz decide qué hacer; el visor no valida nada).
          const viewport = viewportSize();
          const aspect = viewport.width / viewport.height;
          const ray = screenRay(cameraFit(state.camera, aspect), aspect, sx, sy, viewport);
          const picked = pickFaithful(ray);
          if (picked.best !== null && typeof options.onPick === "function") {
            const info = { ...picked.best };
            delete info.t;
            options.onPick(info);
            return;
          }
          const hitExternal = picked.glbHit;
          if (hitExternal === null) {
            setStatus(EXTERNAL_NOTICE + " No hay ninguna malla bajo el cursor.");
          } else {
            const name = hitExternal.mesh.name ?? hitExternal.mesh.meshName ?? "sin nombre";
            const material = hitExternal.mesh.material.name ?? "sin material";
            setStatus(EXTERNAL_NOTICE + " Malla del fichero de terceros: «" + name + "» · material «" + material + "».");
          }
          return;
        }
        const hit = pickAt(sx, sy);
        if (hit === null) return;
        const marker = scene.markers.find((m) => m.partId === hit.part.id && m.zone === state.selection.zoneId) ?? null;
        if (marker !== null) {
          api.selectMarker(marker.id);
          return;
        }
        if (hit.part.zone !== state.selection.zoneId) {
          api.selectZone(hit.part.zone);
          return;
        }
        const zone = zoneById(scene, hit.part.zone);
        setStatus("Pieza: " + hit.part.label + (zone === null ? "" : " · " + zone.label) + " (forma esquemática). " + describeTechnical(state.selection));
      }

      // --- Entrada: puntero, rueda y teclado ---------------------------------------------------

      function onPointerDown(ev) {
        if (state.mode !== "3d") return;
        stopShowcase();
        canvas.focus({ preventScroll: true });
        try {
          canvas.setPointerCapture(ev.pointerId);
        } catch (err) {
          // sin captura: el arrastre sigue funcionando dentro del lienzo
        }
        drag = {
          id: ev.pointerId,
          x: ev.clientX,
          y: ev.clientY,
          moved: 0,
          pan: ev.shiftKey || ev.button === 1 || ev.button === 2,
        };
        anim = null;
      }

      function onPointerMove(ev) {
        if (drag === null || ev.pointerId !== drag.id) return;
        const dx = ev.clientX - drag.x;
        const dy = ev.clientY - drag.y;
        drag.x = ev.clientX;
        drag.y = ev.clientY;
        drag.moved += Math.abs(dx) + Math.abs(dy);
        if (drag.moved < 4) return;
        drag.vx = dx;
        drag.vy = dy;
        if (drag.pan) {
          // En modo juego no se desplaza el objetivo (el encuadre del HUD es fijo): solo órbita y zoom.
          if (state.game === null) applyInput((cam) => cameraPan(cam, dx, dy, viewportSize().height, inputLimits()));
        } else applyInput((cam) => cameraOrbit(cam, -dx * 0.008, dy * 0.008, inputLimits()));
      }

      function onPointerUp(ev) {
        if (drag === null || ev.pointerId !== drag.id) return;
        const wasClick = drag.moved < 4 && ev.type === "pointerup" && ev.button === 0;
        const vx = drag.vx ?? 0;
        const vy = drag.vy ?? 0;
        drag = null;
        if (wasClick) {
          const rect = canvas.getBoundingClientRect();
          onCanvasClick(ev.clientX - rect.left, ev.clientY - rect.top);
        } else if (isFaithful() && (vx !== 0 || vy !== 0)) {
          // Inercia: la cámara sigue girando un poco y se frena sola con el suavizado.
          applyInput((cam) => cameraOrbit(cam, -vx * 0.008 * 4, vy * 0.008 * 4, inputLimits()));
        }
        requestRender();
      }

      function onWheel(ev) {
        if (state.mode !== "3d") return;
        stopShowcase();
        ev.preventDefault();
        const factor = Math.min(2, Math.max(0.5, Math.exp(ev.deltaY * 0.0012)));
        applyInput((cam) => cameraZoom(cam, factor, inputLimits()));
      }

      function onKeyDown(ev) {
        if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
        if (state.mode !== "3d") return;
        const step = 5 * DEG;
        let handled = true;
        switch (ev.key) {
          case "ArrowLeft":
            if (ev.shiftKey) {
              if (state.game === null) applyInput((cam) => cameraPan(cam, -24, 0, viewportSize().height, inputLimits()));
            } else applyInput((cam) => cameraOrbit(cam, -step, 0, inputLimits()));
            break;
          case "ArrowRight":
            if (ev.shiftKey) {
              if (state.game === null) applyInput((cam) => cameraPan(cam, 24, 0, viewportSize().height, inputLimits()));
            } else applyInput((cam) => cameraOrbit(cam, step, 0, inputLimits()));
            break;
          case "ArrowUp":
            if (ev.shiftKey) {
              if (state.game === null) applyInput((cam) => cameraPan(cam, 0, -24, viewportSize().height, inputLimits()));
            } else applyInput((cam) => cameraOrbit(cam, 0, step, inputLimits()));
            break;
          case "ArrowDown":
            if (ev.shiftKey) {
              if (state.game === null) applyInput((cam) => cameraPan(cam, 0, 24, viewportSize().height, inputLimits()));
            } else applyInput((cam) => cameraOrbit(cam, 0, -step, inputLimits()));
            break;
          case "+":
          case "=":
            applyInput((cam) => cameraZoom(cam, 0.9, inputLimits()));
            break;
          case "-":
          case "_":
            applyInput((cam) => cameraZoom(cam, 1.1, inputLimits()));
            break;
          case "Home":
          case "0":
            api.resetCamera();
            break;
          case "Escape":
            if (isFaithful()) api.clearHotspot();
            else api.clearMarker();
            break;
          default:
            if (ev.key >= "1" && ev.key <= "9") {
              const index = Number(ev.key) - 1;
              if (isFaithful()) {
                const preset = VIEW_PRESETS[index];
                if (preset === undefined) handled = false;
                else api.setViewPreset(preset.id);
              } else {
                const zone = scene.zones[index];
                if (zone === undefined) handled = false;
                else api.selectZone(zone.id);
              }
            } else {
              handled = false;
            }
        }
        if (handled) {
          stopShowcase();
          ev.preventDefault();
          requestRender();
        }
      }

      function onContextMenu(ev) {
        ev.preventDefault();
      }

      function onContextLost(ev) {
        ev.preventDefault();
        setMode("2d", "contexto");
      }

      canvas.addEventListener("pointerdown", onPointerDown);
      canvas.addEventListener("pointermove", onPointerMove);
      canvas.addEventListener("pointerup", onPointerUp);
      canvas.addEventListener("pointercancel", onPointerUp);
      canvas.addEventListener("wheel", onWheel, { passive: false });
      canvas.addEventListener("keydown", onKeyDown);
      canvas.addEventListener("contextmenu", onContextMenu);
      canvas.addEventListener("webglcontextlost", onContextLost);

      let resizeObserver = null;
      if (typeof ResizeObserver === "function") {
        resizeObserver = new ResizeObserver(() => requestRender());
        resizeObserver.observe(stage);
      } else if (typeof window !== "undefined") {
        window.addEventListener("resize", requestRender);
      }

      const api = {
        scene,
        root,
        canvas,
        selectZone(zoneId) {
          const next = selectZone(scene, state.selection, zoneId);
          if (next.zoneId !== state.selection.zoneId || next.viewId !== state.selection.viewId || next.markerId !== state.selection.markerId) {
            applySelection(next);
          }
        },
        selectView(viewId) {
          const next = selectView(scene, state.selection, viewId);
          if (next.viewId !== state.selection.viewId || next.markerId !== state.selection.markerId) applySelection(next);
        },
        selectMarker(markerId) {
          const next = selectMarker(scene, state.selection, markerId);
          if (next.markerId !== state.selection.markerId || next.zoneId !== state.selection.zoneId || next.viewId !== state.selection.viewId) {
            applySelection(next);
          }
        },
        clearMarker() {
          if (state.selection.markerId !== null) applySelection(clearMarker(state.selection));
        },
        focusSelection() {
          if (isFaithful()) {
            moveCamera(withLift(externalCamera()));
            return;
          }
          moveCamera(withLift(technicalCamera(state.selection)));
        },
        resetCamera() {
          // En modo fiel «Vista general» encuadra el modelo de terceros completo, no la escena técnica.
          state.game = null;
          moveCamera(withLift(isFaithful() ? externalCamera() : cameraForScene(scene)));
        },
        // Modelo externo (p. ej. un GLB de terceros con licencia registrada). null lo quita.
        // Devuelve { ok, reason }: si el renderizador no puede (sin WebGL o sin índices de 32 bits),
        // el visor se queda con el modelo técnico y no cambia de modelo.
        setExternalModel(model, meta = {}) {
          if (destroyed) return { ok: false, reason: "destruido" };
          stopShowcase();
          if (model === null || model === undefined) {
            renderer.setExternalModel(null);
            state.external = null;
            state.game = null;
            state.occluder = null;
            if (state.model === "fiel") state.model = "tecnico";
            rebuildOverlay();
            updateCanvasLabel();
            setStatus("Modelo técnico. " + statusText());
            notify();
            requestRender();
            return { ok: true, reason: null };
          }
          if (!renderer.ok) return { ok: false, reason: "webgl_no_disponible" };
          const result = renderer.setExternalModel(model);
          if (!result.ok) return result;
          state.external = { model, meta: meta ?? {} };
          state.model = "fiel";
          state.hotspotId = null;
          state.game = null;
          // Rejilla de oclusión de hotspots (solo presentación; se reconstruye al cargar el modelo).
          state.occluder = buildOccluder(model);
          // Capó practicable: al cargar un modelo nuevo se coloca en el ángulo que pida la interfaz.
          state.hoodAnim = null;
          state.hoodAngle = state.hoodOpen ? HOOD_OPEN_ANGLE : 0;
          state.perfSamples = [];
          state.degraded = false;
          state.degradeReason = null;
          rebuildOverlay();
          updateCanvasLabel();
          // El modelo fiel solo se dibuja en 3D: si se estaba en 2D, se vuelve a 3D al terminar la carga.
          if (state.mode !== "3d") setMode("3d", "modelo_fiel");
          // Vista general 3/4 propia: no se hereda la cámara de la zona técnica.
          moveCamera(withLift(externalCamera()), 0);
          setStatus(statusText());
          notify();
          requestRender();
          return { ok: true, reason: null };
        },
        setModel(which) {
          if (destroyed) return { ok: false, reason: "destruido" };
          stopShowcase();
          const next = which === "fiel" ? "fiel" : "tecnico";
          if (next === "fiel" && state.external === null) return { ok: false, reason: "sin_modelo_fiel" };
          if (next === state.model) {
            // GT-155/P3-05: «Volver al modelo fiel» con el modelo ya en «fiel» pero en modo 2D debe
            // salir del 2D igual que la rama de cambio de modelo; en 3D sigue siendo un no-op.
            if (next === "fiel" && state.mode !== "3d") {
              setMode("3d", "modelo_fiel");
              moveCamera(withLift(externalCamera()), 0);
              setStatus(statusText());
              notify();
              requestRender();
            }
            return { ok: true, reason: null };
          }
          state.model = next;
          state.hotspotId = null;
          state.game = null;
          state.perfSamples = [];
          rebuildOverlay();
          updateCanvasLabel();
          if (next === "fiel") {
            if (state.mode !== "3d") setMode("3d", "modelo_fiel");
            moveCamera(withLift(externalCamera()), 0);
            setStatus(statusText());
          } else {
            setStatus("Modelo técnico. " + statusText());
          }
          notify();
          requestRender();
          return { ok: true, reason: null };
        },
        // --- Hotspots del modelo fiel (posiciones aproximadas; no deciden nada) ---------------
        selectHotspot(id) {
          if (destroyed) return;
          const hotspot = state.hotspots.find((h) => h.id === id) ?? null;
          if (hotspot === null) return;
          state.hotspotId = hotspot.id;
          state.game = null;
          const cam = state.goal ?? state.camera;
          moveCamera(withLift({ ...cam, target: hotspot.position.slice(), distance: Math.min(cam.distance, hotspot.focusDistance ?? 2.2) }), 520);
          setStatus(statusText());
          notifyHotspot();
          requestRender();
        },
        clearHotspot() {
          if (destroyed || state.hotspotId === null) return;
          state.hotspotId = null;
          notifyHotspot();
          requestRender();
        },
        // Estado de sesión ya decidido fuera (paso activo, completado, bloqueado). Solo se pinta.
        setHotspotStates(states) {
          if (destroyed) return;
          const map = states !== null && typeof states === "object" ? states : {};
          const next = {};
          for (const id of Object.keys(map)) if (HOTSPOT_STATES.includes(map[id])) next[id] = map[id];
          // Sin cambios reales no se reconstruye el overlay (no se pierde el foco del teclado en un
          // hotspot mientras se repinta la interfaz por otro motivo).
          const prev = state.hotspotStates;
          const prevKeys = Object.keys(prev);
          const nextKeys = Object.keys(next);
          if (prevKeys.length === nextKeys.length && nextKeys.every((id) => prev[id] === next[id])) {
            requestRender();
            return;
          }
          state.hotspotStates = next;
          rebuildOverlay();
          notifyHotspot();
          requestRender();
        },
        getHotspots() {
          return state.hotspots.map((h) => ({ ...h, state: state.hotspotStates[h.id] ?? "idle" }));
        },
        // Modo de hotspots del juego (compacto) o normal (clásico/demo). No cambia los estados ni
        // las reglas de nadie: solo cómo se pulsan y cuándo se muestra la etiqueta.
        setCompactHotspots(enabled) {
          if (destroyed) return { ok: false, reason: "destruido" };
          const next = enabled === true;
          if (next === compactHotspots) return { ok: true, reason: null };
          compactHotspots = next;
          if (next) state.hotspotId = null; // en modo juego no hay selección persistente
          rebuildOverlay();
          requestRender();
          return { ok: true, reason: null };
        },
        isCompactHotspots() {
          return compactHotspots;
        },
        // Hotspots visibles ahora mismo (lista de ids) o null para mostrar todos. Solo presentación:
        // quien integra el visor decide qué marcadores estorban en cada paso.
        setHotspotFilter(ids) {
          if (destroyed) return { ok: false, reason: "destruido" };
          let next;
          if (ids === null || ids === undefined) next = null;
          else if (Array.isArray(ids)) next = ids.filter((id) => typeof id === "string");
          else return { ok: false, reason: "filtro_invalido" };
          const prev = state.hotspotFilter;
          const same = (next === null && prev === null) || (next !== null && prev !== null && next.length === prev.length && next.every((id, i) => prev[i] === id));
          if (same) return { ok: true, reason: null };
          state.hotspotFilter = next;
          rebuildOverlay();
          requestRender();
          return { ok: true, reason: null };
        },
        getHotspotFilter() {
          return state.hotspotFilter === null ? null : state.hotspotFilter.slice();
        },
        // Margen del encuadre por defecto del modelo fiel. Solo cambia la cámara: no afecta a los
        // límites, a los presets con distancia propia ni a los hotspots. Un valor no numérico o fuera de
        // [1, 2] vuelve al margen por defecto del visor.
        setViewMargin(margin) {
          if (destroyed) return { ok: false, reason: "destruido" };
          viewMargin = clampViewMargin(margin);
          if (isFaithful()) moveCamera(withLift(externalCamera()), 0);
          return { ok: true, reason: null };
        },
        // --- Escena de taller (GT-130/131/132) ---------------------------------------------
        // Modo de escena: «taller» (nave, elevador, gato, soportes, calzos y carro) o «estudio»
        // (el de siempre). No cambia el modelo, ni los presets, ni el fallback 2D.
        setSceneMode(mode) {
          if (destroyed) return { ok: false, reason: "destruido" };
          stopShowcase();
          const next = mode === "taller" ? "taller" : mode === "estudio" ? "estudio" : null;
          if (next === null) return { ok: false, reason: "modo_desconocido" };
          if (next === state.sceneMode) return { ok: true, reason: null };
          state.sceneMode = next;
          root.setAttribute("data-scene", next);
          state.liftAnim = null;
          state.liftDisplay = tallerActive() ? state.workshop.liftY : 0;
          syncEnvironment();
          updateCanvasLabel();
          setStatus(statusText());
          notifyScene();
          requestRender();
          return { ok: true, reason: null };
        },
        getSceneMode() {
          return state.sceneMode;
        },
        // Estado de la escena de taller, ya decidido fuera: { supported, activeToolId, tools }.
        // supported === true → el coche se muestra elevado sobre los soportes; false → en el suelo;
        // cualquier otro valor (o sin estado) → escena estática y segura: coche en el suelo, elevador
        // bajado y soportes apartados. El visor no valida nada: solo pinta lo que recibe.
        setWorkshopState(input) {
          if (destroyed) return { ok: false, reason: "destruido" };
          const src = input !== null && typeof input === "object" ? input : {};
          const nextInput = {
            supported: src.supported,
            activeToolId: src.activeToolId,
            tools: Array.isArray(src.tools) ? src.tools.slice() : [],
          };
          const key = JSON.stringify(nextInput);
          // Mismo estado que el último recibido: no se reconstruye el entorno ni se reinicia nada.
          if (key === state.workshopInputKey) return { ok: true, reason: null };
          state.workshopInput = nextInput;
          state.workshopInputKey = key;
          state.workshop = resolveWorkshopState(state.workshopInput);
          if (tallerActive()) {
            syncEnvironment();
            const target = state.workshop.liftY;
            if (animate && target !== state.liftDisplay) {
              // Subida/bajada ilustrativa: carros, brazos, apoyos y vano siguen al coche.
              state.liftAnim = { from: state.liftDisplay, to: target, start: null, duration: LIFT_ANIM_MS };
            } else {
              state.liftAnim = null;
              const delta = target - state.liftDisplay;
              state.liftDisplay = target;
              shiftCamera(delta);
            }
          }
          setStatus(statusText());
          notifyScene();
          requestRender();
          return { ok: true, reason: null };
        },
        getWorkshopState() {
          const env = state.environment;
          return {
            sceneMode: state.sceneMode,
            known: state.workshop.known,
            supported: state.workshop.supported,
            raised: state.workshop.raised,
            liftY: state.workshop.liftY,
            activeToolId: state.workshop.activeToolId,
            tools: state.workshop.tools.map((tool) => ({ id: tool.id, label: tool.label, kind: tool.kind })),
            drawnToolIds: env === null ? [] : env.drawnToolIds.slice(),
            skippedToolIds: env === null ? [] : env.skippedToolIds.slice(),
            parts: env === null ? 0 : env.parts.length,
            liftDisplay: state.liftDisplay,
            liftAnimating: state.liftAnim !== null,
            showcase: state.showcase,
          };
        },
        // --- Vano motor, capó practicable y piezas (GT86) ------------------------------------
        // Estado visual del vano ya decidido fuera (piezas extraídas, junta nueva, filtro nuevo…).
        // El visor solo construye la geometría y la pinta; no interpreta el procedimiento. null lo quita.
        setBayState(input) {
          if (destroyed) return { ok: false, reason: "destruido" };
          const next = input !== null && typeof input === "object" ? { ...input } : null;
          const key = next === null ? null : JSON.stringify(next);
          if (key === state.bayInputKey) return { ok: true, reason: null };
          const prev = state.bayInput;
          const prevUse = prev !== null && prev !== undefined && prev.use !== null && typeof prev.use === "object" ? prev.use : null;
          state.bayInput = next;
          state.bayInputKey = key;
          const nextUse = next !== null && next.use !== null && typeof next.use === "object" ? next.use : null;
          const prevPart = prev !== null && prev !== undefined ? prev.activePart ?? null : null;
          const nextPart = next !== null ? next.activePart ?? null : null;
          const sameUseSeq = nextUse !== null && prevUse !== null && nextUse.seq === prevUse.seq;
          if (nextUse === null) {
            state.gestureAnim = null;
            state.gestureUse = null;
          } else if (sameUseSeq && prevPart !== nextPart) {
            // Resto de un paso anterior: el gesto viejo no debe seguir sobre otra pieza al cambiar de
            // paso. Se cancela en vez de reproducirse sobre la pieza nueva (solo presentación).
            state.gestureAnim = null;
            state.gestureUse = null;
          } else if (prevUse === null || nextUse.seq !== prevUse.seq) {
            // Secuencia nueva de uso: gesto ilustrativo breve. Con movimiento reducido no se anima
            // (solo cambia el estado, que ya viene decidido por el núcleo). Un gesto de una pieza que
            // no es la activa del paso no se reproduce (resto de otro paso).
            if (animate && nextPart !== null && nextUse.part === nextPart) {
              state.gestureUse = { ...nextUse };
              state.gestureAnim = { start: null, duration: BAY_GESTURE_MS };
            } else {
              state.gestureAnim = null;
              state.gestureUse = null;
            }
          }
          if (tallerActive()) syncEnvironment();
          setStatus(statusText());
          requestRender();
          return { ok: true, reason: null };
        },
        // Abre o cierra el capó practicable. Solo presentación: el ángulo no depende del estado de la
        // sesión; la interfaz decide cuándo abrirlo (botón, clic en el capó o paso activo).
        // Modo exhibición (celebración sobria al completar): giro lento de cámara alrededor del
        // coche. Solo presentación: con movimiento reducido no se activa, en 2D no se activa, se
        // detiene al interactuar (puntero, rueda o teclado) y la degradación automática lo cancela.
        setShowcase(enabled) {
          if (destroyed) return { ok: false, reason: "destruido" };
          const want = enabled === true;
          if (!want) {
            stopShowcase();
            requestRender();
            return { ok: true, reason: null, enabled: false };
          }
          if (!animate) return { ok: true, reason: "reduced_motion", enabled: false };
          if (state.mode !== "3d") return { ok: true, reason: "modo_2d", enabled: false };
          if (state.showcase) return { ok: true, reason: null, enabled: true };
          state.showcase = true;
          state.lastShowcaseAt = null;
          requestRender();
          return { ok: true, reason: null, enabled: true };
        },
        setHoodOpen(open) {
          if (destroyed) return { ok: false, reason: "destruido" };
          const next = open === true;
          if (next === state.hoodOpen) return { ok: true, reason: null };
          state.hoodOpen = next;
          const target = next ? HOOD_OPEN_ANGLE : 0;
          if (animate) state.hoodAnim = { from: state.hoodAngle, to: target, start: performance.now(), duration: 420 };
          else {
            state.hoodAngle = target;
            state.hoodAnim = null;
          }
          requestRender();
          return { ok: true, reason: null };
        },
        getBayState() {
          return {
            enabled: state.bayInput !== null,
            drawn: state.bayDrawn === true,
            hoodOpen: state.hoodOpen,
            hoodAngle: state.hoodAngle,
            hoodAnimating: state.hoodAnim !== null,
            hoodAvailable: state.external !== null && state.external.model && state.external.model.hood !== undefined,
            parts: state.bayParts.length,
            pickable: state.bayParts.filter((p) => p.pickId !== null).map((p) => p.pickId),
            activePart: state.bay === null ? null : state.bay.activePart,
            tool: state.bay === null ? null : state.bay.tool,
            handToolIds: state.bayParts.filter((p) => p.id.startsWith("bay_herramienta_")).map((p) => p.id),
            gesture: state.gestureAnim !== null && state.gestureUse !== null ? state.gestureUse.gesture : null,
            gestureTool: state.gestureAnim !== null && state.gestureUse !== null ? state.gestureUse.toolKind : null,
            animating: state.gestureAnim !== null,
            reducedMotion: !animate,
          };
        },
        // Enfoque de cámara pedido por la interfaz para el paso activo (solo modelo fiel). Acepta un
        // preset por id o una cámara { target, yaw, pitch, distance } en grados y metros de presentación.
        focusView(spec) {
          if (destroyed) return { ok: false, reason: "destruido" };
          if (!isFaithful()) return { ok: false, reason: "solo_modelo_fiel" };
          const src = spec !== null && typeof spec === "object" ? spec : {};
          // Presets del modelo fiel (vistas de estudio) y presets de juego (con su encuadre de HUD).
          // Los de juego se calculan con gamePresetCamera para aplicar su desplazamiento de encuadre.
          const viewPreset = typeof src.preset === "string" ? presetById(src.preset) : null;
          if (viewPreset !== null) {
            state.game = null;
            moveCamera(withLift(presetCamera(viewPreset, state.external.model.bounds, { margin: viewMargin })), 520);
            return { ok: true, reason: null };
          }
          const gamePreset = typeof src.preset === "string" ? gamePresetById(src.preset) : null;
          if (gamePreset !== null) {
            // Preset de juego: se fijan los límites de órbita/zoom a partir de su distancia base.
            const base = withLift(gamePresetCamera(gamePreset, state.external.model.bounds, { margin: viewMargin }));
            state.game = { preset: gamePreset.id, limits: gameCameraLimitsFor(gamePreset, base) };
            moveCamera(base, 520);
            return { ok: true, reason: null };
          }
          state.game = null;
          const base = externalCamera();
          const cam = {
            ...base,
            yaw: typeof src.yaw === "number" && Number.isFinite(src.yaw) ? src.yaw * DEG : base.yaw,
            pitch: typeof src.pitch === "number" && Number.isFinite(src.pitch) ? src.pitch * DEG : base.pitch,
            distance: typeof src.distance === "number" && Number.isFinite(src.distance) ? src.distance : base.distance,
            target: Array.isArray(src.target) && src.target.length === 3 ? [Number(src.target[0]) || 0, Number(src.target[1]) || 0, Number(src.target[2]) || 0] : base.target.slice(),
          };
          moveCamera(withLift(cam), 520);
          return { ok: true, reason: null };
        },
        // Posición ilustrativa de una pieza del vano (coordenadas del coche, sin la elevación) para
        // que la interfaz pueda enfocar la cámara. Son las posiciones aproximadas del visor.
        getBayPartPosition(id) {
          const p = BAY_PART_POSITIONS[id];
          return Array.isArray(p) ? p.slice() : null;
        },
        // Presets de cámara del modelo fiel, con transición suave.
        setViewPreset(id) {
          if (destroyed) return { ok: false, reason: "destruido" };
          const preset = presetById(id);
          if (preset === null) return { ok: false, reason: "sin_preset" };
          if (state.external === null) return { ok: false, reason: "sin_modelo_fiel" };
          state.game = null;
          moveCamera(withLift(presetCamera(preset, state.external.model.bounds, { margin: viewMargin })), 650);
          return { ok: true, reason: null };
        },
        getViewPresets() {
          return VIEW_PRESETS.map((p) => ({ id: p.id, label: p.label }));
        },
        setPaint(paintId) {
          if (destroyed) return { ok: false, reason: "destruido" };
          renderer.setPaint(paintId);
          requestRender();
          return { ok: true, reason: null };
        },
        setMode(mode) {
          setMode(mode === "3d" ? "3d" : "2d", "usuario");
        },
        setSimulateSlow(enabled) {
          if (destroyed) return;
          state.simulateSlow = enabled === true;
          state.perfSamples = [];
          requestRender();
        },
        getState() {
          return {
            model: state.model,
            external: state.external === null ? null : { meta: state.external.meta, meshes: state.external.model.meshes.length, triangles: state.external.model.triangleCount },
            mode: state.mode,
            modeReason: state.modeReason,
            sceneMode: state.sceneMode,
            workshop: {
              known: state.workshop.known,
              raised: state.workshop.raised,
              liftY: state.workshop.liftY,
              activeToolId: state.workshop.activeToolId,
              environmentParts: state.environment === null ? 0 : state.environment.parts.length,
            },
            bay: {
              enabled: state.bayInput !== null,
              parts: state.bayParts.length,
              hoodOpen: state.hoodOpen,
              hoodAngle: state.hoodAngle,
              hoodAvailable: state.external !== null && state.external.model && state.external.model.hood !== undefined,
            },
            hotspotId: state.hotspotId,
            paint: typeof renderer.paint === "function" ? renderer.paint() : null,
            webgl: state.webgl,
            webglReason: state.webglReason,
            selection: { ...state.selection },
            camera: { ...state.camera, target: state.camera.target.slice() },
            perf: {
              samples: state.perfSamples.length,
              averageMs: averageMs(state.perfSamples),
              thresholdMs: perfConfig.thresholdMs,
              degraded: state.degraded,
              degradeReason: state.degradeReason,
            },
            simulateSlow: state.simulateSlow,
            showcase: state.showcase,
          };
        },
        destroy() {
          destroyed = true;
          cancelAnimationFrame(rafId);
          canvas.removeEventListener("pointerdown", onPointerDown);
          canvas.removeEventListener("pointermove", onPointerMove);
          canvas.removeEventListener("pointerup", onPointerUp);
          canvas.removeEventListener("pointercancel", onPointerUp);
          canvas.removeEventListener("wheel", onWheel);
          canvas.removeEventListener("keydown", onKeyDown);
          canvas.removeEventListener("contextmenu", onContextMenu);
          canvas.removeEventListener("webglcontextlost", onContextLost);
          if (resizeObserver !== null) resizeObserver.disconnect();
          else if (typeof window !== "undefined") window.removeEventListener("resize", requestRender);
          if (typeof renderer.dispose === "function") renderer.dispose();
          root.remove();
        },
      };

      root.setAttribute("data-scene", state.sceneMode);
      setMode(state.mode, state.modeReason);
      return api;
    }

    return { createViewer3D };
  })();
  __gtv3d_modules["gt86-model.js"] = (function () {
    // packages/viewer-3d/src/gt86-model.js
    // Escena de demostración: Toyota GT86 (ZN6) completo por zonas, con geometría procedural propia.
    // IMPORTANTE: es un modelo ILUSTRATIVO. Las proporciones siguen cotas de referencia (ver README, §3),
    // pero las posiciones de los marcadores son aproximadas y NO están verificadas: no sirven como
    // referencia de taller. No contiene reglas de dominio ni valores del pack.
    // El visor es agnóstico del vehículo: esta escena es solo un proveedor de datos de demostración.

    const { DEG } = __gtv3d_modules["math3d.js"];
    const { createBuilder, addBox, addCylinder, addLoft, buildGeometry } = __gtv3d_modules["geometry.js"];

    const SCENE_ID = "gt86-zn6-zonas-ilustrativo";
    const INITIAL_ZONE_ID = "bajos_lubricacion";
    const ELEVATION = 0.45;

    // Cotas de referencia del modelo, en metros. Son proporciones de modelado, NO especificaciones del pack.
    // Origen de cada una (detalle y localizadores en el README):
    //   - biblioteca BRM-ES (S-017): batalla.
    //   - biblioteca RM2098-ES (S-014) y ficha de la unidad (S-013): neumático y llanta.
    //   - referencias públicas del modelo, no contenidas en la biblioteca: largo, ancho, alto, voladizos, vías y altura libre.
    const DIMENSIONS = Object.freeze({
      length: 4.24,
      width: 1.775,
      height: 1.285,
      wheelbase: 2.57,
      frontOverhang: 0.86,
      rearOverhang: 0.81,
      trackFront: 1.52,
      trackRear: 1.54,
      groundClearance: 0.125,
      tireDiameter: 0.6253, // 215/45R17: 17 in + 2 x 215 mm x 0,45
      tireWidth: 0.215,
      rimDiameter: 0.4318, // 17 in
    });

    // Ejes de referencia del modelo: X hacia delante, Y arriba, Z hacia la derecha del vehículo.
    // El origen está en el suelo, en el punto medio de la batalla.
    const AXLE_FRONT_X = DIMENSIONS.wheelbase / 2;
    const AXLE_REAR_X = -DIMENSIONS.wheelbase / 2;
    const NOSE_X = AXLE_FRONT_X + DIMENSIONS.frontOverhang;
    const TAIL_X = AXLE_REAR_X - DIMENSIONS.rearOverhang;
    const WHEEL_Y = DIMENSIONS.tireDiameter / 2;
    const TRACK_FRONT_Z = DIMENSIONS.trackFront / 2;
    const TRACK_REAR_Z = DIMENSIONS.trackRear / 2;
    const ARCH_RADIUS = 0.36; // paso de rueda: radio del neumático más una holgura de modelado
    const STRIP = 0.07; // franja superior del costado (faros y pilotos se apoyan en ella)

    // Puntos de la carrocería tomados de la biblioteca y situados en el sistema del modelo (metros).
    // Sirven para comprobar proporciones; no son medidas de taller.
    //   x: distancia longitudinal desde la línea cero M/m (orificio estándar del refuerzo del piso delantero),
    //      leída de la planta de la parte inferior; la posición de los ejes respecto a esa línea es una
    //      estimación de modelado (ver README), con una incertidumbre de varias decenas de milímetros.
    //   y: altura sobre el suelo = altura sobre la línea de datos del BRM + altura libre de referencia.
    //   z: semiancho (la mitad de la distancia entre puntos simétricos de la planta).
    const DATA_LINE_Y = DIMENSIONS.groundClearance;
    const ZERO_LINE_X = AXLE_FRONT_X - 1.64;
    const fromZero = (mm) => ZERO_LINE_X + mm / 1000;
    const fromDataLine = (mm) => DATA_LINE_Y + mm / 1000;
    const REFERENCE_POINTS = Object.freeze({
      floorCrossmemberHole: Object.freeze({ x: ZERO_LINE_X, y: fromDataLine(75), z: 0.418 }),
      frontLowerCoverNut: Object.freeze({ x: fromZero(2040), y: fromDataLine(100), z: 0.506 }),
      rearAxleHole: Object.freeze({ x: fromZero(-991), y: fromDataLine(466), z: 0.53 }),
      rearSideMemberHole: Object.freeze({ x: fromZero(-1478), y: fromDataLine(339), z: 0.427 }),
    });

    // Posiciones de apoyo y de gato: aproximación por lectura de una ilustración sin escala (ver README).
    const SUPPORT_Z = 0.72;
    const SUPPORT_FRONT_X = AXLE_FRONT_X - 0.523;
    const SUPPORT_REAR_X = AXLE_REAR_X + 0.598;
    const JACK_FRONT_X = AXLE_FRONT_X + 0.4;
    const JACK_REAR_X = AXLE_REAR_X;

    const COLOR = Object.freeze({
      paint: [0.34, 0.45, 0.58],
      glass: [0.13, 0.18, 0.24],
      trim: [0.09, 0.1, 0.12],
      floor: [0.34, 0.36, 0.4],
      lamp: [0.86, 0.88, 0.9],
      tail: [0.72, 0.22, 0.22],
      engine: [0.47, 0.48, 0.5],
      intake: [0.26, 0.27, 0.3],
      battery: [0.2, 0.23, 0.27],
      radiator: [0.32, 0.34, 0.37],
      oil: [0.79, 0.48, 0.25],
      oilDark: [0.62, 0.37, 0.19],
      steel: [0.68, 0.7, 0.73],
      chassis: [0.46, 0.48, 0.53],
      support: [0.18, 0.44, 0.37],
      jack: [0.17, 0.36, 0.55],
      tire: [0.08, 0.08, 0.09],
      rim: [0.62, 0.64, 0.67],
      disc: [0.48, 0.49, 0.52],
      caliper: [0.69, 0.39, 0.4],
      seat: [0.21, 0.23, 0.27],
      dash: [0.15, 0.16, 0.18],
      stand: [0.69, 0.39, 0.4],
    });

    // Secciones transversales de la carrocería, de delante a atrás.
    // [x, ySuelo, yFaldón, yMedio, yCintura, yBordeTecho, yTecho, wSuelo, wMáx, wCintura, wTecho]
    // El suelo queda por encima del borde inferior del faldón: los bajos (cárter, travesaños, escape) cuelgan
    // por debajo del suelo y se ven desde abajo. Las secciones de paso de rueda (a menos de ARCH_RADIUS de
    // un eje) sustituyen el borde inferior del costado por el arco del paso y añaden su pared interior.
    const STATION_ROWS = [
      [NOSE_X, 0.19, 0.19, 0.36, 0.52, 0.59, 0.6, 0.42, 0.58, 0.56, 0.4],
      [2.09, 0.19, 0.185, 0.38, 0.555, 0.628, 0.645, 0.52, 0.7, 0.665, 0.47],
      [2.0, 0.195, 0.18, 0.41, 0.61, 0.672, 0.695, 0.64, 0.785, 0.755, 0.54],
      [1.8, 0.2, 0.165, 0.44, 0.68, 0.74, 0.765, 0.7, 0.85, 0.815, 0.6],
      [1.645, 0.205, 0.155, 0.46, 0.735, 0.788, 0.815, 0.72, 0.868, 0.835, 0.635],
      [1.605, 0.205, 0.155, 0.47, 0.755, 0.8, 0.828, 0.6, 0.872, 0.84, 0.64],
      [1.535, 0.205, 0.155, 0.47, 0.77, 0.812, 0.842, 0.6, 0.876, 0.845, 0.65],
      [1.435, 0.205, 0.15, 0.47, 0.78, 0.822, 0.852, 0.6, 0.878, 0.848, 0.655],
      [AXLE_FRONT_X, 0.205, 0.15, 0.47, 0.79, 0.832, 0.862, 0.6, 0.878, 0.85, 0.66],
      [1.135, 0.205, 0.145, 0.48, 0.805, 0.845, 0.875, 0.6, 0.876, 0.85, 0.665],
      [1.035, 0.205, 0.14, 0.49, 0.815, 0.855, 0.885, 0.6, 0.873, 0.848, 0.67],
      [0.965, 0.205, 0.135, 0.5, 0.822, 0.862, 0.892, 0.6, 0.87, 0.846, 0.672],
      [0.925, 0.205, 0.13, 0.51, 0.828, 0.868, 0.898, 0.72, 0.868, 0.845, 0.675],
      [0.7, 0.21, 0.13, 0.52, 0.85, 0.885, 0.912, 0.7, 0.858, 0.838, 0.685],
      [0.6, 0.21, 0.13, 0.53, 0.862, 0.9, 0.925, 0.7, 0.855, 0.835, 0.7],
      [0.28, 0.21, 0.13, 0.53, 0.885, 1.075, 1.095, 0.7, 0.85, 0.832, 0.62],
      [-0.05, 0.21, 0.13, 0.53, 0.895, 1.215, 1.245, 0.7, 0.848, 0.83, 0.565],
      [-0.3, 0.21, 0.13, 0.53, 0.905, 1.255, 1.285, 0.7, 0.848, 0.83, 0.555],
      [-0.58, 0.21, 0.13, 0.53, 0.915, 1.245, 1.275, 0.7, 0.85, 0.835, 0.55],
      [-0.75, 0.22, 0.135, 0.53, 0.925, 1.215, 1.245, 0.7, 0.855, 0.84, 0.548],
      [-0.925, 0.25, 0.16, 0.53, 0.938, 1.15, 1.178, 0.7, 0.868, 0.855, 0.56],
      [-0.965, 0.26, 0.17, 0.5, 0.94, 1.135, 1.162, 0.6, 0.872, 0.858, 0.563],
      [-1.035, 0.27, 0.19, 0.5, 0.943, 1.11, 1.137, 0.6, 0.878, 0.862, 0.57],
      [-1.135, 0.29, 0.21, 0.5, 0.945, 1.075, 1.1, 0.6, 0.884, 0.868, 0.58],
      [AXLE_REAR_X, 0.32, 0.24, 0.5, 0.945, 1.035, 1.058, 0.6, 0.8875, 0.872, 0.595],
      [-1.435, 0.33, 0.25, 0.5, 0.943, 0.995, 1.015, 0.6, 0.8875, 0.87, 0.61],
      [-1.535, 0.33, 0.26, 0.5, 0.94, 0.972, 0.99, 0.6, 0.885, 0.866, 0.625],
      [-1.605, 0.33, 0.265, 0.5, 0.937, 0.962, 0.98, 0.6, 0.882, 0.862, 0.63],
      [-1.645, 0.33, 0.27, 0.5, 0.934, 0.958, 0.976, 0.7, 0.878, 0.858, 0.635],
      [-1.8, 0.33, 0.285, 0.51, 0.922, 0.95, 0.966, 0.7, 0.862, 0.842, 0.63],
      [-2.0, 0.32, 0.3, 0.52, 0.905, 0.95, 0.972, 0.64, 0.82, 0.8, 0.6],
      [-2.06, 0.31, 0.305, 0.52, 0.74, 0.885, 0.905, 0.58, 0.78, 0.76, 0.58],
      [TAIL_X, 0.3, 0.31, 0.5, 0.68, 0.73, 0.74, 0.52, 0.69, 0.66, 0.5],
    ];

    // Índice del tramo i (entre dos secciones) -> nombre de la zona de la carrocería.
    const SEGMENT_REGIONS = Object.freeze([
      "frontal", "frontal",
      "capo", "capo", "capo", "capo", "capo", "capo", "capo", "capo", "capo", "capo", "capo", "capo",
      "parabrisas", "parabrisas",
      "techo", "techo", "techo",
      "luneta", "luneta", "luneta", "luneta", "luneta", "luneta", "luneta", "luneta", "luneta",
      "maletero", "maletero",
      "trasera", "trasera",
    ]);

    function makeStation(row) {
      const [x, yFloor, ySill, yMid, yBelt, yTopEdge, yTop, wFloor, wMax, wBelt, wTop] = row;
      const dx = Math.min(Math.abs(x - AXLE_FRONT_X), Math.abs(x - AXLE_REAR_X));
      const inArch = dx < ARCH_RADIUS - 1e-9;
      const yArch = inArch ? WHEEL_Y + Math.sqrt(ARCH_RADIUS * ARCH_RADIUS - dx * dx) : null;
      const yLower = inArch ? yArch : ySill;
      const yMidEff = inArch ? Math.max(yMid, yArch + 0.02) : yMid;
      const tStrip = (yBelt - STRIP - yMidEff) / (yBelt - yMidEff);
      return {
        x,
        yFloor,
        ySill,
        yWell: inArch ? yArch : yFloor,
        yLower,
        yMid: yMidEff,
        yBelt,
        yTopEdge,
        yTop,
        wFloor,
        wMax,
        wBelt,
        wTop,
        wStrip: wMax + (wBelt - wMax) * tStrip,
        inArch,
      };
    }

    const STATIONS = STATION_ROWS.map(makeStation);

    // Anillo cerrado de 16 puntos. Mitad derecha (0..8): centro del suelo, borde del suelo, techo de la
    // pared del paso de rueda, borde inferior del costado, punto más ancho, franja, cintura, borde del
    // techo y centro del techo. La mitad izquierda (9..15) es el reflejo de 7..1.
    // Bandas (j): 0 suelo, 1 pared del paso, 2 bajo del faldón / techo del paso, 3 costado bajo,
    // 4 costado medio, 5 franja, 6 hombro (aleta, ventanilla o pilar), 7 techo; 8..15 las simétricas.
    function ringOf(s) {
      const right = [
        [s.x, s.yFloor, 0],
        [s.x, s.yFloor, s.wFloor],
        [s.x, s.yWell, s.wFloor],
        [s.x, s.yLower, s.wMax],
        [s.x, s.yMid, s.wMax],
        [s.x, s.yBelt - STRIP, s.wStrip],
        [s.x, s.yBelt, s.wBelt],
        [s.x, s.yTopEdge, s.wTop],
        [s.x, s.yTop, 0],
      ];
      const left = [];
      for (let i = 7; i >= 1; i--) left.push([right[i][0], right[i][1], -right[i][2]]);
      return right.concat(left);
    }

    // Banda del lado derecho (0..7) a la que pertenece la banda j del anillo.
    const bandOf = (j) => (j < 8 ? j : 15 - j);

    const between = (i, a, b) => i >= a && i <= b;
    const isLampBand = (i, k) => between(i, 0, 2) && (k === 5 || k === 6);
    const isTailLampBand = (i, k) => i === 31 && k === 5;

    // Reparto de la carrocería en piezas por zona (tramo i, banda k del lado derecho).
    const LOFT_PARTS = [
      { id: "suelo", zone: "bajos_lubricacion", label: "Suelo de la carrocería", color: COLOR.floor, select: (i, k) => k === 0 },
      { id: "faldones", zone: "bajos_lubricacion", label: "Faldones y pasos de rueda", color: COLOR.floor, select: (i, k) => k === 1 || k === 2 },
      { id: "parachoques_delantero", zone: "delantera", label: "Parachoques delantero", color: COLOR.paint, capStart: true, select: (i, k) => between(i, 0, 1) && k >= 3 && !isLampBand(i, k) },
      { id: "faros", zone: "delantera", label: "Faros delanteros", color: COLOR.lamp, select: (i, k) => isLampBand(i, k) },
      { id: "aletas_delanteras", zone: "delantera", label: "Aletas delanteras", color: COLOR.paint, select: (i, k) => ((between(i, 2, 12) && k >= 3 && k <= 6) || (i === 13 && k === 6)) && !isLampBand(i, k) },
      { id: "capo", zone: "hueco_motor", label: "Capó", color: COLOR.paint, role: "cover", select: (i, k) => between(i, 2, 13) && k === 7 },
      { id: "parabrisas", zone: "interior", label: "Parabrisas", color: COLOR.glass, role: "cover", select: (i, k) => between(i, 14, 15) && k === 7 },
      { id: "cristales", zone: "interior", label: "Ventanillas", color: COLOR.glass, role: "cover", select: (i, k) => between(i, 14, 19) && k === 6 },
      { id: "puertas", zone: "interior", label: "Puertas", color: COLOR.paint, role: "cover", select: (i, k) => between(i, 13, 17) && k >= 3 && k <= 5 },
      { id: "techo", zone: "interior", label: "Techo", color: COLOR.paint, role: "cover", select: (i, k) => between(i, 16, 18) && k === 7 },
      { id: "luneta", zone: "interior", label: "Luneta trasera", color: COLOR.glass, role: "cover", select: (i, k) => between(i, 19, 27) && k === 7 },
      { id: "aletas_traseras", zone: "trasera", label: "Aletas traseras", color: COLOR.paint, select: (i, k) => between(i, 18, 29) && k >= 3 && k <= 6 && !(k === 6 && between(i, 18, 19)) },
      { id: "maletero", zone: "trasera", label: "Tapa del maletero", color: COLOR.paint, select: (i, k) => between(i, 28, 29) && k === 7 },
      { id: "pilotos", zone: "trasera", label: "Pilotos traseros", color: COLOR.tail, select: (i, k) => isTailLampBand(i, k) },
      { id: "parachoques_trasero", zone: "trasera", label: "Parachoques trasero", color: COLOR.paint, capEnd: true, select: (i, k) => between(i, 30, 31) && k >= 3 && k <= 7 && !isTailLampBand(i, k) },
    ];

    const WHEELS = [
      { key: "del_izq", label: "delantera izquierda", x: AXLE_FRONT_X, z: -TRACK_FRONT_Z },
      { key: "del_der", label: "delantera derecha", x: AXLE_FRONT_X, z: TRACK_FRONT_Z },
      { key: "tras_izq", label: "trasera izquierda", x: AXLE_REAR_X, z: -TRACK_REAR_Z },
      { key: "tras_der", label: "trasera derecha", x: AXLE_REAR_X, z: TRACK_REAR_Z },
    ];

    const SUPPORTS = [
      { key: "del_izq", label: "delantero izquierdo", x: SUPPORT_FRONT_X, z: -SUPPORT_Z },
      { key: "del_der", label: "delantero derecho", x: SUPPORT_FRONT_X, z: SUPPORT_Z },
      { key: "tras_izq", label: "trasero izquierdo", x: SUPPORT_REAR_X, z: -SUPPORT_Z },
      { key: "tras_der", label: "trasero derecho", x: SUPPORT_REAR_X, z: SUPPORT_Z },
    ];

    const PAD_HALF = 0.01;

    // Piezas añadidas: cajas y cilindros alineados con los ejes.
    const EXTRA_PARTS = [
      { id: "rejilla", zone: "delantera", label: "Rejilla delantera", color: COLOR.trim, boxes: [[[NOSE_X + 0.004, 0.525, 0], [0.012, 0.04, 0.6]]] },
      { id: "difusor_trasero", zone: "trasera", label: "Difusor trasero", color: COLOR.trim, boxes: [[[TAIL_X + 0.006, 0.37, 0], [0.03, 0.12, 1.0]]] },
      { id: "espejos", zone: "interior", label: "Espejos retrovisores", color: COLOR.paint, boxes: [[[0.46, 0.905, 0.885], [0.08, 0.09, 0.14]], [[0.46, 0.905, -0.885], [0.08, 0.09, 0.14]], [[0.47, 0.875, 0.83], [0.04, 0.03, 0.05]], [[0.47, 0.875, -0.83], [0.04, 0.03, 0.05]]] },
      { id: "motor_bloque", zone: "hueco_motor", label: "Bloque motor (forma esquemática)", color: COLOR.engine, boxes: [[[1.12, 0.44, 0], [0.56, 0.34, 0.5]], [[1.12, 0.5, -0.33], [0.54, 0.24, 0.18]], [[1.12, 0.5, 0.33], [0.54, 0.24, 0.18]], [[1.42, 0.45, 0], [0.05, 0.36, 0.62]]] },
      { id: "motor_admision", zone: "hueco_motor", label: "Admisión (forma esquemática)", color: COLOR.intake, boxes: [[[1.1, 0.655, -0.08], [0.44, 0.09, 0.4]]] },
      { id: "bateria", zone: "hueco_motor", label: "Batería (forma esquemática)", color: COLOR.battery, boxes: [[[1.62, 0.66, -0.5], [0.24, 0.18, 0.17]]] },
      { id: "filtro_aire", zone: "hueco_motor", label: "Caja de aire (forma esquemática)", color: COLOR.intake, boxes: [[[1.5, 0.65, 0.51], [0.3, 0.16, 0.2]]] },
      { id: "radiador", zone: "hueco_motor", label: "Radiador (forma esquemática)", color: COLOR.radiator, boxes: [[[1.93, 0.46, 0], [0.05, 0.36, 1.04]]] },
      { id: "torretas", zone: "hueco_motor", label: "Torretas (forma esquemática)", color: COLOR.engine, cylinders: [{ center: [AXLE_FRONT_X, 0.775, 0.62], radius: 0.085, length: 0.06, axis: "y" }, { center: [AXLE_FRONT_X, 0.775, -0.62], radius: 0.085, length: 0.06, axis: "y" }] },
      { id: "tapa_llenado", zone: "bajos_lubricacion", label: "Tapa de llenado de aceite", color: COLOR.oil, cylinders: [{ center: [1.2, 0.64, -0.34], radius: 0.035, length: 0.04, axis: "y" }] },
      { id: "filtro_aceite", zone: "bajos_lubricacion", label: "Filtro de aceite", color: COLOR.oilDark, cylinders: [{ center: [1.545, 0.46, 0.18], radius: 0.042, length: 0.1, axis: "x" }] },
      { id: "union_filtro", zone: "bajos_lubricacion", label: "Unión del filtro", color: COLOR.steel, cylinders: [{ center: [1.47, 0.46, 0.18], radius: 0.026, length: 0.05, axis: "x" }] },
      { id: "tapon_vaciado", zone: "bajos_lubricacion", label: "Tapón de vaciado", color: COLOR.steel, cylinders: [{ center: [1.09, 0.118, 0], radius: 0.022, length: 0.03, axis: "y" }] },
      { id: "transmision", zone: "bajos_lubricacion", label: "Transmisión (forma esquemática)", color: COLOR.engine, boxes: [[[0.69, 0.345, 0], [0.3, 0.35, 0.44]], [[0.32, 0.285, 0], [0.44, 0.23, 0.26]]] },
      { id: "travesano_delantero", zone: "bajos_lubricacion", label: "Travesaño delantero (forma esquemática)", color: COLOR.chassis, boxes: [[[0.76, 0.17, 0.37], [0.34, 0.06, 0.07]], [[0.76, 0.17, -0.37], [0.34, 0.06, 0.07]], [[0.9, 0.17, 0], [0.06, 0.06, 0.8]], [[0.62, 0.17, 0], [0.06, 0.06, 0.8]]] },
      { id: "eje", zone: "bajos_lubricacion", label: "Eje de transmisión (forma esquemática)", color: COLOR.steel, cylinders: [{ center: [-0.5, 0.19, 0], radius: 0.032, length: 1.2, axis: "x" }] },
      { id: "diferencial", zone: "bajos_lubricacion", label: "Diferencial trasero (forma esquemática)", color: COLOR.engine, boxes: [[[-1.2, 0.31, 0], [0.3, 0.2, 0.26]]] },
      { id: "travesano_trasero", zone: "bajos_lubricacion", label: "Travesaño trasero (forma esquemática)", color: COLOR.chassis, boxes: [[[AXLE_REAR_X, 0.235, 0], [0.34, 0.07, 0.8]], [[AXLE_REAR_X, 0.24, 0.46], [0.2, 0.05, 0.16]], [[AXLE_REAR_X, 0.24, -0.46], [0.2, 0.05, 0.16]]] },
      { id: "palieres", zone: "bajos_lubricacion", label: "Palieres traseros (forma esquemática)", color: COLOR.steel, cylinders: [{ center: [AXLE_REAR_X, WHEEL_Y, 0.41], radius: 0.022, length: 0.56, axis: "z" }, { center: [AXLE_REAR_X, WHEEL_Y, -0.41], radius: 0.022, length: 0.56, axis: "z" }] },
      { id: "escape", zone: "bajos_lubricacion", label: "Escape (forma esquemática)", color: COLOR.steel, boxes: [[[1.6, 0.24, 0.3], [0.3, 0.1, 0.16]], [[1.45, 0.33, 0.33], [0.1, 0.14, 0.08]]], cylinders: [{ center: [-0.1, 0.155, 0.26], radius: 0.028, length: 3.1, axis: "x" }, { center: [-2.06, 0.3, 0.36], radius: 0.03, length: 0.12, axis: "x" }] },
      { id: "silenciador", zone: "bajos_lubricacion", label: "Silenciador (forma esquemática)", color: COLOR.radiator, boxes: [[[-1.84, 0.3, 0.3], [0.36, 0.14, 0.24]]] },
      { id: "deposito", zone: "bajos_lubricacion", label: "Depósito (forma esquemática)", color: COLOR.intake, boxes: [[[-0.88, 0.24, 0.2], [0.4, 0.11, 0.36]], [[-0.88, 0.24, -0.2], [0.4, 0.11, 0.36]]] },
      { id: "posicion_gato_delantera", zone: "bajos_lubricacion", label: "Posición del gato delantera (aproximada)", color: COLOR.jack, boxes: [[[JACK_FRONT_X, 0.185, 0], [0.12, 0.02, 0.12]]] },
      { id: "posicion_gato_trasera", zone: "bajos_lubricacion", label: "Posición del gato trasera (aproximada)", color: COLOR.jack, boxes: [[[JACK_REAR_X, 0.2, 0], [0.12, 0.02, 0.12]]] },
      { id: "asiento_izq", zone: "interior", label: "Asiento izquierdo", color: COLOR.seat, boxes: [[[-0.2, 0.4, -0.37], [0.5, 0.14, 0.48]], [[-0.48, 0.72, -0.37], [0.12, 0.56, 0.46]]] },
      { id: "asiento_der", zone: "interior", label: "Asiento derecho", color: COLOR.seat, boxes: [[[-0.2, 0.4, 0.37], [0.5, 0.14, 0.48]], [[-0.48, 0.72, 0.37], [0.12, 0.56, 0.46]]] },
      { id: "salpicadero", zone: "interior", label: "Salpicadero", color: COLOR.dash, boxes: [[[0.48, 0.78, 0], [0.3, 0.2, 1.5]]] },
      { id: "volante", zone: "interior", label: "Volante", color: COLOR.trim, cylinders: [{ center: [0.3, 0.82, -0.37], radius: 0.17, length: 0.03, axis: "x" }] },
      { id: "consola", zone: "interior", label: "Consola central", color: COLOR.dash, boxes: [[[0.0, 0.38, 0], [0.9, 0.2, 0.22]]] },
      { id: "banco_trasero", zone: "interior", label: "Banco trasero", color: COLOR.seat, boxes: [[[-0.98, 0.48, 0], [0.4, 0.26, 1.16]], [[-1.22, 0.75, 0], [0.12, 0.42, 1.1]]] },
    ];

    const MARKER_NOTE =
      "Posición aproximada a partir de documentación interna sin escala: no es una medida verificada; no usar como referencia de taller.";

    // Interpola dos magnitudes de las secciones en una x dada (las secciones van de delante a atrás).
    function lerpStations(x, pick) {
      for (let i = 0; i < STATIONS.length - 1; i++) {
        const a = STATIONS[i];
        const b = STATIONS[i + 1];
        if (x <= a.x && x >= b.x) {
          const t = (a.x - x) / (a.x - b.x);
          return pick(a) + (pick(b) - pick(a)) * t;
        }
      }
      return 0;
    }

    // Altura de la superficie del capó en (x, z).
    function hoodSurfaceY(x, z) {
      const yEdge = lerpStations(x, (s) => s.yTopEdge);
      const yTop = lerpStations(x, (s) => s.yTop);
      const wTop = lerpStations(x, (s) => s.wTop);
      return yEdge + (yTop - yEdge) * (1 - Math.min(1, Math.abs(z) / wTop));
    }

    // Altura del bajo del faldón en (x, z): del borde del suelo (wSuelo) al borde exterior (wMáx).
    function rockerSurfaceY(x, z) {
      const yFloor = lerpStations(x, (s) => s.yFloor);
      const ySill = lerpStations(x, (s) => s.ySill);
      const wFloor = lerpStations(x, (s) => s.wFloor);
      const wMax = lerpStations(x, (s) => s.wMax);
      if (z <= wFloor) return yFloor;
      return yFloor + (ySill - yFloor) * Math.min(1, (z - wFloor) / (wMax - wFloor));
    }

    // Abultamiento central del capó: [x, semiancho, realce]
    function addHoodBulge(builder) {
      const rows = [
        [1.93, 0.2, 0.006],
        [1.7, 0.29, 0.022],
        [AXLE_FRONT_X, 0.32, 0.028],
        [0.95, 0.32, 0.026],
        [0.74, 0.29, 0.01],
      ];
      const rings = rows.map(([x, half, raise]) => {
        const base = hoodSurfaceY(x, half) - 0.004;
        const top = hoodSurfaceY(x, half * 0.75) + raise;
        return [
          [x, base, -half],
          [x, base, half],
          [x, top, half * 0.75],
          [x, top, -half * 0.75],
        ];
      });
      addLoft(builder, rings, { capStart: true, capEnd: true });
    }

    // Losa entre dos cuadriláteros (para piezas que no son cajas alineadas con los ejes).
    function addSlab(builder, back, front) {
      addLoft(builder, [back, front], { capStart: true, capEnd: true });
    }

    // Radio de la llanta: prisma plano girado en el plano de la rueda.
    function addSpoke(builder, cx, cy, zIn, zOut, angle, r0, r1, halfWidth) {
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const quad = (z) => [
        [cx + c * r0 - s * halfWidth, cy + s * r0 + c * halfWidth, z],
        [cx + c * r1 - s * halfWidth, cy + s * r1 + c * halfWidth, z],
        [cx + c * r1 + s * halfWidth, cy + s * r1 - c * halfWidth, z],
        [cx + c * r0 + s * halfWidth, cy + s * r0 - c * halfWidth, z],
      ];
      addSlab(builder, quad(zIn), quad(zOut));
    }

    function buildParts() {
      const parts = [];
      const push = (def, builder) => {
        const geometry = buildGeometry(builder);
        if (geometry.triangleCount === 0) throw new Error("pieza sin geometría: " + def.id);
        parts.push({
          id: def.id,
          zone: def.zone,
          label: def.label,
          role: def.role ?? "solid",
          pose: def.pose ?? null,
          color: def.color,
          geometry,
        });
      };

      const rings = STATIONS.map(ringOf);
      for (const def of LOFT_PARTS) {
        const builder = createBuilder();
        addLoft(builder, rings, {
          select: (i, j) => def.select(i, bandOf(j)),
          capStart: def.capStart === true,
          capEnd: def.capEnd === true,
        });
        if (def.id === "capo") addHoodBulge(builder);
        push(def, builder);
      }

      for (const def of EXTRA_PARTS) {
        const builder = createBuilder();
        for (const [center, size] of def.boxes ?? []) addBox(builder, center, size);
        for (const c of def.cylinders ?? []) addCylinder(builder, c.center, c.radius, c.length, c.axis);
        push(def, builder);
      }

      // Apertura inferior de la parrilla: trapecio sobre el frente del morro.
      {
        const builder = createBuilder();
        const quad = (x) => [
          [x, 0.245, -0.34],
          [x, 0.245, 0.34],
          [x, 0.445, 0.43],
          [x, 0.445, -0.43],
        ];
        addSlab(builder, quad(NOSE_X - 0.004), quad(NOSE_X + 0.008));
        push({ id: "rejilla_inferior", zone: "delantera", label: "Apertura inferior del parachoques", color: COLOR.trim }, builder);
      }

      // Pilotos: losa en la cara trasera que prolonga hacia dentro la franja roja de la esquina.
      {
        const builder = createBuilder();
        for (const s of [1, -1]) {
          const quad = (x) => [
            [x, 0.59, s * 0.26],
            [x, 0.59, s * 0.66],
            [x, 0.675, s * 0.66],
            [x, 0.675, s * 0.26],
          ];
          addSlab(builder, quad(TAIL_X + 0.006), quad(TAIL_X - 0.006));
        }
        push({ id: "pilotos_traseros", zone: "trasera", label: "Pilotos en la tapa del maletero", color: COLOR.tail }, builder);
      }

      // Faros: losa en el frente del morro que prolonga hacia dentro la franja clara de la esquina.
      {
        const builder = createBuilder();
        for (const s of [1, -1]) {
          const quad = (x) => [
            [x, 0.46, s * 0.33],
            [x, 0.46, s * 0.555],
            [x, 0.535, s * 0.555],
            [x, 0.585, s * 0.33],
          ];
          addSlab(builder, quad(NOSE_X - 0.004), quad(NOSE_X + 0.006));
        }
        push({ id: "faros_frontales", zone: "delantera", label: "Faros en el frente del morro", color: COLOR.lamp }, builder);
      }

      // Cárter: tronco de pirámide bajo el bloque (más estrecho en el fondo).
      {
        const builder = createBuilder();
        const top = [
          [0.93, 0.27, -0.21],
          [0.93, 0.27, 0.21],
          [1.4, 0.27, 0.21],
          [1.4, 0.27, -0.21],
        ];
        const bottom = [
          [0.96, 0.125, -0.16],
          [0.96, 0.125, 0.16],
          [1.36, 0.125, 0.16],
          [1.36, 0.125, -0.16],
        ];
        addSlab(builder, top, bottom);
        push({ id: "carter", zone: "bajos_lubricacion", label: "Cárter de aceite", color: COLOR.oil }, builder);
      }

      // Brazos inferiores delanteros: del travesaño (detrás del eje) a la mangueta.
      {
        const builder = createBuilder();
        for (const s of [1, -1]) {
          const inner = [
            [0.86, 0.16, s * 0.37],
            [0.86, 0.2, s * 0.37],
            [0.94, 0.2, s * 0.37],
            [0.94, 0.16, s * 0.37],
          ];
          const outer = [
            [1.25, 0.17, s * 0.66],
            [1.25, 0.21, s * 0.66],
            [1.32, 0.21, s * 0.66],
            [1.32, 0.17, s * 0.66],
          ];
          addSlab(builder, inner, outer);
        }
        push({ id: "brazos_delanteros", zone: "bajos_lubricacion", label: "Brazos inferiores delanteros (forma esquemática)", color: COLOR.chassis }, builder);
      }

      for (const w of WHEELS) {
        const s = Math.sign(w.z);
        const tire = createBuilder();
        addCylinder(tire, [w.x, WHEEL_Y, w.z], WHEEL_Y, DIMENSIONS.tireWidth, "z", 20);
        push({ id: "neumatico_" + w.key, zone: "ruedas_frenos", label: "Neumático " + w.label, color: COLOR.tire }, tire);

        const rim = createBuilder();
        addCylinder(rim, [w.x, WHEEL_Y, w.z], DIMENSIONS.rimDiameter / 2, DIMENSIONS.tireWidth + 0.006, "z", 16);
        const face = w.z + s * (DIMENSIONS.tireWidth / 2 + 0.003);
        for (let n = 0; n < 5; n++) addSpoke(rim, w.x, WHEEL_Y, face - s * 0.002, face + s * 0.01, (n / 5) * Math.PI * 2 + 0.3, 0.03, 0.2, 0.022);
        push({ id: "llanta_" + w.key, zone: "ruedas_frenos", label: "Llanta " + w.label, color: COLOR.rim }, rim);

        const discZ = w.z - s * 0.03;
        const disc = createBuilder();
        addCylinder(disc, [w.x, WHEEL_Y, discZ], 0.15, 0.028, "z", 16);
        push({ id: "disco_" + w.key, zone: "ruedas_frenos", label: "Disco " + w.label, color: COLOR.disc }, disc);

        const caliper = createBuilder();
        addBox(caliper, [w.x + 0.12, WHEEL_Y + 0.05, discZ], [0.08, 0.13, 0.07]);
        push({ id: "pinza_" + w.key, zone: "ruedas_frenos", label: "Pinza " + w.label, color: COLOR.caliper }, caliper);
      }

      for (const p of SUPPORTS) {
        const padY = rockerSurfaceY(p.x, Math.abs(p.z)) - 0.012;
        const pad = createBuilder();
        addBox(pad, [p.x, padY, p.z], [0.16, PAD_HALF * 2, 0.08]);
        push({ id: "apoyo_" + p.key, zone: "bajos_lubricacion", label: "Punto de apoyo " + p.label, color: COLOR.support }, pad);

        // Soporte de gato: solo visible con el vehículo elevado (pose ilustrativa).
        const top = ELEVATION + padY - PAD_HALF;
        const stand = createBuilder();
        addBox(stand, [p.x, top / 2, p.z], [0.1, top, 0.1]);
        addBox(stand, [p.x, 0.02, p.z], [0.26, 0.04, 0.26]);
        push({ id: "soporte_" + p.key, zone: "bajos_lubricacion", label: "Soporte de gato " + p.label, color: COLOR.stand, pose: "elevado" }, stand);
      }

      return parts;
    }

    function buildMarkers() {
      const markers = [
        { id: "tapa_llenado", view: "arriba", partId: "tapa_llenado", label: "Tapa de llenado de aceite", position: [1.2, 0.66, -0.34], focusDistance: 1.6 },
        { id: "filtro_aceite", view: "arriba", partId: "filtro_aceite", label: "Filtro de aceite", position: [1.545, 0.502, 0.18], focusDistance: 1.6 },
        { id: "union_filtro", view: "arriba", partId: "union_filtro", label: "Unión del filtro", position: [1.47, 0.486, 0.18], focusDistance: 1.4 },
        { id: "carter", view: "abajo", partId: "carter", label: "Cárter de aceite", position: [1.16, 0.125, 0], focusDistance: 2.0 },
        { id: "tapon_vaciado", view: "abajo", partId: "tapon_vaciado", label: "Tapón de vaciado", position: [1.09, 0.103, 0], focusDistance: 1.6 },
      ];
      for (const p of SUPPORTS) {
        markers.push({
          id: "apoyo_" + p.key,
          view: "abajo",
          partId: "apoyo_" + p.key,
          label: "Punto de apoyo " + p.label,
          position: [p.x, rockerSurfaceY(p.x, Math.abs(p.z)) - 0.012 - PAD_HALF, p.z],
          focusDistance: 2.2,
        });
      }
      return markers.map((m) => ({
        ...m,
        zone: INITIAL_ZONE_ID,
        illustrative: true,
        note: MARKER_NOTE,
      }));
    }

    function buildZones() {
      return [
        {
          id: "delantera",
          label: "Delantera",
          description: "Parachoques, aletas, faros y rejilla. Formas esquemáticas con proporciones de referencia.",
          pose: "suelo",
          ghost: [],
          hotspot: "top",
          views: [{ id: "general", label: "Vista general", camera: { target: [1.8, 0.5, 0], yaw: 60 * DEG, pitch: 10 * DEG, distance: 4.0 } }],
        },
        {
          id: "trasera",
          label: "Trasera",
          description: "Parachoques, aletas, tapa del maletero y pilotos traseros. Formas esquemáticas con proporciones de referencia.",
          pose: "suelo",
          ghost: [],
          hotspot: "top",
          views: [{ id: "general", label: "Vista general", camera: { target: [-1.75, 0.55, 0], yaw: -60 * DEG, pitch: 10 * DEG, distance: 4.0 } }],
        },
        {
          id: "hueco_motor",
          label: "Hueco motor",
          description: "Vano motor con el capó atenuado: bloque, admisión, batería, radiador y torretas como formas esquemáticas.",
          pose: "suelo",
          ghost: ["capo"],
          hotspot: "top",
          views: [{ id: "general", label: "Vista general", camera: { target: [1.2, 0.6, 0], yaw: 30 * DEG, pitch: 52 * DEG, distance: 3.3 } }],
        },
        {
          id: INITIAL_ZONE_ID,
          label: "Bajos y lubricación",
          description: "Zona de trabajo de lubricación: cárter, tapón de vaciado, filtro, unión del filtro, tapa de llenado, puntos de apoyo y posiciones de gato. Vehículo elevado sobre soportes (ilustrativo).",
          pose: "elevado",
          ghost: [],
          hotspot: "bottom",
          views: [
            { id: "abajo", label: "Desde abajo", ghost: [], camera: { target: [0.9, 0.25, 0], yaw: 35 * DEG, pitch: -30 * DEG, distance: 4.4 } },
            { id: "arriba", label: "Vano motor", ghost: ["capo"], camera: { target: [1.2, 0.6, 0], yaw: 25 * DEG, pitch: 50 * DEG, distance: 3.2 } },
          ],
        },
        {
          id: "ruedas_frenos",
          label: "Ruedas y frenos",
          description: "Ruedas con el neumático atenuado para ver disco y pinza. Formas esquemáticas.",
          pose: "suelo",
          ghost: WHEELS.map((w) => "neumatico_" + w.key),
          hotspot: "bottom",
          views: [{ id: "general", label: "Vista general", camera: { target: [AXLE_FRONT_X, 0.33, TRACK_FRONT_Z], yaw: 15 * DEG, pitch: 6 * DEG, distance: 2.6 } }],
        },
        {
          id: "interior",
          label: "Interior",
          description: "Habitáculo con techo, puertas y cristales atenuados: asientos, salpicadero, volante y consola. Formas esquemáticas.",
          pose: "suelo",
          ghost: ["cristales", "parabrisas", "luneta", "techo", "puertas"],
          hotspot: "top",
          views: [{ id: "general", label: "Vista general", camera: { target: [-0.25, 0.75, 0], yaw: 55 * DEG, pitch: 40 * DEG, distance: 4.4 } }],
        },
      ];
    }

    // Construye la escena completa. Es determinista: dos llamadas producen la misma geometría.
    function createGt86Scene() {
      return {
        id: SCENE_ID,
        vehicle: "Toyota GT86 (ZN6) · modelo esquemático propio",
        illustrative: true,
        scale: "sin escala",
        notice: "Modelo ilustrativo sin escala: las proporciones son aproximadas y las posiciones no están verificadas.",
        license: "Geometría procedural original de GarageTwin (Diseñador de Taller 3D); no procede de terceros ni de Toyota; uso interno; sin licencia pública elegida.",
        // El prototipo no carga GLB: la escena es procedural y no declara ningún asset del pack.
        assets: [],
        initialZoneId: INITIAL_ZONE_ID,
        poses: { suelo: [0, 0, 0], elevado: [0, ELEVATION, 0] },
        defaultCamera: { target: [0, 0.6, 0], yaw: 35 * DEG, pitch: 14 * DEG, distance: 6.4 },
        zones: buildZones(),
        parts: buildParts(),
        markers: buildMarkers(),
      };
    }

    return { ringOf, createGt86Scene, SCENE_ID, INITIAL_ZONE_ID, ELEVATION, DIMENSIONS, AXLE_FRONT_X, AXLE_REAR_X, NOSE_X, TAIL_X, REFERENCE_POINTS, COLOR, SEGMENT_REGIONS, STATIONS, bandOf, LOFT_PARTS, WHEELS, SUPPORTS };
  })();
  __gtv3d_modules["bindings.js"] = (function () {
    // packages/viewer-3d/src/bindings.js
    // Enlace con visual_bindings del pack (lógica pura). El visor NO decide nada de dominio:
    // solo resuelve si un binding 3D apunta a un nodo de la escena y, si no, devuelve un aviso
    // y el fallback a 2D. La validación con autoridad (E-VISUAL-2D / E-VISUAL-3D / E-LICENSE)
    // es del compilador del pack; aquí se hace una comprobación de presentación, fail-closed.

    const WARNING_3D = "E-VISUAL-3D";
    const WARNING_2D = "E-VISUAL-2D";

    // Mismo patrón que el esquema del pack para model_3d.asset (rutas relativas a assets/, sin ".." ni "//").
    const ASSET_GLB_PATTERN = /^assets\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9][A-Za-z0-9._-]*\.glb$/;

    function isValidGlbPath(asset) {
      return typeof asset === "string" && ASSET_GLB_PATTERN.test(asset);
    }

    // Nodos de la escena que un binding puede señalar: zonas, piezas y marcadores.
    function indexSceneNodes(scene) {
      const nodes = new Map();
      for (const zone of scene.zones) nodes.set(zone.id, { kind: "zone", id: zone.id, zoneId: zone.id });
      for (const part of scene.parts) nodes.set(part.id, { kind: "part", id: part.id, zoneId: part.zone });
      for (const marker of scene.markers) nodes.set(marker.id, { kind: "marker", id: marker.id, zoneId: marker.zone });
      return nodes;
    }

    function fail(reason) {
      return { ok: false, code: WARNING_3D, reason, fallback: "2d" };
    }

    // Resuelve visual_bindings.model_3d contra la escena. Nunca lanza.
    // Si la escena no declara assets (p. ej. escena procedural sin GLB), el asset NO se puede verificar
    // y el resultado es fallback a 2D: el visor no afirma que un asset exista si no lo ha comprobado.
    function resolveModelBinding(scene, binding, index = indexSceneNodes(scene)) {
      if (binding === null || typeof binding !== "object") return fail("binding_ausente");
      if (!isValidGlbPath(binding.asset)) return fail("asset_invalido");
      const nodeId = typeof binding.node_id === "string" ? binding.node_id : "";
      const node = index.get(nodeId);
      if (node === undefined) return fail("nodo_inexistente");
      const assets = Array.isArray(scene.assets) ? scene.assets : [];
      if (!assets.includes(binding.asset)) return fail("asset_no_verificable");
      const clip = typeof binding.clip === "string" && binding.clip.length > 0 ? binding.clip : null;
      return {
        ok: true,
        asset: binding.asset,
        nodeId,
        kind: node.kind,
        zoneId: node.zoneId,
        clip,
        illustrative: binding.illustrative === true,
      };
    }

    // Resuelve los bindings de un paso. El 2D es la base; el 3D es opcional y nunca bloquea.
    function resolveVisualBindings(scene, visualBindings, index = indexSceneNodes(scene)) {
      const out = { schematic2d: null, model3d: null, warnings: [] };
      if (visualBindings === null || typeof visualBindings !== "object") {
        out.warnings.push({ code: WARNING_2D, reason: "sin_visual_bindings" });
        return out;
      }
      const s2d = visualBindings.schematic_2d;
      if (s2d !== null && typeof s2d === "object" && typeof s2d.node_id === "string") {
        out.schematic2d = { asset: typeof s2d.asset === "string" ? s2d.asset : null, nodeId: s2d.node_id };
      } else {
        out.warnings.push({ code: WARNING_2D, reason: "sin_schematic_2d" });
      }
      if (visualBindings.model_3d !== undefined && visualBindings.model_3d !== null) {
        const result = resolveModelBinding(scene, visualBindings.model_3d, index);
        out.model3d = result;
        if (!result.ok) out.warnings.push({ code: result.code, reason: result.reason });
      }
      return out;
    }

    return { isValidGlbPath, indexSceneNodes, resolveModelBinding, resolveVisualBindings, WARNING_3D, WARNING_2D, ASSET_GLB_PATTERN };
  })();
  __gtv3d_modules["compare-points.js"] = (function () {
    // packages/viewer-3d/src/compare-points.js
    // Evaluación pura de puntos de control para el modo comparación foto↔render (base de la parte 2).
    //
    // SOLO PRESENTACIÓN E INFORMATIVO: los puntos viven en coordenadas normalizadas [0,1]² sobre el
    // encuadre; el error euclídeo normalizado por punto sirve para ajustar encuadres y parámetros de
    // presentación, nunca como medida de ingeniería ni como dato del pack. Sin fotos, sin DOM, sin red,
    // sin reloj ni azar; determinista.

    const COMPARISON_NOTE =
      "Puntos de control de presentación: el error euclídeo normalizado en [0,1]² es informativo y no es una medida de ingeniería ni un dato del pack.";

    // Normaliza un punto [x, y] a [0,1]². Si se pasa tamaño { width, height } (píxeles del encuadre),
    // divide por él; si no, toma el punto como ya normalizado. Devuelve [u, v] o null si no es válido
    // (no numérico, no finito, tamaño no positivo o fuera de [0,1]).
    function normalizarPunto(punto, tamano = null) {
      if (!Array.isArray(punto) || punto.length !== 2) return null;
      const x = punto[0];
      const y = punto[1];
      if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) return null;
      let u = x;
      let v = y;
      if (tamano !== null && tamano !== undefined) {
        if (typeof tamano !== "object") return null;
        const width = tamano.width;
        const height = tamano.height;
        if (typeof width !== "number" || typeof height !== "number" || !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;
        u = x / width;
        v = y / height;
      }
      if (!(u >= 0 && u <= 1 && v >= 0 && v <= 1)) return null;
      return [u, v];
    }

    // Error euclídeo normalizado entre un punto del render y su punto correspondiente en la foto.
    // Devuelve un número en [0, √2] o null si alguno de los dos puntos no es válido.
    function errorEntrePuntos(puntoRender, puntoFoto) {
      const render = normalizarPunto(puntoRender);
      const foto = normalizarPunto(puntoFoto);
      if (render === null || foto === null) return null;
      return Math.hypot(render[0] - foto[0], render[1] - foto[1]);
    }

    function resultadoFallo(reason) {
      return { ok: false, reason, count: 0, points: [], meanError: null, maxError: null, worstId: null };
    }

    // Evalúa una lista determinista de pares de control { id, label?, render, photo } (o un objeto
    // { points: [...] }). Fail-closed: cualquier punto inválido o id duplicado invalida la evaluación
    // completa (ok:false, points: []). label ausente se sustituye por id; presente debe ser cadena no
    // vacía ni solo espacios (si no, etiqueta_invalida:<id>). El orden de salida es el de entrada;
    // worstId es el primer punto con error máximo (empates: gana el primero).
    function evaluarComparacion(entrada) {
      let lista = null;
      if (Array.isArray(entrada)) lista = entrada;
      else if (entrada !== null && typeof entrada === "object" && Array.isArray(entrada.points)) lista = entrada.points;
      if (lista === null) return resultadoFallo("puntos_no_declarados");
      const vistos = new Set();
      const points = [];
      let suma = 0;
      let maxError = null;
      let worstId = null;
      for (let i = 0; i < lista.length; i++) {
        const raw = lista[i];
        if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return resultadoFallo("punto_invalido:" + String(i));
        if (typeof raw.id !== "string" || raw.id.length === 0) return resultadoFallo("punto_sin_id:" + String(i));
        if (vistos.has(raw.id)) return resultadoFallo("id_duplicado:" + raw.id);
        vistos.add(raw.id);
        if (raw.label !== undefined) {
          if (typeof raw.label !== "string") return resultadoFallo("etiqueta_invalida:" + raw.id);
          if (raw.label.trim().length === 0) return resultadoFallo("etiqueta_invalida:" + raw.id);
        }
        const render = normalizarPunto(raw.render);
        if (render === null) return resultadoFallo("punto_render_invalido:" + raw.id);
        const photo = normalizarPunto(raw.photo);
        if (photo === null) return resultadoFallo("punto_foto_invalido:" + raw.id);
        const error = Math.hypot(render[0] - photo[0], render[1] - photo[1]);
        suma += error;
        if (maxError === null || error > maxError) {
          maxError = error;
          worstId = raw.id;
        }
        points.push({ id: raw.id, label: raw.label !== undefined ? raw.label : raw.id, render, photo, error });
      }
      const count = points.length;
      return {
        ok: true,
        reason: null,
        count,
        points,
        meanError: count === 0 ? null : suma / count,
        maxError,
        worstId,
      };
    }

    return { normalizarPunto, errorEntrePuntos, evaluarComparacion, COMPARISON_NOTE };
  })();
  __gtv3d_modules["compare-session.js"] = (function () {
    // packages/viewer-3d/src/compare-session.js
    // Sesión local de comparación foto↔render (GT-152 · F1 parte 2): lógica pura y determinista.
    //
    // - SOLO PRESENTACIÓN E INFORMATIVO: normaliza y valida la ficha local de comparación (puntos de
    //   control, encuadre y foto referida por su id del manifiesto), el manifiesto privado de fotos y
    //   la cobertura por zona; resuelve la cámara del encuadre y prepara la exportación canónica.
    // - Sin fotos, sin DOM, sin red, sin reloj ni azar y sin acceso a disco: la imagen nunca entra
    //   aquí; solo se referencia por id. No se manejan datos personales.
    // - Las claves de vocabulario técnico del vehículo se rechazan en cualquier nivel reutilizando el
    //   escaneo del contrato de escena (scene-spec.js): la ficha es de presentación, no del pack.
    // - Fail-closed: cualquier ficha inválida devuelve { ok: false, reason } y no se exporta nada.

    const { DEFAULT_FOV_Y, DEG, createCamera } = __gtv3d_modules["math3d.js"];
    const { applyGameShift, gamePresetCamera } = __gtv3d_modules["game-camera.js"];
    const { buscarClaveDominio } = __gtv3d_modules["scene-spec.js"];
    const { evaluarComparacion } = __gtv3d_modules["compare-points.js"];

    const COMPARISON_SCHEMA = "garagetwin/local-comparison@0.1";
    const COMPARISON_ENCAJES = Object.freeze(["encaje", "recorte"]);
    const PRESET_COMPARACION = "comparacion";

    const TOP_KEYS = ["schema", "pack", "fotos", "notas"];
    const REGISTRO_KEYS = ["foto", "encuadre", "puntos", "nota"];
    const ENCUADRE_KEYS = ["preset", "camara", "aspect", "encaje"];
    const CAMARA_KEYS = ["target", "yawDeg", "pitchDeg", "distance", "fovYDeg", "shiftX", "shiftY"];
    const PUNTO_KEYS = ["id", "label", "render", "photo"];
    const MAX_REF_LEN = 240;
    const ASPECT_MIN = 0.1;
    const ASPECT_MAX = 20;
    const PITCH_MAX_DEG = 89;
    const FOV_MIN_DEG = 5;
    const FOV_MAX_DEG = 120;
    const SHIFT_MAX = 3;

    function esObjeto(value) {
      return value !== null && typeof value === "object" && !Array.isArray(value);
    }

    function esCadenaNoVacia(value) {
      return typeof value === "string" && value.trim().length > 0;
    }

    function esNumeroFinito(value) {
      return typeof value === "number" && Number.isFinite(value);
    }

    // Referencia segura a una foto (id o nombre de archivo): sin rutas, sin separadores, sin unidades
    // ni caracteres de control, sin prefijos ocultos. No se resuelve contra disco en ningún caso.
    function esReferenciaSegura(value) {
      if (typeof value !== "string" || value.length === 0 || value.length > MAX_REF_LEN) return false;
      if (value !== value.trim()) return false;
      if (value === "." || value === ".." || value.startsWith(".")) return false;
      for (let i = 0; i < value.length; i++) {
        const code = value.charCodeAt(i);
        if (code < 0x20 || code === 0x7f) return false;
        const ch = value[i];
        if (ch === "/" || ch === "\\" || ch === ":" || ch === "\0") return false;
      }
      return true;
    }

    function claveDesconocida(obj, permitidas, path) {
      for (const key of Object.keys(obj)) {
        if (!permitidas.includes(key)) return "campo_desconocido:" + (path.length > 0 ? path + "." + key : key);
      }
      return null;
    }

    function tiene(obj, key) {
      return Object.prototype.hasOwnProperty.call(obj, key) && obj[key] !== undefined;
    }

    function falloManifiesto(reason) {
      return { ok: false, reason, manifiesto: null };
    }

    // ---------------------------------------------------------------------------------------------
    // Manifiesto local privado: fotos disponibles por zona/encuadre (lo elige el propietario).
    // Tolerante con campos descriptivos extra del propietario; estricto con los campos que usa.
    // ---------------------------------------------------------------------------------------------
    function normalizarManifiesto(entrada) {
      if (!esObjeto(entrada)) return falloManifiesto("manifiesto_no_objeto");
      const dominio = buscarClaveDominio(entrada);
      if (dominio !== null) return falloManifiesto(dominio);
      if (!Array.isArray(entrada.fotos)) return falloManifiesto("manifiesto_fotos_no_declaradas");
      if (tiene(entrada, "pack") && typeof entrada.pack !== "string") return falloManifiesto("manifiesto_pack_invalido");
      let esperadas = [];
      if (tiene(entrada, "zonas_esperadas")) {
        if (!Array.isArray(entrada.zonas_esperadas)) return falloManifiesto("manifiesto_zonas_esperadas_invalidas");
        for (const zona of entrada.zonas_esperadas) {
          if (!esCadenaNoVacia(zona)) return falloManifiesto("manifiesto_zonas_esperadas_invalidas");
          esperadas.push(zona);
        }
      }
      const fotos = [];
      const ids = new Set();
      for (let i = 0; i < entrada.fotos.length; i++) {
        const cruda = entrada.fotos[i];
        const path = "fotos[" + String(i) + "]";
        if (!esObjeto(cruda)) return falloManifiesto("foto_invalida:" + path);
        if (!esReferenciaSegura(cruda.archivo)) return falloManifiesto("foto_archivo_invalido:" + path);
        if (!esCadenaNoVacia(cruda.zona)) return falloManifiesto("foto_zona_invalida:" + path);
        if (tiene(cruda, "id") && !esReferenciaSegura(cruda.id)) return falloManifiesto("foto_id_invalido:" + path);
        if (tiene(cruda, "encuadre") && cruda.encuadre !== null && !esCadenaNoVacia(cruda.encuadre)) {
          return falloManifiesto("foto_encuadre_invalido:" + path);
        }
        if (tiene(cruda, "descripcion") && typeof cruda.descripcion !== "string") return falloManifiesto("foto_descripcion_invalida:" + path);
        if (tiene(cruda, "fecha") && typeof cruda.fecha !== "string") return falloManifiesto("foto_fecha_invalida:" + path);
        if (tiene(cruda, "referencia_escala") && typeof cruda.referencia_escala !== "boolean") {
          return falloManifiesto("foto_referencia_escala_invalida:" + path);
        }
        const id = tiene(cruda, "id") ? cruda.id : cruda.archivo;
        if (ids.has(id)) return falloManifiesto("foto_id_duplicado:" + id);
        ids.add(id);
        fotos.push({
          id,
          archivo: cruda.archivo,
          zona: cruda.zona,
          encuadre: tiene(cruda, "encuadre") ? cruda.encuadre : null,
          descripcion: tiene(cruda, "descripcion") ? cruda.descripcion : null,
          fecha: tiene(cruda, "fecha") ? cruda.fecha : null,
          referenciaEscala: cruda.referencia_escala === true,
        });
      }
      return {
        ok: true,
        reason: null,
        manifiesto: { pack: tiene(entrada, "pack") ? entrada.pack : null, fotos, zonasEsperadas: esperadas },
      };
    }

    // Busca una foto del manifiesto normalizado por su id o por su archivo. Devuelve la entrada o null.
    function buscarFotoManifiesto(manifiesto, referencia) {
      if (!esObjeto(manifiesto) || !Array.isArray(manifiesto.fotos) || typeof referencia !== "string") return null;
      for (const foto of manifiesto.fotos) {
        if (esObjeto(foto) && (foto.id === referencia || foto.archivo === referencia)) return foto;
      }
      return null;
    }

    function falloCobertura(reason) {
      return { ok: false, reason, zonas: [], faltantes: [], presentes: [], totalFotos: 0 };
    }

    // Cobertura por zona: fotos existentes por zona y zonas esperadas sin fotos. La ausencia de fotos
    // no bloquea nada (es presentación); si no se declaran zonas esperadas, no se inventan faltantes.
    function coberturaPorZona(manifiesto, opciones = {}) {
      if (!esObjeto(manifiesto) || !Array.isArray(manifiesto.fotos)) return falloCobertura("manifiesto_invalido");
      let esperadas = Array.isArray(manifiesto.zonasEsperadas) ? manifiesto.zonasEsperadas.slice() : [];
      if (esObjeto(opciones) && opciones.esperadas !== undefined) {
        if (!Array.isArray(opciones.esperadas) || opciones.esperadas.some((zona) => !esCadenaNoVacia(zona))) {
          return falloCobertura("zonas_esperadas_invalidas");
        }
        esperadas = opciones.esperadas.slice();
      }
      const zonas = [];
      const porZona = new Map();
      const obtener = (zona) => {
        let entrada = porZona.get(zona);
        if (entrada === undefined) {
          entrada = { zona, fotos: [], total: 0, faltante: false };
          porZona.set(zona, entrada);
          zonas.push(entrada);
        }
        return entrada;
      };
      for (const zona of esperadas) obtener(zona);
      for (const foto of manifiesto.fotos) {
        if (!esObjeto(foto) || !esCadenaNoVacia(foto.zona) || typeof foto.id !== "string") return falloCobertura("manifiesto_invalido");
        obtener(foto.zona).fotos.push(foto.id);
      }
      for (const entrada of zonas) {
        entrada.total = entrada.fotos.length;
        entrada.faltante = entrada.total === 0;
      }
      return {
        ok: true,
        reason: null,
        zonas,
        faltantes: zonas.filter((entrada) => entrada.faltante).map((entrada) => entrada.zona),
        presentes: zonas.filter((entrada) => !entrada.faltante).map((entrada) => entrada.zona),
        totalFotos: manifiesto.fotos.length,
      };
    }

    // ---------------------------------------------------------------------------------------------
    // Ficha local de comparación: por foto, encuadre y puntos de control (la elige el propietario).
    // ---------------------------------------------------------------------------------------------
    function validarCamara(cruda, path) {
      const fail = (reason) => ({ ok: false, reason, camara: null });
      if (!esObjeto(cruda)) return fail("camara_invalida:" + path);
      const desconocida = claveDesconocida(cruda, CAMARA_KEYS, path);
      if (desconocida !== null) return fail(desconocida);
      for (const requerida of ["target", "yawDeg", "pitchDeg", "distance"]) {
        if (!tiene(cruda, requerida)) return fail("campo_obligatorio:" + path + "." + requerida);
      }
      if (!Array.isArray(cruda.target) || cruda.target.length !== 3) return fail("camara_invalida:" + path + ".target");
      for (let i = 0; i < 3; i++) {
        if (!esNumeroFinito(cruda.target[i])) return fail("camara_invalida:" + path + ".target[" + String(i) + "]");
      }
      if (!esNumeroFinito(cruda.yawDeg)) return fail("camara_invalida:" + path + ".yawDeg");
      if (!esNumeroFinito(cruda.pitchDeg) || cruda.pitchDeg <= -PITCH_MAX_DEG || cruda.pitchDeg >= PITCH_MAX_DEG) {
        return fail("camara_invalida:" + path + ".pitchDeg");
      }
      if (!esNumeroFinito(cruda.distance) || cruda.distance <= 0) return fail("camara_invalida:" + path + ".distance");
      if (tiene(cruda, "fovYDeg") && (!esNumeroFinito(cruda.fovYDeg) || cruda.fovYDeg <= FOV_MIN_DEG || cruda.fovYDeg > FOV_MAX_DEG)) {
        return fail("camara_invalida:" + path + ".fovYDeg");
      }
      for (const clave of ["shiftX", "shiftY"]) {
        if (tiene(cruda, clave) && (!esNumeroFinito(cruda[clave]) || Math.abs(cruda[clave]) > SHIFT_MAX)) {
          return fail("camara_invalida:" + path + "." + clave);
        }
      }
      const camara = {
        target: [cruda.target[0], cruda.target[1], cruda.target[2]],
        yawDeg: cruda.yawDeg,
        pitchDeg: cruda.pitchDeg,
        distance: cruda.distance,
      };
      if (tiene(cruda, "fovYDeg")) camara.fovYDeg = cruda.fovYDeg;
      if (tiene(cruda, "shiftX")) camara.shiftX = cruda.shiftX;
      if (tiene(cruda, "shiftY")) camara.shiftY = cruda.shiftY;
      return { ok: true, reason: null, camara };
    }

    function validarEncuadre(cruda, path, presetsPermitidos) {
      const fail = (reason) => ({ ok: false, reason, encuadre: null });
      if (!esObjeto(cruda)) return fail("campo_obligatorio:" + path);
      const desconocida = claveDesconocida(cruda, ENCUADRE_KEYS, path);
      if (desconocida !== null) return fail(desconocida);
      if (!tiene(cruda, "preset")) return fail("campo_obligatorio:" + path + ".preset");
      if (!esCadenaNoVacia(cruda.preset)) return fail("encuadre_preset_invalido:" + path + ".preset");
      const preset = cruda.preset;
      if (presetsPermitidos !== null && preset !== PRESET_COMPARACION && !presetsPermitidos.includes(preset)) {
        return fail("preset_desconocido:" + preset);
      }
      let camara = null;
      if (preset === PRESET_COMPARACION) {
        if (!tiene(cruda, "camara")) return fail("campo_obligatorio:" + path + ".camara");
        const chk = validarCamara(cruda.camara, path + ".camara");
        if (!chk.ok) return fail(chk.reason);
        camara = chk.camara;
      } else if (tiene(cruda, "camara")) {
        return fail("camara_no_permitida:" + path + ".camara");
      }
      if (!tiene(cruda, "aspect")) return fail("campo_obligatorio:" + path + ".aspect");
      if (!esNumeroFinito(cruda.aspect) || cruda.aspect < ASPECT_MIN || cruda.aspect > ASPECT_MAX) {
        return fail("aspecto_invalido:" + path + ".aspect");
      }
      if (!tiene(cruda, "encaje")) return fail("campo_obligatorio:" + path + ".encaje");
      if (!COMPARISON_ENCAJES.includes(cruda.encaje)) return fail("encaje_invalido:" + path + ".encaje");
      const encuadre = { preset };
      if (camara !== null) encuadre.camara = camara;
      encuadre.aspect = cruda.aspect;
      encuadre.encaje = cruda.encaje;
      return { ok: true, reason: null, encuadre };
    }

    function falloComparacion(reason) {
      return { ok: false, reason, comparacion: null };
    }

    function opcionesValidadas(opciones) {
      const opts = esObjeto(opciones) ? opciones : {};
      const manifiesto = opts.manifiesto !== undefined && opts.manifiesto !== null ? opts.manifiesto : null;
      if (manifiesto !== null && (!esObjeto(manifiesto) || !Array.isArray(manifiesto.fotos))) return { ok: false, reason: "manifiesto_invalido" };
      const presets = opts.presetsPermitidos !== undefined && opts.presetsPermitidos !== null ? opts.presetsPermitidos : null;
      if (presets !== null && (!Array.isArray(presets) || presets.some((id) => typeof id !== "string"))) {
        return { ok: false, reason: "presets_permitidos_invalidos" };
      }
      return { ok: true, reason: null, manifiesto, presets };
    }

    // Normaliza y valida la ficha local de comparación. Opciones: { manifiesto?, presetsPermitidos? }.
    // - manifiesto (normalizado): si se pasa, cada foto referida debe existir en él.
    // - presetsPermitidos: ids de preset admitidos además de "comparacion".
    function normalizarComparacion(entrada, opciones = {}) {
      if (!esObjeto(entrada)) return falloComparacion("comparacion_no_objeto");
      const dominio = buscarClaveDominio(entrada);
      if (dominio !== null) return falloComparacion(dominio);
      const opts = opcionesValidadas(opciones);
      if (!opts.ok) return falloComparacion(opts.reason);
      if (!tiene(entrada, "schema")) return falloComparacion("campo_obligatorio:schema");
      if (entrada.schema !== COMPARISON_SCHEMA) return falloComparacion("esquema_desconocido:" + String(entrada.schema));
      const topDesconocida = claveDesconocida(entrada, TOP_KEYS, "");
      if (topDesconocida !== null) return falloComparacion(topDesconocida);
      if (tiene(entrada, "pack") && typeof entrada.pack !== "string") return falloComparacion("comparacion_pack_invalido");
      if (tiene(entrada, "notas") && typeof entrada.notas !== "string") return falloComparacion("comparacion_notas_invalidas");
      if (!tiene(entrada, "fotos")) return falloComparacion("campo_obligatorio:fotos");
      if (!Array.isArray(entrada.fotos)) return falloComparacion("fotos_invalidas");
      const fotos = [];
      const vistas = new Set();
      for (let i = 0; i < entrada.fotos.length; i++) {
        const registro = entrada.fotos[i];
        const path = "fotos[" + String(i) + "]";
        if (!esObjeto(registro)) return falloComparacion("registro_invalido:" + path);
        const desconocida = claveDesconocida(registro, REGISTRO_KEYS, path);
        if (desconocida !== null) return falloComparacion(desconocida);
        if (!tiene(registro, "foto")) return falloComparacion("campo_obligatorio:" + path + ".foto");
        if (!esReferenciaSegura(registro.foto)) return falloComparacion("foto_invalida:" + path + ".foto");
        if (vistas.has(registro.foto)) return falloComparacion("foto_duplicada:" + registro.foto);
        vistas.add(registro.foto);
        if (opts.manifiesto !== null && buscarFotoManifiesto(opts.manifiesto, registro.foto) === null) {
          return falloComparacion("foto_desconocida:" + registro.foto);
        }
        if (!tiene(registro, "encuadre")) return falloComparacion("campo_obligatorio:" + path + ".encuadre");
        const encuadre = validarEncuadre(registro.encuadre, path + ".encuadre", opts.presets);
        if (!encuadre.ok) return falloComparacion(encuadre.reason);
        if (!tiene(registro, "puntos")) return falloComparacion("campo_obligatorio:" + path + ".puntos");
        if (!Array.isArray(registro.puntos)) return falloComparacion("puntos_invalidos:" + path + ".puntos");
        for (let j = 0; j < registro.puntos.length; j++) {
          const punto = registro.puntos[j];
          const puntoPath = path + ".puntos[" + String(j) + "]";
          if (!esObjeto(punto)) return falloComparacion("puntos_invalidos:" + puntoPath);
          const puntoDesconocida = claveDesconocida(punto, PUNTO_KEYS, puntoPath);
          if (puntoDesconocida !== null) return falloComparacion(puntoDesconocida);
        }
        const evaluacion = evaluarComparacion(registro.puntos);
        if (!evaluacion.ok) return falloComparacion("puntos_invalidos:" + path + "." + String(evaluacion.reason));
        const puntos = evaluacion.points.map((punto) => ({ id: punto.id, label: punto.label, render: [punto.render[0], punto.render[1]], photo: [punto.photo[0], punto.photo[1]] }));
        if (tiene(registro, "nota") && typeof registro.nota !== "string") return falloComparacion("nota_invalida:" + path + ".nota");
        const normalizado = { foto: registro.foto, encuadre: encuadre.encuadre, puntos };
        if (tiene(registro, "nota")) normalizado.nota = registro.nota;
        fotos.push(normalizado);
      }
      const comparacion = { schema: COMPARISON_SCHEMA };
      if (tiene(entrada, "pack")) comparacion.pack = entrada.pack;
      comparacion.fotos = fotos;
      if (tiene(entrada, "notas")) comparacion.notas = entrada.notas;
      return { ok: true, reason: null, comparacion };
    }

    // Detecta si un JSON local elegido por el propietario es un manifiesto o una ficha de comparación.
    function detectarJsonLocal(entrada, opciones = {}) {
      if (!esObjeto(entrada)) return { ok: false, reason: "json_local_no_objeto", tipo: null, manifiesto: null, comparacion: null };
      if (entrada.schema !== undefined) {
        const res = normalizarComparacion(entrada, opciones);
        if (!res.ok) return { ok: false, reason: res.reason, tipo: "comparacion", manifiesto: null, comparacion: null };
        return { ok: true, reason: null, tipo: "comparacion", manifiesto: null, comparacion: res.comparacion };
      }
      if (Array.isArray(entrada.fotos) && entrada.fotos.some((foto) => esObjeto(foto) && typeof foto.archivo === "string")) {
        const res = normalizarManifiesto(entrada);
        if (!res.ok) return { ok: false, reason: res.reason, tipo: "manifiesto", manifiesto: null, comparacion: null };
        return { ok: true, reason: null, tipo: "manifiesto", manifiesto: res.manifiesto, comparacion: null };
      }
      return { ok: false, reason: "json_local_no_reconocido", tipo: null, manifiesto: null, comparacion: null };
    }

    // Inserta o sustituye (por la referencia de foto) un registro en la ficha y devuelve la ficha normalizada.
    function registrarComparacion(comparacion, registro, opciones = {}) {
      const base = comparacion === null || comparacion === undefined ? { schema: COMPARISON_SCHEMA, fotos: [] } : comparacion;
      const actual = normalizarComparacion(base, opciones);
      if (!actual.ok) return falloComparacion(actual.reason);
      if (!esObjeto(registro)) return falloComparacion("registro_no_objeto");
      const fotos = [];
      let sustituido = false;
      for (const item of actual.comparacion.fotos) {
        if (item.foto === registro.foto) {
          fotos.push(registro);
          sustituido = true;
        } else {
          fotos.push(item);
        }
      }
      if (!sustituido) fotos.push(registro);
      const siguiente = { schema: COMPARISON_SCHEMA };
      if (actual.comparacion.pack !== undefined) siguiente.pack = actual.comparacion.pack;
      siguiente.fotos = fotos;
      if (actual.comparacion.notas !== undefined) siguiente.notas = actual.comparacion.notas;
      return normalizarComparacion(siguiente, opciones);
    }

    // Exportación canónica determinista: orden fijo de campos (schema, pack, fotos, notas; por foto:
    // foto, encuadre, puntos, nota; encuadre: preset, camara, aspect, encaje; camara: target, yawDeg,
    // pitchDeg, distance, fovYDeg, shiftX, shiftY; punto: id, label, render, photo), sangría de 2
    // espacios y salto de línea final. Mismo contenido → misma cadena; no incluye fotos ni rutas.
    function serializarComparacion(entrada, opciones = {}) {
      const res = normalizarComparacion(entrada, opciones);
      if (!res.ok) return { ok: false, reason: res.reason, json: null };
      return { ok: true, reason: null, json: JSON.stringify(res.comparacion, null, 2) + "\n" };
    }

    // Cámara orbital del encuadre para el render: preset de la especificación GT86 o cámara propia
    // ("comparacion"). Opciones: { presets, bounds }. Devuelve la cámara en radianes (formato del visor)
    // o { ok: false, reason }. Puro: los límites de órbita no se aplican aquí (encuadre reproducible).
    function resolverCamaraComparacion(encuadre, opciones = {}) {
      const fail = (reason) => ({ ok: false, reason, camara: null });
      if (!esObjeto(encuadre)) return fail("encuadre_invalido");
      const opts = esObjeto(opciones) ? opciones : {};
      const presets = Array.isArray(opts.presets) ? opts.presets : [];
      const bounds = esObjeto(opts.bounds) && Array.isArray(opts.bounds.min) && Array.isArray(opts.bounds.max) ? opts.bounds : null;
      const presetId = encuadre.preset;
      if (!esCadenaNoVacia(presetId)) return fail("preset_invalido");
      let cam = null;
      if (presetId === PRESET_COMPARACION) {
        if (!esObjeto(encuadre.camara)) return fail("camara_no_declarada");
        const chk = validarCamara(encuadre.camara, "camara");
        if (!chk.ok) return fail(chk.reason);
        const c = chk.camara;
        const base = createCamera({
          target: c.target.slice(),
          yaw: c.yawDeg * DEG,
          pitch: c.pitchDeg * DEG,
          distance: c.distance,
          fovY: c.fovYDeg !== undefined ? c.fovYDeg * DEG : DEFAULT_FOV_Y,
        });
        cam = applyGameShift(base, c);
      } else {
        const preset = presets.find((p) => esObjeto(p) && p.id === presetId) ?? null;
        if (preset === null) return fail("preset_desconocido:" + presetId);
        cam = gamePresetCamera(preset, bounds, { margin: 1.25 });
        if (cam === null || cam === undefined) return fail("camara_no_resuelta:" + presetId);
      }
      if (
        !esObjeto(cam) ||
        !Array.isArray(cam.target) ||
        cam.target.length !== 3 ||
        cam.target.some((v) => !esNumeroFinito(v)) ||
        !esNumeroFinito(cam.yaw) ||
        !esNumeroFinito(cam.pitch) ||
        !esNumeroFinito(cam.distance) ||
        cam.distance <= 0 ||
        !esNumeroFinito(cam.fovY)
      ) {
        return fail("camara_invalida");
      }
      return {
        ok: true,
        reason: null,
        camara: { target: cam.target.slice(), yaw: cam.yaw, pitch: cam.pitch, distance: cam.distance, fovY: cam.fovY },
      };
    }

    return { normalizarManifiesto, buscarFotoManifiesto, coberturaPorZona, normalizarComparacion, detectarJsonLocal, registrarComparacion, serializarComparacion, resolverCamaraComparacion, COMPARISON_SCHEMA, COMPARISON_ENCAJES, PRESET_COMPARACION };
  })();
  __gtv3d_modules["canonical-hash.js"] = (function () {
    // packages/viewer-3d/src/canonical-hash.js
    // Huella canónica determinista SIN criptografía nativa: SHA-256 puro en JavaScript.
    //
    // - Los módulos puros del visor viajan al bundle del navegador, donde no existe el módulo
    //   nativo de Node; por eso se implementa SHA-256 (FIPS 180-4) sobre los bytes UTF-8 del
    //   JSON canónico (canonicalJson de scene-spec.js: claves ordenadas, números finitos).
    // - Lógica pura y determinista: sin DOM, sin red, sin reloj, sin azar y sin dependencias.
    // - salida: 64 caracteres hexadecimales en minúscula (mismo formato que la huella SHA-256
    //   estándar; las pruebas la contrastan con la implementación nativa de Node).
    // - La codificación UTF-8 es manual (sustitutos y puntos de código altos), de modo que el
    //   resultado no depende de TextEncoder ni del entorno.

    const { canonicalJson } = __gtv3d_modules["scene-spec.js"];

    const K = Object.freeze([
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ]);

    function rotr(x, n) {
      return (x >>> n) | (x << (32 - n));
    }

    // Codifica una cadena JavaScript en bytes UTF-8 (sin TextEncoder).
    // Sustitutos altos y bajos emparejados se combinan en un punto de código; los sustitutos
    // sueltos se sustituyen por U+FFFD. Lanza TypeError si el argumento no es cadena.
    function utf8Bytes(texto) {
      if (typeof texto !== "string") throw new TypeError("utf8Bytes: se esperaba una cadena");
      const bytes = [];
      for (let i = 0; i < texto.length; i++) {
        let cp = texto.charCodeAt(i);
        if (cp >= 0xd800 && cp <= 0xdbff) {
          const siguiente = i + 1 < texto.length ? texto.charCodeAt(i + 1) : 0;
          if (siguiente >= 0xdc00 && siguiente <= 0xdfff) {
            cp = 0x10000 + ((cp - 0xd800) << 10) + (siguiente - 0xdc00);
            i += 1;
          } else {
            cp = 0xfffd;
          }
        } else if (cp >= 0xdc00 && cp <= 0xdfff) {
          cp = 0xfffd;
        }
        if (cp < 0x80) {
          bytes.push(cp);
        } else if (cp < 0x800) {
          bytes.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
        } else if (cp < 0x10000) {
          bytes.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
        } else {
          bytes.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
        }
      }
      return bytes;
    }

    // SHA-256 puro sobre una cadena (UTF-8) o sobre una lista de bytes (0..255).
    // Devuelve la huella en hexadecimal minúscula de 64 caracteres.
    function sha256Hex(entrada) {
      let bytes;
      if (typeof entrada === "string") bytes = utf8Bytes(entrada);
      else if (Array.isArray(entrada)) bytes = entrada;
      else throw new TypeError("sha256Hex: se esperaba una cadena o una lista de bytes");
      const mensaje = [];
      for (let i = 0; i < bytes.length; i++) {
        const b = bytes[i];
        if (!Number.isInteger(b) || b < 0 || b > 255) throw new TypeError("sha256Hex: byte fuera de rango en " + String(i));
        mensaje.push(b);
      }
      const longitudBytes = mensaje.length;
      mensaje.push(0x80);
      while (mensaje.length % 64 !== 56) mensaje.push(0);
      const bitsAltos = Math.floor(longitudBytes / 0x20000000) >>> 0;
      const bitsBajos = (longitudBytes << 3) >>> 0;
      mensaje.push((bitsAltos >>> 24) & 0xff, (bitsAltos >>> 16) & 0xff, (bitsAltos >>> 8) & 0xff, bitsAltos & 0xff);
      mensaje.push((bitsBajos >>> 24) & 0xff, (bitsBajos >>> 16) & 0xff, (bitsBajos >>> 8) & 0xff, bitsBajos & 0xff);

      let h0 = 0x6a09e667;
      let h1 = 0xbb67ae85;
      let h2 = 0x3c6ef372;
      let h3 = 0xa54ff53a;
      let h4 = 0x510e527f;
      let h5 = 0x9b05688c;
      let h6 = 0x1f83d9ab;
      let h7 = 0x5be0cd19;
      const w = new Uint32Array(64);
      for (let offset = 0; offset < mensaje.length; offset += 64) {
        for (let i = 0; i < 16; i++) {
          const o = offset + i * 4;
          w[i] = ((mensaje[o] << 24) | (mensaje[o + 1] << 16) | (mensaje[o + 2] << 8) | mensaje[o + 3]) >>> 0;
        }
        for (let i = 16; i < 64; i++) {
          const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
          const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
          w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
        }
        let a = h0;
        let b = h1;
        let c = h2;
        let d = h3;
        let e = h4;
        let f = h5;
        let g = h6;
        let h = h7;
        for (let i = 0; i < 64; i++) {
          const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
          const ch = (e & f) ^ (~e & g);
          const temp1 = (h + s1 + ch + K[i] + w[i]) >>> 0;
          const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
          const maj = (a & b) ^ (a & c) ^ (b & c);
          const temp2 = (s0 + maj) >>> 0;
          h = g;
          g = f;
          f = e;
          e = (d + temp1) >>> 0;
          d = c;
          c = b;
          b = a;
          a = (temp1 + temp2) >>> 0;
        }
        h0 = (h0 + a) >>> 0;
        h1 = (h1 + b) >>> 0;
        h2 = (h2 + c) >>> 0;
        h3 = (h3 + d) >>> 0;
        h4 = (h4 + e) >>> 0;
        h5 = (h5 + f) >>> 0;
        h6 = (h6 + g) >>> 0;
        h7 = (h7 + h) >>> 0;
      }
      const palabras = [h0, h1, h2, h3, h4, h5, h6, h7];
      let salida = "";
      for (const palabra of palabras) salida += palabra.toString(16).padStart(8, "0");
      return salida;
    }

    // Huella canónica de un valor serializable: SHA-256 del JSON canónico (canonicalJson).
    // Determinista ante el orden de claves; lanza TypeError si el valor no es serializable
    // (números no finitos, tipos no soportados o arrays dispersos, igual que canonicalJson).
    function hashCanonico(valor) {
      return sha256Hex(canonicalJson(valor));
    }

    return { utf8Bytes, sha256Hex, hashCanonico };
  })();
  __gtv3d_modules["scenes/vehicle-template.js"] = (function () {
    // packages/viewer-3d/src/scenes/vehicle-template.js
    // Plantilla de escena de PRESENTACIÓN multi-vehículo neutral (GT-153 · F2 de ADR-0015).
    //
    // - Plantilla genérica reutilizable: zonas, materiales, ranuras de anclaje, presets de cámara y
    //   builders procedurales propios de presentación. NO contiene datos de ningún vehículo
    //   concreto: ni geometría, ni anclas, ni presets, ni etiquetas de modelos reales.
    // - La F2 proyecta piezas candidatas de cualquier vehículo como bloques ilustrativos; el mapa
    //   de builders específicos (buildersFieles) está vacío, de modo que toda pieza proyectada se
    //   marca como aproximada y nunca se presenta geometría de otro vehículo como propia.
    // - Solo presentación: sin reglas de dominio, sin datos del pack, sin red, sin reloj ni azar.
    //   La etiqueta visible de la propuesta es VEHICLE_PROPOSAL_LABEL (generado asistido — ilustrativo).

    const { addBox, buildGeometry, createBuilder } = __gtv3d_modules["geometry.js"];

    const VEHICLE_TEMPLATE_ID = "plantilla-vehiculo-generica";
    const VEHICLE_TEMPLATE_VERSION = "0.1";
    const VEHICLE_PROPOSAL_LABEL = "generado asistido — ilustrativo";
    const VEHICLE_TEMPLATE_TRIANGLE_BUDGET = 60000;

    const VEHICLE_TEMPLATE_LICENSE =
      "Geometría procedural genérica original e ilustrativa de GarageTwin (bloques de presentación de la plantilla multi-vehículo); no procede de terceros, de fabricantes ni de videojuegos; uso interno; sin licencia pública elegida. Contiene solo presentación: no incluye datos del pack ni valores de seguridad.";

    const VEHICLE_TEMPLATE_NOTICE =
      VEHICLE_PROPOSAL_LABEL +
      ": escena de presentación construida con la plantilla multi-vehículo neutral de GarageTwin (zonas, materiales y anclas genéricos; sin geometría específica del vehículo, sin escala). Ilustrativa y aproximada; pendiente de revisión humana.";

    // Zonas genéricas de presentación (catálogo cerrado: toda zona de las entradas debe figurar aquí).
    const VEHICLE_TEMPLATE_ZONES = Object.freeze([
      Object.freeze({ id: "carroceria", label: "Carrocería (ilustrativa)" }),
      Object.freeze({ id: "vano", label: "Vano motor (ilustrativo)" }),
      Object.freeze({ id: "bajos", label: "Bajos (ilustrativos)" }),
      Object.freeze({ id: "ruedas", label: "Ruedas y frenos (ilustrativo)" }),
    ]);
    const VEHICLE_TEMPLATE_ZONE_IDS = Object.freeze(VEHICLE_TEMPLATE_ZONES.map((zona) => zona.id));

    // Ranuras de presentación por zona: rejilla determinista de posiciones genéricas (metros de escena,
    // sin relación con cotas de ningún vehículo real). indice 0..n: columna = indice % columnas,
    // fila = floor(indice / columnas).
    const VEHICLE_TEMPLATE_SLOTS = Object.freeze({
      carroceria: Object.freeze({ origin: Object.freeze([-1.6, 1.55, -0.75]), dx: 0.5, dz: 0.75, columnas: 2 }),
      vano: Object.freeze({ origin: Object.freeze([0.35, 1.55, -0.6]), dx: 0.4, dz: 0.6, columnas: 2 }),
      bajos: Object.freeze({ origin: Object.freeze([-0.8, 0.06, -0.6]), dx: 0.4, dz: 0.6, columnas: 2 }),
      ruedas: Object.freeze({ origin: Object.freeze([-1.6, 0.45, -1.15]), dx: 0.55, dz: 2.3, columnas: 2 }),
    });

    function redondear(valor) {
      const r = Math.round(valor * 10000) / 10000;
      return r === 0 ? 0 : r;
    }

    // Ancla de presentación para la pieza número `indice` (0-based) de una zona declarada.
    // Devuelve [x, y, z] o null si la zona no existe o el índice no es un entero >= 0.
    function anclaSlotPlantilla(zonaId, indice) {
      if (typeof zonaId !== "string" || !Object.prototype.hasOwnProperty.call(VEHICLE_TEMPLATE_SLOTS, zonaId)) return null;
      if (!Number.isInteger(indice) || indice < 0) return null;
      const slot = VEHICLE_TEMPLATE_SLOTS[zonaId];
      const columna = indice % slot.columnas;
      const fila = Math.floor(indice / slot.columnas);
      return [
        redondear(slot.origin[0] + fila * slot.dx),
        redondear(slot.origin[1]),
        redondear(slot.origin[2] + columna * slot.dz),
      ];
    }

    // Materiales de escena genéricos (color lineal, metallic, roughness, superficie: solo presentación).
    const VEHICLE_TEMPLATE_MATERIALS = Object.freeze({
      silueta: Object.freeze({ name: "plantillaSilueta", color: Object.freeze([0.42, 0.45, 0.5]), metallic: 0.35, roughness: 0.55, surface: 1 }),
      carroceria: Object.freeze({ name: "plantillaCarroceria", color: Object.freeze([0.55, 0.6, 0.68]), metallic: 0.3, roughness: 0.5, surface: 1 }),
      vano: Object.freeze({ name: "plantillaVano", color: Object.freeze([0.4, 0.5, 0.62]), metallic: 0.25, roughness: 0.55, surface: 1 }),
      bajos: Object.freeze({ name: "plantillaBajos", color: Object.freeze([0.32, 0.34, 0.38]), metallic: 0.3, roughness: 0.6, surface: 1 }),
      ruedas: Object.freeze({ name: "plantillaRuedas", color: Object.freeze([0.15, 0.16, 0.18]), metallic: 0.05, roughness: 0.85, surface: 3 }),
    });

    // Presets de cámara genéricos (radianes, metros de escena; orientación orbital del visor).
    const VEHICLE_TEMPLATE_PRESETS = Object.freeze([
      Object.freeze({ id: "plantilla_general", key: "general", label: "General (ilustrativa)", target: Object.freeze([0, 0.55, 0]), yaw: 0.9, pitch: 0.38, distance: 5.2, shiftX: 0, shiftY: 0 }),
      Object.freeze({ id: "plantilla_planta", key: "planta", label: "Planta (ilustrativa)", target: Object.freeze([0, 0.55, 0]), yaw: 0, pitch: 1.45, distance: 5.2, shiftX: 0, shiftY: 0 }),
      Object.freeze({ id: "plantilla_perfil", key: "perfil", label: "Perfil (ilustrativo)", target: Object.freeze([0, 0.55, 0]), yaw: 1.5707963267948966, pitch: 0.12, distance: 5.2, shiftX: 0, shiftY: 0 }),
    ]);
    const VEHICLE_TEMPLATE_PRESET_IDS = Object.freeze(VEHICLE_TEMPLATE_PRESETS.map((preset) => preset.id));

    // Mapa de builders específicos por pieza: VACÍO en la plantilla neutral. Si en el futuro una
    // plantilla concreta aporta geometría específica registrada, se añade aquí id -> nombre de builder.
    const VEHICLE_TEMPLATE_FAITHFUL_BUILDERS = Object.freeze({});

    // Geometría genérica mínima: silueta (dos bloques) y bloque de pieza candidata. Los materiales
    // de color/PBR los aplica el constructor de escena a partir de la especificación.
    function construirGeometriaSilueta() {
      const constructor = createBuilder();
      addBox(constructor, [0, 0.58, 0], [4.0, 0.62, 1.6]);
      addBox(constructor, [-0.15, 1.0, 0], [1.8, 0.42, 1.38]);
      return buildGeometry(constructor, { smooth: false, ao: false });
    }

    function construirGeometriaBloque(posicion) {
      const constructor = createBuilder();
      addBox(constructor, posicion, [0.28, 0.28, 0.28]);
      return buildGeometry(constructor, { smooth: false, ao: false });
    }

    function piezaGenerica(id, geometry) {
      return {
        id,
        label: "",
        geometry,
        color: [0.5, 0.5, 0.5],
        metallic: 0.2,
        roughness: 0.6,
        surface: 0,
        alpha: 1,
        cull: false,
        hideBelowGround: false,
        lifted: true,
        pickId: null,
      };
    }

    // Builders registrados de la plantilla (nombres referenciados por las escenas propuestas).
    // Firma del constructor de escena: (estadoVisual, partSpec, ctx) -> pieza.
    const VEHICLE_TEMPLATE_BUILDERS = Object.freeze({
      plantillaCarroceria: (estado, partSpec) => piezaGenerica(partSpec.id, construirGeometriaSilueta()),
      plantillaPieza: (estado, partSpec, ctx) => {
        const anchors = ctx !== null && ctx !== undefined && ctx.spec !== null && ctx.spec !== undefined && ctx.spec.anchors !== null && ctx.spec.anchors !== undefined ? ctx.spec.anchors : {};
        const nombreAncla = partSpec.anchor;
        const ancla = nombreAncla !== null && nombreAncla !== undefined && Object.prototype.hasOwnProperty.call(anchors, nombreAncla) ? anchors[nombreAncla] : null;
        const posicion = Array.isArray(ancla) && ancla.length === 3 ? [ancla[0], ancla[1], ancla[2]] : [0, 1, 0];
        return piezaGenerica(partSpec.id, construirGeometriaBloque(posicion));
      },
    });

    const VEHICLE_TEMPLATE = Object.freeze({
      id: VEHICLE_TEMPLATE_ID,
      version: VEHICLE_TEMPLATE_VERSION,
      label: VEHICLE_PROPOSAL_LABEL,
      license: VEHICLE_TEMPLATE_LICENSE,
      notice: VEHICLE_TEMPLATE_NOTICE,
      triangleBudget: VEHICLE_TEMPLATE_TRIANGLE_BUDGET,
      zones: VEHICLE_TEMPLATE_ZONES,
      zoneIds: VEHICLE_TEMPLATE_ZONE_IDS,
      slots: VEHICLE_TEMPLATE_SLOTS,
      materials: VEHICLE_TEMPLATE_MATERIALS,
      presets: VEHICLE_TEMPLATE_PRESETS,
      presetIds: VEHICLE_TEMPLATE_PRESET_IDS,
      builders: VEHICLE_TEMPLATE_BUILDERS,
      buildersFieles: VEHICLE_TEMPLATE_FAITHFUL_BUILDERS,
    });

    return { anclaSlotPlantilla, VEHICLE_TEMPLATE_ID, VEHICLE_TEMPLATE_VERSION, VEHICLE_PROPOSAL_LABEL, VEHICLE_TEMPLATE_TRIANGLE_BUDGET, VEHICLE_TEMPLATE_LICENSE, VEHICLE_TEMPLATE_NOTICE, VEHICLE_TEMPLATE_ZONES, VEHICLE_TEMPLATE_ZONE_IDS, VEHICLE_TEMPLATE_SLOTS, VEHICLE_TEMPLATE_MATERIALS, VEHICLE_TEMPLATE_PRESETS, VEHICLE_TEMPLATE_PRESET_IDS, VEHICLE_TEMPLATE_FAITHFUL_BUILDERS, VEHICLE_TEMPLATE_BUILDERS, VEHICLE_TEMPLATE };
  })();
  __gtv3d_modules["vehicle-proposal.js"] = (function () {
    // packages/viewer-3d/src/vehicle-proposal.js
    // Asistente «Generar vehículo» (GT-153 · F2 de ADR-0015): propuesta de escena de PRESENTACIÓN y
    // checklist de fidelidad a partir de metadatos locales de fotos, fuentes, medidas y piezas.
    //
    // - Lógica pura y determinista: sin DOM, sin red, sin reloj, sin azar y sin dependencias.
    // - Nunca autoverifica: la propuesta sale siempre en estado "propuesta", con
    //   requiere_revision_humana: true, revisado_por: null y decision: null.
    // - Fail-closed: cualquier entrada inválida devuelve { ok: false, reason } y no se rellena nada
    //   por aproximación. Las piezas sin builder específico se proyectan con la geometría genérica de
    //   la plantilla neutral y se marcan como "aproximada".
    // - Privacidad: se rechazan claves y valores de datos personales o rutas privadas en cualquier
    //   nivel de las entradas; la salida solo lleva metadatos normalizados (sin binarios ni rutas).
    // - Dominio: la escena generada pasa por validateSceneSpec (claves y vocabulario de dominio
    //   prohibidos) y se construye con los builders registrados de la plantilla; ningún dato crítico
    //   ni valor de seguridad puede aparecer en la propuesta.
    // - Huellas: SHA-256 puro (canonical-hash.js) del JSON canónico de entradas normalizadas, escena
    //   y propuesta sin el bloque de huellas.

    const { FORBIDDEN_DOMAIN_TERMS, SCENE_AXES, SCENE_SCHEMA, SCENE_TRIANGLE_BUDGET_MAX, validateSceneSpec } = __gtv3d_modules["scene-spec.js"];
    const { construirEscena } = __gtv3d_modules["scene-builder.js"];
    const { normalizarManifiesto } = __gtv3d_modules["compare-session.js"];
    const { hashCanonico } = __gtv3d_modules["canonical-hash.js"];
    const { VEHICLE_PROPOSAL_LABEL, VEHICLE_TEMPLATE, VEHICLE_TEMPLATE_BUILDERS, VEHICLE_TEMPLATE_ID, VEHICLE_TEMPLATE_LICENSE, VEHICLE_TEMPLATE_MATERIALS, VEHICLE_TEMPLATE_NOTICE, VEHICLE_TEMPLATE_PRESET_IDS, VEHICLE_TEMPLATE_PRESETS, VEHICLE_TEMPLATE_TRIANGLE_BUDGET, VEHICLE_TEMPLATE_VERSION, VEHICLE_TEMPLATE_ZONE_IDS, VEHICLE_TEMPLATE_ZONES, anclaSlotPlantilla } = __gtv3d_modules["scenes/vehicle-template.js"];

    const VEHICLE_PROPOSAL_SCHEMA = "garagetwin/vehicle-proposal@0.1";
    const FIDELITY_CHECKLIST_SCHEMA = "garagetwin/fidelity-checklist@0.1";
    const ESTADOS_PIEZA = Object.freeze(["presente", "ausente", "aproximada"]);
    const FUENTE_TIPOS = Object.freeze(["oficial", "abierta", "usuario"]);

    const TOP_KEYS = ["vehiculo", "plantilla", "manifiesto", "fuentes", "medidas", "piezas"];
    const VEHICULO_KEYS = ["id", "label"];
    const FUENTE_KEYS = ["id", "tipo", "titulo", "procedencia", "licencia", "uso", "localizacion"];
    const MEDIDA_KEYS = ["id", "label", "zona", "valor_mm", "fuente", "localizacion"];
    const PIEZA_KEYS = ["id", "label", "zona", "estado", "evidencia"];
    const EVIDENCIA_KEYS = ["foto", "preset", "nota"];
    const MAX_FOTOS = 256;
    const MAX_FUENTES = 64;
    const MAX_MEDIDAS = 256;
    const MAX_PIEZAS = 128;
    const MAX_TEXTO_CORTO = 120;
    const MAX_TEXTO_LARGO = 300;
    const RE_ID_SEGURO = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
    const RE_SLUG_VEHICULO = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

    // Claves de datos personales prohibidas en cualquier nivel de las entradas (normalizadas sin
    // tildes, en minúscula y sin signos). Los prefijos cubren variantes (p. ej. gpsLatitud).
    const CLAVES_PRIVADAS = Object.freeze([
      "vin",
      "matricula",
      "plate",
      "licenseplate",
      "numeroplaca",
      "placa",
      "direccion",
      "address",
      "telefono",
      "movil",
      "email",
      "correo",
      "nombrepropietario",
      "propietario",
      "titular",
      "dueno",
      "owner",
      "exif",
      "gps",
      "geolocalizacion",
      "latitud",
      "longitud",
      "coordenadas",
    ]);
    const PREFIJOS_PRIVADOS = Object.freeze(["exif", "gps", "direccion", "telefono", "email", "correo", "matricula", "coordenada"]);

    // Rutas privadas o absolutas: letra de unidad, barra invertida (UNC o relativa de Windows),
    // ruta absoluta de tipo Unix (barras iniciales, p. ej. carpetas de usuario o de trabajo) o relativa con dos o más
    // segmentos. Se comprueba en cualquier valor de texto de las entradas y de la salida.
    const RE_RUTA_UNIDAD = /(?:^|[^A-Za-z])[A-Za-z]:[\\/]/;
    const RE_RUTA_ABSOLUTA = /(?:^|[\s"'(=,])\/[^\s"'(),;]+/;
    const RE_RUTA_MULTISEGMENTO = /(?:^|[\s"'(=,])(?:[^\s"'(),;]+[\\/]){2,}[^\s"'(),;]*/;
    // Segmento de ruta relativa explícito (./ o ../, también con un solo separador).
    const RE_RUTA_PUNTO = /(?:^|[\s"'(=,])\.{1,2}[\\/]/;

    // Guarda de auto-atribución: fórmulas de verificación, fidelidad, aprobación o revisión por QA
    // en textos libres. No bloquea "pendiente de aprobación", "sin validar" ni "revisado por el usuario".
    const GUARDA_ETIQUETA = /\bverificad[oa]s?\b|\bfiel(es)?\b|\baprobad[oa]s?\b|\bvalid[ao]d[oa]s?\b|\brevisad[oa]s?\s+por\s+(?:el\s+|la\s+)?(?:qa|calidad|verificador|verificaci[oó]n|auditor[ií]a|seguridad)\b|\bqa\s+(?:aprob[oó]|valid[oó]|revis[oó])(?![a-z0-9])/i;
    const PATRONES_TERMINOS = FORBIDDEN_DOMAIN_TERMS.map((fuente) => new RegExp(fuente, "i"));

    function esObjeto(valor) {
      return valor !== null && typeof valor === "object" && !Array.isArray(valor);
    }

    function esCadenaNoVacia(valor) {
      return typeof valor === "string" && valor.trim().length > 0;
    }

    function esNumeroFinito(valor) {
      return typeof valor === "number" && Number.isFinite(valor);
    }

    function tiene(obj, clave) {
      return Object.prototype.hasOwnProperty.call(obj, clave) && obj[clave] !== undefined;
    }

    function normalizarClave(clave) {
      return String(clave)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
    }

    function claveDesconocida(obj, permitidas, path) {
      for (const clave of Object.keys(obj)) {
        if (!permitidas.includes(clave)) return "campo_desconocido:" + (path.length > 0 ? path + "." + clave : clave);
      }
      return null;
    }

    function fallo(reason) {
      return { ok: false, reason, propuesta: null, checklist: null, checklistMarkdown: null };
    }

    // Textos de presentación: guarda «verificado»/«fiel» y vocabulario de dominio acotado de
    // scene-spec.js. Devuelve el motivo con la ruta o null si el texto es aceptable.
    function textoPresentacionProhibido(texto, path) {
      if (GUARDA_ETIQUETA.test(texto)) return "etiqueta_prohibida:" + path;
      for (const patron of PATRONES_TERMINOS) {
        if (patron.test(texto)) return "termino_dominio_prohibido:" + path;
      }
      return null;
    }

    function esClavePrivada(clave) {
      const normalizada = normalizarClave(clave);
      if (normalizada.length === 0) return false;
      if (CLAVES_PRIVADAS.includes(normalizada)) return true;
      for (const prefijo of PREFIJOS_PRIVADOS) {
        if (normalizada.startsWith(prefijo)) return true;
      }
      return false;
    }

    // Segmentos de ruta característicos de la carpeta privada del propietario. Se construyen por
    // concatenación para que el nombre de la carpeta no quede incrustado en el bundle distribuible.
    function esSegmentoPrivado(segmento) {
      for (const s of segmento.trim().toLowerCase().split(/\s+/)) {
        if (s === "priva" + "do" || s === "fotos" + "-" + "vano") return true;
      }
      return false;
    }

    function esTextoConRutaPrivada(texto) {
      if (texto.includes("\\")) return true;
      if (RE_RUTA_UNIDAD.test(texto)) return true;
      if (RE_RUTA_ABSOLUTA.test(texto)) return true;
      if (RE_RUTA_MULTISEGMENTO.test(texto)) return true;
      if (RE_RUTA_PUNTO.test(texto)) return true;
      const segmentos = texto.split(/[\\/]+/);
      for (const segmento of segmentos) {
        if (esSegmentoPrivado(segmento)) return true;
      }
      return false;
    }

    // Recorrido en profundidad de las entradas: rechaza claves de datos personales, textos con
    // rutas privadas o absolutas, ciclos y profundidad excesiva. Devuelve el motivo o null.
    function buscarPrivacidad(valor, path, pila, profundidad) {
      if (typeof valor === "string") {
        if (esTextoConRutaPrivada(valor)) return "ruta_privada_prohibida:" + (path.length > 0 ? path : "$");
        return null;
      }
      if (valor === null || typeof valor !== "object") return null;
      if (pila.has(valor)) return "entrada_ciclica:" + (path.length > 0 ? path : "$");
      if (profundidad > 64) return "entrada_profundidad_excesiva:" + (path.length > 0 ? path : "$");
      pila.add(valor);
      let motivo = null;
      if (Array.isArray(valor)) {
        for (let i = 0; i < valor.length && motivo === null; i++) {
          motivo = buscarPrivacidad(valor[i], path + "[" + String(i) + "]", pila, profundidad + 1);
        }
      } else {
        for (const clave of Object.keys(valor)) {
          const rutaHija = path.length > 0 ? path + "." + clave : clave;
          if (esClavePrivada(clave)) {
            motivo = "dato_personal_prohibido:" + rutaHija;
            break;
          }
          motivo = buscarPrivacidad(valor[clave], rutaHija, pila, profundidad + 1);
          if (motivo !== null) break;
        }
      }
      pila.delete(valor);
      return motivo;
    }

    function normalizarVehiculo(crudo) {
      if (!esObjeto(crudo)) return { ok: false, reason: "vehiculo_invalido" };
      const desconocida = claveDesconocida(crudo, VEHICULO_KEYS, "vehiculo");
      if (desconocida !== null) return { ok: false, reason: desconocida };
      for (const clave of VEHICULO_KEYS) {
        if (!tiene(crudo, clave)) return { ok: false, reason: "campo_obligatorio:vehiculo." + clave };
      }
      if (typeof crudo.id !== "string" || crudo.id.length > 64 || !RE_SLUG_VEHICULO.test(crudo.id)) return { ok: false, reason: "vehiculo_id_invalido" };
      if (!esCadenaNoVacia(crudo.label) || crudo.label.trim().length > MAX_TEXTO_CORTO) return { ok: false, reason: "vehiculo_label_invalido" };
      const etiqueta = crudo.label.trim();
      const texto = textoPresentacionProhibido(etiqueta, "vehiculo.label");
      if (texto !== null) return { ok: false, reason: texto };
      return { ok: true, value: { id: crudo.id, label: etiqueta } };
    }

    function normalizarFuentes(crudas, idsFuentes) {
      if (!Array.isArray(crudas)) return { ok: false, reason: "fuentes_invalidas" };
      if (crudas.length > MAX_FUENTES) return { ok: false, reason: "demasiadas_fuentes:" + String(crudas.length) };
      const fuentes = [];
      for (let i = 0; i < crudas.length; i++) {
        const cruda = crudas[i];
        const path = "fuentes[" + String(i) + "]";
        if (!esObjeto(cruda)) return { ok: false, reason: "fuente_invalida:" + path };
        const desconocida = claveDesconocida(cruda, FUENTE_KEYS, path);
        if (desconocida !== null) return { ok: false, reason: desconocida };
        for (const clave of FUENTE_KEYS) {
          if (!tiene(cruda, clave)) return { ok: false, reason: "campo_obligatorio:" + path + "." + clave };
        }
        if (typeof cruda.id !== "string" || !RE_ID_SEGURO.test(cruda.id)) return { ok: false, reason: "fuente_id_invalido:" + path };
        if (idsFuentes.has(cruda.id)) return { ok: false, reason: "id_duplicado:fuentes:" + cruda.id };
        if (!FUENTE_TIPOS.includes(cruda.tipo)) return { ok: false, reason: "fuente_tipo_invalido:" + cruda.id };
        if (cruda.uso !== "interno") return { ok: false, reason: "fuente_uso_invalido:" + cruda.id };
        for (const clave of ["titulo", "procedencia", "licencia", "localizacion"]) {
          if (!esCadenaNoVacia(cruda[clave]) || cruda[clave].trim().length > MAX_TEXTO_LARGO) return { ok: false, reason: "fuente_campo_invalido:" + cruda.id + "." + clave };
          const texto = textoPresentacionProhibido(cruda[clave], path + "." + clave);
          if (texto !== null) return { ok: false, reason: texto };
        }
        idsFuentes.add(cruda.id);
        fuentes.push({
          id: cruda.id,
          tipo: cruda.tipo,
          titulo: cruda.titulo.trim(),
          procedencia: cruda.procedencia.trim(),
          licencia: cruda.licencia.trim(),
          uso: "interno",
          localizacion: cruda.localizacion.trim(),
        });
      }
      return { ok: true, value: fuentes };
    }

    function normalizarMedidas(crudas, idsFuentes, zonasDeclaradas) {
      if (!Array.isArray(crudas)) return { ok: false, reason: "medidas_invalidas" };
      if (crudas.length > MAX_MEDIDAS) return { ok: false, reason: "demasiadas_medidas:" + String(crudas.length) };
      const medidas = [];
      const ids = new Set();
      for (let i = 0; i < crudas.length; i++) {
        const cruda = crudas[i];
        const path = "medidas[" + String(i) + "]";
        if (!esObjeto(cruda)) return { ok: false, reason: "medida_invalida:" + path };
        const desconocida = claveDesconocida(cruda, MEDIDA_KEYS, path);
        if (desconocida !== null) return { ok: false, reason: desconocida };
        for (const clave of MEDIDA_KEYS) {
          if (!tiene(cruda, clave)) return { ok: false, reason: "campo_obligatorio:" + path + "." + clave };
        }
        if (typeof cruda.id !== "string" || !RE_ID_SEGURO.test(cruda.id)) return { ok: false, reason: "medida_id_invalido:" + path };
        if (ids.has(cruda.id)) return { ok: false, reason: "id_duplicado:medidas:" + cruda.id };
        if (!esCadenaNoVacia(cruda.label) || cruda.label.trim().length > MAX_TEXTO_CORTO) return { ok: false, reason: "medida_label_invalido:" + cruda.id };
        if (typeof cruda.zona !== "string" || !zonasDeclaradas.includes(cruda.zona)) return { ok: false, reason: "zona_no_declarada:" + String(cruda.zona) };
        if (!esNumeroFinito(cruda.valor_mm) || cruda.valor_mm <= 0) return { ok: false, reason: "valor_mm_invalido:" + cruda.id };
        if (typeof cruda.fuente !== "string" || !idsFuentes.has(cruda.fuente)) return { ok: false, reason: "fuente_desconocida:" + cruda.id + ":" + String(cruda.fuente) };
        if (!esCadenaNoVacia(cruda.localizacion) || cruda.localizacion.trim().length > MAX_TEXTO_LARGO) return { ok: false, reason: "medida_localizacion_invalida:" + cruda.id };
        for (const [clave, valor] of [["label", cruda.label], ["localizacion", cruda.localizacion]]) {
          const texto = textoPresentacionProhibido(valor, path + "." + clave);
          if (texto !== null) return { ok: false, reason: texto };
        }
        ids.add(cruda.id);
        medidas.push({
          id: cruda.id,
          label: cruda.label.trim(),
          zona: cruda.zona,
          valor_mm: cruda.valor_mm,
          fuente: cruda.fuente,
          localizacion: cruda.localizacion.trim(),
        });
      }
      return { ok: true, value: medidas };
    }

    function normalizarEvidencia(cruda, path, fotosPorReferencia) {
      if (cruda === undefined || cruda === null) return { ok: true, value: { foto: null, preset: null, nota: null } };
      if (!esObjeto(cruda)) return { ok: false, reason: "evidencia_invalida:" + path };
      const desconocida = claveDesconocida(cruda, EVIDENCIA_KEYS, path);
      if (desconocida !== null) return { ok: false, reason: desconocida };
      let foto = null;
      if (tiene(cruda, "foto")) {
        if (!esCadenaNoVacia(cruda.foto)) return { ok: false, reason: "evidencia_foto_invalida:" + path };
        const fotoId = fotosPorReferencia.get(cruda.foto);
        if (fotoId === undefined) return { ok: false, reason: "evidencia_foto_desconocida:" + path + ":" + cruda.foto };
        foto = fotoId;
      }
      let preset = null;
      if (tiene(cruda, "preset")) {
        if (typeof cruda.preset !== "string" || !VEHICLE_TEMPLATE_PRESET_IDS.includes(cruda.preset)) return { ok: false, reason: "preset_desconocido:" + String(cruda.preset) };
        preset = cruda.preset;
      }
      let nota = null;
      if (tiene(cruda, "nota")) {
        if (!esCadenaNoVacia(cruda.nota) || cruda.nota.trim().length > MAX_TEXTO_LARGO) return { ok: false, reason: "evidencia_nota_invalida:" + path };
        const texto = textoPresentacionProhibido(cruda.nota, path + ".nota");
        if (texto !== null) return { ok: false, reason: texto };
        nota = cruda.nota.trim();
      }
      return { ok: true, value: { foto, preset, nota } };
    }

    function normalizarPiezas(crudas, zonasDeclaradas, fotosPorReferencia) {
      if (!Array.isArray(crudas)) return { ok: false, reason: "piezas_invalidas" };
      if (crudas.length > MAX_PIEZAS) return { ok: false, reason: "demasiadas_piezas:" + String(crudas.length) };
      const piezas = [];
      const ids = new Set();
      for (let i = 0; i < crudas.length; i++) {
        const cruda = crudas[i];
        const path = "piezas[" + String(i) + "]";
        if (!esObjeto(cruda)) return { ok: false, reason: "pieza_invalida:" + path };
        const desconocida = claveDesconocida(cruda, PIEZA_KEYS, path);
        if (desconocida !== null) return { ok: false, reason: desconocida };
        for (const clave of ["id", "label", "zona", "estado"]) {
          if (!tiene(cruda, clave)) return { ok: false, reason: "campo_obligatorio:" + path + "." + clave };
        }
        if (typeof cruda.id !== "string" || !RE_ID_SEGURO.test(cruda.id)) return { ok: false, reason: "pieza_id_invalido:" + path };
        if (ids.has(cruda.id)) return { ok: false, reason: "id_duplicado:piezas:" + cruda.id };
        if (!esCadenaNoVacia(cruda.label) || cruda.label.trim().length > MAX_TEXTO_CORTO) return { ok: false, reason: "pieza_label_invalido:" + cruda.id };
        const texto = textoPresentacionProhibido(cruda.label, path + ".label");
        if (texto !== null) return { ok: false, reason: texto };
        if (typeof cruda.zona !== "string" || !zonasDeclaradas.includes(cruda.zona)) return { ok: false, reason: "zona_no_declarada:" + String(cruda.zona) };
        if (!ESTADOS_PIEZA.includes(cruda.estado)) return { ok: false, reason: "estado_invalido:" + cruda.id + ":" + String(cruda.estado) };
        const evidencia = normalizarEvidencia(tiene(cruda, "evidencia") ? cruda.evidencia : undefined, path + ".evidencia", fotosPorReferencia);
        if (!evidencia.ok) return { ok: false, reason: evidencia.reason };
        ids.add(cruda.id);
        piezas.push({ id: cruda.id, label: cruda.label.trim(), zona: cruda.zona, estado: cruda.estado, evidencia: evidencia.value });
      }
      return { ok: true, value: piezas };
    }

    function clonarMaterial(material) {
      return {
        name: material.name,
        color: [material.color[0], material.color[1], material.color[2]],
        metallic: material.metallic,
        roughness: material.roughness,
        surface: material.surface,
      };
    }

    function clonarPreset(preset) {
      const copia = { id: preset.id, key: preset.key, label: preset.label, target: [preset.target[0], preset.target[1], preset.target[2]], yaw: preset.yaw, pitch: preset.pitch, distance: preset.distance };
      if (preset.zoom !== undefined) copia.zoom = preset.zoom;
      if (preset.shiftX !== undefined) copia.shiftX = preset.shiftX;
      if (preset.shiftY !== undefined) copia.shiftY = preset.shiftY;
      return copia;
    }

    function slugPieza(id) {
      const base = id.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
      return base.length > 0 ? base.slice(0, 40) : "pieza";
    }

    function contarEstados(piezas) {
      const totales = { presente: 0, ausente: 0, aproximada: 0 };
      for (const pieza of piezas) totales[pieza.estado] += 1;
      return totales;
    }

    function sumarTotales(zonas) {
      const totales = { presente: 0, ausente: 0, aproximada: 0 };
      for (const zona of zonas) {
        totales.presente += zona.totales.presente;
        totales.ausente += zona.totales.ausente;
        totales.aproximada += zona.totales.aproximada;
      }
      return totales;
    }

    function piezasDeZona(piezas, zonaId) {
      const salida = [];
      for (const pieza of piezas) {
        if (pieza.zona !== zonaId) continue;
        salida.push({ id: pieza.id, label: pieza.label, estado: pieza.estado, evidencia: { foto: pieza.evidencia.foto, preset: pieza.evidencia.preset, nota: pieza.evidencia.nota } });
      }
      return salida;
    }

    // Construye la propuesta de vehículo a partir de las entradas locales. Determinista y fail-closed.
    // entradas: { vehiculo: { id, label }, plantilla?, manifiesto, fuentes[], medidas[], piezas[] }.
    // opciones: {} (sin opciones; cualquier clave desconocida se rechaza).
    // Devuelve { ok: true, reason: null, propuesta, checklist, checklistMarkdown }
    //       o { ok: false, reason, propuesta: null, checklist: null, checklistMarkdown: null }.
    function construirPropuestaVehiculo(entradas, opciones = {}) {
      if (!esObjeto(entradas)) return fallo("entradas_no_objeto");
      if (!esObjeto(opciones)) return fallo("opciones_invalidas");
      const opcionDesconocida = claveDesconocida(opciones, [], "opciones");
      if (opcionDesconocida !== null) return fallo(opcionDesconocida);

      const privacidad = buscarPrivacidad(entradas, "", new Set(), 0);
      if (privacidad !== null) return fallo(privacidad);

      const desconocida = claveDesconocida(entradas, TOP_KEYS, "");
      if (desconocida !== null) return fallo(desconocida);
      for (const clave of TOP_KEYS) {
        if (clave === "plantilla") continue;
        if (!tiene(entradas, clave)) return fallo("campo_obligatorio:" + clave);
      }

      let plantillaId = VEHICLE_TEMPLATE_ID;
      if (tiene(entradas, "plantilla")) {
        if (typeof entradas.plantilla !== "string" || entradas.plantilla.length === 0 || entradas.plantilla.trim() !== entradas.plantilla) return fallo("plantilla_invalida");
        if (entradas.plantilla !== VEHICLE_TEMPLATE_ID) return fallo("plantilla_desconocida:" + entradas.plantilla);
        plantillaId = entradas.plantilla;
      }

      const vehiculoRes = normalizarVehiculo(entradas.vehiculo);
      if (!vehiculoRes.ok) return fallo(vehiculoRes.reason);
      const vehiculo = vehiculoRes.value;
      const zonasDeclaradas = VEHICLE_TEMPLATE_ZONE_IDS;

      // Manifiesto local de fotos: formato de F1 (normalizarManifiesto) + zonas declaradas por la plantilla.
      if (!esObjeto(entradas.manifiesto)) return fallo("manifiesto_no_objeto");
      const manifiestoRes = normalizarManifiesto(entradas.manifiesto);
      if (!manifiestoRes.ok) return fallo("manifiesto_invalido:" + manifiestoRes.reason);
      const manifiesto = manifiestoRes.manifiesto;
      if (manifiesto.fotos.length > MAX_FOTOS) return fallo("manifiesto_demasiado_grande:" + String(manifiesto.fotos.length));
      const zonasEsperadas = [];
      for (const zona of manifiesto.zonasEsperadas) {
        if (!zonasDeclaradas.includes(zona)) return fallo("zona_no_declarada:" + zona);
        if (!zonasEsperadas.includes(zona)) zonasEsperadas.push(zona);
      }
      const fotos = [];
      for (let i = 0; i < manifiesto.fotos.length; i++) {
        const foto = manifiesto.fotos[i];
        if (!zonasDeclaradas.includes(foto.zona)) return fallo("zona_no_declarada:" + foto.zona);
        for (const [clave, valor] of [["encuadre", foto.encuadre], ["descripcion", foto.descripcion], ["fecha", foto.fecha]]) {
          if (valor === null) continue;
          const texto = textoPresentacionProhibido(valor, "manifiesto.fotos[" + String(i) + "]." + clave);
          if (texto !== null) return fallo(texto);
        }
        fotos.push({
          id: foto.id,
          archivo: foto.archivo,
          zona: foto.zona,
          encuadre: foto.encuadre,
          descripcion: foto.descripcion,
          fecha: foto.fecha,
          referencia_escala: foto.referenciaEscala === true,
        });
      }
      const fotosPorReferencia = new Map();
      for (const foto of fotos) {
        if (!fotosPorReferencia.has(foto.id)) fotosPorReferencia.set(foto.id, foto.id);
        if (!fotosPorReferencia.has(foto.archivo)) fotosPorReferencia.set(foto.archivo, foto.id);
      }

      const idsFuentes = new Set();
      const fuentesRes = normalizarFuentes(entradas.fuentes, idsFuentes);
      if (!fuentesRes.ok) return fallo(fuentesRes.reason);
      const fuentes = fuentesRes.value;

      const medidasRes = normalizarMedidas(entradas.medidas, idsFuentes, zonasDeclaradas);
      if (!medidasRes.ok) return fallo(medidasRes.reason);
      const medidas = medidasRes.value;

      const piezasRes = normalizarPiezas(entradas.piezas, zonasDeclaradas, fotosPorReferencia);
      if (!piezasRes.ok) return fallo(piezasRes.reason);
      const piezasDeclaradas = piezasRes.value;

      // Proyección de piezas: sin builder específico en la plantilla neutral, la pieza se proyecta
      // con el builder genérico y se marca como aproximada (nunca se presenta como presente).
      const piezas = [];
      const piezasProyectadas = [];
      let piezasGenericas = 0;
      let piezasNoAusentes = 0;
      for (let i = 0; i < piezasDeclaradas.length; i++) {
        const declarada = piezasDeclaradas[i];
        let estado = declarada.estado;
        let builder = null;
        let generica = false;
        if (estado !== "ausente") {
          piezasNoAusentes += 1;
          const tieneEspecifico = Object.prototype.hasOwnProperty.call(VEHICLE_TEMPLATE.buildersFieles, declarada.id);
          if (tieneEspecifico) {
            builder = VEHICLE_TEMPLATE.buildersFieles[declarada.id];
          } else {
            builder = "plantillaPieza";
            generica = true;
            piezasGenericas += 1;
            if (estado === "presente") estado = "aproximada";
          }
        }
        let nota = declarada.evidencia.nota;
        if (generica) {
          const aviso =
            declarada.estado === "presente"
              ? "Estado declarado: presente; proyectada como aproximada (proyección genérica de plantilla, sin builder específico)."
              : "Proyección genérica de plantilla (geometría ilustrativa, sin builder específico).";
          nota = nota === null ? aviso : nota + " · " + aviso;
        }
        const efectiva = {
          id: declarada.id,
          label: declarada.label,
          zona: declarada.zona,
          estado,
          evidencia: { foto: declarada.evidencia.foto, preset: declarada.evidencia.preset, nota },
        };
        piezas.push(efectiva);
        piezasProyectadas.push({ indice: i, pieza: efectiva, builder });
      }

      // Escena propuesta sobre la plantilla neutral.
      const anchors = {};
      const contadorPorZona = new Map();
      const parts = [
        {
          id: "plantilla_base",
          label: "Silueta genérica del vehículo (ilustrativa)",
          zone: "carroceria",
          anchor: null,
          builder: "plantillaCarroceria",
          material: clonarMaterial(VEHICLE_TEMPLATE_MATERIALS.silueta),
        },
      ];
      for (const proyeccion of piezasProyectadas) {
        if (proyeccion.pieza.estado === "ausente") continue;
        const pieza = proyeccion.pieza;
        const numero = (contadorPorZona.get(pieza.zona) ?? 0) + 1;
        contadorPorZona.set(pieza.zona, numero);
        const anclaId = "slot_" + pieza.zona + "_" + String(numero);
        const posicion = anclaSlotPlantilla(pieza.zona, numero - 1);
        if (posicion === null) return fallo("ancla_invalida:" + anclaId);
        anchors[anclaId] = posicion;
        const materialZona = Object.prototype.hasOwnProperty.call(VEHICLE_TEMPLATE_MATERIALS, pieza.zona) ? VEHICLE_TEMPLATE_MATERIALS[pieza.zona] : VEHICLE_TEMPLATE_MATERIALS.silueta;
        parts.push({
          id: "pieza_" + String(proyeccion.indice + 1).padStart(2, "0") + "_" + slugPieza(pieza.id),
          label: pieza.estado === "aproximada" ? pieza.label + " (aproximada)" : pieza.label,
          zone: pieza.zona,
          anchor: anclaId,
          builder: proyeccion.builder,
          material: clonarMaterial(materialZona),
        });
      }

      const escena = {
        schema: SCENE_SCHEMA,
        vehicle: { id: vehiculo.id, label: vehiculo.label },
        license: VEHICLE_TEMPLATE_LICENSE,
        notice: VEHICLE_TEMPLATE_NOTICE,
        axes: SCENE_AXES,
        triangle_budget: VEHICLE_TEMPLATE_TRIANGLE_BUDGET,
        zones: VEHICLE_TEMPLATE_ZONES.map((zona) => ({ id: zona.id, label: zona.label })),
        anchors,
        parts,
        presets: VEHICLE_TEMPLATE_PRESETS.map(clonarPreset),
      };

      if (!escena.notice.includes(VEHICLE_PROPOSAL_LABEL)) return fallo("etiqueta_ausente");
      const buildersEscena = Object.keys(VEHICLE_TEMPLATE_BUILDERS);
      const check = validateSceneSpec(escena, { builders: buildersEscena, maxTriangleBudget: SCENE_TRIANGLE_BUDGET_MAX });
      if (!check.ok) return fallo("escena_invalida:" + check.reason);
      const construccion = construirEscena(escena, {}, { builders: VEHICLE_TEMPLATE_BUILDERS, maxTriangleBudget: VEHICLE_TEMPLATE_TRIANGLE_BUDGET });
      if (!construccion.ok) return fallo("escena_invalida:" + construccion.reason);

      // Checklist de fidelidad por zona (zonas de la plantilla, en orden) y cobertura de fotos.
      const zonas = [];
      for (const zonaPlantilla of VEHICLE_TEMPLATE_ZONES) {
        const piezasZona = piezasDeZona(piezas, zonaPlantilla.id);
        const fotosZona = [];
        for (const foto of fotos) {
          if (foto.zona === zonaPlantilla.id) fotosZona.push(foto.id);
        }
        zonas.push({
          zona: zonaPlantilla.id,
          label: zonaPlantilla.label,
          piezas: piezasZona,
          cobertura_fotos: { con_foto: fotosZona.length > 0, fotos: fotosZona },
          totales: contarEstados(piezasZona),
        });
      }
      const totales = sumarTotales(zonas);
      const cobertura = {
        zonas_con_foto: zonas.filter((zona) => zona.cobertura_fotos.con_foto).map((zona) => zona.zona),
        zonas_sin_foto: zonas.filter((zona) => !zona.cobertura_fotos.con_foto).map((zona) => zona.zona),
        total_fotos: fotos.length,
      };
      const fidelidad = { zonas, totales, cobertura_fotos: cobertura };

      const avisos = [];
      if (piezasGenericas > 0) {
        avisos.push("Proyección genérica ilustrativa en " + String(piezasGenericas) + " de " + String(piezasNoAusentes) + " piezas candidatas no ausentes (sin builder específico del vehículo).");
      }
      if (cobertura.zonas_sin_foto.length > 0) {
        avisos.push("Cobertura de fotos incompleta en: " + cobertura.zonas_sin_foto.join(", ") + " (la ausencia de fotos no bloquea la propuesta).");
      }
      if (fuentes.length === 0) avisos.push("Sin fuentes declaradas.");
      if (medidas.length === 0) avisos.push("Sin medidas declaradas.");
      avisos.push("Estado de revisión: propuesta; requiere revisión humana y QA antes de cualquier uso.");

      const revision = { estado: "propuesta", requiere_revision_humana: true, revisado_por: null, decision: null, avisos };

      const entradasNormalizadas = {
        vehiculo: { id: vehiculo.id, label: vehiculo.label },
        plantilla: { id: plantillaId, version: VEHICLE_TEMPLATE_VERSION },
        manifiesto: { fotos, zonas_esperadas: zonasEsperadas },
        fuentes,
        medidas,
        piezas: piezasDeclaradas,
      };
      const hashEntradas = hashCanonico(entradasNormalizadas);
      const hashEscena = hashCanonico(escena);
      const propuestaSinHashes = {
        schema: VEHICLE_PROPOSAL_SCHEMA,
        vehiculo: { id: vehiculo.id, label: vehiculo.label },
        etiqueta: VEHICLE_PROPOSAL_LABEL,
        revision,
        escena,
        plantilla: { id: plantillaId, version: VEHICLE_TEMPLATE_VERSION },
        fotos,
        fuentes,
        medidas,
        piezas,
        fidelidad,
      };
      const hashPropuesta = hashCanonico(propuestaSinHashes);
      const propuesta = {
        schema: propuestaSinHashes.schema,
        vehiculo: propuestaSinHashes.vehiculo,
        etiqueta: propuestaSinHashes.etiqueta,
        revision: propuestaSinHashes.revision,
        escena: propuestaSinHashes.escena,
        plantilla: propuestaSinHashes.plantilla,
        fotos: propuestaSinHashes.fotos,
        fuentes: propuestaSinHashes.fuentes,
        medidas: propuestaSinHashes.medidas,
        piezas: propuestaSinHashes.piezas,
        fidelidad: propuestaSinHashes.fidelidad,
        hashes: { entradas: hashEntradas, escena: hashEscena, propuesta: hashPropuesta },
      };

      const checklist = {
        schema: FIDELITY_CHECKLIST_SCHEMA,
        etiqueta: VEHICLE_PROPOSAL_LABEL,
        revision: { estado: revision.estado, requiere_revision_humana: revision.requiere_revision_humana, revisado_por: revision.revisado_por, decision: revision.decision },
        vehiculo: { id: vehiculo.id, label: vehiculo.label },
        zonas: fidelidad.zonas,
        totales: fidelidad.totales,
        cobertura_fotos: fidelidad.cobertura_fotos,
        hashes: { propuesta: hashPropuesta, escena: hashEscena },
      };
      const markdown = checklistMarkdown(propuesta);
      if (markdown === null) return fallo("checklist_invalido");
      return { ok: true, reason: null, propuesta, checklist, checklistMarkdown: markdown };
    }

    function celdaMarkdown(valor) {
      if (valor === null || valor === undefined || valor === "") return "—";
      return String(valor).replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
    }

    // Contenido de un tramo de código en línea: además de barras y saltos, escapa los backticks
    // para que un id o una zona no puedan cerrar el tramo ni inyectar Markdown.
    function codigoMarkdown(valor) {
      if (valor === null || valor === undefined || valor === "") return "—";
      return String(valor).replace(/`/g, "\\`").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
    }

    function evidenciaMarkdown(evidencia) {
      if (!esObjeto(evidencia)) return "—";
      const partes = [];
      if (evidencia.foto !== null && evidencia.foto !== undefined) partes.push("foto: " + String(evidencia.foto));
      if (evidencia.preset !== null && evidencia.preset !== undefined) partes.push("preset: " + String(evidencia.preset));
      if (evidencia.nota !== null && evidencia.nota !== undefined) partes.push(String(evidencia.nota));
      return partes.length === 0 ? "—" : partes.join(" · ");
    }

    // Checklist de fidelidad en Markdown (determinista, LF, con encabezado de etiqueta y aviso de
    // propuesta). Devuelve null si la propuesta no es válida.
    function checklistMarkdown(propuesta) {
      if (!esObjeto(propuesta) || propuesta.schema !== VEHICLE_PROPOSAL_SCHEMA) return null;
      if (propuesta.etiqueta !== VEHICLE_PROPOSAL_LABEL) return null;
      if (!esObjeto(propuesta.vehiculo) || !esObjeto(propuesta.revision) || !esObjeto(propuesta.plantilla) || !esObjeto(propuesta.fidelidad) || !esObjeto(propuesta.hashes)) return null;
      if (propuesta.revision.estado !== "propuesta") return null;
      const fidelidad = propuesta.fidelidad;
      if (!Array.isArray(fidelidad.zonas) || !esObjeto(fidelidad.totales) || !esObjeto(fidelidad.cobertura_fotos)) return null;
      const revision = propuesta.revision;
      const cobertura = fidelidad.cobertura_fotos;
      const lineas = [];
      lineas.push("# Checklist de fidelidad · " + celdaMarkdown(propuesta.vehiculo.label));
      lineas.push("");
      lineas.push("> Etiqueta: **" + VEHICLE_PROPOSAL_LABEL + "** · Estado de revisión: **" + celdaMarkdown(revision.estado) + "** (requiere revisión humana; revisado_por: " + celdaMarkdown(revision.revisado_por) + "; decisión: " + celdaMarkdown(revision.decision) + ").");
      lineas.push("");
      lineas.push("- Vehículo: `" + codigoMarkdown(propuesta.vehiculo.id) + "` — " + celdaMarkdown(propuesta.vehiculo.label));
      lineas.push("- Plantilla: `" + codigoMarkdown(propuesta.plantilla.id) + "` v" + celdaMarkdown(propuesta.plantilla.version));
      lineas.push("- Huella de la propuesta: `" + codigoMarkdown(propuesta.hashes.propuesta) + "`");
      lineas.push("- Huella de la escena: `" + codigoMarkdown(propuesta.hashes.escena) + "`");
      lineas.push("- Totales: presente " + String(fidelidad.totales.presente) + " · ausente " + String(fidelidad.totales.ausente) + " · aproximada " + String(fidelidad.totales.aproximada));
      const conFoto = Array.isArray(cobertura.zonas_con_foto) && cobertura.zonas_con_foto.length > 0 ? cobertura.zonas_con_foto.join(", ") : "ninguna";
      const sinFoto = Array.isArray(cobertura.zonas_sin_foto) && cobertura.zonas_sin_foto.length > 0 ? cobertura.zonas_sin_foto.join(", ") : "ninguna";
      lineas.push("- Cobertura de fotos: con foto: " + conFoto + " · sin foto: " + sinFoto + " (la ausencia de fotos no bloquea la propuesta).");
      const avisos = Array.isArray(revision.avisos) ? revision.avisos : [];
      lineas.push("- Avisos: " + (avisos.length > 0 ? avisos.map((aviso) => String(aviso)).join(" ") : "ninguno"));
      lineas.push("");
      lineas.push("Aviso: propuesta generada asistido; pendiente de revisión humana/QA. La geometría es ilustrativa, genérica de plantilla y sin escala; no es una verificación ni un dato del pack.");
      lineas.push("");
      for (const zona of fidelidad.zonas) {
        if (!esObjeto(zona) || !esObjeto(zona.cobertura_fotos) || !esObjeto(zona.totales) || !Array.isArray(zona.piezas)) return null;
        const fotosZona = Array.isArray(zona.cobertura_fotos.fotos) && zona.cobertura_fotos.fotos.length > 0 ? zona.cobertura_fotos.fotos.join(", ") : "—";
        const estadoFotos = zona.cobertura_fotos.con_foto ? "con foto (" + fotosZona + ")" : "sin foto (no bloquea)";
        lineas.push("## Zona: " + celdaMarkdown(zona.label) + " (`" + codigoMarkdown(zona.zona) + "`)");
        lineas.push("");
        lineas.push("Totales de la zona: presente " + String(zona.totales.presente) + " · ausente " + String(zona.totales.ausente) + " · aproximada " + String(zona.totales.aproximada) + " · fotos: " + estadoFotos + ".");
        lineas.push("");
        lineas.push("| Pieza | Id | Estado | Evidencia (foto · preset · nota) |");
        lineas.push("| --- | --- | --- | --- |");
        if (zona.piezas.length === 0) {
          lineas.push("| — | — | — | Sin piezas candidatas en esta zona. |");
        } else {
          for (const pieza of zona.piezas) {
            lineas.push("| " + celdaMarkdown(pieza.label) + " | " + celdaMarkdown(pieza.id) + " | " + celdaMarkdown(pieza.estado) + " | " + celdaMarkdown(evidenciaMarkdown(pieza.evidencia)) + " |");
          }
        }
        lineas.push("");
      }
      return lineas.join("\n").replace(/\n+$/, "") + "\n";
    }

    // Serialización canónica legible de la propuesta (JSON con 2 espacios y salto de línea final).
    // No incluye fotos ni binarios: solo los metadatos normalizados de la propuesta.
    function serializarPropuesta(propuesta) {
      if (!esObjeto(propuesta) || propuesta.schema !== VEHICLE_PROPOSAL_SCHEMA) return { ok: false, reason: "propuesta_invalida", json: null };
      if (propuesta.etiqueta !== VEHICLE_PROPOSAL_LABEL) return { ok: false, reason: "propuesta_invalida", json: null };
      if (!esObjeto(propuesta.revision) || propuesta.revision.estado !== "propuesta") return { ok: false, reason: "propuesta_invalida", json: null };
      try {
        const json = JSON.stringify(propuesta, null, 2) + "\n";
        return { ok: true, reason: null, json };
      } catch (error) {
        return { ok: false, reason: "propuesta_no_serializable", json: null };
      }
    }

    return { construirPropuestaVehiculo, checklistMarkdown, serializarPropuesta, VEHICLE_PROPOSAL_SCHEMA, FIDELITY_CHECKLIST_SCHEMA, ESTADOS_PIEZA, FUENTE_TIPOS };
  })();
  __gtv3d_modules["index.js"] = (function () {
    // packages/viewer-3d/src/index.js
    // API pública del visor 3D por zonas (prototipo de fase 1).
    // Los módulos de navegador (viewer.js, renderer-webgl.js) solo se usan en un navegador;
    // el resto es lógica pura y se puede importar desde Node (pruebas).
    // Nota para tools/build-bundle.ts: aquí no se usan re-exports (export … from).

    const { createViewer3D } = __gtv3d_modules["viewer.js"];
    const { createGt86Scene, SCENE_ID, INITIAL_ZONE_ID, ELEVATION, DIMENSIONS, REFERENCE_POINTS, AXLE_FRONT_X, AXLE_REAR_X } = __gtv3d_modules["gt86-model.js"];
    const { cameraForMarker, cameraForScene, cameraForSelection, clearMarker, createSelection, describeSelection, isPartVisible, markerById, markersOfZone, partById, partsOfZone, poseOffset, resolveGhostParts, resolvePose, resolveView, sceneBounds, selectMarker, selectView, selectZone, zoneBounds, zoneById } = __gtv3d_modules["scene.js"];
    const { isOccluded, pickPart } = __gtv3d_modules["picking.js"];
    const { buildSideSchematic, schematicToSvg } = __gtv3d_modules["schematic2d.js"];
    const { indexSceneNodes, isValidGlbPath, resolveModelBinding, resolveVisualBindings } = __gtv3d_modules["bindings.js"];
    const { layoutChips } = __gtv3d_modules["layout.js"];
    const { DEFAULT_PLACEMENT, HOOD_REGION, buildGlbModel, detachHood, parseGlb, pickGlbMesh, placeGlbModel } = __gtv3d_modules["glb.js"];
    const { BAY_CONSUMABLE_POSITIONS, BAY_GESTURES, BAY_GESTURE_MS, BAY_LICENSE, BAY_NOTICE, BAY_PART_POSITIONS, BAY_PICK_IDS, BAY_SCENE_BUILDERS, BAY_TOOL_KINDS, BAY_TOOL_PARTS, BAY_TRIANGLE_BUDGET, applyBayMotion, buildBay, buildHandTool, construirVanoConEscena, construirVanoConRespaldo, pickBay, resolveBayState } = __gtv3d_modules["bay.js"];
    const { GT86_BAY_SCENE } = __gtv3d_modules["scenes/gt86-bay.js"];
    const { FORBIDDEN_DOMAIN_KEYS, FORBIDDEN_DOMAIN_TERMS, SCENE_AXES, SCENE_PART_FLAGS, SCENE_SCHEMA, SCENE_TRIANGLE_BUDGET_MAX, buscarClaveDominio, canonicalJson, validateSceneSpec } = __gtv3d_modules["scene-spec.js"];
    const { construirEscena } = __gtv3d_modules["scene-builder.js"];
    const { COMPARISON_NOTE, errorEntrePuntos, evaluarComparacion, normalizarPunto } = __gtv3d_modules["compare-points.js"];
    const { COMPARISON_ENCAJES, COMPARISON_SCHEMA, PRESET_COMPARACION, buscarFotoManifiesto, coberturaPorZona, detectarJsonLocal, normalizarComparacion, normalizarManifiesto, registrarComparacion, resolverCamaraComparacion, serializarComparacion } = __gtv3d_modules["compare-session.js"];
    const { hashCanonico, sha256Hex, utf8Bytes } = __gtv3d_modules["canonical-hash.js"];
    const { VEHICLE_PROPOSAL_LABEL, VEHICLE_TEMPLATE, VEHICLE_TEMPLATE_BUILDERS, VEHICLE_TEMPLATE_ID, VEHICLE_TEMPLATE_LICENSE, VEHICLE_TEMPLATE_MATERIALS, VEHICLE_TEMPLATE_NOTICE, VEHICLE_TEMPLATE_PRESET_IDS, VEHICLE_TEMPLATE_PRESETS, VEHICLE_TEMPLATE_SLOTS, VEHICLE_TEMPLATE_TRIANGLE_BUDGET, VEHICLE_TEMPLATE_VERSION, VEHICLE_TEMPLATE_ZONE_IDS, VEHICLE_TEMPLATE_ZONES, anclaSlotPlantilla } = __gtv3d_modules["scenes/vehicle-template.js"];
    const { ESTADOS_PIEZA, FIDELITY_CHECKLIST_SCHEMA, FUENTE_TIPOS, VEHICLE_PROPOSAL_SCHEMA, checklistMarkdown, construirPropuestaVehiculo, serializarPropuesta } = __gtv3d_modules["vehicle-proposal.js"];
    const { DEFAULT_PERF, averageMs, pushSample, shouldDegrade } = __gtv3d_modules["perf.js"];
    const { DEFAULT_FOV_Y, DEG, cameraEye, cameraFit, cameraForBounds, cameraViewProj, createCamera } = __gtv3d_modules["math3d.js"];
    const { createWebglRenderer } = __gtv3d_modules["renderer-webgl.js"];
    const { DEFAULT_PAINT, PAINT_PRESETS, appearanceFor, materialKind } = __gtv3d_modules["materials.js"];
    const { HOTSPOT_STATES, applyHotspotStates, buildHotspots, hotspotById } = __gtv3d_modules["hotspots.js"];
    const { FAITHFUL_CAMERA_LIMITS, VIEW_PRESETS, presetById, presetCamera } = __gtv3d_modules["presets.js"];
    const { GAME_CAMERA_LIMITS, GAME_CAMERA_PRESETS, clearGameCamera, gameCameraLimitsFor, gamePresetById, gamePresetByKey, gamePresetCamera } = __gtv3d_modules["game-camera.js"];
    const { buildOccluder, hotspotOcclusion, occluderBlocks } = __gtv3d_modules["occluder.js"];
    const { WORKSHOP_LICENSE, WORKSHOP_LIFT_HEIGHT, WORKSHOP_NOTICE, WORKSHOP_SCENE_MODES, WORKSHOP_SILL_Y, buildWorkshopEnvironment, describeWorkshopState, resolveWorkshopState, toolKind } = __gtv3d_modules["workshop.js"];



    return { createViewer3D, createGt86Scene, SCENE_ID, INITIAL_ZONE_ID, ELEVATION, DIMENSIONS, REFERENCE_POINTS, AXLE_FRONT_X, AXLE_REAR_X, cameraForMarker, cameraForScene, cameraForSelection, clearMarker, createSelection, describeSelection, isPartVisible, markerById, markersOfZone, partById, partsOfZone, poseOffset, resolveGhostParts, resolvePose, resolveView, sceneBounds, selectMarker, selectView, selectZone, zoneBounds, zoneById, isOccluded, pickPart, buildSideSchematic, schematicToSvg, indexSceneNodes, isValidGlbPath, resolveModelBinding, resolveVisualBindings, layoutChips, DEFAULT_PERF, averageMs, pushSample, shouldDegrade, parseGlb, buildGlbModel, placeGlbModel, pickGlbMesh, detachHood, HOOD_REGION, BAY_CONSUMABLE_POSITIONS, BAY_LICENSE, BAY_NOTICE, BAY_PART_POSITIONS, BAY_PICK_IDS, BAY_SCENE_BUILDERS, BAY_TRIANGLE_BUDGET, BAY_TOOL_KINDS, BAY_TOOL_PARTS, BAY_GESTURES, BAY_GESTURE_MS, applyBayMotion, buildBay, buildHandTool, construirVanoConEscena, construirVanoConRespaldo, GT86_BAY_SCENE, FORBIDDEN_DOMAIN_KEYS, FORBIDDEN_DOMAIN_TERMS, SCENE_AXES, SCENE_PART_FLAGS, SCENE_SCHEMA, SCENE_TRIANGLE_BUDGET_MAX, buscarClaveDominio, canonicalJson, validateSceneSpec, construirEscena, COMPARISON_NOTE, errorEntrePuntos, evaluarComparacion, normalizarPunto, COMPARISON_ENCAJES, COMPARISON_SCHEMA, PRESET_COMPARACION, buscarFotoManifiesto, coberturaPorZona, detectarJsonLocal, normalizarComparacion, normalizarManifiesto, registrarComparacion, resolverCamaraComparacion, serializarComparacion, hashCanonico, sha256Hex, utf8Bytes, VEHICLE_PROPOSAL_SCHEMA, FIDELITY_CHECKLIST_SCHEMA, VEHICLE_PROPOSAL_LABEL, ESTADOS_PIEZA, FUENTE_TIPOS, construirPropuestaVehiculo, checklistMarkdown, serializarPropuesta, VEHICLE_TEMPLATE, VEHICLE_TEMPLATE_ID, VEHICLE_TEMPLATE_VERSION, VEHICLE_TEMPLATE_LICENSE, VEHICLE_TEMPLATE_NOTICE, VEHICLE_TEMPLATE_TRIANGLE_BUDGET, VEHICLE_TEMPLATE_ZONES, VEHICLE_TEMPLATE_ZONE_IDS, VEHICLE_TEMPLATE_SLOTS, VEHICLE_TEMPLATE_MATERIALS, VEHICLE_TEMPLATE_PRESETS, VEHICLE_TEMPLATE_PRESET_IDS, VEHICLE_TEMPLATE_BUILDERS, anclaSlotPlantilla, pickBay, resolveBayState, DEFAULT_PLACEMENT, cameraForBounds, DEFAULT_FOV_Y, DEG, cameraEye, cameraFit, cameraViewProj, createCamera, createWebglRenderer, DEFAULT_PAINT, PAINT_PRESETS, appearanceFor, materialKind, HOTSPOT_STATES, applyHotspotStates, buildHotspots, hotspotById, FAITHFUL_CAMERA_LIMITS, VIEW_PRESETS, presetById, presetCamera, GAME_CAMERA_PRESETS, GAME_CAMERA_LIMITS, gamePresetById, gamePresetByKey, gamePresetCamera, gameCameraLimitsFor, clearGameCamera, buildOccluder, occluderBlocks, hotspotOcclusion, WORKSHOP_LICENSE, WORKSHOP_LIFT_HEIGHT, WORKSHOP_NOTICE, WORKSHOP_SCENE_MODES, WORKSHOP_SILL_Y, buildWorkshopEnvironment, describeWorkshopState, resolveWorkshopState, toolKind };
  })();
  global.GTViewer3D = __gtv3d_modules["index.js"];
})(typeof window !== "undefined" ? window : globalThis);
