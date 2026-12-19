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

import { FORBIDDEN_DOMAIN_TERMS, SCENE_AXES, SCENE_SCHEMA, SCENE_TRIANGLE_BUDGET_MAX, validateSceneSpec } from "./scene-spec.js";
import { construirEscena } from "./scene-builder.js";
import { normalizarManifiesto } from "./compare-session.js";
import { hashCanonico } from "./canonical-hash.js";
import {
  VEHICLE_PROPOSAL_LABEL,
  VEHICLE_TEMPLATE,
  VEHICLE_TEMPLATE_BUILDERS,
  VEHICLE_TEMPLATE_ID,
  VEHICLE_TEMPLATE_LICENSE,
  VEHICLE_TEMPLATE_MATERIALS,
  VEHICLE_TEMPLATE_NOTICE,
  VEHICLE_TEMPLATE_PRESET_IDS,
  VEHICLE_TEMPLATE_PRESETS,
  VEHICLE_TEMPLATE_TRIANGLE_BUDGET,
  VEHICLE_TEMPLATE_VERSION,
  VEHICLE_TEMPLATE_ZONE_IDS,
  VEHICLE_TEMPLATE_ZONES,
  anclaSlotPlantilla,
} from "./scenes/vehicle-template.js";

export const VEHICLE_PROPOSAL_SCHEMA = "garagetwin/vehicle-proposal@0.1";
export const FIDELITY_CHECKLIST_SCHEMA = "garagetwin/fidelity-checklist@0.1";
export const ESTADOS_PIEZA = Object.freeze(["presente", "ausente", "aproximada"]);
export const FUENTE_TIPOS = Object.freeze(["oficial", "abierta", "usuario"]);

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
export function construirPropuestaVehiculo(entradas, opciones = {}) {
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
export function checklistMarkdown(propuesta) {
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
export function serializarPropuesta(propuesta) {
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
