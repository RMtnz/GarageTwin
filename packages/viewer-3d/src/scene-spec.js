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

export const SCENE_SCHEMA = "garagetwin/scene-presentation@0.1";
export const SCENE_AXES = "x-front,y-up,z-right";
export const SCENE_TRIANGLE_BUDGET_MAX = 180000;
export const SCENE_PART_FLAGS = Object.freeze(["hide_below_ground", "no_lift"]);
export const FORBIDDEN_DOMAIN_KEYS = Object.freeze([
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
export const FORBIDDEN_DOMAIN_TERMS = Object.freeze([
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
export function validateSceneSpec(spec, options = {}) {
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
export function canonicalJson(value) {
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
export function buscarClaveDominio(value) {
  return scanKeys(value, "", new Set());
}
