// Utilidades puras compartidas por la validación semántica del compilador.

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function nonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === "string");
}

export function parseSpecRef(ref: string): string | null {
  const m = /^@spec\(([^()]+)\)$/.exec(ref);
  if (!m) return null;
  const id = m[1];
  if (id === undefined) return null;
  return id;
}

export const SUPPORT_POINTS_NAMESPACE = /^@spec\(lift\.support_points\.[a-z0-9][a-z0-9_-]*(?:\.[a-z0-9][a-z0-9_-]*)*\)$/;

const ALNUM_BOUNDARY = /[\p{L}\p{N}]/u;

// Coincidencia por token completo: el token aparece en el texto y los caracteres
// inmediatamente anterior y posterior (si existen) no son letras ni dígitos.
export function containsToken(haystack: string, token: string): boolean {
  if (token.length === 0) return false;
  let from = 0;
  for (;;) {
    const idx = haystack.indexOf(token, from);
    if (idx === -1) return false;
    const before = idx > 0 ? haystack.charAt(idx - 1) : "";
    const afterIdx = idx + token.length;
    const after = afterIdx < haystack.length ? haystack.charAt(afterIdx) : "";
    const beforeOk = before === "" || !ALNUM_BOUNDARY.test(before);
    const afterOk = after === "" || !ALNUM_BOUNDARY.test(after);
    if (beforeOk && afterOk) return true;
    from = idx + 1;
  }
}

export interface ApplicabilityFailure {
  readonly code: "E-SPEC-UNVERIFIED" | "E-SPEC-COND" | "E-UNIT";
  readonly message: string;
}

export interface ApplicabilityProfile {
  readonly year?: number | null;
  readonly market?: string | null;
  readonly transmission?: string | null;
  readonly engine_code?: string | null;
}

export interface ApplicabilityConditions {
  readonly year?: unknown;
  readonly market?: unknown;
  readonly transmission?: unknown;
  readonly engine?: unknown;
  readonly applies_to_unit?: unknown;
}

export function missingCriticalProfileFields(profile: ApplicabilityProfile): string[] {
  const missing: string[] = [];
  if (typeof profile.year !== "number" || !Number.isFinite(profile.year)) missing.push("year");
  if (typeof profile.market !== "string" || profile.market.trim() === "") missing.push("market");
  if (typeof profile.transmission !== "string" || profile.transmission.trim() === "") missing.push("transmission");
  if (typeof profile.engine_code !== "string" || profile.engine_code.trim() === "") missing.push("engine_code");
  return missing;
}

// Regla determinista de aplicabilidad v0.1 (docs/schemas/README.md §5.1), tras
// comprobar el status de la spec en el llamador.
export function evaluateConditions(
  conditions: ApplicabilityConditions | undefined,
  profile: ApplicabilityProfile,
): ApplicabilityFailure[] {
  const failures: ApplicabilityFailure[] = [];
  if (conditions === undefined || conditions.applies_to_unit !== true) {
    failures.push({ code: "E-SPEC-COND", message: "conditions.applies_to_unit no es true" });
  }
  const missing = missingCriticalProfileFields(profile);
  if (missing.length > 0) {
    failures.push({ code: "E-UNIT", message: "el perfil de unidad carece de condiciones críticas: " + missing.join(", ") });
  }
  if (conditions !== undefined) {
    if (missing.length === 0) {
      const pairs: ReadonlyArray<readonly [string, string, unknown]> = [
        ["year", String(profile.year), conditions.year],
        ["market", String(profile.market), conditions.market],
        ["transmission", String(profile.transmission), conditions.transmission],
        ["engine", String(profile.engine_code), conditions.engine],
      ];
      for (const pair of pairs) {
        const label = pair[0];
        const token = pair[1];
        const raw = pair[2];
        if (typeof raw !== "string" || !containsToken(raw, token)) {
          failures.push({
            code: "E-SPEC-COND",
            message: "conditions." + label + " no contiene el token de la unidad '" + token + "'",
          });
        }
      }
    }
  }
  return failures;
}
