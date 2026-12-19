// packages/viewer-3d/test/compare-session.test.ts
// Pruebas del modo comparación foto↔render (GT-152 · F1 parte 2): lógica pura de la ficha local y
// del manifiesto, cobertura por zona, cámara, exportación canónica, servidor de la herramienta y
// comprobaciones de privacidad (sin fotos reales en el repositorio ni en el bundle).

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { request as httpRequest } from "node:http";
import { spawn } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import {
  COMPARISON_ENCAJES,
  COMPARISON_SCHEMA,
  PRESET_COMPARACION,
  buscarFotoManifiesto,
  coberturaPorZona,
  detectarJsonLocal,
  normalizarComparacion,
  normalizarManifiesto,
  registrarComparacion,
  resolverCamaraComparacion,
  serializarComparacion,
} from "../src/compare-session.js";
import { evaluarComparacion } from "../src/compare-points.js";
import { GT86_BAY_SCENE } from "../src/scenes/gt86-bay.js";
import { applyGameShift, gamePresetCamera } from "../src/game-camera.js";
import { DEFAULT_FOV_Y, DEG, createCamera } from "../src/math3d.js";
import {
  COMPARE_SECURITY_HEADERS,
  compareRedirectLocation,
  isAllowedCompareHostHeader,
  isAllowedCompareOriginHeader,
  isAllowedCompareSecFetchSiteHeader,
  resolveComparePath,
} from "../tools/compare.ts";
import { BUNDLE_PATH } from "../tools/build-bundle.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURES = join(ROOT, "test", "fixtures");
const MANIFIESTO = JSON.parse(readFileSync(join(FIXTURES, "manifiesto-synthetic.json"), "utf8"));
const FICHA = JSON.parse(readFileSync(join(FIXTURES, "comparacion-synthetic.json"), "utf8"));
const IDS_PRESETS = GT86_BAY_SCENE.presets.map((p) => p.id);
const BOUNDS = { min: [0.67, 0.094, -0.755], max: [1.8446, 0.863, 0.755] };

function clon(v: any): any {
  return JSON.parse(JSON.stringify(v));
}

function manifiestoNormalizado(): any {
  const r = normalizarManifiesto(MANIFIESTO);
  assert.equal(r.ok, true, "el manifiesto sintético debe ser válido: " + String(r.reason));
  return r.manifiesto;
}

function invertirClaves(v: any): any {
  if (Array.isArray(v)) return v.map(invertirClaves);
  if (v !== null && typeof v === "object") {
    const out: any = {};
    for (const k of Object.keys(v).reverse()) out[k] = invertirClaves(v[k]);
    return out;
  }
  return v;
}

// ---------------------------------------------------------------- manifiesto y cobertura

test("manifiesto sintético: normaliza fotos por zona/encuadre, respeta id explícito y deriva el archivo", () => {
  const r = normalizarManifiesto(MANIFIESTO);
  assert.equal(r.ok, true);
  assert.equal(r.reason, null);
  const m = r.manifiesto;
  assert.equal(m.pack, "toyota-gt86-zn6");
  assert.equal(m.fotos.length, 3);
  assert.deepEqual(m.fotos.map((f: any) => f.id), ["sintetica-frontal", "sintetica-lateral-01.jpg", "sintetica-lateral-02.jpg"]);
  assert.equal(m.fotos[0].archivo, "sintetica-frontal.jpg");
  assert.equal(m.fotos[0].zona, "frontal");
  assert.equal(m.fotos[0].encuadre, "frontal-capo-abierto");
  assert.equal(m.fotos[1].encuadre, "lado-derecho");
  assert.equal(m.fotos[1].referenciaEscala, false);
  assert.deepEqual(m.zonasEsperadas, ["frontal", "lateral", "bajos"]);
  // Campos descriptivos extra del propietario se toleran; la foto sin encuadre queda en null.
  const minimo = normalizarManifiesto({ fotos: [{ archivo: "solo.jpg", zona: "frontal", nota_extra: "descriptiva" }] });
  assert.equal(minimo.ok, true);
  assert.equal(minimo.manifiesto.fotos[0].encuadre, null);
  assert.equal(minimo.manifiesto.pack, null);
  assert.deepEqual(minimo.manifiesto.zonasEsperadas, []);
});

test("manifiesto: rechaza rutas en archivo/id, duplicados, campos inválidos y claves de dominio", () => {
  assert.equal(normalizarManifiesto(null).reason, "manifiesto_no_objeto");
  assert.equal(normalizarManifiesto({}).reason, "manifiesto_fotos_no_declaradas");
  assert.equal(normalizarManifiesto({ fotos: "x" }).reason, "manifiesto_fotos_no_declaradas");
  assert.equal(normalizarManifiesto({ fotos: [], pack: 3 }).reason, "manifiesto_pack_invalido");
  assert.equal(normalizarManifiesto({ fotos: [], zonas_esperadas: "frontal" }).reason, "manifiesto_zonas_esperadas_invalidas");
  assert.equal(normalizarManifiesto({ fotos: [], zonas_esperadas: ["frontal", " "] }).reason, "manifiesto_zonas_esperadas_invalidas");
  const malosArchivo = ["../a.jpg", "sub/a.jpg", "sub\\a.jpg", "C:a.jpg", "..", ".oculto.jpg", "a\u0000.jpg", " a.jpg", ""];
  for (const archivo of malosArchivo) {
    const r = normalizarManifiesto({ fotos: [{ archivo, zona: "frontal" }] });
    assert.equal(r.ok, false, "archivo inválido aceptado: " + JSON.stringify(archivo));
    assert.equal(r.reason, "foto_archivo_invalido:fotos[0]");
  }
  assert.equal(normalizarManifiesto({ fotos: [{ archivo: "a.jpg", zona: " " }] }).reason, "foto_zona_invalida:fotos[0]");
  assert.equal(normalizarManifiesto({ fotos: [{ archivo: "a.jpg", zona: "frontal", id: "x/y" }] }).reason, "foto_id_invalido:fotos[0]");
  assert.equal(normalizarManifiesto({ fotos: [{ archivo: "a.jpg", zona: "frontal", encuadre: 7 }] }).reason, "foto_encuadre_invalido:fotos[0]");
  assert.equal(normalizarManifiesto({ fotos: [{ archivo: "a.jpg", zona: "frontal", descripcion: 7 }] }).reason, "foto_descripcion_invalida:fotos[0]");
  assert.equal(normalizarManifiesto({ fotos: [{ archivo: "a.jpg", zona: "frontal", fecha: 7 }] }).reason, "foto_fecha_invalida:fotos[0]");
  assert.equal(normalizarManifiesto({ fotos: [{ archivo: "a.jpg", zona: "frontal", referencia_escala: "no" }] }).reason, "foto_referencia_escala_invalida:fotos[0]");
  assert.equal(normalizarManifiesto({ fotos: [{ id: "x", archivo: "a.jpg", zona: "frontal" }, { id: "x", archivo: "b.jpg", zona: "frontal" }] }).reason, "foto_id_duplicado:x");
  assert.equal(normalizarManifiesto({ fotos: [{ archivo: "a.jpg", zona: "frontal" }, { archivo: "a.jpg", zona: "lateral" }] }).reason, "foto_id_duplicado:a.jpg");
  const dominio = clon(MANIFIESTO);
  dominio.fotos[0].torque = "x";
  const rd = normalizarManifiesto(dominio);
  assert.equal(rd.ok, false);
  assert.equal(rd.reason, "clave_dominio_prohibida:fotos[0].torque");
  assert.equal(normalizarManifiesto({ fotos: [], measurement: 1 }).reason, "clave_dominio_prohibida:measurement");
});

test("cobertura por zona: presentes, faltantes esperadas y ausencia de fotos sin bloqueo", () => {
  const m = manifiestoNormalizado();
  const cob = coberturaPorZona(m);
  assert.equal(cob.ok, true);
  assert.deepEqual(cob.presentes, ["frontal", "lateral"]);
  assert.deepEqual(cob.faltantes, ["bajos"]);
  assert.equal(cob.totalFotos, 3);
  assert.deepEqual(cob.zonas.map((z: any) => [z.zona, z.total, z.faltante]), [["frontal", 1, false], ["lateral", 2, false], ["bajos", 0, true]]);
  assert.deepEqual(cob.zonas[1].fotos, ["sintetica-lateral-01.jpg", "sintetica-lateral-02.jpg"]);
  // Manifiesto vacío: no bloquea; todas las esperadas quedan como faltantes.
  const vacio = normalizarManifiesto({ fotos: [], zonas_esperadas: ["frontal", "bajos"] });
  assert.equal(vacio.ok, true);
  const cobVacio = coberturaPorZona(vacio.manifiesto);
  assert.equal(cobVacio.ok, true);
  assert.deepEqual(cobVacio.faltantes, ["frontal", "bajos"]);
  assert.deepEqual(cobVacio.presentes, []);
  assert.equal(cobVacio.totalFotos, 0);
  // Opciones: esperadas explícitas válidas e inválidas; manifiesto inválido.
  const conOpciones = coberturaPorZona(m, { esperadas: ["lateral", "motor"] });
  assert.deepEqual(conOpciones.faltantes, ["motor"]);
  assert.equal(coberturaPorZona(m, { esperadas: [""] }).reason, "zonas_esperadas_invalidas");
  assert.equal(coberturaPorZona(null).reason, "manifiesto_invalido");
  // Sin zonas esperadas declaradas no se inventan faltantes.
  const sinEsperadas = normalizarManifiesto({ fotos: [{ archivo: "a.jpg", zona: "frontal" }] }).manifiesto;
  const cobSin = coberturaPorZona(sinEsperadas);
  assert.deepEqual(cobSin.faltantes, []);
  assert.deepEqual(cobSin.presentes, ["frontal"]);
});

test("buscarFotoManifiesto encuentra por id explícito o por archivo y devuelve null si no existe", () => {
  const m = manifiestoNormalizado();
  assert.equal(buscarFotoManifiesto(m, "sintetica-frontal").archivo, "sintetica-frontal.jpg");
  assert.equal(buscarFotoManifiesto(m, "sintetica-lateral-01.jpg").zona, "lateral");
  assert.equal(buscarFotoManifiesto(m, "no-existe"), null);
  assert.equal(buscarFotoManifiesto(null, "x"), null);
});

// ---------------------------------------------------------------- ficha de comparación

test("ficha sintética: válida con manifiesto y presets GT86, idempotente y sin depender del orden de claves", () => {
  const m = manifiestoNormalizado();
  const opts = { manifiesto: m, presetsPermitidos: IDS_PRESETS };
  const r = normalizarComparacion(FICHA, opts);
  assert.equal(r.ok, true, String(r.reason));
  assert.equal(r.comparacion.schema, COMPARISON_SCHEMA);
  assert.equal(r.comparacion.fotos.length, 2);
  assert.equal(r.comparacion.fotos[0].foto, "sintetica-frontal");
  assert.deepEqual(r.comparacion.fotos[0].encuadre, { preset: "juego_motor", aspect: 1.5, encaje: "encaje" });
  assert.equal(r.comparacion.fotos[1].encuadre.preset, "comparacion");
  assert.deepEqual(r.comparacion.fotos[1].encuadre.camara.target, [1.3, 0.5, -0.1]);
  assert.equal(r.comparacion.fotos[1].puntos[0].label, "Punto sintético");
  assert.deepEqual(normalizarComparacion(invertirClaves(FICHA), opts).comparacion, r.comparacion);
  assert.deepEqual(normalizarComparacion(r.comparacion, opts).comparacion, r.comparacion);
  // Puntos vacíos permitidos; etiqueta por defecto = id.
  const vacia = normalizarComparacion({ schema: COMPARISON_SCHEMA, fotos: [{ foto: "a", encuadre: { preset: "juego_motor", aspect: 1.5, encaje: "encaje" }, puntos: [] }] });
  assert.equal(vacia.ok, true);
  assert.deepEqual(vacia.comparacion.fotos[0].puntos, []);
  const conPunto = normalizarComparacion({ schema: COMPARISON_SCHEMA, fotos: [{ foto: "a", encuadre: { preset: "juego_motor", aspect: 1.5, encaje: "encaje" }, puntos: [{ id: "x", render: [0, 0], photo: [0, 0] }] }] });
  assert.equal(conPunto.ok, true);
  assert.equal(conPunto.comparacion.fotos[0].puntos[0].label, "x");
});

test("ficha: rechaza ausencia/desconocimiento de esquema, campos desconocidos y claves de dominio en cualquier nivel", () => {
  const sinEsquema = clon(FICHA);
  delete sinEsquema.schema;
  assert.equal(normalizarComparacion(sinEsquema).reason, "campo_obligatorio:schema");
  assert.equal(normalizarComparacion({ ...clon(FICHA), schema: "garagetwin/local-comparison@9" }).reason, "esquema_desconocido:garagetwin/local-comparison@9");
  assert.equal(normalizarComparacion({ ...clon(FICHA), extra: 1 }).reason, "campo_desconocido:extra");
  assert.equal(normalizarComparacion([]).reason, "comparacion_no_objeto");
  assert.equal(normalizarComparacion({ ...clon(FICHA), pack: 3 }).reason, "comparacion_pack_invalido");
  assert.equal(normalizarComparacion({ ...clon(FICHA), notas: 3 }).reason, "comparacion_notas_invalidas");
  const f1 = clon(FICHA);
  delete f1.fotos;
  assert.equal(normalizarComparacion(f1).reason, "campo_obligatorio:fotos");
  const f2 = clon(FICHA);
  f2.fotos = "x";
  assert.equal(normalizarComparacion(f2).reason, "fotos_invalidas");
  const f3 = clon(FICHA);
  f3.fotos[0] = "x";
  assert.equal(normalizarComparacion(f3).reason, "registro_invalido:fotos[0]");
  const dominio1 = clon(FICHA);
  dominio1.fotos[0].puntos[1].torque = 1;
  assert.equal(normalizarComparacion(dominio1).reason, "clave_dominio_prohibida:fotos[0].puntos[1].torque");
  const dominio2 = clon(FICHA);
  dominio2.measurement = { x: 1 };
  assert.equal(normalizarComparacion(dominio2).reason, "clave_dominio_prohibida:measurement");
  const dominio3 = clon(FICHA);
  dominio3.fotos[1].source_id = "x";
  assert.equal(normalizarComparacion(dominio3).reason, "clave_dominio_prohibida:fotos[1].source_id");
  const dominio4 = clon(FICHA);
  dominio4.fotos[0].encuadre.preset = "juego_motor";
  dominio4.fotos[0].encuadre.safety_gate = true;
  assert.equal(normalizarComparacion(dominio4).reason, "clave_dominio_prohibida:fotos[0].encuadre.safety_gate");
  assert.equal(normalizarComparacion(FICHA, { manifiesto: {} }).reason, "manifiesto_invalido");
  assert.equal(normalizarComparacion(FICHA, { presetsPermitidos: "x" }).reason, "presets_permitidos_invalidos");
});

test("ficha: foto obligatoria, referencia segura, sin duplicados y existente si hay manifiesto", () => {
  const m = manifiestoNormalizado();
  const sinFoto = clon(FICHA);
  delete sinFoto.fotos[0].foto;
  assert.equal(normalizarComparacion(sinFoto).reason, "campo_obligatorio:fotos[0].foto");
  const malas = ["", " ", "../x", "a/b", "a\\b", "C:x", ".oculto", "a\u0000", " a"];
  for (const foto of malas) {
    const f = clon(FICHA);
    f.fotos[0].foto = foto;
    assert.equal(normalizarComparacion(f).reason, "foto_invalida:fotos[0].foto", JSON.stringify(foto));
  }
  const dup = clon(FICHA);
  dup.fotos[1].foto = dup.fotos[0].foto;
  assert.equal(normalizarComparacion(dup).reason, "foto_duplicada:sintetica-frontal");
  const desconocida = { ...clon(FICHA), fotos: [{ ...clon(FICHA).fotos[0], foto: "otra-foto" }] };
  assert.equal(normalizarComparacion(desconocida, { manifiesto: m }).reason, "foto_desconocida:otra-foto");
  assert.equal(normalizarComparacion(desconocida).ok, true, "sin manifiesto no se comprueba la existencia");
  const extra = clon(FICHA);
  extra.fotos[0].inventado = 1;
  assert.equal(normalizarComparacion(extra).reason, "campo_desconocido:fotos[0].inventado");
  const nota = clon(FICHA);
  nota.fotos[0].nota = 3;
  assert.equal(normalizarComparacion(nota).reason, "nota_invalida:fotos[0].nota");
  assert.equal(FICHA.fotos.length, 2, "el fixture cargado no se muta");
});

test("ficha: encuadre — preset desconocido, cámara obligatoria en «comparacion» y prohibida con preset con nombre", () => {
  const crit = clon(FICHA);
  crit.fotos[0].encuadre.preset = "no_existe";
  assert.equal(normalizarComparacion(crit, { presetsPermitidos: IDS_PRESETS }).reason, "preset_desconocido:no_existe");
  assert.equal(normalizarComparacion(crit).ok, true, "sin lista de permitidos el preset es solo cadena no vacía");
  const sinCamara = clon(FICHA);
  delete sinCamara.fotos[1].encuadre.camara;
  assert.equal(normalizarComparacion(sinCamara).reason, "campo_obligatorio:fotos[1].encuadre.camara");
  const camaraEnPreset = clon(FICHA);
  camaraEnPreset.fotos[0].encuadre.camara = { target: [0, 0, 0], yawDeg: 0, pitchDeg: 0, distance: 1 };
  assert.equal(normalizarComparacion(camaraEnPreset, { presetsPermitidos: IDS_PRESETS }).reason, "camara_no_permitida:fotos[0].encuadre.camara");
  const sinEncuadre = clon(FICHA);
  delete sinEncuadre.fotos[0].encuadre;
  assert.equal(normalizarComparacion(sinEncuadre).reason, "campo_obligatorio:fotos[0].encuadre");
  const sinPreset = clon(FICHA);
  delete sinPreset.fotos[0].encuadre.preset;
  assert.equal(normalizarComparacion(sinPreset).reason, "campo_obligatorio:fotos[0].encuadre.preset");
  const presetVacio = clon(FICHA);
  presetVacio.fotos[0].encuadre.preset = " ";
  assert.equal(normalizarComparacion(presetVacio).reason, "encuadre_preset_invalido:fotos[0].encuadre.preset");
  const encExtra = clon(FICHA);
  encExtra.fotos[0].encuadre.desconocido = 1;
  assert.equal(normalizarComparacion(encExtra).reason, "campo_desconocido:fotos[0].encuadre.desconocido");
});

test("ficha: encuadre — cámara inválida, aspecto fuera de rango y encaje no admitido", () => {
  const m = manifiestoNormalizado();
  const opts = { manifiesto: m, presetsPermitidos: IDS_PRESETS };
  function conCamara(cambios: any): any {
    const f = clon(FICHA);
    f.fotos[1].encuadre.camara = { ...f.fotos[1].encuadre.camara, ...cambios };
    return normalizarComparacion(f, opts);
  }
  assert.equal(conCamara({ target: [1, 0.5] }).reason, "camara_invalida:fotos[1].encuadre.camara.target");
  assert.equal(conCamara({ target: [1, 0.5, "x"] }).reason, "camara_invalida:fotos[1].encuadre.camara.target[2]");
  assert.equal(conCamara({ yawDeg: "26" }).reason, "camara_invalida:fotos[1].encuadre.camara.yawDeg");
  assert.equal(conCamara({ pitchDeg: 89 }).reason, "camara_invalida:fotos[1].encuadre.camara.pitchDeg");
  assert.equal(conCamara({ pitchDeg: -90 }).reason, "camara_invalida:fotos[1].encuadre.camara.pitchDeg");
  assert.equal(conCamara({ distance: 0 }).reason, "camara_invalida:fotos[1].encuadre.camara.distance");
  assert.equal(conCamara({ distance: -1 }).reason, "camara_invalida:fotos[1].encuadre.camara.distance");
  assert.equal(conCamara({ fovYDeg: 5 }).reason, "camara_invalida:fotos[1].encuadre.camara.fovYDeg");
  assert.equal(conCamara({ fovYDeg: 121 }).reason, "camara_invalida:fotos[1].encuadre.camara.fovYDeg");
  assert.equal(conCamara({ shiftX: 3.5 }).reason, "camara_invalida:fotos[1].encuadre.camara.shiftX");
  assert.equal(conCamara({ shiftY: "0" }).reason, "camara_invalida:fotos[1].encuadre.camara.shiftY");
  assert.equal(conCamara({ extra: 1 }).reason, "campo_desconocido:fotos[1].encuadre.camara.extra");
  const sinTarget = clon(FICHA);
  delete sinTarget.fotos[1].encuadre.camara.target;
  assert.equal(normalizarComparacion(sinTarget).reason, "campo_obligatorio:fotos[1].encuadre.camara.target");
  const sinDistancia = clon(FICHA);
  delete sinDistancia.fotos[1].encuadre.camara.distance;
  assert.equal(normalizarComparacion(sinDistancia).reason, "campo_obligatorio:fotos[1].encuadre.camara.distance");
  const sinCamara = clon(FICHA);
  sinCamara.fotos[1].encuadre.camara = "x";
  assert.equal(normalizarComparacion(sinCamara).reason, "camara_invalida:fotos[1].encuadre.camara");
  assert.equal(normalizarComparacion(FICHA, opts).comparacion.fotos[0].encuadre.camara, undefined);
  assert.deepEqual(normalizarComparacion(FICHA, opts).comparacion.fotos[1].encuadre.camara, { target: [1.3, 0.5, -0.1], yawDeg: 26, pitchDeg: 42, distance: 2.4, fovYDeg: 40, shiftX: 0, shiftY: 0 });
  for (const aspect of [0, -1, 0.05, 25, "1.5", null]) {
    const f = clon(FICHA);
    f.fotos[0].encuadre.aspect = aspect;
    assert.equal(normalizarComparacion(f).reason, "aspecto_invalido:fotos[0].encuadre.aspect", JSON.stringify(aspect));
  }
  const fAspect = clon(FICHA);
  delete fAspect.fotos[0].encuadre.aspect;
  assert.equal(normalizarComparacion(fAspect).reason, "campo_obligatorio:fotos[0].encuadre.aspect");
  const fEnc = clon(FICHA);
  fEnc.fotos[0].encuadre.encaje = "estirado";
  assert.equal(normalizarComparacion(fEnc).reason, "encaje_invalido:fotos[0].encuadre.encaje");
  const fEnc2 = clon(FICHA);
  delete fEnc2.fotos[0].encuadre.encaje;
  assert.equal(normalizarComparacion(fEnc2).reason, "campo_obligatorio:fotos[0].encuadre.encaje");
  assert.deepEqual(Array.from(COMPARISON_ENCAJES), ["encaje", "recorte"]);
  assert.equal(PRESET_COMPARACION, "comparacion");
});

test("ficha: puntos inválidos (no array, fuera de rango, duplicados, campos desconocidos) fallan cerrado", () => {
  const puntosNoArray = clon(FICHA);
  puntosNoArray.fotos[0].puntos = "x";
  assert.equal(normalizarComparacion(puntosNoArray).reason, "puntos_invalidos:fotos[0].puntos");
  const sinPuntos = clon(FICHA);
  delete sinPuntos.fotos[0].puntos;
  assert.equal(normalizarComparacion(sinPuntos).reason, "campo_obligatorio:fotos[0].puntos");
  const rango = clon(FICHA);
  rango.fotos[0].puntos[0].render = [1.2, 0.5];
  assert.equal(normalizarComparacion(rango).reason, "puntos_invalidos:fotos[0].punto_render_invalido:p1");
  const fuera = clon(FICHA);
  fuera.fotos[0].puntos[0].photo = [0.5, -0.01];
  assert.equal(normalizarComparacion(fuera).reason, "puntos_invalidos:fotos[0].punto_foto_invalido:p1");
  const dup = clon(FICHA);
  dup.fotos[0].puntos[1].id = "p1";
  assert.equal(normalizarComparacion(dup).reason, "puntos_invalidos:fotos[0].id_duplicado:p1");
  const sinId = clon(FICHA);
  sinId.fotos[0].puntos[0].id = "";
  assert.equal(normalizarComparacion(sinId).reason, "puntos_invalidos:fotos[0].punto_sin_id:0");
  const extra = clon(FICHA);
  extra.fotos[0].puntos[0].peso = 1;
  assert.equal(normalizarComparacion(extra).reason, "campo_desconocido:fotos[0].puntos[0].peso");
  const noObj = clon(FICHA);
  noObj.fotos[0].puntos[0] = "x";
  assert.equal(normalizarComparacion(noObj).reason, "puntos_invalidos:fotos[0].puntos[0]");
  const etiqueta = clon(FICHA);
  etiqueta.fotos[0].puntos[0].label = 7;
  assert.equal(normalizarComparacion(etiqueta).reason, "puntos_invalidos:fotos[0].etiqueta_invalida:p1");
  for (const label of ["", "   ", "\t"]) {
    const vacia = clon(FICHA);
    vacia.fotos[0].puntos[0].label = label;
    assert.equal(normalizarComparacion(vacia).reason, "puntos_invalidos:fotos[0].etiqueta_invalida:p1", JSON.stringify(label));
  }
  const sinLabel = clon(FICHA);
  delete sinLabel.fotos[0].puntos[0].label;
  const normalizadaSinLabel = normalizarComparacion(sinLabel);
  assert.equal(normalizadaSinLabel.ok, true);
  assert.equal(normalizadaSinLabel.comparacion.fotos[0].puntos[0].label, "p1", "label ausente toma el id");
});

// ---------------------------------------------------------------- detección, registro y exportación

test("detectarJsonLocal: distingue manifiesto y ficha; rechaza esquemas desconocidos y JSON no reconocido", () => {
  const m = detectarJsonLocal(MANIFIESTO);
  assert.equal(m.ok, true);
  assert.equal(m.tipo, "manifiesto");
  assert.equal(m.manifiesto.fotos.length, 3);
  const c = detectarJsonLocal(FICHA, { presetsPermitidos: IDS_PRESETS });
  assert.equal(c.ok, true);
  assert.equal(c.tipo, "comparacion");
  assert.equal(c.comparacion.fotos.length, 2);
  const cs = detectarJsonLocal({ ...clon(FICHA), schema: "otra-cosa@1" });
  assert.equal(cs.ok, false);
  assert.equal(cs.reason, "esquema_desconocido:otra-cosa@1");
  assert.equal(detectarJsonLocal({}).tipo, null);
  assert.equal(detectarJsonLocal({}).reason, "json_local_no_reconocido");
  assert.equal(detectarJsonLocal(null).reason, "json_local_no_objeto");
  assert.equal(detectarJsonLocal({ fotos: [] }).reason, "json_local_no_reconocido");
  const ajena = { ...clon(FICHA), fotos: [{ foto: "otra", encuadre: { preset: "juego_motor", aspect: 1.5, encaje: "encaje" }, puntos: [] }] };
  assert.equal(detectarJsonLocal(ajena, { manifiesto: manifiestoNormalizado() }).reason, "foto_desconocida:otra");
});

test("registrarComparacion: añade, sustituye por foto y conserva el resto; rechaza registro inválido", () => {
  const opts = { presetsPermitidos: IDS_PRESETS, manifiesto: manifiestoNormalizado() };
  const vacia = registrarComparacion(null, { foto: "sintetica-frontal", encuadre: { preset: "juego_motor", aspect: 1.5, encaje: "encaje" }, puntos: [{ id: "p1", label: "A", render: [0.5, 0.5], photo: [0.5, 0.5] }] }, opts);
  assert.equal(vacia.ok, true);
  assert.equal(vacia.comparacion.fotos.length, 1);
  const dos = registrarComparacion(vacia.comparacion, { foto: "sintetica-lateral-01.jpg", encuadre: { preset: "comparacion", camara: { target: [1.2, 0.5, 0], yawDeg: 26, pitchDeg: 42, distance: 2.5 }, aspect: 1.3333, encaje: "recorte" }, puntos: [] }, opts);
  assert.equal(dos.ok, true);
  assert.deepEqual(dos.comparacion.fotos.map((f: any) => f.foto), ["sintetica-frontal", "sintetica-lateral-01.jpg"]);
  const sustituido = registrarComparacion(dos.comparacion, { foto: "sintetica-frontal", encuadre: { preset: "juego_bajos", aspect: 1.6, encaje: "recorte" }, puntos: [{ id: "p9", render: [0.1, 0.2], photo: [0.1, 0.25] }] }, opts);
  assert.equal(sustituido.ok, true);
  assert.equal(sustituido.comparacion.fotos.length, 2);
  assert.equal(sustituido.comparacion.fotos[0].encuadre.preset, "juego_bajos");
  assert.equal(sustituido.comparacion.fotos[0].puntos[0].id, "p9");
  assert.equal(sustituido.comparacion.fotos[0].puntos[0].label, "p9");
  assert.equal(sustituido.comparacion.fotos[1].foto, "sintetica-lateral-01.jpg");
  assert.equal(registrarComparacion(null, "x", opts).reason, "registro_no_objeto");
  assert.equal(registrarComparacion(null, { foto: "no-existe", encuadre: { preset: "juego_motor", aspect: 1.5, encaje: "encaje" }, puntos: [] }, opts).reason, "foto_desconocida:no-existe");
  const dominio = registrarComparacion(null, { foto: "sintetica-frontal", encuadre: { preset: "juego_motor", aspect: 1.5, encaje: "encaje" }, puntos: [], torque: 1 }, opts);
  assert.equal(dominio.reason, "clave_dominio_prohibida:fotos[0].torque");
  assert.equal(registrarComparacion({ schema: "mal", fotos: [] }, { foto: "sintetica-frontal", encuadre: { preset: "juego_motor", aspect: 1.5, encaje: "encaje" }, puntos: [] }, opts).ok, false);
});

test("serializarComparacion: canónica determinista (mismo contenido → misma cadena), idempotente y sin rutas", () => {
  const opts = { presetsPermitidos: IDS_PRESETS, manifiesto: manifiestoNormalizado() };
  const a = serializarComparacion(FICHA, opts);
  assert.equal(a.ok, true);
  assert.equal(typeof a.json, "string");
  assert.equal(a.json.endsWith("\n"), true);
  assert.equal(a.json.includes("\r"), false);
  const b = serializarComparacion(invertirClaves(FICHA), opts);
  assert.equal(b.ok, true);
  assert.equal(b.json, a.json, "reordenar claves no cambia la salida");
  assert.equal(serializarComparacion(FICHA, opts).json, a.json, "dos llamadas dan la misma cadena");
  const parseado = JSON.parse(a.json);
  assert.deepEqual(Object.keys(parseado), ["schema", "pack", "fotos", "notas"]);
  assert.deepEqual(Object.keys(parseado.fotos[0]), ["foto", "encuadre", "puntos", "nota"]);
  assert.deepEqual(Object.keys(parseado.fotos[0].encuadre), ["preset", "aspect", "encaje"]);
  assert.deepEqual(Object.keys(parseado.fotos[1].encuadre), ["preset", "camara", "aspect", "encaje"]);
  assert.deepEqual(Object.keys(parseado.fotos[1].encuadre.camara), ["target", "yawDeg", "pitchDeg", "distance", "fovYDeg", "shiftX", "shiftY"]);
  assert.deepEqual(Object.keys(parseado.fotos[0].puntos[0]), ["id", "label", "render", "photo"]);
  const round = normalizarComparacion(parseado, opts);
  assert.equal(round.ok, true);
  assert.equal(serializarComparacion(round.comparacion, opts).json, a.json);
  assert.equal(/fotos-vano|privado|Documents|[A-Za-z]:[\\/]|data:image|base64/i.test(a.json), false);
  const mal = serializarComparacion({ schema: COMPARISON_SCHEMA, fotos: "x" });
  assert.equal(mal.ok, false);
  assert.equal(mal.json, null);
  assert.equal(mal.reason, "fotos_invalidas");
  const dominio = serializarComparacion({ ...clon(FICHA), torque: 1 });
  assert.equal(dominio.ok, false);
  assert.equal(dominio.json, null);
});

// ---------------------------------------------------------------- cámara

test("resolverCamaraComparacion: los cinco presets GT86 coinciden con gamePresetCamera y usan bounds si la distancia es nula", () => {
  const presets = GT86_BAY_SCENE.presets;
  assert.equal(presets.length, 5);
  const general = presets.find((p: any) => p.id === "juego_general");
  assert.equal(general.distance, null);
  for (const preset of presets) {
    const res = resolverCamaraComparacion({ preset: preset.id }, { presets, bounds: BOUNDS });
    assert.equal(res.ok, true, preset.id + ": " + String(res.reason));
    const esperada = gamePresetCamera(preset, BOUNDS, { margin: 1.25 });
    assert.deepEqual(res.camara, { target: esperada.target, yaw: esperada.yaw, pitch: esperada.pitch, distance: esperada.distance, fovY: esperada.fovY });
  }
});

test("resolverCamaraComparacion: cámara propia en grados → radianes, fov por defecto 40° y desplazamiento de encuadre", () => {
  const camara = { target: [1.3, 0.5, -0.1], yawDeg: 26, pitchDeg: 42, distance: 2.4, shiftX: 0.3, shiftY: -0.1 };
  const res = resolverCamaraComparacion({ preset: "comparacion", camara }, {});
  assert.equal(res.ok, true);
  const base = createCamera({ target: [1.3, 0.5, -0.1], yaw: 26 * DEG, pitch: 42 * DEG, distance: 2.4, fovY: DEFAULT_FOV_Y });
  const esperada = applyGameShift(base, camara);
  assert.deepEqual(res.camara, { target: esperada.target, yaw: esperada.yaw, pitch: esperada.pitch, distance: esperada.distance, fovY: esperada.fovY });
  assert.equal(res.camara.fovY, (40 * Math.PI) / 180);
  assert.equal(res.camara.yaw, 26 * DEG);
  const res2 = resolverCamaraComparacion({ preset: "comparacion", camara: { target: [0, 0, 0], yawDeg: 0, pitchDeg: 0, distance: 3, fovYDeg: 60 } }, {});
  assert.equal(res2.ok, true);
  assert.equal(res2.camara.fovY, 60 * DEG);
  assert.deepEqual(res2.camara.target, [0, 0, 0]);
});

test("resolverCamaraComparacion: preset desconocido, cámara ausente o inválida y encuadre inválido fallan cerrado", () => {
  const presets = GT86_BAY_SCENE.presets;
  assert.equal(resolverCamaraComparacion({ preset: "no_existe" }, { presets, bounds: BOUNDS }).reason, "preset_desconocido:no_existe");
  assert.equal(resolverCamaraComparacion({ preset: "comparacion" }, {}).reason, "camara_no_declarada");
  assert.equal(resolverCamaraComparacion({ preset: "comparacion", camara: { target: [0, 0, 0], yawDeg: 0, pitchDeg: 0, distance: 0 } }, {}).reason, "camara_invalida:camara.distance");
  assert.equal(resolverCamaraComparacion({ preset: "comparacion", camara: { target: [0, 0], yawDeg: 0, pitchDeg: 0, distance: 1 } }, {}).reason, "camara_invalida:camara.target");
  assert.equal(resolverCamaraComparacion(null, {}).reason, "encuadre_invalido");
  assert.equal(resolverCamaraComparacion({ preset: " " }, {}).reason, "preset_invalido");
  // Preset de distancia nula sin bounds: gamePresetCamera usa su respaldo (5.8 m), no falla.
  const sinBounds = resolverCamaraComparacion({ preset: "juego_general" }, { presets });
  assert.equal(sinBounds.ok, true);
  assert.equal(sinBounds.camara.distance, 5.8);
});

// ---------------------------------------------------------------- bundle, privacidad y página

test("bundle: expone la API de comparación, evalúa el fixture sintético y no contiene fotos ni rutas privadas", () => {
  const source = readFileSync(BUNDLE_PATH, "utf8");
  const privados = [/fotos-vano/i, /manifest\.local/i, /comparacion\.local/i, /privado[\\/]/i, /Documents[\\/]/i, /C:\\Users/i, /C:\/Users/i, /\.jpe?g\b/i, /data:image/i];
  for (const token of privados) {
    assert.equal(token.test(source), false, "el bundle contiene un token no permitido: " + String(token));
  }
  const escena = readFileSync(join(ROOT, "src", "scenes", "gt86-bay.js"), "utf8");
  const sesion = readFileSync(join(ROOT, "src", "compare-session.js"), "utf8");
  for (const code of [escena, sesion]) {
    for (const token of privados) {
      assert.equal(token.test(code), false, "código del visor con token no permitido: " + String(token));
    }
  }
  assert.equal(/sintetica-frontal|sintetica-lateral/i.test(source), false, "el bundle no incluye nombres del fixture");
  const sandbox: Record<string, unknown> = {};
  runInNewContext(source, sandbox);
  const api = sandbox["GTViewer3D"] as any;
  assert.equal(api.COMPARISON_SCHEMA, "garagetwin/local-comparison@0.1");
  assert.deepEqual(Array.from(api.COMPARISON_ENCAJES), ["encaje", "recorte"]);
  assert.equal(api.PRESET_COMPARACION, "comparacion");
  for (const fn of ["normalizarManifiesto", "normalizarComparacion", "detectarJsonLocal", "coberturaPorZona", "buscarFotoManifiesto", "registrarComparacion", "serializarComparacion", "resolverCamaraComparacion", "createWebglRenderer", "cameraViewProj", "cameraFit", "cameraEye", "buscarClaveDominio"]) {
    assert.equal(typeof api[fn], "function", "falta en el bundle: " + fn);
  }
  assert.equal(typeof api.DEFAULT_FOV_Y, "number");
  assert.equal(typeof api.DEG, "number");
  const manifiesto = api.normalizarManifiesto(MANIFIESTO);
  assert.equal(manifiesto.ok, true);
  const ficha = api.detectarJsonLocal(FICHA, { presetsPermitidos: api.GT86_BAY_SCENE.presets.map((p: any) => p.id), manifiesto: manifiesto.manifiesto });
  assert.equal(ficha.ok, true);
  assert.equal(ficha.tipo, "comparacion");
  const cam = api.resolverCamaraComparacion({ preset: "juego_motor" }, { presets: api.GT86_BAY_SCENE.presets, bounds: BOUNDS });
  assert.equal(cam.ok, true);
  const evaluacion = api.evaluarComparacion(ficha.comparacion.fotos[0].puntos);
  assert.equal(evaluacion.ok, true);
  assert.equal(evaluacion.count, 3);
  assert.match(api.COMPARISON_NOTE, /informativo/);
  assert.equal(api.serializarComparacion(FICHA, { presetsPermitidos: api.GT86_BAY_SCENE.presets.map((p: any) => p.id), manifiesto: manifiesto.manifiesto }).ok, true);
  const vano = api.buildBay({ known: true });
  assert.ok(vano.parts.length >= 30, "el bundle sigue construyendo el vano desde la spec GT86");
});

test("fixtures sintéticos: solo JSON, sin imágenes, sin rutas privadas y sin datos reales", () => {
  for (const f of readdirSync(FIXTURES)) {
    assert.equal(/\.(?:jpe?g|png|webp|gif|heic|bmp|tiff?)$/i.test(f), false, "imagen en fixtures: " + f);
  }
  const texto = readFileSync(join(FIXTURES, "comparacion-synthetic.json"), "utf8") + readFileSync(join(FIXTURES, "manifiesto-synthetic.json"), "utf8");
  assert.equal(/data:image|base64|fotos-vano|privado[\\/]|Documents[\\/]|C:\\Users/i.test(texto), false);
  assert.match(texto, /sintétic/i);
  const ficha = JSON.parse(readFileSync(join(FIXTURES, "comparacion-synthetic.json"), "utf8"));
  const m = manifiestoNormalizado();
  const r = normalizarComparacion(ficha, { manifiesto: m, presetsPermitidos: IDS_PRESETS });
  assert.equal(r.ok, true);
  for (const registro of r.comparacion.fotos) {
    const ev = evaluarComparacion(registro.puntos);
    assert.equal(ev.ok, true);
    assert.equal(ev.count, registro.puntos.length);
  }
});

test("página de comparación: solo recursos locales, sin red ni almacenamiento, ids coherentes y avisos presentes", () => {
  const pageDir = join(ROOT, "tools", "compare-page");
  const html = readFileSync(join(pageDir, "index.html"), "utf8");
  const js = readFileSync(join(pageDir, "compare.js"), "utf8");
  const css = readFileSync(join(pageDir, "compare.css"), "utf8");
  const scripts = Array.from(html.matchAll(/<script\s+src="([^"]+)"/g)).map((m) => m[1]);
  assert.deepEqual(scripts, ["/demo/viewer-3d.bundle.js", "/compare/compare.js"]);
  assert.equal(/<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/i.test(html), false, "sin scripts en línea");
  assert.equal(/<style\b/i.test(html), false, "sin estilos en línea");
  assert.equal(/\sstyle="/i.test(html), false, "sin atributos style en línea (CSP style-src 'self')");
  assert.equal(/\son[a-z]+\s*=/i.test(html), false, "sin manejadores en línea");
  assert.match(html, /<meta charset="utf-8">/);
  assert.match(html, /<html lang="es">/);
  const prohibido = /\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|localStorage|sessionStorage|indexedDB|navigator\.serviceWorker/;
  assert.equal(prohibido.test(js), false, "el script de la página no usa red ni almacenamiento");
  assert.equal(prohibido.test(html), false, "la página no usa red ni almacenamiento");
  const urls = Array.from((js + html).matchAll(/https?:\/\/[^\s"'<>)]+/g)).map((m) => m[0]);
  assert.deepEqual(urls.filter((u) => u !== "http://www.w3.org/2000/svg"), [], "sin URLs externas (solo el namespace SVG)");
  assert.equal(/fotos-vano|C:\\Users|C:\/Users|Documents[\\/]/i.test(js + html + css), false, "la página no contiene rutas privadas ni del usuario");
  // Todos los ids que usa el script existen en el HTML; labels apuntan a controles existentes.
  const mIds = /var IDS = \[([\s\S]*?)\];/.exec(js);
  assert.ok(mIds !== null, "compare.js declara la lista IDS");
  const ids = Array.from(mIds[1].matchAll(/"([^"]+)"/g)).map((m) => m[1]);
  assert.ok(ids.length >= 60, "la lista IDS cubre todos los controles");
  const htmlIds = Array.from(html.matchAll(/\sid="([^"]+)"/g)).map((m) => m[1]);
  assert.equal(new Set(htmlIds).size, htmlIds.length, "sin ids duplicados en el HTML");
  for (const id of ids) assert.ok(htmlIds.includes(id), "falta id en index.html: " + id);
  for (const id of htmlIds) assert.ok(ids.includes(id) || /^t-/.test(id) || ["escenario", "comparador", "titulo-escenario"].includes(id), "id del HTML no usado por el script: " + id);
  for (const f of Array.from(html.matchAll(/\sfor="([^"]+)"/g)).map((m) => m[1])) assert.ok(htmlIds.includes(f), "label for sin control: " + f);
  // Entradas de archivo locales y evaluación delegada al bundle.
  assert.match(html, /id="input-foto" type="file" accept="image\/\*"/);
  assert.match(html, /id="input-json" type="file" accept="\.json,application\/json"/);
  for (const fn of ["V.detectarJsonLocal", "V.buscarFotoManifiesto", "V.coberturaPorZona", "V.registrarComparacion", "V.serializarComparacion", "V.resolverCamaraComparacion", "V.evaluarComparacion", "V.COMPARISON_NOTE", "V.buildBay", "V.createWebglRenderer"]) {
    assert.ok(js.includes(fn), "compare.js debe usar " + fn + " del bundle");
  }
  assert.equal(/Puntos de control de presentación: el error euclídeo/.test(js + html), false, "la nota no se duplica: se toma de COMPARISON_NOTE del bundle");
  assert.match(html, /id="nota-comparacion"/);
  assert.match(html, /id="canvas-render"/);
  assert.match(html, /role="status" aria-live="polite"/);
});

test("favicon de la herramienta: SVG original con autoría y condición de licencia registradas, sin recursos externos", () => {
  const svg = readFileSync(join(pageDirFavicon(), "favicon.svg"), "utf8");
  assert.match(svg, /^<!--[\s\S]*-->\s*<svg\b/, "comentario de autoría/licencia antes del SVG");
  assert.match(svg, /GarageTwin/);
  assert.match(svg, /Obra propia/i);
  assert.match(svg, /sin licencia pública elegida/i);
  assert.match(svg, /no procede de terceros/i);
  assert.equal(/https?:\/\/(?!www\.w3\.org\/2000\/svg)/.test(svg), false, "sin URLs externas");
  assert.match(svg, /<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 32 32">/);
  assert.match(svg, /<\/svg>\s*$/);
});

function pageDirFavicon(): string {
  return join(ROOT, "tools", "compare-page");
}

// ---------------------------------------------------------------- servidor de la herramienta

test("servidor de comparación: lista blanca exacta de rutas, Host admitido y redirecciones", () => {
  const index = resolveComparePath("/compare/index.html");
  assert.ok(index !== null && index.endsWith(join("compare-page", "index.html")));
  assert.ok(resolveComparePath("/compare/compare.js") !== null);
  assert.ok(resolveComparePath("/compare/compare.css") !== null);
  const bundle = resolveComparePath("/demo/viewer-3d.bundle.js");
  assert.ok(bundle !== null && bundle.endsWith(join("demo", "viewer-3d.bundle.js")));
  const malas = [
    "/", "/compare", "/compare/", "/demo/", "/demo/index.html", "/demo/demo.js", "/demo/demo.css",
    "/src/bay.js", "/src/index.js", "/tools/compare.ts", "/tools/serve.ts", "/package.json",
    "/compare/../package.json", "/compare/%2e%2e/%2e%2e/AGENTS.md", "/compare/..%2f..%2fAGENTS.md",
    "/demo/../package.json", "/demo/%2e%2e/%2e%2e/AGENTS.md", "/compare/..\\..\\package.json",
    "/privado/GT86/fotos-vano/manifest.local.json", "/fotos-vano/manifest.local.json",
    "/C:/Users/usuario/Documents/GarageTwin/privado/GT86/fotos-vano/manifest.local.json",
    "/compare/%00.js", "/demo/viewer-3d.bundle.js/", "/compare/index.html/", "/assets/models/mpgs/x.glb",
    "/compare/index.html%00", "/compare/%c0%ae%c0%ae/package.json",
  ];
  for (const ruta of malas) assert.equal(resolveComparePath(ruta), null, "ruta no permitida servida: " + ruta);
  for (const ruta of ["/compare/index.html", "/compare/compare.js", "/compare/compare.css", "/demo/viewer-3d.bundle.js"]) {
    const p = resolveComparePath(ruta);
    assert.ok(p !== null, ruta);
    assert.ok(p.startsWith(join(ROOT, "tools", "compare-page") + "\\") || p.startsWith(join(ROOT, "demo") + "\\"), "fuera de las carpetas permitidas: " + p);
    assert.equal(statSync(p).isFile(), true, "el recurso permitido existe: " + ruta);
    assert.equal(/privado|fotos-vano|Documents/i.test(p), false);
  }
  assert.equal(compareRedirectLocation("/"), "/compare/index.html");
  assert.equal(compareRedirectLocation("/compare"), "/compare/index.html");
  assert.equal(compareRedirectLocation("/compare/"), "/compare/index.html");
  assert.equal(compareRedirectLocation("/?x=1&y=2"), "/compare/index.html?x=1&y=2");
  assert.equal(compareRedirectLocation("/compare/index.html"), null);
  assert.equal(compareRedirectLocation("/privado/x"), null);
  assert.equal(isAllowedCompareHostHeader("127.0.0.1:4175", 4175), true);
  assert.equal(isAllowedCompareHostHeader("localhost:4175", 4175), true);
  assert.equal(isAllowedCompareHostHeader("[::1]:4175", 4175), true);
  assert.equal(isAllowedCompareHostHeader("127.0.0.1:9999", 4175), false);
  assert.equal(isAllowedCompareHostHeader("evil.example:4175", 4175), false);
  assert.equal(isAllowedCompareHostHeader("127.0.0.1", 4175), false);
  assert.equal(isAllowedCompareHostHeader(undefined, 4175), false);
  assert.equal(isAllowedCompareOriginHeader(undefined, 4175), true);
  assert.equal(isAllowedCompareOriginHeader("http://127.0.0.1:4175", 4175), true);
  assert.equal(isAllowedCompareOriginHeader("http://localhost:4175", 4175), true);
  assert.equal(isAllowedCompareOriginHeader("http://[::1]:4175", 4175), true);
  assert.equal(isAllowedCompareOriginHeader("http://evil.example", 4175), false);
  assert.equal(isAllowedCompareOriginHeader("http://127.0.0.1:9999", 4175), false);
  assert.equal(isAllowedCompareOriginHeader("https://127.0.0.1:4175", 4175), false);
  assert.equal(isAllowedCompareOriginHeader("null", 4175), false);
  assert.equal(isAllowedCompareSecFetchSiteHeader(undefined), true);
  assert.equal(isAllowedCompareSecFetchSiteHeader("same-origin"), true);
  assert.equal(isAllowedCompareSecFetchSiteHeader("none"), true);
  assert.equal(isAllowedCompareSecFetchSiteHeader("cross-site"), false);
  assert.equal(isAllowedCompareSecFetchSiteHeader("same-site"), false);
  assert.equal(isAllowedCompareSecFetchSiteHeader("otro"), false);
  assert.equal(COMPARE_SECURITY_HEADERS["x-frame-options"], "DENY");
  assert.equal(COMPARE_SECURITY_HEADERS["x-content-type-options"], "nosniff");
  assert.equal(COMPARE_SECURITY_HEADERS["referrer-policy"], "no-referrer");
  assert.match(COMPARE_SECURITY_HEADERS["content-security-policy"], /default-src 'self'/);
  assert.match(COMPARE_SECURITY_HEADERS["content-security-policy"], /connect-src 'none'/);
  assert.match(COMPARE_SECURITY_HEADERS["content-security-policy"], /img-src 'self' blob:/);
  assert.match(COMPARE_SECURITY_HEADERS["content-security-policy"], /frame-ancestors 'none'/);
});

type CompareServer = { origin: string; port: number; stop: () => Promise<void> };

async function startCompareServer(): Promise<CompareServer> {
  const child = spawn(process.execPath, [join(ROOT, "tools", "compare.ts"), "--puerto", "0"], { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"] });
  let output = "";
  const url = await new Promise<string>((resolvePromise, reject) => {
    const timer = setTimeout(() => reject(new Error("el servidor de comparación no arrancó: " + output)), 15000);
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
      reject(new Error("el servidor de comparación terminó antes de arrancar (" + String(code) + "): " + output));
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

test("servidor de comparación: 127.0.0.1, Host válido, GET/HEAD, solo lista blanca y nada de privado/", async () => {
  const server = await startCompareServer();
  try {
    const root = await fetch(server.origin + "/", { redirect: "manual" });
    assert.equal(root.status, 302);
    assert.equal(root.headers.get("location"), "/compare/index.html");
    assert.equal(root.headers.get("x-frame-options"), "DENY");
    assert.equal(root.headers.get("referrer-policy"), "no-referrer");
    assert.equal(root.headers.get("cache-control"), "no-store");
    const csp = root.headers.get("content-security-policy") ?? "";
    assert.match(csp, /connect-src 'none'/);
    assert.match(csp, /img-src 'self' blob:/);
    const conQuery = await fetch(server.origin + "/?x=1", { redirect: "manual" });
    assert.equal(conQuery.headers.get("location"), "/compare/index.html?x=1");

    const page = await fetch(server.origin + "/compare/index.html");
    assert.equal(page.status, 200);
    assert.match(page.headers.get("content-type") ?? "", /^text\/html/);
    assert.equal(page.headers.get("x-content-type-options"), "nosniff");
    const html = await page.text();
    assert.ok(html.includes('id="escenario"'));
    assert.ok(html.includes('id="input-foto"'));
    assert.ok(html.includes('id="input-json"'));
    assert.ok(html.includes("/demo/viewer-3d.bundle.js"));
    assert.ok(!html.includes("privado/GT86"));

    for (const [ruta, tipo, minimo] of [["/compare/compare.js", /^text\/javascript/, 10000], ["/compare/compare.css", /^text\/css/, 1000]] as Array<[string, RegExp, number]>) {
      const res = await fetch(server.origin + ruta);
      assert.equal(res.status, 200, ruta);
      assert.match(res.headers.get("content-type") ?? "", tipo);
      const body = await res.text();
      assert.ok(body.length >= minimo, ruta + " no debe estar vacío");
    }

    const bundleRes = await fetch(server.origin + "/demo/viewer-3d.bundle.js");
    assert.equal(bundleRes.status, 200);
    assert.match(bundleRes.headers.get("content-type") ?? "", /^text\/javascript/);
    assert.equal(bundleRes.headers.get("content-length"), String(statSync(BUNDLE_PATH).size));
    assert.equal((await bundleRes.text()).length > 500000, true);

    const head = await fetch(server.origin + "/compare/index.html", { method: "HEAD" });
    assert.equal(head.status, 200);
    assert.equal(await head.text(), "");
    assert.ok(Number(head.headers.get("content-length")) > 0);

    for (const ruta of ["/compare/", "/compare"]) {
      const res = await fetch(server.origin + ruta, { redirect: "manual" });
      assert.equal(res.status, 302, ruta);
      assert.equal(res.headers.get("location"), "/compare/index.html");
      assert.equal(/<a href=/i.test(await res.text()), false, "sin listado de directorio");
    }
    const fuera = [
      "/demo/index.html", "/demo/demo.js", "/demo/demo.css", "/demo/", "/src/bay.js", "/src/index.js",
      "/tools/compare.ts", "/tools/serve.ts", "/package.json", "/compare/..%2f..%2fAGENTS.md",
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
      { path: "/compare/..\\..\\package.json", esperado: 404 },
      { path: "/compare/%00.js", esperado: 404 },
      { path: "/compare/..%2f..%2fAGENTS.md", esperado: 404 },
      { path: "/privado/GT86/fotos-vano/manifest.local.json", esperado: 404 },
      { path: "/compare/index.html", host: "evil.example", esperado: 403 },
      { path: "/compare/index.html", host: "127.0.0.1:1", esperado: 403 },
      { metodo: "POST", path: "/compare/index.html", esperado: 405 },
      { metodo: "PUT", path: "/compare/index.html", esperado: 405 },
    ];
    for (const caso of casos) {
      const res = await rawRequest(server.port, { method: caso.metodo ?? "GET", path: caso.path, host: caso.host });
      assert.equal(res.status, caso.esperado, JSON.stringify(caso));
      assert.equal(res.headers["cache-control"], "no-store", JSON.stringify(caso) + " debe llevar cache-control: no-store");
      assert.equal(res.headers["x-content-type-options"], "nosniff", JSON.stringify(caso));
      assert.equal(res.headers["x-frame-options"], "DENY", JSON.stringify(caso));
      assert.equal(res.headers["referrer-policy"], "no-referrer", JSON.stringify(caso));
    }
    // El servidor no expone ningún listado ni índice de las carpetas que sirve.
    const raiz = await rawRequest(server.port, { path: "/" });
    assert.equal(raiz.status, 302);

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
      const res = await rawRequest(server.port, { path: "/compare/index.html", headers: caso.headers });
      assert.equal(res.status, caso.esperado, caso.nombre);
      assert.equal(res.headers["cache-control"], "no-store", caso.nombre);
      assert.equal(res.headers["x-content-type-options"], "nosniff", caso.nombre);
      assert.equal(res.headers["x-frame-options"], "DENY", caso.nombre);
      assert.equal(res.headers["referrer-policy"], "no-referrer", caso.nombre);
      if (caso.esperado === 403) assert.equal(/doctype|viewer-3d/i.test(res.body), false, caso.nombre + " no debe servir la página");
      else assert.match(res.body, /<!doctype html>/i, caso.nombre);
    }
  } finally {
    await server.stop();
  }
});

test("servidor de comparación: puerto inválido o argumento desconocido sale con código 2", async () => {
  const { spawnSync } = await import("node:child_process");
  for (const args of [["--puerto", "99999"], ["--puerto", "abc"], ["--otro"], ["--puerto"]]) {
    const res = spawnSync(process.execPath, [join(ROOT, "tools", "compare.ts"), ...args], { cwd: ROOT, encoding: "utf8", timeout: 10000 });
    assert.equal(res.status, 2, "args " + JSON.stringify(args) + " → código " + String(res.status));
  }
});
