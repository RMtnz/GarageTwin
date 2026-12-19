// Serialización canónica determinista: objetos con claves ordenadas, arrays en su
// orden, sin espacios opcionales en la forma compacta. La forma bonita usa 2 espacios.

export function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((v) => canonicalize(v));
  if (value !== null && typeof value === "object") {
    const src = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(src).sort()) {
      const v = src[key];
      if (v !== undefined) out[key] = canonicalize(v);
    }
    return out;
  }
  if (typeof value === "number" && !Number.isFinite(value)) {
    throw new Error("Valor numérico no finito no serializable de forma canónica");
  }
  return value;
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(canonicalize(value));
}

export function canonicalPrettyJson(value: unknown): string {
  return JSON.stringify(canonicalize(value), null, 2) + "\n";
}
