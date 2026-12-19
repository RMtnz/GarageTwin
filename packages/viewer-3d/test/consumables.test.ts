// packages/viewer-3d/test/consumables.test.ts
// Pruebas de presentación de consumibles, residuos y orden del taller (GT-133 visual) en el vano:
// piezas propias en el suelo que solo se construyen con su bandera, no suben con el elevador, son
// deterministas, no llevan cifras ni marcas y caben en el presupuesto de triángulos del vano.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  BAY_CONSUMABLE_POSITIONS,
  BAY_TRIANGLE_BUDGET,
  buildBay,
  resolveBayState,
} from "../src/bay.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const BAY_SRC = join(HERE, "..", "src", "bay.js");

const NUEVAS = [
  { flag: "oilBottle", id: "bay_garrafa_aceite", label: "garrafa de aceite nuevo" },
  { flag: "filterBox", id: "bay_caja_filtro", label: "caja con filtro nuevo" },
  { flag: "gasketTray", id: "bay_bandeja_junta", label: "bandeja con la junta nueva" },
  { flag: "rag", id: "bay_trapo", label: "trapo plegado" },
] as const;

function partById(built: { parts: any[] }, id: string): any {
  return built.parts.find((p) => p.id === id);
}

function assertGeometryValid(part: any, name: string): void {
  const g = part.geometry;
  assert.ok(g.triangleCount > 60, name + ": geometría de detalle suficiente (" + g.triangleCount + " tris)");
  assert.equal(g.positions.length % 9, 0, name + ": posiciones por triángulos");
  for (const v of g.positions) assert.ok(Number.isFinite(v), name + ": posiciones finitas");
  for (const v of g.normals) assert.ok(Number.isFinite(v), name + ": normales finitas");
  const { min, max } = g.aabb;
  for (let i = 0; i < 3; i++) {
    assert.ok(Number.isFinite(min[i]) && Number.isFinite(max[i]), name + ": caja finita");
    assert.ok(min[i] <= max[i], name + ": caja ordenada");
  }
  assert.ok(min[1] >= -1e-6, name + ": no atraviesa el suelo (min y = " + min[1].toFixed(4) + ")");
  assert.ok(part.alpha === 1 && part.cull === false, name + ": opaca y visible por ambas caras");
  assert.ok(part.metallic >= 0 && part.metallic <= 1 && part.roughness >= 0 && part.roughness <= 1, name + ": PBR en rango");
  assert.equal(part.pickId, null, name + ": no es pulsable (solo presentación)");
  assert.equal(part.lifted, false, name + ": no sube con el elevador");
  assert.equal(/\d/.test(String(part.label)), false, name + ": la etiqueta no lleva cifras: " + part.label);
}

test("consumibles (GT-133 visual): sin bandera no existen; con bandera son piezas propias en el suelo", () => {
  const base = buildBay({ known: true });
  for (const n of NUEVAS) {
    assert.equal(partById(base, n.id), undefined, n.label + ": no se inventa sin bandera");
  }

  for (const n of NUEVAS) {
    const state = resolveBayState({ known: true, [n.flag]: true });
    assert.equal((state as any)[n.flag], true, "bandera normalizada: " + n.flag);
    const built = buildBay({ known: true, [n.flag]: true });
    const part = partById(built, n.id);
    assert.ok(part !== undefined, n.label + ": se construye con su bandera");
    assertGeometryValid(part, n.id);
    // Solo aparece la pieza pedida (las demás banderas siguen en false).
    for (const other of NUEVAS) {
      if (other.id === n.id) continue;
      assert.equal(partById(built, other.id), undefined, n.label + ": no arrastra " + other.id);
    }
  }

  // Posición de presentación: garrafa, caja y trapo fuera de la carrocería (|z| > 0,9) y la
  // bandeja de la junta a ras de suelo junto a la bandeja de vaciado (visible en bajos).
  const all = buildBay({ known: true, oilBottle: true, filterBox: true, gasketTray: true, rag: true });
  const bottle = partById(all, "bay_garrafa_aceite");
  const box = partById(all, "bay_caja_filtro");
  const gasket = partById(all, "bay_bandeja_junta");
  const rag = partById(all, "bay_trapo");
  assert.ok(bottle.geometry.aabb.min[2] > 0.9, "garrafa fuera de la carrocería");
  assert.ok(box.geometry.aabb.min[2] > 0.9, "caja fuera de la carrocería");
  assert.ok(rag.geometry.aabb.min[2] > 0.9, "trapo fuera de la carrocería");
  assert.ok(gasket.geometry.aabb.min[2] > 0.2 && gasket.geometry.aabb.max[1] < 0.12, "bandeja de junta baja junto al vaciado");
  assert.equal(bottle.hideBelowGround, true, "garrafa oculta en la vista de bajos");
  assert.equal(box.hideBelowGround, true, "caja oculta en la vista de bajos");
  assert.equal(rag.hideBelowGround, true, "trapo oculto en la vista de bajos");
  assert.equal(gasket.hideBelowGround, false, "bandeja de junta visible desde la cámara de bajos");
  assert.deepEqual(Object.keys(BAY_CONSUMABLE_POSITIONS).sort(), ["filterBox", "gasketTray", "oilBottle", "rag"]);
});

test("consumibles: el coche elevado no los mueve y al retirar las banderas desaparecen (puesto recogido)", () => {
  const flags = { oilBottle: true, filterBox: true, gasketTray: true, rag: true };
  const floor = buildBay({ known: true, ...flags });
  const raised = buildBay({ known: true, lifted: true, liftY: 0.45, ...flags });
  for (const n of NUEVAS) {
    const a = partById(floor, n.id).geometry.aabb;
    const b = partById(raised, n.id).geometry.aabb;
    assert.ok(Math.abs(a.min[1] - b.min[1]) < 1e-9 && Math.abs(a.max[1] - b.max[1]) < 1e-9, n.id + ": queda en el suelo con el coche elevado");
  }
  // El filtro del vano sí sube con el coche (control).
  const f0 = partById(buildBay({ known: true, lifted: false, filterRemoved: true, filterNew: true }), "bay_filtro_aceite").geometry.aabb;
  const f1 = partById(buildBay({ known: true, lifted: true, liftY: 0.45, filterRemoved: true, filterNew: true }), "bay_filtro_aceite").geometry.aabb;
  assert.ok(Math.abs(f1.min[1] - f0.min[1] - 0.45) < 1e-6, "control: una pieza del vano sí sube");

  // Sin banderas (al completar / recoger) no queda ninguna pieza de consumibles.
  const tidy = buildBay({ known: true, filled: true, filterBox: false, oilBottle: false, gasketTray: false, rag: false });
  for (const n of NUEVAS) assert.equal(partById(tidy, n.id), undefined, n.id + ": recogido al completar");
});

test("consumibles: deterministas, sin azar ni reloj, sin cifras de aceite y dentro del presupuesto del vano", () => {
  const code = readFileSync(BAY_SRC, "utf8");
  assert.equal(/Math\.random|Date\.now|new Date\(/.test(code), false, "bay.js no usa azar ni reloj");
  assert.equal(/0W-20|5W-30|5W-40|litros?\b|viscosidad|capacidad de aceite/i.test(code), false, "sin capacidades ni viscosidades inventadas en bay.js");

  const s = { known: true, oilBottle: true, filterBox: true, gasketTray: true, rag: true, filterRemoved: true, filterNew: true };
  const h = (input: any): string => {
    const bay = buildBay(input);
    const part = bay.parts.find((p: any) => p.id === "bay_garrafa_aceite");
    const box = bay.parts.find((p: any) => p.id === "bay_caja_filtro");
    const tray = bay.parts.find((p: any) => p.id === "bay_bandeja_junta");
    const rag = bay.parts.find((p: any) => p.id === "bay_trapo");
    return [part, box, tray, rag].map((p: any) => p.id + ":" + p.geometry.triangleCount + ":" + Array.from(p.geometry.positions).slice(0, 30).join(",")).join("|");
  };
  assert.equal(h(s), h(s), "misma entrada, misma geometría");

  // Presupuesto: el vano completo con todos los consumibles y herramienta en mano sigue por
  // debajo de BAY_TRIANGLE_BUDGET.
  const full = buildBay({
    ...s,
    activePart: "tapon_vaciado",
    tool: { kind: "llave_dinamometrica", part: "tapon_vaciado" },
    trayOut: true,
    oilDrained: true,
    plugInstalled: true,
    gasketNew: true,
    capRemoved: true,
  });
  const tris = full.parts.reduce((sum: number, p: any) => sum + p.geometry.triangleCount, 0);
  assert.ok(tris < BAY_TRIANGLE_BUDGET, "presupuesto del vano: " + tris + " < " + BAY_TRIANGLE_BUDGET);
  const consumiblesTris = ["bay_garrafa_aceite", "bay_caja_filtro", "bay_bandeja_junta", "bay_trapo"].reduce(
    (sum, id) => sum + full.parts.find((p: any) => p.id === id).geometry.triangleCount,
    0,
  );
  assert.ok(consumiblesTris < 4000, "los consumibles son ligeros: " + consumiblesTris + " tris");
});
