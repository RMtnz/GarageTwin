// packages/viewer-3d/test/proportions.test.ts
// Pruebas de cotas y proporciones del modelo procedural del GT86 (fase 3D-2).
// Comprueban que la geometría respeta las cotas de referencia (DIMENSIONS) y los puntos leídos de la
// biblioteca (REFERENCE_POINTS), que la carrocería está repartida sin huecos ni solapes y que los
// marcadores siguen sobre su pieza. No convierten el modelo en una referencia de taller: es ilustrativo.

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  AXLE_FRONT_X,
  AXLE_REAR_X,
  DIMENSIONS,
  LOFT_PARTS,
  NOSE_X,
  REFERENCE_POINTS,
  SEGMENT_REGIONS,
  STATIONS,
  SUPPORTS,
  TAIL_X,
  WHEELS,
  createGt86Scene,
} from "../src/gt86-model.js";

const near = (actual: number, expected: number, tol: number, what: string): void => {
  assert.ok(Math.abs(actual - expected) <= tol, what + ": " + actual.toFixed(4) + " frente a " + expected.toFixed(4));
};

const partOf = (scene: ReturnType<typeof createGt86Scene>, id: string) => {
  const part = scene.parts.find((p) => p.id === id);
  assert.ok(part !== undefined, "falta la pieza " + id);
  return part;
};

test("las cotas de referencia son coherentes entre sí", () => {
  near(DIMENSIONS.wheelbase + DIMENSIONS.frontOverhang + DIMENSIONS.rearOverhang, DIMENSIONS.length, 1e-9, "largo = batalla + voladizos");
  near(NOSE_X - TAIL_X, DIMENSIONS.length, 1e-9, "largo del modelo");
  near(AXLE_FRONT_X - AXLE_REAR_X, DIMENSIONS.wheelbase, 1e-9, "batalla");
  // 215/45R17: diámetro = 17 in + 2 x 215 mm x 0,45; ancho de sección = 215 mm.
  near(DIMENSIONS.tireDiameter, 17 * 0.0254 + 2 * 0.215 * 0.45, 1e-9, "diámetro del neumático");
  near(DIMENSIONS.rimDiameter, 17 * 0.0254, 1e-9, "diámetro de la llanta");
  assert.ok(DIMENSIONS.tireWidth < DIMENSIONS.trackFront && DIMENSIONS.tireWidth < DIMENSIONS.trackRear);
  assert.ok(DIMENSIONS.groundClearance > 0 && DIMENSIONS.groundClearance < 0.2, "altura libre de referencia");
});

test("la carrocería respeta largo, ancho y alto de referencia", () => {
  const scene = createGt86Scene();
  const front = partOf(scene, "parachoques_delantero").geometry.aabb;
  const rear = partOf(scene, "parachoques_trasero").geometry.aabb;
  near(front.max[0], NOSE_X, 1e-6, "extremo delantero");
  near(rear.min[0], TAIL_X, 1e-6, "extremo trasero");
  near(front.max[0] - rear.min[0], DIMENSIONS.length, 1e-6, "largo de la carrocería");
  let halfWidth = 0;
  for (const def of LOFT_PARTS) halfWidth = Math.max(halfWidth, partOf(scene, def.id).geometry.aabb.max[2]);
  near(halfWidth * 2, DIMENSIONS.width, 1e-6, "ancho de la carrocería (sin espejos)");
  near(partOf(scene, "techo").geometry.aabb.max[1], DIMENSIONS.height, 1e-6, "altura del techo");
  near(partOf(scene, "neumatico_del_der").geometry.aabb.min[1], 0, 1e-6, "los neumáticos apoyan en el suelo");
  assert.ok(partOf(scene, "espejos").geometry.aabb.max[2] > halfWidth, "los espejos sobresalen del ancho de la carrocería");
});

test("ruedas: batalla, vías y neumático de la unidad", () => {
  const scene = createGt86Scene();
  const tire = (key: string) => partOf(scene, "neumatico_" + key).geometry.aabb;
  const front = tire("del_der");
  const rear = tire("tras_der");
  near((front.min[0] + front.max[0]) / 2, AXLE_FRONT_X, 1e-6, "centro de la rueda delantera");
  near((rear.min[0] + rear.max[0]) / 2, AXLE_REAR_X, 1e-6, "centro de la rueda trasera");
  near(front.max[1] - front.min[1], DIMENSIONS.tireDiameter, 1e-6, "diámetro del neumático");
  near(front.max[2] - front.min[2], DIMENSIONS.tireWidth, 1e-6, "ancho del neumático");
  const centerZ = (b: { min: number[]; max: number[] }) => (b.min[2] + b.max[2]) / 2;
  near(centerZ(tire("del_der")) - centerZ(tire("del_izq")), DIMENSIONS.trackFront, 1e-6, "vía delantera");
  near(centerZ(tire("tras_der")) - centerZ(tire("tras_izq")), DIMENSIONS.trackRear, 1e-6, "vía trasera");
  for (const w of WHEELS) {
    const b = tire(w.key);
    near((b.max[2] + b.min[2]) / 2, w.z, 1e-6, "centro lateral de " + w.key);
    const rim = partOf(scene, "llanta_" + w.key).geometry.aabb;
    near(rim.max[1] - rim.min[1], DIMENSIONS.rimDiameter + 2 * 0.01, 0.03, "llanta de 17 pulgadas con radios");
  }
});

test("silueta de cupé fastback: morro bajo y largo, cabina retrasada, techo bajo y trasera corta", () => {
  const scene = createGt86Scene();
  const aabb = (id: string) => partOf(scene, id).geometry.aabb;
  const hood = aabb("capo");
  const windshield = aabb("parabrisas");
  const roof = aabb("techo");
  const backlight = aabb("luneta");
  const trunk = aabb("maletero");
  const nose = aabb("parachoques_delantero");
  assert.ok(hood.max[0] - hood.min[0] > 1.2, "el capó debe ser largo");
  assert.ok(windshield.max[0] < AXLE_FRONT_X - 0.5, "la base del parabrisas va detrás del eje delantero");
  assert.ok(windshield.max[0] > 0, "la cabina empieza por delante del centro de la batalla");
  assert.ok(roof.max[1] - windshield.min[1] > 0.25, "el parabrisas debe estar muy inclinado");
  assert.ok(roof.min[0] < 0 && roof.max[0] < windshield.max[0], "el techo va por detrás del parabrisas");
  assert.ok(backlight.max[1] - backlight.min[1] > 0.2 && backlight.min[0] < roof.min[0], "luneta en caída desde el techo");
  assert.ok(trunk.max[0] - trunk.min[0] < 0.6, "la tapa del maletero es corta");
  assert.ok(STATIONS[0].yTop < DIMENSIONS.height / 2, "el morro queda por debajo de la mitad de la altura");
  assert.ok(nose.max[1] < 0.72, "el frente queda por debajo del capó");
  assert.ok(trunk.max[1] < roof.max[1] - 0.25, "la trasera queda por debajo del techo");
  const rearAxleToTail = AXLE_REAR_X - TAIL_X;
  const frontAxleToNose = NOSE_X - AXLE_FRONT_X;
  assert.ok(rearAxleToTail > 0.6 && rearAxleToTail < frontAxleToNose, "voladizo trasero corto");
});

test("la carrocería se reparte en piezas sin huecos ni solapes", () => {
  const segments = STATIONS.length - 1;
  assert.equal(SEGMENT_REGIONS.length, segments);
  for (let i = 0; i < segments; i++) {
    for (let k = 0; k < 8; k++) {
      const owners = LOFT_PARTS.filter((p) => p.select(i, k)).map((p) => p.id);
      assert.equal(owners.length, 1, "tramo " + i + ", banda " + k + ": " + owners.join("|"));
    }
  }
});

test("los pasos de rueda están recortados en la carrocería y dejan holgura al neumático", () => {
  const archStations = STATIONS.filter((s) => s.inArch);
  assert.equal(archStations.length, 14, "siete secciones por paso de rueda");
  const radius = DIMENSIONS.tireDiameter / 2;
  for (const s of archStations) {
    assert.ok(s.yLower > s.ySill, "el borde inferior del costado sube al arco");
    assert.ok(s.yWell === s.yLower, "el techo del paso de rueda está a la altura del arco");
    assert.ok(s.wFloor < Math.min(DIMENSIONS.trackFront, DIMENSIONS.trackRear) / 2 - DIMENSIONS.tireWidth / 2, "la pared del paso queda por dentro del neumático");
    assert.ok(s.yMid > s.yLower, "el punto más ancho queda por encima del arco");
  }
  const atAxle = archStations.filter((s) => Math.abs(Math.abs(s.x) - AXLE_FRONT_X) < 1e-9);
  assert.equal(atAxle.length, 2);
  for (const s of atAxle) assert.ok(s.yLower - 2 * radius > 0.03, "holgura sobre el neumático");
});

test("los puntos de la biblioteca quedan donde deben", () => {
  const p = REFERENCE_POINTS;
  assert.ok(Math.abs(p.rearAxleHole.x - AXLE_REAR_X) < 0.1, "el orificio de la suspensión trasera está en el eje trasero");
  assert.ok(p.frontLowerCoverNut.x > AXLE_FRONT_X && p.frontLowerCoverNut.x < NOSE_X, "la tuerca de la cubierta inferior va por delante del eje delantero");
  assert.ok(p.rearSideMemberHole.x < AXLE_REAR_X && p.rearSideMemberHole.x > TAIL_X, "el orificio del larguero trasero va por detrás del eje trasero");
  assert.ok(Math.abs(p.floorCrossmemberHole.x) < AXLE_FRONT_X, "la línea cero queda entre los ejes");
  for (const [name, point] of Object.entries(p)) {
    assert.ok(point.y > DIMENSIONS.groundClearance && point.y < DIMENSIONS.height, name + ": altura fuera de rango");
    assert.ok(point.z > 0 && point.z < DIMENSIONS.width / 2, name + ": semiancho fuera de rango");
  }
});

test("bajos: los componentes cuelgan por debajo del suelo y los marcadores están sobre su pieza", () => {
  const scene = createGt86Scene();
  const aabb = (id: string) => partOf(scene, id).geometry.aabb;
  // Altura del suelo de la carrocería en una x dada (las secciones van de delante a atrás).
  const floorYAt = (x: number): number => {
    for (let i = 0; i < STATIONS.length - 1; i++) {
      const a = STATIONS[i];
      const b = STATIONS[i + 1];
      if (x <= a.x && x >= b.x) return a.yFloor + ((b.yFloor - a.yFloor) * (a.x - x)) / (a.x - b.x);
    }
    return 0;
  };
  const centerX = (b: { min: number[]; max: number[] }) => (b.min[0] + b.max[0]) / 2;
  const belowFloor = (id: string): boolean => aabb(id).min[1] < floorYAt(centerX(aabb(id)));
  assert.ok(belowFloor("carter"), "el cárter baja por debajo del suelo");
  assert.ok(aabb("tapon_vaciado").min[1] < aabb("carter").min[1], "el tapón asoma por debajo del cárter");
  assert.ok(belowFloor("travesano_delantero"), "el travesaño delantero queda bajo el suelo");
  assert.ok(belowFloor("travesano_trasero"), "el travesaño trasero queda bajo el suelo");
  assert.ok(belowFloor("escape"), "el escape queda bajo el suelo");
  assert.ok(aabb("travesano_trasero").max[1] < floorYAt(AXLE_REAR_X), "el travesaño trasero queda por debajo del suelo trasero");
  assert.ok(aabb("filtro_aceite").min[0] > aabb("motor_bloque").max[0] - 0.06, "el filtro va en el frente del motor");
  for (const marker of scene.markers) {
    const b = partOf(scene, marker.partId).geometry.aabb;
    for (let k = 0; k < 3; k++) {
      assert.ok(marker.position[k] >= b.min[k] - 1e-3 && marker.position[k] <= b.max[k] + 1e-3, marker.id + " fuera de su pieza en el eje " + k);
    }
  }
});

test("puntos de apoyo y posiciones de gato: cuatro apoyos simétricos entre los ejes y dos gatos en el centro", () => {
  const scene = createGt86Scene();
  assert.equal(SUPPORTS.length, 4);
  for (const s of SUPPORTS) {
    assert.ok(s.x > AXLE_REAR_X && s.x < AXLE_FRONT_X, s.key + " entre los ejes");
    assert.ok(Math.abs(s.x) < 0.85, s.key + " en la zona central de la batalla");
    assert.equal(Math.sign(s.z) === 1, s.key.endsWith("_der"), s.key + " en su lado");
  }
  const frontJack = partOf(scene, "posicion_gato_delantera").geometry.aabb;
  const rearJack = partOf(scene, "posicion_gato_trasera").geometry.aabb;
  assert.ok(frontJack.min[0] > AXLE_FRONT_X, "el gato delantero va por delante del eje delantero");
  near((rearJack.min[0] + rearJack.max[0]) / 2, AXLE_REAR_X, 0.05, "el gato trasero va en el eje trasero");
  for (const jack of [frontJack, rearJack]) near((jack.min[2] + jack.max[2]) / 2, 0, 1e-6, "gato en el centro");
});

test("el modelo sigue siendo ligero", () => {
  const scene = createGt86Scene();
  const triangles = scene.parts.reduce((sum, p) => sum + p.geometry.triangleCount, 0);
  assert.ok(triangles > 1500 && triangles <= 5000, "triángulos: " + String(triangles));
  assert.ok(scene.parts.length <= 110, "piezas: " + String(scene.parts.length));
});
