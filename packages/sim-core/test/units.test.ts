// Pruebas del registro de unidades v0.1 y de la aritmética racional exacta.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  UNIT_NAMES,
  getUnit,
  isKnownUnit,
  dimensionOf,
  canonicalUnitOf,
  convertToCanonical,
  areUnitsCompatible,
  toRational,
  intRational,
  makeRational,
  compareRational,
  addRational,
  subRational,
  mulRational,
  absRational,
  pow10,
  rationalToMicroNumber,
} from "../src/index.ts";

test("registro v0.1: unidades numéricas, textuales y desconocidas", () => {
  assert.ok(UNIT_NAMES.includes("N*m"));
  assert.ok(UNIT_NAMES.includes("L"));
  assert.ok(UNIT_NAMES.includes("mL"));
  assert.ok(UNIT_NAMES.includes("kPa"));
  assert.ok(UNIT_NAMES.includes("psi"));
  assert.ok(UNIT_NAMES.includes("SAE"));
  assert.equal(isKnownUnit("N*m"), true);
  assert.equal(isKnownUnit("ft*lb"), false);

  const torque = getUnit("N*m");
  assert.ok(torque !== undefined);
  assert.equal(torque?.kind, "numeric");
  assert.equal(torque?.dimension, "torque");
  assert.equal(torque?.canonical, "N*m");

  const textual = getUnit("SAE");
  assert.ok(textual !== undefined);
  assert.equal(textual?.kind, "textual");
  assert.equal(textual?.dimension, "texto:sae");
  assert.equal(textual?.canonical, "SAE");
  assert.equal(textual?.factor, null);

  assert.equal(getUnit("unidad inventada"), undefined);
  assert.equal(dimensionOf("psi"), "pressure");
  assert.equal(dimensionOf("no_existe"), undefined);
  assert.equal(canonicalUnitOf("mL"), "L");
  assert.equal(canonicalUnitOf("bar"), "kPa");
  assert.equal(canonicalUnitOf("SAE"), "SAE");
  assert.equal(canonicalUnitOf("no_existe"), undefined);
});

test("compatibilidad de unidades: solo numéricas de la misma dimensión", () => {
  assert.equal(areUnitsCompatible("mL", "L"), true);
  assert.equal(areUnitsCompatible("psi", "bar"), true);
  assert.equal(areUnitsCompatible("N*m", "L"), false);
  assert.equal(areUnitsCompatible("SAE", "SAE"), false);
  assert.equal(areUnitsCompatible("SAE", "API/ILSAC"), false);
  assert.equal(areUnitsCompatible("L", "no_existe"), false);
});

test("conversión a unidad canónica con racionales exactos", () => {
  const half = convertToCanonical(500, "mL");
  assert.ok(half !== null);
  assert.equal(half?.num, 1n);
  assert.equal(half?.den, 2n);

  const oneBar = convertToCanonical(1, "bar");
  assert.ok(oneBar !== null);
  assert.equal(oneBar?.num, 100n);
  assert.equal(oneBar?.den, 1n);

  const onePsi = convertToCanonical(1, "psi");
  assert.ok(onePsi !== null);
  assert.equal(onePsi?.num, 6894757293168361n);
  assert.equal(onePsi?.den, 1000000000000000n);

  const fourPointFive = convertToCanonical(4.5, "L");
  assert.ok(fourPointFive !== null);
  assert.equal(fourPointFive?.num, 9n);
  assert.equal(fourPointFive?.den, 2n);

  assert.equal(convertToCanonical(1, "SAE"), null);
  assert.equal(convertToCanonical(1, "unidad inventada"), null);
  assert.equal(convertToCanonical(Number.NaN, "L"), null);
  assert.equal(convertToCanonical(Number.POSITIVE_INFINITY, "L"), null);
});

test("toRational: decimales y notación científica sin coma flotante", () => {
  const oneTenth = toRational(0.1);
  assert.ok(oneTenth !== null);
  assert.equal(oneTenth?.num, 1n);
  assert.equal(oneTenth?.den, 10n);

  const tiny = toRational(1e-7);
  assert.ok(tiny !== null);
  assert.equal(tiny?.num, 1n);
  assert.equal(tiny?.den, 10000000n);

  const neg = toRational(-2.5);
  assert.ok(neg !== null);
  assert.equal(neg?.num, -5n);
  assert.equal(neg?.den, 2n);

  assert.equal(toRational(Number.NaN), null);
  assert.equal(toRational(Number.POSITIVE_INFINITY), null);
  assert.equal(toRational(Number.NEGATIVE_INFINITY), null);
});

test("razones: construcción, normalización de signo, comparación y operaciones", () => {
  assert.equal(pow10(0), 1n);
  assert.equal(pow10(3), 1000n);

  const half = makeRational(2n, 4n);
  assert.equal(half.num, 1n);
  assert.equal(half.den, 2n);

  const negHalf = makeRational(1n, -2n);
  assert.equal(negHalf.num, -1n);
  assert.equal(negHalf.den, 2n);

  assert.throws(() => makeRational(1n, 0n), /Denominador cero/);

  const five = intRational(5);
  assert.equal(five.num, 5n);
  assert.equal(five.den, 1n);

  assert.equal(compareRational(makeRational(1n, 2n), makeRational(2n, 3n)), -1);
  assert.equal(compareRational(makeRational(2n, 3n), makeRational(1n, 2n)), 1);
  assert.equal(compareRational(makeRational(2n, 4n), makeRational(1n, 2n)), 0);

  const sum = addRational(makeRational(1n, 2n), makeRational(1n, 3n));
  assert.equal(sum.num, 5n);
  assert.equal(sum.den, 6n);

  const diff = subRational(makeRational(1n, 2n), makeRational(1n, 3n));
  assert.equal(diff.num, 1n);
  assert.equal(diff.den, 6n);

  const prod = mulRational(makeRational(2n, 3n), makeRational(3n, 4n));
  assert.equal(prod.num, 1n);
  assert.equal(prod.den, 2n);

  const abs = absRational(makeRational(-3n, 4n));
  assert.equal(abs.num, 3n);
  assert.equal(abs.den, 4n);
});

test("rationalToMicroNumber: redondeo decimal determinista a 6 decimales (mitad hacia arriba)", () => {
  assert.equal(rationalToMicroNumber(makeRational(25n, 1n)), 25);
  assert.equal(rationalToMicroNumber(makeRational(45n, 10n)), 4.5);
  assert.equal(rationalToMicroNumber(makeRational(1n, 3n)), 0.333333);
  assert.equal(rationalToMicroNumber(makeRational(2n, 3n)), 0.666667);
  assert.equal(rationalToMicroNumber(makeRational(-1n, 3n)), -0.333333);
  assert.equal(rationalToMicroNumber(makeRational(-2n, 3n)), -0.666667);
  assert.equal(rationalToMicroNumber(makeRational(1n, 2000000n)), 0.000001);
  assert.equal(rationalToMicroNumber(makeRational(1n, 3000000n)), 0);
  assert.equal(rationalToMicroNumber(intRational(0)), 0);
});
