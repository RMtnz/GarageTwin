// API pública de @garage-twin/pack-compiler (lógica pura; sin node:fs ni red).

export { compilePack, compilePackFromFiles } from "./compiler.ts";
export { parseYaml, YamlDocument, YamlError } from "./yaml.ts";
export { createMemoryAdapter } from "./memory-input.ts";
export { extractPersistentNotice, emptyNotice } from "./notice.ts";
export { canonicalJson, canonicalPrettyJson, canonicalize } from "./canonical.ts";
export { sha256Hex, sha256HexFromBytes, utf8Encode } from "./sha256.ts";
export { loadPack, findVinLikeTokens, scanBundlePrivacy } from "./validate.ts";
export {
  parseSpecRef,
  containsToken,
  evaluateConditions,
  missingCriticalProfileFields,
  SUPPORT_POINTS_NAMESPACE,
} from "./util.ts";
export {
  UNIT_NAMES,
  getUnit,
  isKnownUnit,
  isTextualUnit,
  dimensionOf,
  canonicalUnitOf,
  canonicalUnitOfDimension,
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
} from "./units.ts";
export type { Rational, UnitInfo, UnitKind } from "./units.ts";
export type { ApplicabilityFailure, ApplicabilityProfile, ApplicabilityConditions } from "./util.ts";
export type * from "./types.ts";
