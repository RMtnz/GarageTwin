// Validador mínimo de JSON Schema (subconjunto usado por vehicle-pack.v0.1.schema.json).
// Lógica pura: sin acceso a disco ni red. Devuelve incidencias con ruta y motivo.
// Palabras clave soportadas: $ref (a #/$defs/...), type, const, enum, pattern,
// format (solo date), minimum, maximum, exclusiveMinimum, exclusiveMaximum,
// minLength, maxLength, minItems, maxItems, items, uniqueItems, properties,
// additionalProperties (false o esquema), propertyNames, required, oneOf,
// anyOf, allOf, if/then.

export type JsonSchemaNode = boolean | { readonly [key: string]: unknown };

export interface SchemaIssue {
  readonly keyword: string;
  readonly path: ReadonlyArray<string | number>;
  readonly message: string;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function typeOfValue(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number") return Number.isInteger(value) ? "integer/number" : "number";
  return typeof value;
}

function matchesType(value: unknown, expected: string): boolean {
  if (expected === "null") return value === null;
  if (expected === "array") return Array.isArray(value);
  if (expected === "object") return isPlainObject(value);
  if (expected === "string") return typeof value === "string";
  if (expected === "boolean") return typeof value === "boolean";
  if (expected === "number") return typeof value === "number" && Number.isFinite(value);
  if (expected === "integer") return typeof value === "number" && Number.isInteger(value);
  return false;
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!deepEqual(a[i], b[i])) return false;
    return true;
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const ka = Object.keys(a);
    const kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    for (const k of ka) {
      if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
      if (!deepEqual(a[k], b[k])) return false;
    }
    return true;
  }
  return false;
}

function stableKey(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(stableKey).join(",") + "]";
  if (isPlainObject(value)) {
    return "{" + Object.keys(value).sort().map((k) => JSON.stringify(k) + ":" + stableKey(value[k])).join(",") + "}";
  }
  return JSON.stringify(value);
}

function validDate(text: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

function resolveRef(root: JsonSchemaNode, ref: string): JsonSchemaNode | undefined {
  if (!ref.startsWith("#/")) return undefined;
  let node: unknown = root;
  for (const raw of ref.slice(2).split("/")) {
    const part = raw.replace(/~1/g, "/").replace(/~0/g, "~");
    if (!isPlainObject(node) || !(part in node)) return undefined;
    node = node[part];
  }
  return node as JsonSchemaNode;
}

function describeType(schema: Record<string, unknown>): string {
  const t = schema["type"];
  if (typeof t === "string") return t;
  if (Array.isArray(t)) return t.map(String).join(" | ");
  return "valor";
}

export function validateAgainstSchema(root: JsonSchemaNode, schema: JsonSchemaNode, value: unknown): SchemaIssue[] {
  const issues: SchemaIssue[] = [];
  walk(root, schema, value, [], issues, 0);
  return issues;
}

function walk(
  root: JsonSchemaNode,
  rawSchema: JsonSchemaNode,
  value: unknown,
  path: Array<string | number>,
  issues: SchemaIssue[],
  depth: number,
): void {
  if (depth > 64) {
    issues.push({ keyword: "depth", path, message: "demasiados niveles de anidamiento para validar" });
    return;
  }
  if (rawSchema === true) return;
  if (rawSchema === false) {
    issues.push({ keyword: "false", path, message: "no se admite ningún valor en esta posición" });
    return;
  }
  if (!isPlainObject(rawSchema)) return;
  const schema = rawSchema;

  if (typeof schema["$ref"] === "string") {
    const target = resolveRef(root, schema["$ref"] as string);
    if (target === undefined) {
      issues.push({ keyword: "$ref", path, message: "referencia interna no resoluble: " + String(schema["$ref"]) });
      return;
    }
    walk(root, target, value, path, issues, depth + 1);
    // Las palabras clave hermanas de $ref (p. ej. description) no restringen en el esquema v0.1.
    return;
  }

  if (Array.isArray(schema["allOf"])) {
    for (const sub of schema["allOf"] as JsonSchemaNode[]) walk(root, sub, value, path, issues, depth + 1);
  }

  if (isPlainObject(schema["if"])) {
    const probe: SchemaIssue[] = [];
    walk(root, schema["if"] as JsonSchemaNode, value, path, probe, depth + 1);
    if (probe.length === 0 && schema["then"] !== undefined) {
      walk(root, schema["then"] as JsonSchemaNode, value, path, issues, depth + 1);
    }
  }

  if (Array.isArray(schema["anyOf"])) {
    let anyOk = false;
    for (const sub of schema["anyOf"] as JsonSchemaNode[]) {
      const probe: SchemaIssue[] = [];
      walk(root, sub, value, path, probe, depth + 1);
      if (probe.length === 0) {
        anyOk = true;
        break;
      }
    }
    if (!anyOk) {
      issues.push({ keyword: "anyOf", path, message: "debe cumplir al menos una de las variantes permitidas" });
    }
  }

  if (Array.isArray(schema["oneOf"])) {
    const variants = schema["oneOf"] as JsonSchemaNode[];
    let matches = 0;
    let firstMessages: string[] = [];
    for (const sub of variants) {
      const probe: SchemaIssue[] = [];
      walk(root, sub, value, path, probe, depth + 1);
      if (probe.length === 0) matches += 1;
      else if (firstMessages.length === 0) firstMessages = probe.slice(0, 2).map((i) => i.message);
    }
    if (matches === 0) {
      const detail = firstMessages.length > 0 ? " (" + firstMessages.join("; ") + ")" : "";
      issues.push({ keyword: "oneOf", path, message: "no coincide con ninguna variante permitida" + detail });
    } else if (matches > 1) {
      issues.push({ keyword: "oneOf", path, message: "coincide con más de una variante permitida" });
    }
  }

  if (schema["type"] !== undefined) {
    const expected = schema["type"];
    const types = Array.isArray(expected) ? expected.map(String) : [String(expected)];
    let ok = false;
    for (const t of types) if (matchesType(value, t)) { ok = true; break; }
    if (!ok) {
      issues.push({ keyword: "type", path, message: "tipo incorrecto: se esperaba " + types.join(" | ") + " y se recibió " + typeOfValue(value) });
      return;
    }
  }

  if (schema["const"] !== undefined && !deepEqual(value, schema["const"])) {
    issues.push({ keyword: "const", path, message: "el valor debe ser exactamente " + JSON.stringify(schema["const"]) });
  }

  if (Array.isArray(schema["enum"])) {
    const allowed = schema["enum"] as unknown[];
    if (!allowed.some((a) => deepEqual(a, value))) {
      issues.push({ keyword: "enum", path, message: "valor no permitido " + JSON.stringify(value) + "; admitidos: " + allowed.map((a) => JSON.stringify(a)).join(", ") });
    }
  }

  if (typeof value === "string") {
    const minLength = schema["minLength"];
    const maxLength = schema["maxLength"];
    if (typeof minLength === "number" && value.length < minLength) {
      issues.push({ keyword: "minLength", path, message: "texto demasiado corto (mínimo " + String(minLength) + " caracteres)" });
    }
    if (typeof maxLength === "number" && value.length > maxLength) {
      issues.push({ keyword: "maxLength", path, message: "texto demasiado largo (máximo " + String(maxLength) + " caracteres)" });
    }
    if (typeof schema["pattern"] === "string") {
      const re = new RegExp(schema["pattern"] as string);
      if (!re.test(value)) {
        issues.push({ keyword: "pattern", path, message: "no cumple el patrón " + String(schema["pattern"]) });
      }
    }
    if (schema["format"] === "date" && !validDate(value)) {
      issues.push({ keyword: "format", path, message: "fecha inválida (formato esperado AAAA-MM-DD)" });
    }
  }

  if (typeof value === "number") {
    const min = schema["minimum"];
    const max = schema["maximum"];
    const exMin = schema["exclusiveMinimum"];
    const exMax = schema["exclusiveMaximum"];
    if (typeof min === "number" && value < min) issues.push({ keyword: "minimum", path, message: "valor menor que el mínimo " + String(min) });
    if (typeof max === "number" && value > max) issues.push({ keyword: "maximum", path, message: "valor mayor que el máximo " + String(max) });
    if (typeof exMin === "number" && value <= exMin) issues.push({ keyword: "exclusiveMinimum", path, message: "valor debe ser mayor que " + String(exMin) });
    if (typeof exMax === "number" && value >= exMax) issues.push({ keyword: "exclusiveMaximum", path, message: "valor debe ser menor que " + String(exMax) });
  }

  if (Array.isArray(value)) {
    const minItems = schema["minItems"];
    const maxItems = schema["maxItems"];
    if (typeof minItems === "number" && value.length < minItems) {
      issues.push({ keyword: "minItems", path, message: "lista demasiado corta (mínimo " + String(minItems) + " elementos)" });
    }
    if (typeof maxItems === "number" && value.length > maxItems) {
      issues.push({ keyword: "maxItems", path, message: "lista demasiado larga (máximo " + String(maxItems) + " elementos)" });
    }
    if (schema["uniqueItems"] === true) {
      const seen = new Set<string>();
      for (let i = 0; i < value.length; i++) {
        const key = stableKey(value[i]);
        if (seen.has(key)) {
          issues.push({ keyword: "uniqueItems", path: [...path, i], message: "elemento duplicado en la lista" });
        }
        seen.add(key);
      }
    }
    if (schema["items"] !== undefined) {
      for (let i = 0; i < value.length; i++) {
        walk(root, schema["items"] as JsonSchemaNode, value[i], [...path, i], issues, depth + 1);
      }
    }
  }

  if (isPlainObject(value)) {
    const props = isPlainObject(schema["properties"]) ? (schema["properties"] as Record<string, JsonSchemaNode>) : {};
    const required = Array.isArray(schema["required"]) ? (schema["required"] as unknown[]).map(String) : [];
    for (const req of required) {
      if (!Object.prototype.hasOwnProperty.call(value, req)) {
        issues.push({ keyword: "required", path: [...path, req], message: "falta el campo obligatorio '" + req + "'" });
      }
    }
    if (isPlainObject(schema["propertyNames"])) {
      for (const key of Object.keys(value)) {
        walk(root, schema["propertyNames"] as JsonSchemaNode, key, [...path, key], issues, depth + 1);
      }
    }
    const additional = schema["additionalProperties"];
    for (const key of Object.keys(value)) {
      if (Object.prototype.hasOwnProperty.call(props, key)) {
        walk(root, props[key] as JsonSchemaNode, value[key], [...path, key], issues, depth + 1);
      } else if (additional === false) {
        issues.push({ keyword: "additionalProperties", path: [...path, key], message: "propiedad no permitida '" + key + "'" });
      } else if (additional !== undefined && additional !== true) {
        walk(root, additional as JsonSchemaNode, value[key], [...path, key], issues, depth + 1);
      }
    }
  }
}
