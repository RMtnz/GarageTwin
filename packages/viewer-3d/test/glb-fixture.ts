// packages/viewer-3d/test/glb-fixture.ts
// Constructor de GLB sintéticos para las pruebas del cargador (sin ficheros externos).
// No es un test: lo importan glb.test.ts y external-model.test.ts.

export type GlbJson = Record<string, unknown>;

export function buildGlb(json: GlbJson, bin: Uint8Array | null): Uint8Array {
  const jsonBytes = new TextEncoder().encode(JSON.stringify(json));
  const jsonPad = (4 - (jsonBytes.length % 4)) % 4;
  const binPad = bin === null ? 0 : (4 - (bin.length % 4)) % 4;
  const jsonLength = jsonBytes.length + jsonPad;
  const binLength = bin === null ? 0 : bin.length + binPad;
  const total = 12 + 8 + jsonLength + (bin === null ? 0 : 8 + binLength);
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, total, true);
  view.setUint32(12, jsonLength, true);
  view.setUint32(16, 0x4e4f534a, true);
  out.set(jsonBytes, 20);
  for (let i = 0; i < jsonPad; i++) out[20 + jsonBytes.length + i] = 0x20;
  if (bin !== null) {
    const offset = 20 + jsonLength;
    view.setUint32(offset, binLength, true);
    view.setUint32(offset + 4, 0x004e4942, true);
    out.set(bin, offset + 8);
  }
  return out;
}

export function floats(values: number[]): Uint8Array {
  const out = new Uint8Array(values.length * 4);
  const view = new DataView(out.buffer);
  values.forEach((value, i) => view.setFloat32(i * 4, value, true));
  return out;
}

export function uint16(values: number[]): Uint8Array {
  const out = new Uint8Array(values.length * 2);
  const view = new DataView(out.buffer);
  values.forEach((value, i) => view.setUint16(i * 2, value, true));
  return out;
}

export function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

// Un GLB mínimo: una malla de dos triángulos (un cuadrado en el plano XY, z = 0), con normales,
// índices de 16 bits, un material opaco y un nodo con traslación.
export function simpleGlb(options: { translation?: number[]; mode?: number; withNormals?: boolean } = {}): Uint8Array {
  const positions = floats([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]);
  const normals = floats([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]);
  const indices = uint16([0, 1, 2, 0, 2, 3]);
  const withNormals = options.withNormals !== false;
  const parts = withNormals ? [positions, normals, indices] : [positions, indices];
  const bin = concat(parts);
  const attributes: Record<string, number> = { POSITION: 0 };
  if (withNormals) attributes.NORMAL = 1;
  const json: GlbJson = {
    asset: { version: "2.0", generator: "prueba" },
    buffers: [{ byteLength: bin.length }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: positions.length },
      ...(withNormals ? [{ buffer: 0, byteOffset: positions.length, byteLength: normals.length }] : []),
      { buffer: 0, byteOffset: positions.length + (withNormals ? normals.length : 0), byteLength: indices.length },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 4, type: "VEC3", min: [0, 0, 0], max: [1, 1, 0] },
      ...(withNormals ? [{ bufferView: 1, componentType: 5126, count: 4, type: "VEC3" }] : []),
      { bufferView: withNormals ? 2 : 1, componentType: 5123, count: 6, type: "SCALAR" },
    ],
    materials: [{ name: "pintura", pbrMetallicRoughness: { baseColorFactor: [0.2, 0.4, 0.6, 1] } }],
    meshes: [{ name: "malla", primitives: [{ attributes, indices: withNormals ? 2 : 1, material: 0, ...(options.mode === undefined ? {} : { mode: options.mode }) }] }],
    nodes: [{ name: "pieza", mesh: 0, ...(options.translation === undefined ? {} : { translation: options.translation }) }],
    scenes: [{ nodes: [0] }],
    scene: 0,
  };
  return buildGlb(json, bin);
}
