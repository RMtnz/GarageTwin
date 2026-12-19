// API pública de @garage-twin/sim-core (núcleo puro y determinista).

export { createSession, applyAction, computeProgress, isSessionRejection, sanitizeUnitProfileSnapshot } from "./engine.ts";
export { replay, stateDigest } from "./replay.ts";
export type { ReplayRequest, ReplayResult, ReplayStep } from "./replay.ts";
export { renderReport, stepStatusLabel } from "./report.ts";
export { canonicalJson, canonicalPrettyJson, canonicalize } from "./canonical.ts";
export { sha256Hex, sha256HexFromBytes, utf8Encode } from "./sha256.ts";
export {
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
} from "./units.ts";
export type { Rational, UnitInfo, UnitKind } from "./units.ts";
export type * from "./types.ts";
