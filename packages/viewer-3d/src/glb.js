// packages/viewer-3d/src/glb.js
// Cargador propio de GLB/glTF 2.0 binario (sin dependencias ni red): cabecera, chunks JSON y BIN,
// nodos con jerarquía y transformación, mallas con primitivas TRIANGLES, normales e índices.
// Lógica pura: no toca DOM ni WebGL, así que se prueba desde Node (test/glb.test.ts).
// No contiene reglas de dominio: solo convierte bytes en geometría que el visor dibuja.
// Límites de esta fase: sin animaciones, sin skins, sin texturas, sin accesores dispersos, sin
// buffers externos y sin primitivas que no sean TRIANGLES (se avisa y se omiten).

import { mat4FromTrs, mat4Identity, mat4Multiply, normalize3, rayAabb, rayTriangle } from "./math3d.js";

export const GLB_MAGIC = 0x46546c67; // "glTF"
export const GLB_VERSION = 2;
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
export function parseGlb(input) {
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
export function buildGlbModel(glb, options = {}) {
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
export const DEFAULT_PLACEMENT = Object.freeze({ length: 4.24, centerX: 0, centerZ: 0, groundY: 0, reverse: false });

// Transforma el modelo al sistema del visor (X hacia delante, Y arriba, Z hacia la derecha),
// a partir de un modelo glTF con Y arriba y el largo en Z. Muta el modelo y lo devuelve.
// El eje del largo y qué extremo es el frente son una suposición de presentación documentada.
export function placeGlbModel(model, placement = {}) {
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

export const HOOD_REGION = Object.freeze({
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
export function detachHood(model, options = {}) {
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
export function pickGlbMesh(model, ray) {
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
