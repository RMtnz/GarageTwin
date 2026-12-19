// Registro de unidades v0.1 y conversión exacta (aritmética racional con BigInt).
// Sin coma flotante en las comparaciones: los valores se convierten a fracciones
// exactas y se comparan por productos cruzados. Sin redondeos implícitos.

export interface Rational {
  readonly num: bigint;
  readonly den: bigint;
}

export type UnitKind = "numeric" | "textual";

export interface UnitInfo {
  readonly unit: string;
  readonly dimension: string;
  readonly kind: UnitKind;
  readonly factor: Rational | null;
  readonly canonical: string | null;
}

function gcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === 0n ? 1n : x;
}

export function pow10(n: number): bigint {
  let r = 1n;
  for (let i = 0; i < n; i++) r *= 10n;
  return r;
}

export function makeRational(num: bigint, den: bigint): Rational {
  if (den === 0n) throw new Error("Denominador cero en una razón");
  const sign = den < 0n ? -1n : 1n;
  const n = num * sign;
  const d = den * sign;
  const g = gcd(n, d);
  return { num: n / g, den: d / g };
}

export function intRational(n: number | bigint): Rational {
  return makeRational(BigInt(n), 1n);
}

// Convierte un número JS a fracción decimal exacta usando su representación textual.
// Devuelve null si no es finito (NaN, Infinity).
export function toRational(value: number): Rational | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const text = value.toString();
  const m = /^(-?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(text);
  if (!m) return null;
  const sign = m[1] === "-" ? -1n : 1n;
  const intPart = m[2] ?? "0";
  const fracPart = m[3] ?? "";
  const exponent = m[4] !== undefined ? Number(m[4]) : 0;
  const digits = BigInt(intPart + fracPart);
  const scale = exponent - fracPart.length;
  if (scale >= 0) return makeRational(sign * digits * pow10(scale), 1n);
  return makeRational(sign * digits, pow10(-scale));
}

export function compareRational(a: Rational, b: Rational): -1 | 0 | 1 {
  const left = a.num * b.den;
  const right = b.num * a.den;
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

export function addRational(a: Rational, b: Rational): Rational {
  return makeRational(a.num * b.den + b.num * a.den, a.den * b.den);
}

export function subRational(a: Rational, b: Rational): Rational {
  return makeRational(a.num * b.den - b.num * a.den, a.den * b.den);
}

export function mulRational(a: Rational, b: Rational): Rational {
  return makeRational(a.num * b.num, a.den * b.den);
}

export function absRational(a: Rational): Rational {
  return { num: a.num < 0n ? -a.num : a.num, den: a.den };
}

function f(num: bigint, den: bigint): Rational {
  return makeRational(num, den);
}

const DEFINITIONS: ReadonlyArray<readonly [string, string, Rational | null]> = [
  ["L", "volume", f(1n, 1n)],
  ["mL", "volume", f(1n, 1000n)],
  ["N*m", "torque", f(1n, 1n)],
  ["kPa", "pressure", f(1n, 1n)],
  ["bar", "pressure", f(100n, 1n)],
  ["psi", "pressure", f(6894757293168361n, 1000000000000000n)],
  ["min", "time", f(60n, 1n)],
  ["s", "time", f(1n, 1n)],
  ["h", "time", f(3600n, 1n)],
  ["°C", "temperature", f(1n, 1n)],
  ["mm", "length", f(1n, 1n)],
  ["cm", "length", f(10n, 1n)],
  ["m", "length", f(1000n, 1n)],
  ["km", "length", f(1000000n, 1n)],
  ["km/h", "speed", f(1n, 1n)],
  ["rpm", "rpm", f(1n, 1n)],
  ["kg", "mass", f(1n, 1n)],
  ["g", "mass", f(1n, 1000n)],
  ["N", "force", f(1n, 1n)],
  ["W", "power", f(1n, 1000n)],
  ["kW", "power", f(1n, 1n)],
  ["V", "voltage", f(1n, 1n)],
  ["A", "current", f(1n, 1n)],
  ["ohm", "resistance", f(1n, 1n)],
  ["°", "angle", f(1n, 1n)],
  ["%", "percent", f(1n, 1n)],
  ["adimensional", "adimensional", f(1n, 1n)],
  ["SAE", "texto:sae", null],
  ["API/ILSAC", "texto:api_ilsac", null],
  ["P/N", "texto:pn", null],
  ["condición de seguridad", "texto:condicion_seguridad", null],
];

const CANONICAL_BY_DIMENSION: Readonly<Record<string, string>> = {
  volume: "L",
  torque: "N*m",
  pressure: "kPa",
  time: "s",
  temperature: "°C",
  length: "mm",
  speed: "km/h",
  rpm: "rpm",
  mass: "kg",
  force: "N",
  power: "kW",
  voltage: "V",
  current: "A",
  resistance: "ohm",
  angle: "°",
  percent: "%",
  adimensional: "adimensional",
};

const UNITS: ReadonlyMap<string, UnitInfo> = (() => {
  const map = new Map<string, UnitInfo>();
  for (const entry of DEFINITIONS) {
    const unit = entry[0];
    const dimension = entry[1];
    const factor = entry[2];
    if (factor === null) {
      map.set(unit, { unit, dimension, kind: "textual", factor: null, canonical: unit });
    } else {
      const canonical = CANONICAL_BY_DIMENSION[dimension];
      if (canonical === undefined) throw new Error("Dimensión sin unidad canónica: " + dimension);
      map.set(unit, { unit, dimension, kind: "numeric", factor, canonical });
    }
  }
  return map;
})();

export const UNIT_NAMES: ReadonlyArray<string> = DEFINITIONS.map((e) => e[0]);

export function getUnit(unit: string): UnitInfo | undefined {
  return UNITS.get(unit);
}

export function isKnownUnit(unit: string): boolean {
  return UNITS.has(unit);
}

export function isTextualUnit(unit: string): boolean {
  const info = UNITS.get(unit);
  return info !== undefined && info.kind === "textual";
}

export function dimensionOf(unit: string): string | undefined {
  return UNITS.get(unit)?.dimension;
}

export function canonicalUnitOf(unit: string): string | undefined {
  return UNITS.get(unit)?.canonical ?? undefined;
}

export function canonicalUnitOfDimension(dimension: string): string | undefined {
  return CANONICAL_BY_DIMENSION[dimension];
}

// Convierte un valor en una unidad numérica del registro a la unidad canónica de su
// dimensión como fracción exacta. Devuelve null si la unidad es desconocida o textual.
export function convertToCanonical(value: number, unit: string): Rational | null {
  const info = UNITS.get(unit);
  if (info === undefined || info.kind !== "numeric" || info.factor === null) return null;
  const r = toRational(value);
  if (r === null) return null;
  return mulRational(r, info.factor);
}

// Unidades de la misma dimensión numérica son convertibles; cualquier otra combinación
// (unidad desconocida, dimensiones distintas o unidades textuales) devuelve false.
export function areUnitsCompatible(a: string, b: string): boolean {
  const ua = UNITS.get(a);
  const ub = UNITS.get(b);
  if (ua === undefined || ub === undefined) return false;
  if (ua.kind !== "numeric" || ub.kind !== "numeric") return false;
  return ua.dimension === ub.dimension;
}
