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

import { DEFAULT_FOV_Y, DEG, createCamera } from "./math3d.js";
import { applyGameShift, gamePresetCamera } from "./game-camera.js";
import { buscarClaveDominio } from "./scene-spec.js";
import { evaluarComparacion } from "./compare-points.js";

export const COMPARISON_SCHEMA = "garagetwin/local-comparison@0.1";
export const COMPARISON_ENCAJES = Object.freeze(["encaje", "recorte"]);
export const PRESET_COMPARACION = "comparacion";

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
export function normalizarManifiesto(entrada) {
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
export function buscarFotoManifiesto(manifiesto, referencia) {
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
export function coberturaPorZona(manifiesto, opciones = {}) {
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
export function normalizarComparacion(entrada, opciones = {}) {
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
export function detectarJsonLocal(entrada, opciones = {}) {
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
export function registrarComparacion(comparacion, registro, opciones = {}) {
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
export function serializarComparacion(entrada, opciones = {}) {
  const res = normalizarComparacion(entrada, opciones);
  if (!res.ok) return { ok: false, reason: res.reason, json: null };
  return { ok: true, reason: null, json: JSON.stringify(res.comparacion, null, 2) + "\n" };
}

// Cámara orbital del encuadre para el render: preset de la especificación GT86 o cámara propia
// ("comparacion"). Opciones: { presets, bounds }. Devuelve la cámara en radianes (formato del visor)
// o { ok: false, reason }. Puro: los límites de órbita no se aplican aquí (encuadre reproducible).
export function resolverCamaraComparacion(encuadre, opciones = {}) {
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
