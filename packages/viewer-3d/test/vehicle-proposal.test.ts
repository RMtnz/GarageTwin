// packages/viewer-3d/test/vehicle-proposal.test.ts
// Pruebas de F2/GT-153: asistente «Generar vehículo» (propuesta + checklist), plantilla
// multi-vehículo neutral, tool local de generación (servidor, página y exportación) y frontera.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { request as httpRequest } from "node:http";
import { createHash } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { runInNewContext } from "node:vm";
import {
  construirPropuestaVehiculo,
  serializarPropuesta,
  checklistMarkdown,
  VEHICLE_PROPOSAL_SCHEMA,
  FIDELITY_CHECKLIST_SCHEMA,
  ESTADOS_PIEZA,
  FUENTE_TIPOS,
} from "../src/vehicle-proposal.js";
import { sha256Hex, hashCanonico, utf8Bytes } from "../src/canonical-hash.js";
import {
  VEHICLE_TEMPLATE,
  VEHICLE_TEMPLATE_BUILDERS,
  VEHICLE_TEMPLATE_ID,
  VEHICLE_TEMPLATE_VERSION,
  VEHICLE_TEMPLATE_TRIANGLE_BUDGET,
  VEHICLE_TEMPLATE_ZONES,
  VEHICLE_TEMPLATE_ZONE_IDS,
  VEHICLE_TEMPLATE_PRESETS,
  VEHICLE_PROPOSAL_LABEL,
  anclaSlotPlantilla,
} from "../src/scenes/vehicle-template.js";
import {
  FORBIDDEN_DOMAIN_KEYS,
  FORBIDDEN_DOMAIN_TERMS,
  SCENE_SCHEMA,
  SCENE_TRIANGLE_BUDGET_MAX,
  buscarClaveDominio,
  canonicalJson,
  validateSceneSpec,
} from "../src/scene-spec.js";
import { construirEscena } from "../src/scene-builder.js";
import { GT86_BAY_SCENE } from "../src/scenes/gt86-bay.js";
import { BUNDLE_PATH } from "../tools/build-bundle.ts";
import {
  GENERATE_SECURITY_HEADERS,
  GENERATE_PAGE_DIR,
  generateRedirectLocation,
  isAllowedGenerateHostHeader,
  isAllowedGenerateOriginHeader,
  isAllowedGenerateSecFetchSiteHeader,
  resolveGeneratePath,
} from "../tools/generate.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURES = join(ROOT, "test", "fixtures");
const ENTRADAS: any = JSON.parse(readFileSync(join(FIXTURES, "propuesta-entradas-synthetic.json"), "utf8"));
const GT86_SCENE_HASH_BASE = "b8cf30f6552ddc926891f414ca89d6006dffb56c7dcbbc509a0409edb3bb9b14";

function clonar<T>(valor: T): T {
  return JSON.parse(JSON.stringify(valor));
}

function rechaza(entradas: any, prefijo: string, opciones?: any): string {
  const res: any = opciones === undefined ? construirPropuestaVehiculo(entradas) : construirPropuestaVehiculo(entradas, opciones);
  assert.equal(res.ok, false, "debe rechazar: " + prefijo);
  assert.equal(res.propuesta, null);
  assert.equal(res.checklist, null);
  assert.equal(res.checklistMarkdown, null);
  assert.ok(String(res.reason).startsWith(prefijo), "motivo " + String(res.reason) + " debe empezar por " + prefijo);
  return res.reason;
}

function propuestaValida(): any {
  const res: any = construirPropuestaVehiculo(ENTRADAS);
  assert.equal(res.ok, true, res.reason ?? "");
  return res;
}

// ---------------------------------------------------------------- huellas canónicas

test("hash canónico: SHA-256 puro coincide con node:crypto y es determinista", () => {
  const nodeHash = (texto: string): string => createHash("sha256").update(texto, "utf8").digest("hex");
  for (const texto of ["", "abc", "ñ—áé", "x".repeat(55), "x".repeat(56), "x".repeat(64), "x".repeat(1000), "emoji 🚗 y salto\n"]) {
    assert.equal(sha256Hex(texto), nodeHash(texto), "SHA-256 de longitud " + String(texto.length));
  }
  assert.equal(sha256Hex(""), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  assert.equal(sha256Hex("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.equal(sha256Hex(utf8Bytes("hola")), nodeHash("hola"));
  assert.equal(sha256Hex([104, 111, 108, 97]), nodeHash("hola"));
  assert.equal(hashCanonico({ b: 1, a: 2 }), hashCanonico({ a: 2, b: 1 }));
  assert.equal(hashCanonico({ a: 2, b: 1 }), nodeHash(canonicalJson({ b: 1, a: 2 })));
  assert.throws(() => sha256Hex(Number.NaN as any), /se esperaba/);
  assert.throws(() => sha256Hex([256]), /byte fuera de rango/);
  assert.throws(() => hashCanonico({ a: Number.POSITIVE_INFINITY }), TypeError);
  assert.equal(/^[0-9a-f]{64}$/.test(hashCanonico(ENTRADAS)), true);
});

// ---------------------------------------------------------------- esquema, etiqueta y determinismo

test("propuesta sintética: esquema, etiqueta exacta, revisión propuesta y escena válida", () => {
  const res = propuestaValida();
  const propuesta = res.propuesta;
  assert.equal(propuesta.schema, "garagetwin/vehicle-proposal@0.1");
  assert.equal(VEHICLE_PROPOSAL_SCHEMA, "garagetwin/vehicle-proposal@0.1");
  assert.equal(FIDELITY_CHECKLIST_SCHEMA, "garagetwin/fidelity-checklist@0.1");
  assert.equal(propuesta.etiqueta, "generado asistido — ilustrativo");
  assert.equal(VEHICLE_PROPOSAL_LABEL, "generado asistido — ilustrativo");
  assert.equal(propuesta.revision.estado, "propuesta");
  assert.equal(propuesta.revision.requiere_revision_humana, true);
  assert.equal(propuesta.revision.revisado_por, null);
  assert.equal(propuesta.revision.decision, null);
  assert.equal(Array.isArray(propuesta.revision.avisos), true);
  assert.equal(propuesta.revision.avisos.length >= 1, true);
  assert.equal(propuesta.revision.avisos.some((a: string) => /revisión humana/.test(a)), true);
  assert.deepEqual(propuesta.plantilla, { id: "plantilla-vehiculo-generica", version: "0.1" });
  assert.equal(propuesta.plantilla.id, VEHICLE_TEMPLATE_ID);
  assert.equal(propuesta.plantilla.version, VEHICLE_TEMPLATE_VERSION);
  assert.deepEqual(propuesta.vehiculo, ENTRADAS.vehiculo);

  const escena = propuesta.escena;
  assert.equal(escena.schema, SCENE_SCHEMA);
  assert.equal(escena.axes, "x-front,y-up,z-right");
  assert.equal(escena.notice.includes("generado asistido — ilustrativo"), true);
  assert.equal(escena.notice.startsWith(VEHICLE_PROPOSAL_LABEL), true);
  assert.equal(/ilustrativ/i.test(escena.notice), true);
  assert.equal(/ilustrativ/i.test(escena.license), true);
  assert.equal(buscarClaveDominio(escena), null);
  assert.equal(/verificad[oa]s?|\bfiel(es)?\b/i.test(JSON.stringify(escena)), false);
  const builders = Object.keys(VEHICLE_TEMPLATE_BUILDERS);
  assert.deepEqual(validateSceneSpec(escena, { builders, maxTriangleBudget: SCENE_TRIANGLE_BUDGET_MAX }), { ok: true, reason: null });
  const construccion: any = construirEscena(escena, {}, { builders: VEHICLE_TEMPLATE_BUILDERS, maxTriangleBudget: VEHICLE_TEMPLATE_TRIANGLE_BUDGET });
  assert.equal(construccion.ok, true, construccion.reason ?? "");
  assert.equal(construccion.parts.length, escena.parts.length);
  assert.equal(escena.triangle_budget <= SCENE_TRIANGLE_BUDGET_MAX, true);
  assert.equal(escena.parts.every((p: any) => builders.includes(p.builder)), true);
  assert.equal(escena.parts[0].builder, "plantillaCarroceria");
  assert.equal(escena.presets.length, VEHICLE_TEMPLATE_PRESETS.length);
  assert.equal(escena.zones.length, VEHICLE_TEMPLATE_ZONES.length);
});

test("propuesta: determinismo entre ejecuciones y huellas canónicas reproducibles", () => {
  const a = propuestaValida();
  const b = propuestaValida();
  assert.deepEqual(a.propuesta, b.propuesta);
  assert.deepEqual(a.checklist, b.checklist);
  assert.equal(a.checklistMarkdown, b.checklistMarkdown);
  const propuesta = a.propuesta;
  assert.deepEqual(Object.keys(propuesta.hashes).sort(), ["entradas", "escena", "propuesta"]);
  for (const valor of Object.values(propuesta.hashes)) assert.match(String(valor), /^[0-9a-f]{64}$/);
  assert.equal(propuesta.hashes.escena, hashCanonico(propuesta.escena));
  const sinHashes: any = clonar(propuesta);
  delete sinHashes.hashes;
  assert.equal(propuesta.hashes.propuesta, hashCanonico(sinHashes));
  assert.equal(propuesta.hashes.propuesta, createHash("sha256").update(canonicalJson(sinHashes), "utf8").digest("hex"));
  assert.notEqual(propuesta.hashes.entradas, propuesta.hashes.propuesta);
  // Mismo resultado en un proceso distinto (sin estado compartido ni aleatoriedad).
  const url = pathToFileURL(join(ROOT, "src", "vehicle-proposal.js")).href;
  const fixturePath = join(FIXTURES, "propuesta-entradas-synthetic.json");
  const script = "import(" + JSON.stringify(url) + ").then(async (m) => { const fs = await import(\"node:fs\"); const fx = JSON.parse(fs.readFileSync(" + JSON.stringify(fixturePath) + ", \"utf8\")); const r = m.construirPropuestaVehiculo(fx); process.stdout.write(r.ok ? r.propuesta.hashes.propuesta : \"FAIL:\" + r.reason); })";
  const hijo = spawnSync(process.execPath, ["--input-type=module", "-e", script], { cwd: ROOT, encoding: "utf8", timeout: 20000 });
  assert.equal(hijo.status, 0, hijo.stderr);
  assert.equal(hijo.stdout.trim(), propuesta.hashes.propuesta);
  // Serialización estable y reversible.
  const serializada = serializarPropuesta(propuesta);
  assert.equal(serializada.ok, true);
  assert.equal(serializada.json.endsWith("\n"), true);
  assert.deepEqual(JSON.parse(serializada.json), propuesta);
  assert.equal(serializarPropuesta(propuesta).json, serializada.json);
  assert.equal(serializada.json, JSON.stringify(propuesta, null, 2) + "\n");
});

// ---------------------------------------------------------------- fail-closed

test("fail-closed: entradas ausentes, opciones, plantilla y vehículo", () => {
  assert.equal(rechaza(null, "entradas_no_objeto"), "entradas_no_objeto");
  rechaza([], "entradas_no_objeto");
  rechaza("texto", "entradas_no_objeto");
  for (const clave of ["manifiesto", "fuentes", "medidas", "piezas", "vehiculo"]) {
    const e = clonar(ENTRADAS);
    delete e[clave];
    assert.equal(rechaza(e, "campo_obligatorio:" + clave), "campo_obligatorio:" + clave);
  }
  const extra = clonar(ENTRADAS);
  extra.otro = 1;
  rechaza(extra, "campo_desconocido:otro");
  rechaza(clonar(ENTRADAS), "campo_desconocido:opciones.malo", { malo: true });
  rechaza(clonar(ENTRADAS), "opciones_invalidas", null);
  const plantillaMala = clonar(ENTRADAS);
  plantillaMala.plantilla = "plantilla-desconocida";
  rechaza(plantillaMala, "plantilla_desconocida:plantilla-desconocida");
  const plantillaNumero = clonar(ENTRADAS);
  plantillaNumero.plantilla = 7;
  rechaza(plantillaNumero, "plantilla_invalida");
  const sinPlantilla = clonar(ENTRADAS);
  delete sinPlantilla.plantilla;
  assert.equal((construirPropuestaVehiculo(sinPlantilla) as any).ok, true);

  for (const idMalo of ["Mayusculas", "con espacio", "-empieza-guion", "", "a".repeat(65)]) {
    const e = clonar(ENTRADAS);
    e.vehiculo.id = idMalo;
    rechaza(e, "vehiculo_id_invalido");
  }
  for (const labelMalas of ["", "   ", "x".repeat(121)]) {
    const e = clonar(ENTRADAS);
    e.vehiculo.label = labelMalas;
    rechaza(e, "vehiculo_label_invalido");
  }
  const vehiculoExtra = clonar(ENTRADAS);
  vehiculoExtra.vehiculo.extra = "x";
  rechaza(vehiculoExtra, "campo_desconocido:vehiculo.extra");
  const vehiculoNoObjeto = clonar(ENTRADAS);
  vehiculoNoObjeto.vehiculo = "x";
  rechaza(vehiculoNoObjeto, "vehiculo_invalido");
});

test("fail-closed: manifiesto, zonas declaradas y dominios en el manifiesto", () => {
  const noObjeto = clonar(ENTRADAS);
  noObjeto.manifiesto = [];
  rechaza(noObjeto, "manifiesto_no_objeto");
  const sinFotos = clonar(ENTRADAS);
  delete sinFotos.manifiesto.fotos;
  rechaza(sinFotos, "manifiesto_invalido:");
  for (const mutacion of [
    (e: any) => { e.manifiesto.fotos[0].zona = "frontal"; },
    (e: any) => { e.manifiesto.zonas_esperadas = ["frontales"]; },
    (e: any) => { e.piezas[0].zona = "motor"; },
    (e: any) => { e.medidas[0].zona = "interior"; },
  ]) {
    const e = clonar(ENTRADAS);
    mutacion(e);
    rechaza(e, "zona_no_declarada:");
  }
  const archivoRuta = clonar(ENTRADAS);
  archivoRuta.manifiesto.fotos[0].archivo = "sub/carpeta.png";
  rechaza(archivoRuta, "manifiesto_invalido:");
  const dominio = clonar(ENTRADAS);
  dominio.manifiesto.fotos[0].torque = 10;
  rechaza(dominio, "manifiesto_invalido:clave_dominio_prohibida:");
});

test("fail-closed: fuentes, medidas, piezas y evidencia", () => {
  const casos: Array<{ mutar: (e: any) => void; prefijo: string }> = [
    { mutar: (e) => { e.fuentes = {}; }, prefijo: "fuentes_invalidas" },
    { mutar: (e) => { delete e.fuentes[0].titulo; }, prefijo: "campo_obligatorio:fuentes[0].titulo" },
    { mutar: (e) => { e.fuentes[1].id = e.fuentes[0].id; }, prefijo: "id_duplicado:fuentes:" },
    { mutar: (e) => { e.fuentes[0].tipo = "rara"; }, prefijo: "fuente_tipo_invalido:" },
    { mutar: (e) => { e.fuentes[0].uso = "publico"; }, prefijo: "fuente_uso_invalido:" },
    { mutar: (e) => { e.fuentes[0].id = "con espacio"; }, prefijo: "fuente_id_invalido:" },
    { mutar: (e) => { e.fuentes[0].extra = 1; }, prefijo: "campo_desconocido:fuentes[0].extra" },
    { mutar: (e) => { e.fuentes[0].licencia = ""; }, prefijo: "fuente_campo_invalido:" },
    { mutar: (e) => { e.medidas = "x"; }, prefijo: "medidas_invalidas" },
    { mutar: (e) => { e.medidas[0].valor_mm = 0; }, prefijo: "valor_mm_invalido:" },
    { mutar: (e) => { e.medidas[0].valor_mm = -5; }, prefijo: "valor_mm_invalido:" },
    { mutar: (e) => { e.medidas[0].valor_mm = Number.NaN; }, prefijo: "valor_mm_invalido:" },
    { mutar: (e) => { e.medidas[0].valor_mm = Number.POSITIVE_INFINITY; }, prefijo: "valor_mm_invalido:" },
    { mutar: (e) => { e.medidas[0].valor_mm = "100"; }, prefijo: "valor_mm_invalido:" },
    { mutar: (e) => { e.medidas[0].fuente = "no-existe"; }, prefijo: "fuente_desconocida:" },
    { mutar: (e) => { e.medidas[1].id = e.medidas[0].id; }, prefijo: "id_duplicado:medidas:" },
    { mutar: (e) => { delete e.medidas[0].localizacion; }, prefijo: "campo_obligatorio:medidas[0].localizacion" },
    { mutar: (e) => { e.medidas[0].extra = 1; }, prefijo: "campo_desconocido:medidas[0].extra" },
    { mutar: (e) => { e.piezas = {}; }, prefijo: "piezas_invalidas" },
    { mutar: (e) => { delete e.piezas[0].estado; }, prefijo: "campo_obligatorio:piezas[0].estado" },
    { mutar: (e) => { e.piezas[0].estado = "rota"; }, prefijo: "estado_invalido:" },
    { mutar: (e) => { e.piezas[1].id = e.piezas[0].id; }, prefijo: "id_duplicado:piezas:" },
    { mutar: (e) => { e.piezas[0].evidencia.foto = "no-existe"; }, prefijo: "evidencia_foto_desconocida:" },
    { mutar: (e) => { e.piezas[0].evidencia.preset = "no-existe"; }, prefijo: "preset_desconocido:" },
    { mutar: (e) => { e.piezas[0].evidencia.nota = "   "; }, prefijo: "evidencia_nota_invalida:" },
    { mutar: (e) => { e.piezas[0].evidencia.extra = 1; }, prefijo: "campo_desconocido:piezas[0].evidencia.extra" },
    { mutar: (e) => { e.piezas[0].evidencia = "texto"; }, prefijo: "evidencia_invalida:" },
    { mutar: (e) => { e.piezas[0].extra = 1; }, prefijo: "campo_desconocido:piezas[0].extra" },
    { mutar: (e) => { e.piezas[0].label = ""; }, prefijo: "pieza_label_invalido:" },
    { mutar: (e) => { e.piezas[0].id = "mal id"; }, prefijo: "pieza_id_invalido:" },
  ];
  for (const caso of casos) {
    const e = clonar(ENTRADAS);
    caso.mutar(e);
    rechaza(e, caso.prefijo);
  }
  // La foto de evidencia puede referenciarse por su archivo y se normaliza a su id canónico.
  const porArchivo = clonar(ENTRADAS);
  porArchivo.piezas[0].evidencia.foto = "sintetica-vano-01.png";
  const res: any = construirPropuestaVehiculo(porArchivo);
  assert.equal(res.ok, true);
  assert.equal(res.propuesta.piezas[0].evidencia.foto, "sintetica-vano-01");
});

test("privacidad: claves de datos personales y rutas privadas se rechazan en cualquier nivel", () => {
  const claves = ["vin", "matricula", "plate", "direccion", "telefono", "email", "nombre_propietario", "exif", "gps"];
  for (const clave of claves) {
    const e1 = clonar(ENTRADAS);
    e1[clave] = "dato";
    rechaza(e1, "dato_personal_prohibido:" + clave);
    const e2 = clonar(ENTRADAS);
    e2.manifiesto[clave] = "dato";
    rechaza(e2, "dato_personal_prohibido:manifiesto." + clave);
    const e3 = clonar(ENTRADAS);
    e3.piezas[0][clave] = "dato";
    rechaza(e3, "dato_personal_prohibido:piezas[0]." + clave);
    const e4 = clonar(ENTRADAS);
    e4.fuentes[0][clave] = "dato";
    rechaza(e4, "dato_personal_prohibido:fuentes[0]." + clave);
  }
  const mayus = clonar(ENTRADAS);
  mayus.manifiesto.VIN = "dato";
  rechaza(mayus, "dato_personal_prohibido:manifiesto.VIN");
  const anidado = clonar(ENTRADAS);
  anidado.piezas[0].evidencia.telefono = "123";
  rechaza(anidado, "dato_personal_prohibido:piezas[0].evidencia.telefono");
  const gpsAnidado = clonar(ENTRADAS);
  gpsAnidado.manifiesto.fotos[0].gpsLatitud = 1;
  rechaza(gpsAnidado, "dato_personal_prohibido:manifiesto.fotos[0].gpsLatitud");

  const rutaWindows = ["C:", "Users", "alguien", "Documents", "x", "foto.png"].join("\\");
  const rutaUnix = ["", "home", "alguien", "foto.png"].join("/");
  const rutaUnc = ["", "", "servidor", "recurso", "foto.png"].join("\\");
  const rutaPrivadaRelativa = ["carpeta", "priva" + "do", "GT86", "foto.png"].join("/");
  const rutaCarpetaFotos = ["fotos" + "-" + "vano", "foto.png"].join("/");
  const rutas = [rutaWindows, rutaUnix, rutaUnc, rutaPrivadaRelativa, rutaCarpetaFotos, "C:/Users/alguien/foto.png", "a/b/c"];
  for (const ruta of rutas) {
    const e1 = clonar(ENTRADAS);
    e1.manifiesto.fotos[0].descripcion = "referencia " + ruta;
    rechaza(e1, "ruta_privada_prohibida:manifiesto.fotos[0].descripcion");
    const e2 = clonar(ENTRADAS);
    e2.piezas[0].evidencia.nota = "ver en " + ruta;
    rechaza(e2, "ruta_privada_prohibida:piezas[0].evidencia.nota");
    const e3 = clonar(ENTRADAS);
    e3.fuentes[0].procedencia = ruta;
    rechaza(e3, "ruta_privada_prohibida:fuentes[0].procedencia");
  }
  // P3-01: segmentos de ruta relativa ./ y ../ con un solo separador también se rechazan.
  const rutasPunto = ["../foto.png", "./foto.png", "ver en ../foto.png", "ver en ./foto.png", "../", "./"];
  for (const ruta of rutasPunto) {
    const e1 = clonar(ENTRADAS);
    e1.medidas[0].localizacion = ruta;
    rechaza(e1, "ruta_privada_prohibida:medidas[0].localizacion");
    const e2 = clonar(ENTRADAS);
    e2.manifiesto.fotos[0].descripcion = "referencia " + ruta;
    rechaza(e2, "ruta_privada_prohibida:manifiesto.fotos[0].descripcion");
    const e3 = clonar(ENTRADAS);
    e3.piezas[0].evidencia.nota = "ver en " + ruta;
    rechaza(e3, "ruta_privada_prohibida:piezas[0].evidencia.nota");
  }
  // Textos normales con una sola barra (o puntos suspensivos/fechas) no se confunden con rutas.
  const normal = clonar(ENTRADAS);
  normal.piezas[0].evidencia.nota = "Lado izq./der. y proporción 1/2 del fixture sintético.";
  assert.equal((construirPropuestaVehiculo(normal) as any).ok, true);
  const normal2 = clonar(ENTRADAS);
  normal2.medidas[0].localizacion = "Manual, cap. 2/3; pág. 4/5 y aprox. 3/4 (sin ruta).";
  normal2.piezas[0].evidencia.nota = "Detalle 1/2; escala aprox. y lado izq./der.";
  assert.equal((construirPropuestaVehiculo(normal2) as any).ok, true);
  // La salida no contiene claves ni rutas privadas.
  const res = propuestaValida();
  const json = serializarPropuesta(res.propuesta).json as string;
  const texto = json + res.checklistMarkdown;
  assert.equal(/"vin"\s*:|"matricula"|"telefono"|"email"|"exif"|"gps"/i.test(json), false);
  assert.equal(/[A-Za-z]:[\\/]|\/Users\/|\/home\/|fotos-vano|(?:^|[\\/])privado(?:[\\/]|$)/im.test(texto), false);
  assert.equal(texto.includes("\\"), false);
});

test("dominio: vocabulario prohibido en textos, claves desconocidas y listas de F1 intactas", () => {
  const casos: Array<{ mutar: (e: any) => void; prefijo: string }> = [
    { mutar: (e) => { e.piezas[0].label = "Tapa con par de apriete de 40 N·m"; }, prefijo: "termino_dominio_prohibido:piezas[0].label" },
    { mutar: (e) => { e.piezas[0].label = "Pieza verificada en banco"; }, prefijo: "etiqueta_prohibida:piezas[0].label" },
    { mutar: (e) => { e.piezas[0].label = "Cubierta fiel al original"; }, prefijo: "etiqueta_prohibida:piezas[0].label" },
    { mutar: (e) => { e.vehiculo.label = "Vehículo verificado"; }, prefijo: "etiqueta_prohibida:vehiculo.label" },
    { mutar: (e) => { e.fuentes[0].titulo = "Secuencia de mantenimiento"; }, prefijo: "termino_dominio_prohibido:fuentes[0].titulo" },
    { mutar: (e) => { e.medidas[0].label = "Medición del vano"; }, prefijo: "termino_dominio_prohibido:medidas[0].label" },
    { mutar: (e) => { e.piezas[0].evidencia.nota = "Capacidad de la bandeja"; }, prefijo: "termino_dominio_prohibido:piezas[0].evidencia.nota" },
    { mutar: (e) => { e.manifiesto.fotos[0].descripcion = "Tolerancia de encuadre"; }, prefijo: "termino_dominio_prohibido:manifiesto.fotos[0].descripcion" },
    { mutar: (e) => { e.piezas[0].torque = 10; }, prefijo: "campo_desconocido:piezas[0].torque" },
    { mutar: (e) => { e.fuentes[0].capacidad = 4; }, prefijo: "campo_desconocido:fuentes[0].capacidad" },
  ];
  for (const caso of casos) {
    const e = clonar(ENTRADAS);
    caso.mutar(e);
    rechaza(e, caso.prefijo);
  }
  // P3-04: fórmulas de aprobación/revisión por QA también se rechazan como auto-atribución.
  const atribuciones: Array<{ mutar: (e: any) => void; prefijo: string }> = [
    { mutar: (e) => { e.piezas[0].label = "Pieza aprobada para montaje"; }, prefijo: "etiqueta_prohibida:piezas[0].label" },
    { mutar: (e) => { e.piezas[0].label = "Conjunto validado en banco"; }, prefijo: "etiqueta_prohibida:piezas[0].label" },
    { mutar: (e) => { e.piezas[0].label = "Cubierta revisada por QA"; }, prefijo: "etiqueta_prohibida:piezas[0].label" },
    { mutar: (e) => { e.fuentes[0].titulo = "Ficha aprobada por el taller"; }, prefijo: "etiqueta_prohibida:fuentes[0].titulo" },
    { mutar: (e) => { e.piezas[0].evidencia.nota = "Revisado por el verificador"; }, prefijo: "etiqueta_prohibida:piezas[0].evidencia.nota" },
    { mutar: (e) => { e.piezas[0].evidencia.nota = "QA aprobó la pieza"; }, prefijo: "etiqueta_prohibida:piezas[0].evidencia.nota" },
    { mutar: (e) => { e.medidas[0].label = "Plano validado"; }, prefijo: "etiqueta_prohibida:medidas[0].label" },
  ];
  for (const caso of atribuciones) {
    const e = clonar(ENTRADAS);
    caso.mutar(e);
    rechaza(e, caso.prefijo);
  }
  // Textos legítimos sin auto-atribución no se rechazan.
  const legitimos = [
    "Pendiente de aprobación y validación humanas.",
    "Revisado por el propietario; falta revisión de QA.",
    "Sin validar; control de calidad pendiente.",
    "Aprobación pendiente del taller.",
    "Nota: calidad de imagen mejorable.",
  ];
  for (const texto of legitimos) {
    const e = clonar(ENTRADAS);
    e.piezas[0].evidencia.nota = texto;
    const r: any = construirPropuestaVehiculo(e);
    assert.equal(r.ok, true, "texto legítimo rechazado: " + texto + " -> " + String(r.reason));
  }
  // Las listas de F1/GT-160 no se debilitan (GT-161: el vocabulario de F2 no colisiona).
  assert.equal(FORBIDDEN_DOMAIN_KEYS.length, 27);
  assert.equal(FORBIDDEN_DOMAIN_TERMS.length, 17);
  const res = propuestaValida();
  assert.equal(validateSceneSpec(res.propuesta.escena, { builders: Object.keys(VEHICLE_TEMPLATE_BUILDERS), maxTriangleBudget: 180000 }).ok, true);
});

// ---------------------------------------------------------------- checklist

test("checklist por zona: piezas, estados, evidencia, totales y cobertura sin bloquear", () => {
  const res = propuestaValida();
  const p = res.propuesta;
  assert.equal(p.fidelidad.zonas.length, 4);
  assert.deepEqual(p.fidelidad.zonas.map((z: any) => z.zona), ["carroceria", "vano", "bajos", "ruedas"]);
  assert.deepEqual(p.fidelidad.totales, { presente: 0, ausente: 1, aproximada: 3 });
  const porZona: Record<string, any> = {};
  for (const z of p.fidelidad.zonas) porZona[z.zona] = z;
  assert.deepEqual(porZona.carroceria.cobertura_fotos, { con_foto: false, fotos: [] });
  assert.deepEqual(porZona.vano.cobertura_fotos, { con_foto: true, fotos: ["sintetica-vano-01", "sintetica-vano-02"] });
  assert.deepEqual(porZona.bajos.cobertura_fotos, { con_foto: true, fotos: ["sintetica-bajos-01"] });
  assert.deepEqual(porZona.ruedas.cobertura_fotos, { con_foto: false, fotos: [] });
  assert.deepEqual(porZona.carroceria.totales, { presente: 0, ausente: 1, aproximada: 0 });
  assert.deepEqual(porZona.vano.totales, { presente: 0, ausente: 0, aproximada: 1 });
  assert.deepEqual(porZona.bajos.totales, { presente: 0, ausente: 0, aproximada: 1 });
  assert.deepEqual(porZona.ruedas.totales, { presente: 0, ausente: 0, aproximada: 1 });
  assert.deepEqual(p.fidelidad.cobertura_fotos, { zonas_con_foto: ["vano", "bajos"], zonas_sin_foto: ["carroceria", "ruedas"], total_fotos: 3 });

  const tapa = porZona.vano.piezas[0];
  assert.equal(tapa.id, "p-tapa-sintetica");
  assert.equal(tapa.estado, "aproximada", "presente sin builder específico se marca aproximada");
  assert.equal(tapa.evidencia.foto, "sintetica-vano-01");
  assert.equal(tapa.evidencia.preset, "plantilla_general");
  assert.match(tapa.evidencia.nota, /Visible en el fixture sintético A\./);
  assert.match(tapa.evidencia.nota, /Estado declarado: presente; proyectada como aproximada/);
  const carenado = porZona.carroceria.piezas[0];
  assert.equal(carenado.estado, "ausente");
  assert.equal(carenado.evidencia.foto, "sintetica-vano-02");
  assert.equal(/proyectada|proyección/i.test(carenado.evidencia.nota), false);
  const rueda = porZona.ruedas.piezas[0];
  assert.equal(rueda.estado, "aproximada");
  assert.equal(rueda.evidencia.foto, null);
  assert.equal(rueda.evidencia.preset, "plantilla_perfil");
  assert.match(rueda.evidencia.nota, /proyección genérica de plantilla/);

  // Piezas efectivas y escena: la pieza ausente no se proyecta; las demás ocupan ranuras.
  assert.deepEqual(p.piezas.map((x: any) => x.id + "=" + x.estado), [
    "p-tapa-sintetica=aproximada",
    "p-bandeja-sintetica=aproximada",
    "p-carenado-sintetico=ausente",
    "p-rueda-sintetica=aproximada",
  ]);
  assert.deepEqual(p.escena.parts.map((x: any) => x.id), [
    "plantilla_base",
    "pieza_01_p_tapa_sintetica",
    "pieza_02_p_bandeja_sintetica",
    "pieza_04_p_rueda_sintetica",
  ]);
  assert.deepEqual(Object.keys(p.escena.anchors).sort(), ["slot_bajos_1", "slot_ruedas_1", "slot_vano_1"]);
  assert.equal(p.escena.parts[1].label, "Tapa sintética de llenado (aproximada)");
  assert.equal(p.escena.parts[1].anchor, "slot_vano_1");
  assert.equal(p.escena.parts[1].zone, "vano");
  assert.equal(JSON.stringify(p.escena).includes("Carenado sintético lateral"), false);

  // Checklist objeto coherente con la propuesta.
  assert.equal(res.checklist.schema, FIDELITY_CHECKLIST_SCHEMA);
  assert.equal(res.checklist.etiqueta, "generado asistido — ilustrativo");
  assert.deepEqual(res.checklist.vehiculo, p.vehiculo);
  assert.deepEqual(res.checklist.zonas, p.fidelidad.zonas);
  assert.deepEqual(res.checklist.totales, p.fidelidad.totales);
  assert.deepEqual(res.checklist.cobertura_fotos, p.fidelidad.cobertura_fotos);
  assert.deepEqual(res.checklist.revision, { estado: "propuesta", requiere_revision_humana: true, revisado_por: null, decision: null });
  assert.deepEqual(res.checklist.hashes, { propuesta: p.hashes.propuesta, escena: p.hashes.escena });

  // Avisos deterministas: cobertura incompleta (no bloquea), proyección genérica y revisión.
  const avisos = p.revision.avisos.join(" ");
  assert.match(avisos, /Cobertura de fotos incompleta en: carroceria, ruedas/);
  assert.match(avisos, /la ausencia de fotos no bloquea la propuesta/);
  assert.match(avisos, /Proyección genérica ilustrativa en 3 de 3 piezas candidatas/);
  assert.match(avisos, /requiere revisión humana y QA/);
});

test("checklist Markdown: encabezado, zonas, evidencia, totales y escapes deterministas", () => {
  const res = propuestaValida();
  const md: string = res.checklistMarkdown;
  assert.equal(md.endsWith("\n"), true);
  assert.equal(md.includes("\r"), false);
  assert.equal(md.startsWith("# Checklist de fidelidad · "), true);
  assert.match(md, /> Etiqueta: \*\*generado asistido — ilustrativo\*\* · Estado de revisión: \*\*propuesta\*\* \(requiere revisión humana; revisado_por: —; decisión: —\)\./);
  assert.match(md, /Aviso: propuesta generada asistido; pendiente de revisión humana\/QA/);
  assert.equal((md.match(/^## Zona: /gm) ?? []).length, 4);
  assert.equal((md.match(/^\| Pieza \| Id \| Estado \| Evidencia \(foto · preset · nota\) \|$/gm) ?? []).length, 4);
  assert.match(md, /\| Tapa sintética de llenado \| p-tapa-sintetica \| aproximada \| foto: sintetica-vano-01 · preset: plantilla_general · Visible en el fixture sintético A\. · Estado declarado: presente; proyectada como aproximada/);
  assert.match(md, /\| Carenado sintético lateral \| p-carenado-sintetico \| ausente \| foto: sintetica-vano-02/);
  assert.match(md, /fotos: con foto \(sintetica-vano-01, sintetica-vano-02\)/);
  assert.match(md, /sin foto \(no bloquea\)/);
  assert.match(md, /Totales: presente 0 · ausente 1 · aproximada 3/);
  assert.ok(md.includes("- Huella de la propuesta: `" + res.propuesta.hashes.propuesta + "`"));
  assert.equal(md, checklistMarkdown(res.propuesta));
  assert.equal(checklistMarkdown(null), null);
  assert.equal(checklistMarkdown({ schema: "otra" }), null);
  assert.equal(serializarPropuesta(null).ok, false);
  assert.equal(serializarPropuesta({}).reason, "propuesta_invalida");
  assert.equal(serializarPropuesta(res.propuesta).ok, true);

  // P3-02: revalidación fail-closed de etiqueta y estado, y escape de backticks.
  const alteradaEtiqueta = clonar(res.propuesta);
  alteradaEtiqueta.etiqueta = "verificado";
  assert.equal(checklistMarkdown(alteradaEtiqueta), null);
  assert.equal(serializarPropuesta(alteradaEtiqueta).ok, false);
  assert.equal(serializarPropuesta(alteradaEtiqueta).json, null);
  const alteradaEstado = clonar(res.propuesta);
  alteradaEstado.revision.estado = "aprobada";
  assert.equal(checklistMarkdown(alteradaEstado), null);
  assert.equal(serializarPropuesta(alteradaEstado).ok, false);
  const alteradaRevision = clonar(res.propuesta);
  alteradaRevision.revision = "propuesta";
  assert.equal(checklistMarkdown(alteradaRevision), null);
  assert.equal(serializarPropuesta(alteradaRevision).ok, false);
  const conBackticks = clonar(res.propuesta);
  conBackticks.vehiculo.id = "veh`culo";
  conBackticks.fidelidad.zonas[0].zona = "zona`rara";
  const mdBackticks = checklistMarkdown(conBackticks);
  assert.ok(mdBackticks !== null);
  assert.ok(mdBackticks.includes("- Vehículo: `veh\\`culo`"));
  assert.ok(mdBackticks.includes("(`zona\\`rara`)"));
  assert.equal(mdBackticks.includes("`zona`rara`"), false);

  // Escapes de barras y saltos de línea en celdas.
  const raro = clonar(ENTRADAS);
  raro.piezas[0].label = "Tubo | lateral\ncon nota";
  const resRaro: any = construirPropuestaVehiculo(raro);
  assert.equal(resRaro.ok, true, resRaro.reason ?? "");
  assert.match(resRaro.checklistMarkdown, /\| Tubo \\\| lateral con nota \| p-tapa-sintetica \|/);
  assert.equal(resRaro.checklistMarkdown.includes("lateral\ncon nota"), false);
});

test("entradas mínimas: listas vacías, escena con silueta base y avisos sin bloquear", () => {
  const e = clonar(ENTRADAS);
  e.manifiesto = { fotos: [] };
  e.fuentes = [];
  e.medidas = [];
  e.piezas = [];
  const res: any = construirPropuestaVehiculo(e);
  assert.equal(res.ok, true, res.reason ?? "");
  assert.deepEqual(res.propuesta.fidelidad.totales, { presente: 0, ausente: 0, aproximada: 0 });
  assert.equal(res.propuesta.fidelidad.cobertura_fotos.total_fotos, 0);
  assert.deepEqual(res.propuesta.fidelidad.cobertura_fotos.zonas_sin_foto, ["carroceria", "vano", "bajos", "ruedas"]);
  assert.deepEqual(res.propuesta.escena.parts.map((x: any) => x.id), ["plantilla_base"]);
  assert.deepEqual(res.propuesta.escena.anchors, {});
  const avisos = res.propuesta.revision.avisos.join(" ");
  assert.match(avisos, /Sin fuentes declaradas\./);
  assert.match(avisos, /Sin medidas declaradas\./);
  assert.match(avisos, /Cobertura de fotos incompleta en: carroceria, vano, bajos, ruedas/);
  assert.match(res.checklistMarkdown, /Sin piezas candidatas en esta zona\./);
  // Con fotos en todas las zonas, el aviso de cobertura desaparece (sin bloquear antes).
  const completo = clonar(ENTRADAS);
  completo.manifiesto.fotos.push({ id: "sintetica-carroceria-01", archivo: "sintetica-carroceria-01.png", zona: "carroceria" });
  completo.manifiesto.fotos.push({ id: "sintetica-ruedas-01", archivo: "sintetica-ruedas-01.png", zona: "ruedas" });
  const resCompleto: any = construirPropuestaVehiculo(completo);
  assert.equal(resCompleto.ok, true);
  assert.deepEqual(resCompleto.propuesta.fidelidad.cobertura_fotos.zonas_sin_foto, []);
  assert.equal(/Cobertura de fotos incompleta/.test(resCompleto.propuesta.revision.avisos.join(" ")), false);
});

// ---------------------------------------------------------------- plantilla multi-vehículo

test("plantilla multi-vehículo neutral: sin datos GT86/BRZ, builders registrados y presupuesto", () => {
  const fuentes = ["scenes/vehicle-template.js", "vehicle-proposal.js", "canonical-hash.js"].map((f) => readFileSync(join(ROOT, "src", f), "utf8"));
  const marcas = /toyota|gt86|zn6|subaru|brz|zc6|fa20|rm2098/i;
  for (const codigo of fuentes) assert.equal(marcas.test(codigo), false, "la plantilla y la propuesta no deben nombrar GT86/BRZ");
  assert.equal(marcas.test(readFileSync(join(FIXTURES, "propuesta-entradas-synthetic.json"), "utf8")), false);
  assert.deepEqual(VEHICLE_TEMPLATE_ZONE_IDS.slice(), ["carroceria", "vano", "bajos", "ruedas"]);
  assert.equal(Object.keys(VEHICLE_TEMPLATE).length >= 10, true);
  assert.equal(VEHICLE_TEMPLATE.id, "plantilla-vehiculo-generica");
  assert.equal(VEHICLE_TEMPLATE.version, "0.1");
  assert.equal(VEHICLE_TEMPLATE_TRIANGLE_BUDGET, 60000);
  assert.equal(VEHICLE_TEMPLATE_TRIANGLE_BUDGET <= SCENE_TRIANGLE_BUDGET_MAX, true);
  assert.deepEqual(Object.keys(VEHICLE_TEMPLATE_BUILDERS).sort(), ["plantillaCarroceria", "plantillaPieza"]);
  assert.deepEqual(Object.keys(VEHICLE_TEMPLATE.buildersFieles), []);
  for (const preset of VEHICLE_TEMPLATE_PRESETS) {
    assert.equal(typeof preset.id, "string");
    assert.equal(typeof preset.label, "string");
    assert.equal(preset.label.includes("fiel") || preset.label.includes("verificad"), false);
  }
  // Anclas genéricas deterministas y redondeadas.
  assert.deepEqual(anclaSlotPlantilla("vano", 0), [0.35, 1.55, -0.6]);
  assert.deepEqual(anclaSlotPlantilla("vano", 1), [0.35, 1.55, 0]);
  assert.deepEqual(anclaSlotPlantilla("vano", 2), [0.75, 1.55, -0.6]);
  assert.deepEqual(anclaSlotPlantilla("vano", 0), anclaSlotPlantilla("vano", 0));
  assert.equal(anclaSlotPlantilla("zona-inexistente", 0), null);
  assert.equal(anclaSlotPlantilla("vano", -1), null);
  assert.equal(anclaSlotPlantilla("vano", 1.5), null);

  // Vehículo sintético distinto de GT86/BRZ: escena válida con presupuesto y geometría genérica.
  const otro = clonar(ENTRADAS);
  otro.vehiculo = { id: "otro-vehiculo-sintetico", label: "Otro vehículo sintético (sin relación con modelos reales)" };
  const resOtro: any = construirPropuestaVehiculo(otro);
  assert.equal(resOtro.ok, true, resOtro.reason ?? "");
  const escena = resOtro.propuesta.escena;
  assert.equal(escena.vehicle.id, "otro-vehiculo-sintetico");
  assert.equal(marcas.test(JSON.stringify(escena)), false);
  assert.deepEqual(validateSceneSpec(escena, { builders: Object.keys(VEHICLE_TEMPLATE_BUILDERS), maxTriangleBudget: SCENE_TRIANGLE_BUDGET_MAX }), { ok: true, reason: null });
  const construida: any = construirEscena(escena, {}, { builders: VEHICLE_TEMPLATE_BUILDERS, maxTriangleBudget: VEHICLE_TEMPLATE_TRIANGLE_BUDGET });
  assert.equal(construida.ok, true, construida.reason ?? "");
  const triangulos = construida.parts.reduce((suma: number, parte: any) => suma + parte.geometry.triangleCount, 0);
  assert.ok(triangulos > 0 && triangulos <= VEHICLE_TEMPLATE_TRIANGLE_BUDGET, "triángulos " + String(triangulos));
  assert.equal(construida.parts[0].geometry.triangleCount, 24);
  assert.equal(construida.parts[1].geometry.triangleCount, 12);
  assert.notEqual(resOtro.propuesta.hashes.propuesta, propuestaValida().propuesta.hashes.propuesta);
  // Regresión: la especificación GT86 viva no cambia (hash canónico de línea base).
  assert.equal(hashCanonico(GT86_BAY_SCENE), GT86_SCENE_HASH_BASE);
  assert.equal(GT86_BAY_SCENE.vehicle.id, "toyota-gt86-zn6");
});

// ---------------------------------------------------------------- bundle

test("bundle: expone la API de F2, evalúa el fixture sintético y no incluye el fixture", () => {
  const source = readFileSync(BUNDLE_PATH, "utf8");
  assert.equal(/sintetica-vano-01|sintetica-bajos-01|p-tapa-sintetica|vehiculo-sintetico-a/i.test(source), false);
  const sandbox: Record<string, unknown> = {};
  runInNewContext(source, sandbox);
  const api = sandbox["GTViewer3D"] as any;
  assert.equal(api.VEHICLE_PROPOSAL_SCHEMA, "garagetwin/vehicle-proposal@0.1");
  assert.equal(api.FIDELITY_CHECKLIST_SCHEMA, "garagetwin/fidelity-checklist@0.1");
  assert.equal(api.VEHICLE_PROPOSAL_LABEL, "generado asistido — ilustrativo");
  assert.deepEqual(Array.from(api.ESTADOS_PIEZA), ["presente", "ausente", "aproximada"]);
  assert.deepEqual(Array.from(api.FUENTE_TIPOS), ["oficial", "abierta", "usuario"]);
  assert.equal(api.VEHICLE_TEMPLATE.id, "plantilla-vehiculo-generica");
  assert.deepEqual(Array.from(api.VEHICLE_TEMPLATE_ZONE_IDS), ["carroceria", "vano", "bajos", "ruedas"]);
  for (const fn of ["construirPropuestaVehiculo", "checklistMarkdown", "serializarPropuesta", "sha256Hex", "hashCanonico", "anclaSlotPlantilla"]) {
    assert.equal(typeof api[fn], "function", "falta en el bundle: " + fn);
  }
  assert.equal(api.sha256Hex("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  const res = api.construirPropuestaVehiculo(ENTRADAS);
  assert.equal(res.ok, true, res.reason ?? "");
  const directa = propuestaValida();
  assert.equal(res.propuesta.hashes.propuesta, directa.propuesta.hashes.propuesta);
  assert.equal(res.propuesta.hashes.escena, directa.propuesta.hashes.escena);
  assert.equal(res.propuesta.etiqueta, "generado asistido — ilustrativo");
  assert.equal(res.checklistMarkdown, directa.checklistMarkdown);
  assert.equal(api.serializarPropuesta(res.propuesta).ok, true);
  const rechazo = api.construirPropuestaVehiculo({});
  assert.equal(rechazo.ok, false);
  assert.equal(rechazo.reason, "campo_obligatorio:vehiculo");
});

// ---------------------------------------------------------------- página y servidor

test("página de generación: solo recursos locales, sin red/almacenamiento/innerHTML, ids coherentes", () => {
  const pageDir = join(ROOT, "tools", "generate-page");
  const html = readFileSync(join(pageDir, "index.html"), "utf8");
  const js = readFileSync(join(pageDir, "generate.js"), "utf8");
  const css = readFileSync(join(pageDir, "generate.css"), "utf8");
  const svg = readFileSync(join(pageDir, "favicon.svg"), "utf8");
  const scripts = Array.from(html.matchAll(/<script\s+src="([^"]+)"/g)).map((m) => m[1]);
  assert.deepEqual(scripts, ["/demo/viewer-3d.bundle.js", "/generate/generate.js"]);
  assert.equal(/<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/i.test(html), false, "sin scripts en línea");
  assert.equal(/<style\b/i.test(html), false, "sin estilos en línea");
  assert.equal(/\sstyle="/i.test(html), false, "sin atributos style en línea");
  assert.equal(/\son[a-z]+\s*=/i.test(html), false, "sin manejadores en línea");
  assert.match(html, /<meta charset="utf-8">/);
  assert.match(html, /<html lang="es">/);
  assert.match(html, /generado asistido — ilustrativo/);
  assert.match(html, /id="btn-generar"[^>]*>Generar propuesta</);
  assert.match(html, /role="status" aria-live="polite"/);
  assert.match(html, /id="propuesta-json"[^>]*readonly/);
  assert.match(html, /id="checklist-md"[^>]*readonly/);
  const prohibido = /\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|localStorage|sessionStorage|indexedDB|navigator\.serviceWorker|innerHTML|outerHTML|document\.write|\beval\s*\(/;
  assert.equal(prohibido.test(js), false, "el script no usa red, almacenamiento, innerHTML ni eval");
  assert.equal(prohibido.test(html), false, "la página no usa red ni almacenamiento");
  assert.equal(/https?:\/\/(?!www\.w3\.org\/2000\/svg)/.test(js + html + css), false, "sin URLs externas");
  assert.equal(/fotos-vano|C:\\Users|C:\/Users|Documents[\\/]/i.test(js + html + css + svg), false, "la página no contiene rutas privadas");
  const mIds = /var IDS = \[([\s\S]*?)\];/.exec(js);
  assert.ok(mIds !== null, "generate.js declara la lista IDS");
  const ids = Array.from(mIds[1].matchAll(/"([^"]+)"/g)).map((m) => m[1]);
  assert.ok(ids.length >= 60, "la lista IDS cubre todos los controles");
  const htmlIds = Array.from(html.matchAll(/\sid="([^"]+)"/g)).map((m) => m[1]);
  assert.equal(new Set(htmlIds).size, htmlIds.length, "sin ids duplicados en el HTML");
  for (const id of ids) assert.ok(htmlIds.includes(id), "falta id en index.html: " + id);
  for (const id of htmlIds) assert.ok(ids.includes(id) || /^t-/.test(id), "id del HTML no usado por el script: " + id);
  for (const f of Array.from(html.matchAll(/\sfor="([^"]+)"/g)).map((m) => m[1])) assert.ok(htmlIds.includes(f), "label for sin control: " + f);
  for (const fn of ["V.construirPropuestaVehiculo", "V.serializarPropuesta", "V.VEHICLE_TEMPLATE_ZONES", "V.VEHICLE_TEMPLATE_PRESETS", "V.ESTADOS_PIEZA"]) {
    assert.ok(js.includes(fn), "generate.js debe usar " + fn + " del bundle");
  }
  assert.match(js, /descargarArchivo\("propuesta-vehiculo\.json"/);
  assert.match(js, /descargarArchivo\("checklist-fidelidad\.md"/);
  assert.match(js, /navigator\.clipboard/);
  // Favicon original con autoría y licencia registradas.
  assert.match(svg, /^<!--[\s\S]*-->\s*<svg\b/);
  assert.match(svg, /GarageTwin/);
  assert.match(svg, /Obra propia/i);
  assert.match(svg, /sin licencia pública elegida/i);
  assert.match(svg, /no procede de terceros/i);
  assert.equal(/https?:\/\/(?!www\.w3\.org\/2000\/svg)/.test(svg), false);
  assert.match(svg, /<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 32 32">/);
  assert.match(svg, /<\/svg>\s*$/);
});

test("herramienta de generación: sin escrituras en disco y servidor puro con lista blanca", () => {
  const tool = readFileSync(join(ROOT, "tools", "generate.ts"), "utf8");
  assert.equal(/writeFile|appendFile|createWriteStream|mkdir|rmSync|unlink|rename|copyFile|truncate/.test(tool), false, "la herramienta no escribe en disco");
  assert.equal(/\bfs\b/.test(tool.replace(/node:fs\/promises/g, "")), false);
  const index = resolveGeneratePath("/generate/index.html");
  assert.ok(index !== null && index.endsWith(join("generate-page", "index.html")));
  assert.ok(resolveGeneratePath("/generate/generate.js") !== null);
  assert.ok(resolveGeneratePath("/generate/generate.css") !== null);
  assert.ok(resolveGeneratePath("/generate/favicon.svg") !== null);
  const bundle = resolveGeneratePath("/demo/viewer-3d.bundle.js");
  assert.ok(bundle !== null && bundle.endsWith(join("demo", "viewer-3d.bundle.js")));
  const malas = [
    "/", "/generate", "/generate/", "/demo/", "/demo/index.html", "/demo/demo.js", "/demo/demo.css",
    "/src/bay.js", "/src/index.js", "/src/vehicle-proposal.js", "/tools/generate.ts", "/tools/compare.ts",
    "/tools/serve.ts", "/package.json", "/test/fixtures/propuesta-entradas-synthetic.json",
    "/generate/../package.json", "/generate/%2e%2e/%2e%2e/AGENTS.md", "/generate/..%2f..%2fAGENTS.md",
    "/demo/../package.json", "/demo/%2e%2e/%2e%2e/AGENTS.md", "/generate/..\\..\\package.json",
    "/privado/GT86/fotos-vano/manifest.local.json", "/fotos-vano/manifest.local.json",
    "/C:/Users/usuario/Documents/GarageTwin/privado/GT86/fotos-vano/manifest.local.json",
    "/generate/%00.js", "/demo/viewer-3d.bundle.js/", "/generate/index.html/", "/assets/models/mpgs/x.glb",
    "/generate/index.html%00", "/generate/%c0%ae%c0%ae/package.json",
  ];
  for (const ruta of malas) assert.equal(resolveGeneratePath(ruta), null, "ruta no permitida servida: " + ruta);
  for (const ruta of ["/generate/index.html", "/generate/generate.js", "/generate/generate.css", "/generate/favicon.svg", "/demo/viewer-3d.bundle.js"]) {
    const p = resolveGeneratePath(ruta);
    assert.ok(p !== null, ruta);
    assert.ok(p.startsWith(GENERATE_PAGE_DIR + "\\") || p.startsWith(join(ROOT, "demo") + "\\"), "fuera de las carpetas permitidas: " + p);
    assert.equal(statSync(p).isFile(), true, "el recurso permitido existe: " + ruta);
    assert.equal(/privado|fotos-vano|Documents/i.test(p), false);
  }
  assert.equal(generateRedirectLocation("/"), "/generate/index.html");
  assert.equal(generateRedirectLocation("/generate"), "/generate/index.html");
  assert.equal(generateRedirectLocation("/generate/"), "/generate/index.html");
  assert.equal(generateRedirectLocation("/?x=1&y=2"), "/generate/index.html?x=1&y=2");
  assert.equal(generateRedirectLocation("/generate/index.html"), null);
  assert.equal(generateRedirectLocation("/privado/x"), null);
  assert.equal(isAllowedGenerateHostHeader("127.0.0.1:4176", 4176), true);
  assert.equal(isAllowedGenerateHostHeader("localhost:4176", 4176), true);
  assert.equal(isAllowedGenerateHostHeader("[::1]:4176", 4176), true);
  assert.equal(isAllowedGenerateHostHeader("127.0.0.1:9999", 4176), false);
  assert.equal(isAllowedGenerateHostHeader("evil.example:4176", 4176), false);
  assert.equal(isAllowedGenerateHostHeader("127.0.0.1", 4176), false);
  assert.equal(isAllowedGenerateHostHeader(undefined, 4176), false);
  assert.equal(isAllowedGenerateOriginHeader(undefined, 4176), true);
  assert.equal(isAllowedGenerateOriginHeader("http://127.0.0.1:4176", 4176), true);
  assert.equal(isAllowedGenerateOriginHeader("http://localhost:4176", 4176), true);
  assert.equal(isAllowedGenerateOriginHeader("http://[::1]:4176", 4176), true);
  assert.equal(isAllowedGenerateOriginHeader("http://evil.example", 4176), false);
  assert.equal(isAllowedGenerateOriginHeader("http://127.0.0.1:4176.evil.example", 4176), false);
  assert.equal(isAllowedGenerateOriginHeader("https://127.0.0.1:4176", 4176), false);
  assert.equal(isAllowedGenerateOriginHeader("http://127.0.0.1:9999", 4176), false);
  assert.equal(isAllowedGenerateOriginHeader("null", 4176), false);
  assert.equal(isAllowedGenerateSecFetchSiteHeader(undefined), true);
  assert.equal(isAllowedGenerateSecFetchSiteHeader("same-origin"), true);
  assert.equal(isAllowedGenerateSecFetchSiteHeader("none"), true);
  assert.equal(isAllowedGenerateSecFetchSiteHeader("cross-site"), false);
  assert.equal(isAllowedGenerateSecFetchSiteHeader("same-site"), false);
  assert.equal(isAllowedGenerateSecFetchSiteHeader("otro"), false);
  assert.equal(GENERATE_SECURITY_HEADERS["x-frame-options"], "DENY");
  assert.equal(GENERATE_SECURITY_HEADERS["x-content-type-options"], "nosniff");
  assert.equal(GENERATE_SECURITY_HEADERS["referrer-policy"], "no-referrer");
  const csp = GENERATE_SECURITY_HEADERS["content-security-policy"];
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /connect-src 'none'/);
  assert.match(csp, /script-src 'self'/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.equal(/unsafe-inline|unsafe-eval/.test(csp), false);
});

type GenerateServer = { origin: string; port: number; stop: () => Promise<void> };

async function startGenerateServer(): Promise<GenerateServer> {
  const child = spawn(process.execPath, [join(ROOT, "tools", "generate.ts"), "--puerto", "0"], { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"] });
  let output = "";
  const url = await new Promise<string>((resolvePromise, reject) => {
    const timer = setTimeout(() => reject(new Error("el servidor de generación no arrancó: " + output)), 15000);
    child.stdout.on("data", (chunk) => {
      output += String(chunk);
      const match = /URL: (http:\/\/[^\s]+)/.exec(output);
      if (match !== null) {
        clearTimeout(timer);
        resolvePromise(match[1] as string);
      }
    });
    child.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error("el servidor de generación terminó antes de arrancar (" + String(code) + "): " + output));
    });
  });
  const parsed = new URL(url);
  const port = Number(parsed.port);
  const stop = (): Promise<void> =>
    new Promise((resolvePromise) => {
      let hecho = false;
      const fin = (): void => {
        if (!hecho) {
          hecho = true;
          resolvePromise();
        }
      };
      child.once("exit", fin);
      child.kill("SIGTERM");
      setTimeout(() => {
        child.kill("SIGKILL");
        fin();
      }, 2000);
    });
  return { origin: parsed.protocol + "//" + parsed.host, port, stop };
}

type RawResponse = { status: number; body: string; headers: Record<string, string | string[] | undefined> };

function rawRequest(port: number, options: { method?: string; path: string; host?: string; headers?: Record<string, string> }): Promise<RawResponse> {
  return new Promise((resolvePromise, reject) => {
    const req = httpRequest(
      {
        host: "127.0.0.1",
        port,
        method: options.method ?? "GET",
        path: options.path,
        headers: { host: options.host ?? "127.0.0.1:" + String(port), ...(options.headers ?? {}) },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (c) => chunks.push(Buffer.from(c)));
        res.on("end", () => resolvePromise({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString("utf8"), headers: res.headers }));
      },
    );
    req.on("error", reject);
    req.end();
  });
}

test("servidor local de generación: 127.0.0.1, Host, GET/HEAD, lista blanca y no-store en todo", async () => {
  const server = await startGenerateServer();
  try {
    const root = await fetch(server.origin + "/", { redirect: "manual" });
    assert.equal(root.status, 302);
    assert.equal(root.headers.get("location"), "/generate/index.html");
    assert.equal(root.headers.get("x-frame-options"), "DENY");
    assert.equal(root.headers.get("referrer-policy"), "no-referrer");
    assert.equal(root.headers.get("cache-control"), "no-store");
    const csp = root.headers.get("content-security-policy") ?? "";
    assert.match(csp, /connect-src 'none'/);
    assert.match(csp, /script-src 'self'/);
    const conQuery = await fetch(server.origin + "/?x=1", { redirect: "manual" });
    assert.equal(conQuery.headers.get("location"), "/generate/index.html?x=1");

    const page = await fetch(server.origin + "/generate/index.html");
    assert.equal(page.status, 200);
    assert.match(page.headers.get("content-type") ?? "", /^text\/html/);
    assert.equal(page.headers.get("x-content-type-options"), "nosniff");
    assert.equal(page.headers.get("cache-control"), "no-store");
    const html = await page.text();
    assert.ok(html.includes('id="resultado"'));
    assert.ok(html.includes('id="btn-generar"'));
    assert.ok(html.includes('id="propuesta-json"'));
    assert.ok(html.includes('id="checklist-md"'));
    assert.ok(html.includes("/demo/viewer-3d.bundle.js"));
    assert.ok(!html.includes("privado/GT86"));

    for (const [ruta, tipo, minimo] of [["/generate/generate.js", /^text\/javascript/, 20000], ["/generate/generate.css", /^text\/css/, 2000]] as Array<[string, RegExp, number]>) {
      const res = await fetch(server.origin + ruta);
      assert.equal(res.status, 200, ruta);
      assert.match(res.headers.get("content-type") ?? "", tipo);
      assert.equal(res.headers.get("cache-control"), "no-store");
      const body = await res.text();
      assert.ok(body.length >= minimo, ruta + " no debe estar vacío");
    }
    const favicon = await fetch(server.origin + "/generate/favicon.svg");
    assert.equal(favicon.status, 200);
    assert.match(favicon.headers.get("content-type") ?? "", /^image\/svg\+xml/);
    assert.match(await favicon.text(), /GarageTwin/);

    const bundleRes = await fetch(server.origin + "/demo/viewer-3d.bundle.js");
    assert.equal(bundleRes.status, 200);
    assert.match(bundleRes.headers.get("content-type") ?? "", /^text\/javascript/);
    assert.equal(bundleRes.headers.get("content-length"), String(statSync(BUNDLE_PATH).size));
    assert.equal((await bundleRes.text()).length > 600000, true);

    const head = await fetch(server.origin + "/generate/index.html", { method: "HEAD" });
    assert.equal(head.status, 200);
    assert.equal(await head.text(), "");
    assert.ok(Number(head.headers.get("content-length")) > 0);

    for (const ruta of ["/generate/", "/generate"]) {
      const res = await fetch(server.origin + ruta, { redirect: "manual" });
      assert.equal(res.status, 302, ruta);
      assert.equal(res.headers.get("location"), "/generate/index.html");
      assert.equal(/<a href=/i.test(await res.text()), false, "sin listado de directorio");
    }
    const fuera = [
      "/demo/index.html", "/demo/demo.js", "/demo/demo.css", "/demo/", "/src/bay.js", "/src/index.js",
      "/src/vehicle-proposal.js", "/tools/generate.ts", "/tools/compare.ts", "/package.json",
      "/test/fixtures/propuesta-entradas-synthetic.json", "/generate/..%2f..%2fAGENTS.md",
      "/privado/GT86/fotos-vano/manifest.local.json", "/fotos-vano/manifest.local.json",
      "/C:/Users/usuario/Documents/GarageTwin/privado/GT86/fotos-vano/manifest.local.json",
      "/assets/models/mpgs/x.glb",
    ];
    for (const ruta of fuera) {
      const res = await fetch(server.origin + ruta, { redirect: "manual" });
      assert.equal(res.status, 404, ruta + " debe dar 404");
      assert.equal(res.headers.get("cache-control"), "no-store", ruta + " (404) debe llevar no-store");
    }
    const casos: Array<{ path: string; metodo?: string; host?: string; esperado: number }> = [
      { path: "/generate/..\\..\\package.json", esperado: 404 },
      { path: "/generate/%00.js", esperado: 404 },
      { path: "/generate/..%2f..%2fAGENTS.md", esperado: 404 },
      { path: "/privado/GT86/fotos-vano/manifest.local.json", esperado: 404 },
      { path: "/generate/index.html", host: "evil.example", esperado: 403 },
      { path: "/generate/index.html", host: "127.0.0.1:1", esperado: 403 },
      { metodo: "POST", path: "/generate/index.html", esperado: 405 },
      { metodo: "PUT", path: "/generate/index.html", esperado: 405 },
      { metodo: "DELETE", path: "/generate/generate.js", esperado: 405 },
    ];
    for (const caso of casos) {
      const res = await rawRequest(server.port, { method: caso.metodo ?? "GET", path: caso.path, host: caso.host });
      assert.equal(res.status, caso.esperado, JSON.stringify(caso));
      assert.equal(res.headers["cache-control"], "no-store", JSON.stringify(caso) + " debe llevar cache-control: no-store");
      assert.equal(res.headers["x-content-type-options"], "nosniff", JSON.stringify(caso));
      assert.equal(res.headers["x-frame-options"], "DENY", JSON.stringify(caso));
      assert.equal(res.headers["referrer-policy"], "no-referrer", JSON.stringify(caso));
    }
    // Origin y Sec-Fetch-Site (P2-01): mismo origen pasa; ajeno/null/cross-site/same-site dan 403.
    const contexto: Array<{ nombre: string; headers: Record<string, string>; esperado: number }> = [
      { nombre: "sin Origin ni Sec-Fetch-Site", headers: {}, esperado: 200 },
      { nombre: "Origin mismo origen 127.0.0.1", headers: { origin: "http://127.0.0.1:" + String(server.port) }, esperado: 200 },
      { nombre: "Origin mismo origen localhost", headers: { origin: "http://localhost:" + String(server.port) }, esperado: 200 },
      { nombre: "Origin ajeno", headers: { origin: "http://evil.example" }, esperado: 403 },
      { nombre: "Origin de otro puerto", headers: { origin: "http://127.0.0.1:" + String(server.port + 1) }, esperado: 403 },
      { nombre: "Origin null", headers: { origin: "null" }, esperado: 403 },
      { nombre: "Sec-Fetch-Site cross-site", headers: { "sec-fetch-site": "cross-site" }, esperado: 403 },
      { nombre: "Sec-Fetch-Site same-site", headers: { "sec-fetch-site": "same-site" }, esperado: 403 },
      { nombre: "Sec-Fetch-Site same-origin", headers: { "sec-fetch-site": "same-origin" }, esperado: 200 },
      { nombre: "Sec-Fetch-Site none", headers: { "sec-fetch-site": "none" }, esperado: 200 },
      { nombre: "Origin ajeno con navegación same-origin", headers: { origin: "http://evil.example", "sec-fetch-site": "same-origin" }, esperado: 403 },
      { nombre: "sin Origin con Sec-Fetch-Site cross-site", headers: { "sec-fetch-site": "cross-site" }, esperado: 403 },
    ];
    for (const caso of contexto) {
      const res = await rawRequest(server.port, { path: "/generate/index.html", headers: caso.headers });
      assert.equal(res.status, caso.esperado, caso.nombre);
      assert.equal(res.headers["cache-control"], "no-store", caso.nombre);
      assert.equal(res.headers["x-content-type-options"], "nosniff", caso.nombre);
      assert.equal(res.headers["x-frame-options"], "DENY", caso.nombre);
      assert.equal(res.headers["referrer-policy"], "no-referrer", caso.nombre);
      if (caso.esperado === 403) assert.equal(/doctype|viewer-3d/i.test(res.body), false, caso.nombre + " no debe servir la página");
      else assert.match(res.body, /<!doctype html>/i, caso.nombre);
    }
    assert.equal((await rawRequest(server.port, { path: "/" })).status, 302);
  } finally {
    await server.stop();
  }
});

test("CLI de generación: puerto inválido o argumento desconocido sale con código 2", () => {
  for (const args of [["--puerto", "99999"], ["--puerto", "abc"], ["--otro"], ["--puerto"]]) {
    const res = spawnSync(process.execPath, [join(ROOT, "tools", "generate.ts"), ...args], { cwd: ROOT, encoding: "utf8", timeout: 10000 });
    assert.equal(res.status, 2, "args " + JSON.stringify(args) + " -> código " + String(res.status));
  }
});
