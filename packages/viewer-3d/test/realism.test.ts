// packages/viewer-3d/test/realism.test.ts
// Pruebas de la tercera pasada de realismo (GT-141): modelo PBR determinista, tone mapping,
// materiales por vértice, oclusión de cavidad, detalle geométrico y presupuesto del vano.
// No compilan shaders ni dibujan píxeles: comprueban la lógica pura y la geometría.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { BAY_TRIANGLE_BUDGET, buildBay } from "../src/bay.js";
import { addBox, addQuad, buildGeometry, createBuilder, setMaterial } from "../src/geometry.js";
import { addRevolve } from "../src/detail.js";
import {
  KEY_DIR,
  LIGHT_BAY,
  LIGHT_TECHNICAL,
  SOFTBOXES,
  SURFACES,
  SURFACE_DETAIL,
  WORKSHOP_GROUND,
  WORKSHOP_SKY,
  acesTone,
  detailWeight,
  gammaEncode,
  hash31,
  pbrGlsl,
  shadePbr,
  valueNoise3,
} from "../src/light-rig.js";
import { shadowMatrixForBox } from "../src/renderer-webgl.js";
import { transformPoint4 } from "../src/math3d.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const byId = (parts: any[], id: string): any => parts.find((p) => p.id === id);

function toLinear(display: number[]): [number, number, number] {
  return [Math.pow(display[0], 2.2), Math.pow(display[1], 2.2), Math.pow(display[2], 2.2)];
}

const lum = (rgb: number[]): number => 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];

test("PBR: tone mapping fílmico y gamma monótonos, con negro y blanco acotados", () => {
  assert.equal(acesTone(0), 0);
  assert.ok(acesTone(0.18) > 0.1 && acesTone(0.18) < 0.3, "gris medio fílmico: " + acesTone(0.18).toFixed(3));
  assert.ok(acesTone(1) > 0.7 && acesTone(1) < 1, "un reflejo de 1.0 no se quema: " + acesTone(1).toFixed(3));
  assert.ok(acesTone(8) > 0.9 && acesTone(8) <= 1, "las luces muy fuertes se comprimen sin pasar de 1");
  let prev = -1;
  for (const x of [0, 0.05, 0.2, 0.5, 1, 2, 5, 20]) {
    const v = acesTone(x);
    assert.ok(v >= 0 && v <= 1 && v >= prev, "monótona en " + x);
    prev = v;
  }
  assert.equal(gammaEncode(0), 0);
  assert.ok(Math.abs(gammaEncode(0.5) - Math.pow(0.5, 1 / 2.2)) < 1e-12);
});

test("PBR: ruido y reflejo de entorno deterministas (sin Math.random)", () => {
  assert.equal(valueNoise3(1.2, 3.4, 5.6), valueNoise3(1.2, 3.4, 5.6));
  for (const [x, y, z] of [[0.1, 0.2, 0.3], [12.7, -4.2, 8.9], [520.1, 343.4, 70.2]]) {
    const n = valueNoise3(x, y, z);
    assert.ok(n >= 0 && n <= 1, "ruido en [0,1]: " + n);
  }
  assert.notEqual(hash31(0.1, 0.2, 0.3), hash31(0.2, 0.1, 0.3));
  assert.equal(SOFTBOXES.length, 3, "tres softboxes para reflejos");
  for (const sb of SOFTBOXES) {
    assert.ok(Math.abs(Math.hypot(sb.dir[0], sb.dir[1], sb.dir[2]) - 1) < 1e-6, "dirección unitaria");
    assert.ok(sb.intensity > 1 && sb.halfW > 0 && sb.halfH > 0);
  }
  assert.ok(KEY_DIR[1] > 0.5, "luz clave desde arriba");
  assert.equal(LIGHT_TECHNICAL.pbr, 0, "el modelo técnico conserva la fórmula original");
  assert.equal(LIGHT_BAY.pbr, 1, "el vano usa PBR");
});

test("PBR: el cromo refleja los softboxes, el plástico negro es oscuro y la rugosidad abre el brillo", () => {
  const base = {
    world: [1.2, 0.5, 0.2],
    ao: 1,
    shadow: 1,
    light: LIGHT_BAY,
    sky: WORKSHOP_SKY,
    ground: WORKSHOP_GROUND,
    detail: true,
  };
  const p1 = shadePbr({ ...base, albedo: toLinear([0.56, 0.58, 0.61]), metallic: 0.8, roughness: 0.45, surface: SURFACES.castAlu, n: [0.2, 0.95, 0.2], v: [0.3, 0.8, 0.5] });
  const p2 = shadePbr({ ...base, albedo: toLinear([0.56, 0.58, 0.61]), metallic: 0.8, roughness: 0.45, surface: SURFACES.castAlu, n: [0.2, 0.95, 0.2], v: [0.3, 0.8, 0.5] });
  assert.deepEqual(p1, p2, "determinista");
  // Plástico negro: sigue siendo oscuro tras ACES+gamma (no es un gris lavado).
  const black = shadePbr({ ...base, albedo: toLinear([0.1, 0.105, 0.115]), metallic: 0.02, roughness: 0.62, surface: SURFACES.plastic, n: [-0.4, 0.8, 0.45], v: [0.4, 0.6, 0.7] });
  assert.ok(lum(black) < 0.32, "plástico negro oscuro: " + lum(black).toFixed(3));
  // Amarillo de tapa apagado: saturado pero no fluorescente.
  const yellow = shadePbr({ ...base, albedo: toLinear([0.86, 0.68, 0.14]), metallic: 0.03, roughness: 0.52, surface: SURFACES.painted, n: [0.1, 0.95, 0.3], v: [0.2, 0.9, 0.4] });
  assert.ok(yellow[0] > yellow[1] && yellow[1] > yellow[2] && lum(yellow) < 0.92, "amarillo apagado: " + yellow.map((v) => v.toFixed(2)).join(","));
  // Cromo: un reflejo que apunta al panel cenital es mucho más brillante que uno que mira al
  // suelo oscuro; el chrome pulido conserva contraste alto.
  const chromeBase = { ...base, albedo: toLinear([0.9, 0.92, 0.95]), metallic: 0.97, roughness: 0.1, surface: SURFACES.polished };
  const up = shadePbr({ ...chromeBase, n: [0, 1, 0], v: [0, 1, 0] });
  const down = shadePbr({ ...chromeBase, n: [0, -1, 0], v: [0.05, -1, 0.05] });
  assert.ok(lum(up) > lum(down) + 0.35, "el cromo refleja el panel cenital frente al suelo: " + lum(up).toFixed(2) + " vs " + lum(down).toFixed(2));
  assert.ok(lum(up) > 0.6, "el cromo se lee brillante: " + lum(up).toFixed(2));
  // Más rugosidad reparte el brillo directo: el especular de una luz puntual baja.
  const sharp = shadePbr({ ...base, albedo: [0.2, 0.2, 0.2], metallic: 0, roughness: 0.15, surface: 0, n: [0, 1, 0], v: [0.5, 0.8, 0.3], detail: false });
  const rough = shadePbr({ ...base, albedo: [0.2, 0.2, 0.2], metallic: 0, roughness: 0.85, surface: 0, n: [0, 1, 0], v: [0.5, 0.8, 0.3], detail: false });
  assert.notDeepEqual(sharp, rough, "la rugosidad cambia el resultado");
  // La sombra de la luz clave oscurece la superficie (la luz proyectada no atraviesa piezas).
  const lit = shadePbr({ ...base, albedo: [0.4, 0.4, 0.4], metallic: 0, roughness: 0.6, surface: 0, n: [0, 1, 0], v: [0.5, 0.8, 0.3], detail: false, shadow: 1 });
  const shadowed = shadePbr({ ...base, albedo: [0.4, 0.4, 0.4], metallic: 0, roughness: 0.6, surface: 0, n: [0, 1, 0], v: [0.5, 0.8, 0.3], detail: false, shadow: 0 });
  assert.ok(lum(shadowed) < lum(lit) - 0.1, "la sombra se nota: " + lum(lit).toFixed(2) + " → " + lum(shadowed).toFixed(2));
  // La oclusión por vértice también se nota en el ambiente.
  const occ = shadePbr({ ...base, albedo: [0.4, 0.4, 0.4], metallic: 0, roughness: 0.6, surface: 0, n: [0, 1, 0], v: [0.5, 0.8, 0.3], detail: false, shadow: 0, ao: 0.4 });
  assert.ok(lum(occ) < lum(shadowed) - 0.01, "la oclusión oscurece el ambiente");
});

test("geometría: oclusión de cavidad (AO) en pliegues cóncavos y planos limpios", () => {
  const plane = createBuilder();
  addQuad(plane, [0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1], [0.5, -1, 0.5]);
  const pg = buildGeometry(plane);
  assert.ok(pg.ao !== undefined && pg.ao.length === pg.normals.length / 3, "AO por vértice");
  for (const v of pg.ao) assert.ok(Math.abs(v - 1) < 1e-6, "plano sin oclusión: " + v);
  // Canal en L (suelo + pared interior): la arista cóncava se oscurece.
  const trough = createBuilder();
  addQuad(trough, [0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1], [0.5, -1, 0.5]);
  addQuad(trough, [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1], [0.5, 0.5, 2]);
  const tg = buildGeometry(trough);
  let minAo = 1;
  let maxAo = 0;
  for (const v of tg.ao) {
    minAo = Math.min(minAo, v);
    maxAo = Math.max(maxAo, v);
  }
  assert.ok(minAo < 0.75, "arista cóncava oscurecida: " + minAo.toFixed(3));
  assert.ok(maxAo > 0.99, "zonas planas sin oclusión: " + maxAo.toFixed(3));
  for (const v of tg.ao) assert.ok(v >= 0.3 && v <= 1, "AO acotada: " + v);
});

test("geometría: materiales por vértice (color, metallic, roughness, superficie, AO) por sub-zonas", () => {
  const bay = buildBay({ known: true, activePart: "tapa_llenado" });
  const matsOf = (id: string) => {
    const g = byId(bay.parts, id).geometry;
    assert.ok(g.mats !== undefined && g.colors !== undefined, id + " lleva material por vértice");
    const verts = g.positions.length / 3;
    assert.equal(g.colors.length, verts * 3, id + " colores por vértice");
    assert.equal(g.mats.length, verts * 4, id + " mats por vértice");
    assert.equal(g.ao.length, verts, id + " AO por vértice");
    return g;
  };
  for (const id of ["bay_motor", "bay_motor_tapas", "bay_motor_admision", "bay_motor_frente", "bay_bateria", "bay_torretas", "bay_filtro_aceite", "bay_carter", "bay_tapa_llenado"]) {
    const g = matsOf(id);
    let minM = 1, maxM = 0, minR = 1, maxR = 0, minAo = 1, maxAo = 0;
    let minS = 99, maxS = -1;
    for (let v = 0; v < g.positions.length / 3; v++) {
      const m = g.mats[v * 4], r = g.mats[v * 4 + 1], s = g.mats[v * 4 + 2], a = g.mats[v * 4 + 3];
      assert.ok(Number.isFinite(m) && m >= 0 && m <= 1, id + " metallic en rango");
      assert.ok(Number.isFinite(r) && r >= 0 && r <= 1, id + " roughness en rango");
      assert.ok(Number.isFinite(s) && s >= 0 && s <= 7, id + " superficie válida");
      assert.ok(Number.isFinite(a) && a >= 0.3 && a <= 1, id + " AO en rango");
      assert.equal(a, g.ao[v], id + " AO coherente entre mats.w y ao");
      minM = Math.min(minM, m); maxM = Math.max(maxM, m);
      minR = Math.min(minR, r); maxR = Math.max(maxR, r);
      minS = Math.min(minS, s); maxS = Math.max(maxS, s);
      minAo = Math.min(minAo, a); maxAo = Math.max(maxAo, a);
    }
    assert.ok(maxM - minM > 0.2 || maxR - minR > 0.1 || maxS !== minS, id + " mezcla varios acabados: M " + minM.toFixed(2) + "-" + maxM.toFixed(2));
    void minAo; void maxAo;
  }
  // La tapa de balancines mezcla plástico negro, goma y acero (bobinas, tornillos, PCV).
  const tapas = matsOf("bay_motor_tapas");
  const seen = new Set<string>();
  let hasSteel = false;
  let hasDarkPlastic = false;
  let hasRubber = false;
  for (let v = 0; v < tapas.positions.length / 3; v++) {
    const m = tapas.mats[v * 4], r = tapas.mats[v * 4 + 1], s = tapas.mats[v * 4 + 2];
    const cr = tapas.colors[v * 3], cg = tapas.colors[v * 3 + 1], cb = tapas.colors[v * 3 + 2];
    seen.add(Math.round(m * 100) + "/" + Math.round(r * 100) + "/" + Math.round(s));
    if (m > 0.85 && s === SURFACES.brushed) hasSteel = true;
    if (m < 0.1 && r > 0.5 && cr < 0.16) hasDarkPlastic = true;
    if (s === SURFACES.rubber) hasRubber = true;
  }
  assert.ok(hasSteel && hasDarkPlastic && hasRubber, "tapa: acero + plástico negro + goma");
  assert.ok(seen.size >= 4, "al menos cuatro combinaciones de material en la tapa: " + seen.size);
  // Filtro azul profundo (no azul de juguete) y tapa amarilla apagada.
  const filtro = matsOf("bay_filtro_aceite");
  let bDom = 0;
  for (let v = 0; v < filtro.positions.length / 3; v++) {
    if (filtro.colors[v * 3 + 2] > filtro.colors[v * 3] + 0.3) bDom++;
  }
  assert.ok(bDom > filtro.positions.length / 3 * 0.4, "filtro con cuerpo azul dominante");
  // Grietas/recovecos del vano: el AO baja de 1 en alguna pieza (las uniones se oscurecen).
  let anyOccluded = 0;
  for (const part of bay.parts) {
    const g = part.geometry;
    if (g.ao === undefined) continue;
    for (const v of g.ao) if (v < 0.85) { anyOccluded++; break; }
  }
  assert.ok(anyOccluded >= 8, "varias piezas con recovecos ocluidos: " + anyOccluded);
});

test("geometría: la tercera pasada añade detalle donde mira la cámara (sin salir del presupuesto)", () => {
  const bay = buildBay({ known: true, filterNew: true, plugInstalled: true, gasketNew: true });
  const count = (id: string): number => byId(bay.parts, id).geometry.triangleCount;
  // GT-151: tapas bajas bajo el colector con 2 bobinas por bancada (4 en total), colector con
  // 4 conductos + tapa moldeada + mariposa + conducto corrugado ancho, y torretas en copa con
  // tapa central y 3 espárragos: siguen siendo piezas de detalle alto, sin low poly.
  assert.ok(count("bay_motor_tapas") >= 3500, "tapas con 2 bobinas por bancada, latiguillos, canal de cables y PCV: " + count("bay_motor_tapas"));
  assert.ok(count("bay_motor_admision") >= 5000, "admisión con 4 conductos, tapa moldeada, mariposa y conducto corrugado: " + count("bay_motor_admision"));
  assert.ok(count("bay_motor_frente") >= 3600, "tapa de distribución con más tornillería y sensores: " + count("bay_motor_frente"));
  assert.ok(count("bay_motor") >= 2800, "bloque con tapones de galería y sensor: " + count("bay_motor"));
  assert.ok(count("bay_torretas") >= 4500, "torretas en copa con tapa central, 3 espárragos y refuerzos: " + count("bay_torretas"));
  assert.ok(count("bay_abrazaderas") >= 3800, "abrazaderas tipo resorte: " + count("bay_abrazaderas"));
  assert.ok(count("bay_filtro_aceite") >= 2200, "filtro con banda acanalada fina: " + count("bay_filtro_aceite"));
  assert.ok(count("bay_tapa_llenado") >= 2400, "tapa con junta, lengüeta y estrías: " + count("bay_tapa_llenado"));
  assert.ok(count("bay_carter") >= 1700, "cárter con esquinas más suaves y jefe: " + count("bay_carter"));
  // Herramienta en mano: cromo + empuñadura de goma en la misma pieza, con remaches.
  const withWrench = buildBay({ known: true, filterRemoved: true, tool: { kind: "llave", part: "union_filtro" } });
  const tool = byId(withWrench.parts, "bay_herramienta_llave");
  assert.ok(tool !== undefined && tool.geometry.mats !== undefined, "llave con materiales por vértice");
  let chrome = 0;
  let grip = 0;
  for (let v = 0; v < tool.geometry.positions.length / 3; v++) {
    const m = tool.geometry.mats[v * 4], r = tool.geometry.mats[v * 4 + 1], s = tool.geometry.mats[v * 4 + 2];
    if (m >= 0.9 && r <= 0.15 && s === SURFACES.polished) chrome++;
    if (s === SURFACES.rubber && m < 0.1) grip++;
  }
  assert.ok(chrome > 1000 && grip > 300, "llave: cromo pulido (" + chrome + ") + empuñadura de goma (" + grip + ")");
  // Presupuesto: base y estado más cargado por debajo del límite, con margen y sin bajar a low poly.
  const base = buildBay({ known: true });
  const loaded = buildBay({
    known: true, plugInstalled: true, gasketNew: true, trayOut: true, draining: true, filling: true,
    filterRemoved: true, filterNew: true, dipstickPulled: true,
    tool: { kind: "llave_dinamometrica", part: "tapon_vaciado" },
    use: { part: "tapon_vaciado", gesture: "girar", toolKind: "llave_dinamometrica", seq: 1 },
  });
  const baseTris = base.parts.reduce((n: number, p: any) => n + p.geometry.triangleCount, 0);
  const loadedTris = loaded.parts.reduce((n: number, p: any) => n + p.geometry.triangleCount, 0);
  assert.ok(baseTris >= 65000, "base con detalle realista (≥ 65 000): " + baseTris);
  assert.ok(loadedTris > baseTris, "el estado cargado añade piezas: " + loadedTris + " > " + baseTris);
  assert.ok(loadedTris < BAY_TRIANGLE_BUDGET, "cargado dentro del presupuesto: " + loadedTris + " < " + BAY_TRIANGLE_BUDGET);
  assert.ok(BAY_TRIANGLE_BUDGET - loadedTris >= 50000, "margen holgado: " + (BAY_TRIANGLE_BUDGET - loadedTris));
  assert.ok(BAY_TRIANGLE_BUDGET <= 200000, "presupuesto acotado: " + BAY_TRIANGLE_BUDGET);
});

test("renderer: el mapa de sombras direccional encuadra la caja de piezas y es determinista", () => {
  const box = { min: [0.68, 0.31, -0.755], max: [1.84, 0.8, 0.755] };
  const m1 = shadowMatrixForBox(box, [KEY_DIR[0], KEY_DIR[1], KEY_DIR[2]]);
  const m2 = shadowMatrixForBox(box, [KEY_DIR[0], KEY_DIR[1], KEY_DIR[2]]);
  assert.deepEqual(m1, m2, "matriz determinista");
  for (let i = 0; i < 8; i++) {
    const p = [i & 1 ? box.max[0] : box.min[0], i & 2 ? box.max[1] : box.min[1], i & 4 ? box.max[2] : box.min[2]];
    const c = transformPoint4(m1, p);
    const x = (c[0] / c[3]) * 0.5 + 0.5;
    const y = (c[1] / c[3]) * 0.5 + 0.5;
    const z = (c[2] / c[3]) * 0.5 + 0.5;
    assert.ok(x > 0 && x < 1 && y > 0 && y < 1, "esquina dentro del mapa: " + x.toFixed(3) + "," + y.toFixed(3));
    assert.ok(z > 0 && z < 1, "profundidad dentro del rango [0,1]: " + z.toFixed(3));
  }
});

function listSrc(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listSrc(full));
    else if (full.endsWith(".js")) out.push(full);
  }
  return out;
}

test("realismo determinista: sin Math.random en src/ y shader PBR con sombras, ACES y softboxes", () => {
  const files = listSrc(join(ROOT, "src"));
  assert.ok(files.length >= 15, "módulos del visor: " + files.length);
  for (const file of files) {
    const code = readFileSync(file, "utf8");
    assert.equal(/\bMath\.random\b/.test(code), false, file + " usa Math.random");
  }
  const renderer = readFileSync(join(ROOT, "src", "renderer-webgl.js"), "utf8");
  for (const token of ["uShadowMap", "shadowFactor", "acesTone", "envReflection", "pbrDirect", "vnoise", "uRim", "uPbr", "uVertexMat", "uSurface"]) {
    assert.ok(renderer.includes(token), "renderer-webgl.js contiene " + token);
  }
  const rig = readFileSync(join(ROOT, "src", "light-rig.js"), "utf8");
  for (const token of ["SOFTBOXES", "SURFACE_DETAIL", "acesTone", "envReflection", "shadePbr"]) {
    assert.ok(rig.includes(token), "light-rig.js contiene " + token);
  }
  // El AO de cavidad no depende de la caja (no usa addBox con material).
  const b = createBuilder();
  setMaterial(b, { color: [0.2, 0.2, 0.2], metallic: 0, roughness: 0.5, surface: 2 });
  addBox(b, [0, 0, 0], [0.1, 0.1, 0.1]);
  const g = buildGeometry(b);
  assert.ok(Math.abs(g.colors[0] - 0.2) < 1e-6, "material por vértice aplicado");
  assert.equal(g.mats[2], 2, "superficie por vértice aplicada");
  const r = createBuilder();
  addRevolve(r, { center: [0, 0, 0], axis: "y", segments: 24, profile: [[0.04, 0], [0.04, 0.1]] });
  const rg = buildGeometry(r);
  assert.ok(rg.ao !== undefined && rg.ao.length === rg.positions.length / 3);
});

test("PBR (cuarta pasada): paridad shadePbr/GLSL para surface 7 (brillo), polvo y LOD anti-aliasing del grano", () => {
  // P3-01: SURFACES.brillo tiene id 7 y el GLSL genera su rama con los mismos parámetros que shadePbr.
  assert.equal(SURFACES.brillo, 7);
  assert.ok(SURFACE_DETAIL[7].freq > 0, "SURFACE_DETAIL[7] existe");
  const glsl = pbrGlsl();
  for (const id of [1, 2, 3, 4, 5, 6, 7]) {
    assert.ok(glsl.detailBranch.includes("abs(surf - " + id.toFixed(6) + ")"), "rama GLSL para la superficie " + id);
  }
  assert.ok(glsl.detailBranch.includes("freq = 1200.000000") && glsl.detailBranch.includes("bump = 0.060000"), "rama de brillo con los parámetros de SURFACE_DETAIL[7]");
  const base = { albedo: [0.5, 0.5, 0.5], metallic: 0.2, roughness: 0.4, n: [0, 0, 1], v: [0, 0, 1], world: [1.234, 0.567, 0.891], ao: 1, shadow: 1, light: LIGHT_BAY, sky: WORKSHOP_SKY, ground: WORKSHOP_GROUND, detail: true };
  const smooth = { ...base, surface: SURFACES.smooth };
  const brillo = { ...base, surface: SURFACES.brillo };
  // De cerca (0,15 mm/px → 0,18 ciclos/px) el grano de brillo se aplica y difiere del liso.
  const near = { pixelAngle: 0.001, viewDistance: 0.15 };
  const closeB = shadePbr({ ...brillo, ...near }, [0, 0, 0]);
  const closeS = shadePbr({ ...smooth, ...near }, [0, 0, 0]);
  const diff = Math.abs(closeB[0] - closeS[0]) + Math.abs(closeB[1] - closeS[1]) + Math.abs(closeB[2] - closeS[2]);
  assert.ok(diff > 1e-4, "de cerca brillo ≠ liso (detalle aplicado): " + diff);
  // De lejos (3 mm/px → 3,6 ciclos/px) el peso LOD es 0: el resultado coincide con liso y con detail=false.
  const far = { pixelAngle: 0.001, viewDistance: 3.0 };
  const farB = shadePbr({ ...brillo, ...far }, [0, 0, 0]);
  const farS = shadePbr({ ...smooth, ...far }, [0, 0, 0]);
  assert.deepEqual(farB, farS, "el LOD apaga el grano de lejos (sin moteado)");
  assert.deepEqual(shadePbr({ ...brillo, ...far, detail: false }, [0, 0, 0]), farS, "de lejos equivale a sin detalle");
  assert.equal(detailWeight(0), 1);
  assert.equal(detailWeight(0.25), 1);
  assert.equal(detailWeight(0.7), 0);
  assert.equal(detailWeight(2), 0);
  assert.ok(detailWeight(0.4) > 0 && detailWeight(0.4) < 1);
  // El GLSL usa el mismo criterio (uPixelAngle + smoothstep(0.25, 0.7)) y el renderer pasa el uniforme.
  const src = readFileSync(new URL("../src/renderer-webgl.js", import.meta.url), "utf8");
  assert.match(src, /uniform float uPixelAngle;/);
  assert.match(src, /float dw = 1\.0 - smoothstep\(0\.25, 0\.7, freq \* foot\);/);
  assert.match(src, /gl\.uniform1f\(u\.pixelAngle/);
  assert.match(src, /normalize\(nrm\) \* 0\.003/);
  assert.match(src, /float bias = uShadowBias \* \(1\.0 \+ 3\.0 \* \(1\.0 - ndl\)\);/);
  // Polvo: una sola mezcla por canal en la vista previa (paridad con el mix() del GLSL).
  const lightSrc = readFileSync(new URL("../src/light-rig.js", import.meta.url), "utf8");
  assert.equal((lightSrc.match(/albedo\[1\] \+= \(DUST_COLOR\[1\]/g) ?? []).length, 1, "polvo aplicado una sola vez en el canal verde");
});
