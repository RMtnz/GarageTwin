// Parser YAML propio de GarageTwin para el subconjunto que usan los Vehicle Packs v0.1.
// Sin dependencias externas. Soporta:
//   - mapas y secuencias en bloque (incluidas secuencias de mapas compactas "- clave: valor")
//   - escalares en bloque: simples (texto/número/booleano/null), entre comillas dobles o simples
//   - listas en línea "[a, b]" y mapas en línea "{}" / "{a: b}"
//   - escalares plegados (> / >- / >+) y literales (| / |- / |+) con líneas en blanco
//   - comentarios de línea completa y comentarios en línea (" # ...")
//   - detección de claves duplicadas en el mismo mapa (error)
// Limitaciones deliberadas (documentadas en el README del paquete):
//   - sin anclas, alias, etiquetas, claves de fusión, documentos múltiples ni escalares simples multilínea
//   - sin secuencias/mapas en bloque dentro de flujo ni claves complejas ("? ")
//   - el tabulador solo se admite en líneas en blanco
// En caso de duda, el parser falla con YamlError accionable (nunca adivina).

export class YamlError extends Error {
  readonly line: number;
  readonly file: string | undefined;

  constructor(message: string, line: number, file?: string) {
    super((file ? file + ":" + String(line) + ": " : "línea " + String(line) + ": ") + message);
    this.name = "YamlError";
    this.line = line;
    this.file = file;
  }
}

export type YamlPath = ReadonlyArray<string | number>;

interface RawLine {
  indent: number;
  content: string;
  raw: string;
  lineNo: number;
}

export class YamlDocument {
  readonly value: unknown;
  private readonly lineMap: Map<string, number>;

  constructor(value: unknown, lineMap: Map<string, number>) {
    this.value = value;
    this.lineMap = lineMap;
  }

  // Línea (1-based) donde empieza el nodo indicado por su ruta de claves/índices.
  lineOf(path: YamlPath): number | undefined {
    return this.lineMap.get(pointerOf(path));
  }
}

function pointerOf(path: YamlPath): string {
  if (path.length === 0) return "/";
  return "/" + path.map((p) => String(p).replace(/~/g, "~0").replace(/\//g, "~1")).join("/");
}

function isIgnorable(ln: RawLine): boolean {
  const t = ln.content.trim();
  return t === "" || t.startsWith("#");
}

function isSequenceStart(content: string): boolean {
  return content === "-" || content.startsWith("- ") || content.startsWith("-\t");
}

function stripComment(text: string): string {
  let quote: string | null = null;
  for (let k = 0; k < text.length; k++) {
    const ch = text[k];
    if (quote === '"') {
      if (ch === "\\") { k++; continue; }
      if (ch === '"') quote = null;
      continue;
    }
    if (quote === "'") {
      if (ch === "'") {
        if (text[k + 1] === "'") { k++; continue; }
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      const prev = k === 0 ? " " : text[k - 1];
      if (prev === " " || prev === "[" || prev === "{" || prev === "," || prev === ":") {
        quote = ch;
      }
      continue;
    }
    if (ch === "#" && (k === 0 || text[k - 1] === " " || text[k - 1] === "\t")) {
      return text.slice(0, k);
    }
  }
  return text;
}

function looksLikeMappingEntry(text: string): boolean {
  const t = text.trimStart();
  if (t === "") return false;
  if (t.startsWith("[") || t.startsWith("{") || t.startsWith("|") || t.startsWith(">")) return false;
  if (t.startsWith('"') || t.startsWith("'")) {
    const q = t[0];
    let k = 1;
    let closed = false;
    while (k < t.length) {
      const ch = t[k];
      if (q === '"' && ch === "\\") { k += 2; continue; }
      if (ch === q) {
        if (q === "'" && t[k + 1] === "'") { k += 2; continue; }
        closed = true;
        break;
      }
      k++;
    }
    if (!closed) return false;
    let j = k + 1;
    while (j < t.length && t[j] === " ") j++;
    return t[j] === ":" && (j + 1 === t.length || t[j + 1] === " " || t[j + 1] === "\t");
  }
  for (let k = 0; k < t.length; k++) {
    const ch = t[k];
    if (ch === ":" && (k + 1 === t.length || t[k + 1] === " " || t[k + 1] === "\t")) {
      return k > 0;
    }
  }
  return false;
}

function parsePlainScalar(text: string): string | number | boolean | null {
  const t = text.trim();
  if (t === "") return null;
  if (t === "null" || t === "Null" || t === "NULL" || t === "~") return null;
  if (t === "true" || t === "True" || t === "TRUE") return true;
  if (t === "false" || t === "False" || t === "FALSE") return false;
  if (/^[-+]?[0-9]+$/.test(t)) {
    const n = Number(t);
    if (Number.isSafeInteger(n)) return n;
    return t;
  }
  if (/^[-+]?(?:[0-9]+\.[0-9]*|\.[0-9]+)(?:[eE][-+]?[0-9]+)?$/.test(t) || /^[-+]?[0-9]+[eE][-+]?[0-9]+$/.test(t)) {
    const n = Number(t);
    if (Number.isFinite(n)) return n;
  }
  return t;
}

// Plegado de escalares ">" según YAML 1.2 §8.1.3 (estilo plegado):
//   - entre dos líneas normales (no más indentadas) el salto se pliega en un espacio;
//   - k líneas en blanco entre líneas normales producen k saltos de línea;
//   - si alguna de las líneas vecinas es más indentada (empieza por espacio o
//     tabulador tras quitar la indentación de contenido), el salto se conserva:
//     k líneas en blanco producen k+1 saltos;
//   - las líneas en blanco iniciales y finales se conservan como saltos.
function foldLines(lines: string[]): string {
  let out = "";
  let prev: "none" | "text" | "more" = "none";
  let blanks = 0;
  for (const line of lines) {
    if (line === "") {
      if (prev === "none") out += "\n";
      else blanks++;
      continue;
    }
    const more = line.startsWith(" ") || line.startsWith("\t");
    if (prev === "none") {
      out += line;
    } else if (prev === "more" || more) {
      out += "\n".repeat(blanks + 1) + line;
    } else if (blanks > 0) {
      out += "\n".repeat(blanks) + line;
    } else {
      out += " " + line;
    }
    prev = more ? "more" : "text";
    blanks = 0;
  }
  if (blanks > 0) out += "\n".repeat(blanks);
  return out;
}

class Parser {
  private readonly lines: RawLine[];
  private readonly file: string | undefined;
  private i = 0;
  private readonly lineMap = new Map<string, number>();

  constructor(source: string, file: string | undefined) {
    this.file = file;
    const rawLines = source.split(/\r\n|\r|\n/);
    this.lines = [];
    for (let n = 0; n < rawLines.length; n++) {
      let raw = rawLines[n];
      if (n === 0 && raw.length > 0 && raw.charCodeAt(0) === 0xfeff) raw = raw.slice(1);
      let indent = 0;
      while (indent < raw.length && raw[indent] === " ") indent++;
      if (indent < raw.length && raw[indent] === "\t" && raw.trim() !== "") {
        throw new YamlError("tabulador no permitido en la indentación; usa espacios", n + 1, this.file);
      }
      this.lines.push({ indent, content: raw.slice(indent), raw, lineNo: n + 1 });
    }
  }

  private skipInsignificant(): void {
    while (this.i < this.lines.length && isIgnorable(this.lines[this.i] as RawLine)) this.i++;
  }

  private peek(): RawLine | null {
    return this.i < this.lines.length ? (this.lines[this.i] as RawLine) : null;
  }

  private record(path: YamlPath, line: number): void {
    this.lineMap.set(pointerOf(path), line);
  }

  parse(): unknown {
    this.skipInsignificant();
    let first = this.peek();
    if (!first) return null;
    if (first.content.trim() === "---") {
      this.i++;
      this.skipInsignificant();
      first = this.peek();
      if (!first) return null;
    }
    if (first.indent !== 0) {
      throw new YamlError("la raíz del documento debe empezar en la columna 0", first.lineNo, this.file);
    }
    const value = isSequenceStart(first.content) ? this.parseSequence(0, []) : this.parseMapping(0, []);
    this.skipInsignificant();
    const tail = this.peek();
    if (tail && tail.content.trim() === "...") {
      this.i++;
      this.skipInsignificant();
    }
    const extra = this.peek();
    if (extra) {
      throw new YamlError("contenido inesperado al final del documento (indentación inconsistente o varios documentos)", extra.lineNo, this.file);
    }
    return value;
  }

  private parseBlock(indent: number, path: YamlPath): unknown {
    const ln = this.peek();
    if (!ln) return null;
    if (isSequenceStart(ln.content)) return this.parseSequence(indent, path);
    return this.parseMapping(indent, path);
  }

  private parseMapping(indent: number, path: YamlPath): Record<string, unknown> {
    const obj: Record<string, unknown> = {};
    const seen = new Map<string, number>();
    for (;;) {
      this.skipInsignificant();
      const ln = this.peek();
      if (!ln) break;
      if (ln.indent < indent) break;
      if (ln.indent === indent && ln.content.trim() === "...") break;
      if (ln.indent > indent) {
        throw new YamlError("indentación inesperada (" + String(ln.indent) + " espacios; se esperaban " + String(indent) + ")", ln.lineNo, this.file);
      }
      if (isSequenceStart(ln.content)) break;
      const text = stripComment(ln.content).trimEnd();
      const sep = findKeySeparator(text);
      if (sep < 0) {
        throw new YamlError("se esperaba 'clave: valor' y no se encontró ':'", ln.lineNo, this.file);
      }
      const rawKey = text.slice(0, sep).trim();
      const key = parseKey(rawKey, ln.lineNo, this.file);
      const keyLine = seen.get(key);
      if (keyLine !== undefined) {
        throw new YamlError("clave duplicada '" + key + "' (ya definida en la línea " + String(keyLine) + ")", ln.lineNo, this.file);
      }
      seen.set(key, ln.lineNo);
      this.record(path.concat(key), ln.lineNo);
      let rest = ln.content.slice(sep + 1);
      if (rest.startsWith(" ") || rest.startsWith("\t")) rest = rest.slice(1);
      rest = rest.trimStart();
      this.i++;
      let value: unknown;
      if (rest === "" || rest.startsWith("#")) {
        this.skipInsignificant();
        const nx = this.peek();
        if (nx && nx.indent > indent) {
          value = this.parseBlock(nx.indent, path.concat(key));
        } else if (nx && nx.indent === indent && isSequenceStart(nx.content)) {
          value = this.parseSequence(indent, path.concat(key));
        } else {
          value = null;
        }
      } else {
        value = this.parseInlineValue(rest, indent, ln.lineNo, path.concat(key));
      }
      obj[key] = value;
    }
    return obj;
  }

  private parseSequence(indent: number, path: YamlPath): unknown[] {
    const arr: unknown[] = [];
    let idx = 0;
    for (;;) {
      this.skipInsignificant();
      const ln = this.peek();
      if (!ln) break;
      if (ln.indent < indent) break;
      if (ln.indent === indent && ln.content.trim() === "...") break;
      if (ln.indent > indent) {
        throw new YamlError("indentación inesperada (" + String(ln.indent) + " espacios; se esperaban " + String(indent) + ")", ln.lineNo, this.file);
      }
      if (!isSequenceStart(ln.content)) break;
      const itemPath = path.concat(idx);
      this.record(itemPath, ln.lineNo);
      let after = ln.content.slice(1);
      let spaces = 0;
      while (after[spaces] === " " || after[spaces] === "\t") spaces++;
      const restRaw = after.slice(spaces);
      const restNoComment = stripComment(restRaw).trim();
      const lineNo = ln.lineNo;
      this.i++;
      if (restNoComment === "") {
        this.skipInsignificant();
        const nx = this.peek();
        if (nx && nx.indent > indent) arr.push(this.parseBlock(nx.indent, itemPath));
        else arr.push(null);
      } else if (looksLikeMappingEntry(restRaw) || isSequenceStart(restRaw)) {
        const itemIndent = indent + 1 + spaces;
        this.lines.splice(this.i, 0, { indent: itemIndent, content: restRaw, raw: ln.raw, lineNo });
        const value = isSequenceStart(restRaw) ? this.parseSequence(itemIndent, itemPath) : this.parseMapping(itemIndent, itemPath);
        arr.push(value);
      } else {
        const value = this.parseInlineValue(restRaw, indent, lineNo, itemPath);
        this.skipInsignificant();
        const nx = this.peek();
        if (nx && nx.indent > indent) {
          throw new YamlError("contenido inesperado: un elemento de lista escalar no puede continuar en otra línea en este subconjunto", nx.lineNo, this.file);
        }
        arr.push(value);
      }
      idx++;
    }
    return arr;
  }

  private parseInlineValue(rest: string, parentIndent: number, lineNo: number, path: YamlPath): unknown {
    const text = stripComment(rest).trim();
    if (text === "") return null;
    if (text.startsWith('"') || text.startsWith("'")) return this.parseQuoted(text, lineNo);
    if (text.startsWith("[")) return this.parseFlow(text, lineNo);
    if (text.startsWith("{")) return this.parseFlow(text, lineNo);
    if (text.startsWith("|") || text.startsWith(">")) {
      const m = /^([>|])([+-]?)([1-9]?)$/.exec(text) || /^([>|])([1-9])([+-]?)$/.exec(text);
      if (!m) {
        throw new YamlError("cabecera de escalar en bloque no válida: '" + text + "' (usa |, |-, |+, >, >-, >+ o un indicador de indentación)", lineNo, this.file);
      }
      const style = m[1] as "|" | ">";
      let chomp: "" | "-" | "+" = "";
      let explicit: number | null = null;
      if (m[3] === "-" || m[3] === "+") { chomp = m[3] as "-" | "+"; if (m[2] !== "") explicit = Number(m[2]); }
      else { if (m[2] === "-" || m[2] === "+") chomp = m[2] as "-" | "+"; else if (m[2] !== "") explicit = Number(m[2]); }
      return this.parseBlockScalar(style, chomp, explicit, parentIndent);
    }
    if (text.startsWith("&") || text.startsWith("*") || text.startsWith("!")) {
      throw new YamlError("anclas, alias y etiquetas no están soportadas por el parser del subconjunto v0.1", lineNo, this.file);
    }
    this.record(path, lineNo);
    return parsePlainScalar(text);
  }

  private parseBlockScalar(style: "|" | ">", chomp: "" | "-" | "+", explicit: number | null, parentIndent: number): string {
    const collected: string[] = [];
    let contentIndent: number | null = explicit === null ? null : parentIndent + explicit;
    let j = this.i;
    while (j < this.lines.length) {
      const ln = this.lines[j] as RawLine;
      if (ln.raw.trim() === "") {
        collected.push("");
        j++;
        continue;
      }
      if (contentIndent === null) {
        if (ln.indent <= parentIndent) break;
        contentIndent = ln.indent;
      }
      if (ln.indent < contentIndent) {
        if (ln.indent > parentIndent) {
          throw new YamlError("indentación inconsistente dentro de un escalar en bloque", ln.lineNo, this.file);
        }
        break;
      }
      collected.push(ln.raw.slice(contentIndent));
      j++;
    }
    this.i = j;
    let lines = collected;
    if (chomp !== "+") {
      while (lines.length > 0 && lines[lines.length - 1] === "") lines = lines.slice(0, -1);
    }
    const body = style === "|" ? lines.join("\n") : foldLines(lines);
    if (chomp === "-") return body;
    if (chomp === "+") return lines.length === 0 ? "" : body + "\n";
    return body === "" ? "" : body + "\n";
  }

  private parseQuoted(text: string, lineNo: number): string {
    const q = text[0];
    let out = "";
    let k = 1;
    while (k < text.length) {
      const ch = text[k];
      if (q === '"') {
        if (ch === "\\") {
          const nx = text[k + 1];
          if (nx === undefined) throw new YamlError("secuencia de escape incompleta en cadena entre comillas dobles", lineNo, this.file);
          if (nx === "n") out += "\n";
          else if (nx === "t") out += "\t";
          else if (nx === "r") out += "\r";
          else if (nx === "0") out += "\0";
          else if (nx === "b") out += "\b";
          else if (nx === "f") out += "\f";
          else if (nx === '"') out += '"';
          else if (nx === "\\") out += "\\";
          else if (nx === "/") out += "/";
          else if (nx === "u" || nx === "x") {
            const len = nx === "u" ? 4 : 2;
            const hex = text.slice(k + 2, k + 2 + len);
            if (!new RegExp("^[0-9A-Fa-f]{" + String(len) + "}$").test(hex)) {
              throw new YamlError("escape \\" + nx + " inválido en cadena entre comillas dobles", lineNo, this.file);
            }
            out += String.fromCharCode(parseInt(hex, 16));
            k += 2 + len;
            continue;
          } else {
            throw new YamlError("escape \\" + nx + " no soportado en cadena entre comillas dobles", lineNo, this.file);
          }
          k += 2;
          continue;
        }
        if (ch === '"') {
          const tail = text.slice(k + 1).trim();
          if (tail !== "") throw new YamlError("texto inesperado tras la comilla de cierre: '" + tail + "'", lineNo, this.file);
          return out;
        }
        out += ch;
        k++;
        continue;
      }
      if (ch === "'") {
        if (text[k + 1] === "'") { out += "'"; k += 2; continue; }
        const tail = text.slice(k + 1).trim();
        if (tail !== "") throw new YamlError("texto inesperado tras la comilla de cierre: '" + tail + "'", lineNo, this.file);
        return out;
      }
      out += ch;
      k++;
    }
    throw new YamlError("cadena entre comillas sin cerrar", lineNo, this.file);
  }

  private parseFlow(text: string, lineNo: number): unknown {
    const state = { s: text, pos: 0 };
    const value = this.parseFlowValue(state, lineNo);
    while (state.pos < state.s.length && (state.s[state.pos] === " " || state.s[state.pos] === "\t")) state.pos++;
    if (state.pos !== state.s.length) {
      throw new YamlError("texto inesperado tras el valor en flujo: '" + state.s.slice(state.pos) + "'", lineNo, this.file);
    }
    return value;
  }

  private parseFlowValue(state: { s: string; pos: number }, lineNo: number): unknown {
    this.skipFlowWs(state);
    const ch = state.s[state.pos];
    if (ch === undefined) throw new YamlError("valor en flujo incompleto", lineNo, this.file);
    if (ch === "[") return this.parseFlowList(state, lineNo);
    if (ch === "{") return this.parseFlowMap(state, lineNo);
    if (ch === '"' || ch === "'") return this.parseQuoted(this.readFlowQuoted(state, lineNo), lineNo);
    return parsePlainScalar(this.readFlowPlain(state, lineNo));
  }

  private skipFlowWs(state: { s: string; pos: number }): void {
    while (state.pos < state.s.length && (state.s[state.pos] === " " || state.s[state.pos] === "\t")) state.pos++;
  }

  private readFlowQuoted(state: { s: string; pos: number }, lineNo: number): string {
    const q = state.s[state.pos];
    const start = state.pos;
    let k = state.pos + 1;
    while (k < state.s.length) {
      const ch = state.s[k];
      if (q === '"' && ch === "\\") { k += 2; continue; }
      if (ch === q) {
        if (q === "'" && state.s[k + 1] === "'") { k += 2; continue; }
        state.pos = k + 1;
        return state.s.slice(start, state.pos);
      }
      k++;
    }
    throw new YamlError("cadena entre comillas sin cerrar en flujo", lineNo, this.file);
  }

  private readFlowPlain(state: { s: string; pos: number }, lineNo: number): string {
    const start = state.pos;
    while (state.pos < state.s.length) {
      const ch = state.s[state.pos];
      if (ch === "," || ch === "]" || ch === "}" || ch === "[") break;
      if (ch === ":" && (state.s[state.pos + 1] === " " || state.s[state.pos + 1] === undefined)) break;
      state.pos++;
    }
    const raw = state.s.slice(start, state.pos).trim();
    if (raw === "") throw new YamlError("elemento vacío en colección en flujo", lineNo, this.file);
    return raw;
  }

  private parseFlowList(state: { s: string; pos: number }, lineNo: number): unknown[] {
    state.pos++;
    const arr: unknown[] = [];
    for (;;) {
      this.skipFlowWs(state);
      if (state.s[state.pos] === "]") { state.pos++; return arr; }
      if (state.s[state.pos] === undefined) throw new YamlError("lista en flujo sin cerrar (falta ']')", lineNo, this.file);
      arr.push(this.parseFlowValue(state, lineNo));
      this.skipFlowWs(state);
      if (state.s[state.pos] === ",") { state.pos++; continue; }
      if (state.s[state.pos] === "]") { state.pos++; return arr; }
      throw new YamlError("se esperaba ',' o ']' en lista en flujo", lineNo, this.file);
    }
  }

  private parseFlowMap(state: { s: string; pos: number }, lineNo: number): Record<string, unknown> {
    state.pos++;
    const obj: Record<string, unknown> = {};
    const seen = new Set<string>();
    for (;;) {
      this.skipFlowWs(state);
      if (state.s[state.pos] === "}") { state.pos++; return obj; }
      if (state.s[state.pos] === undefined) throw new YamlError("mapa en flujo sin cerrar (falta '}')", lineNo, this.file);
      let keyRaw: string;
      const ch = state.s[state.pos];
      if (ch === '"' || ch === "'") {
        keyRaw = this.readFlowQuoted(state, lineNo);
      } else {
        const start = state.pos;
        while (state.pos < state.s.length && state.s[state.pos] !== ":" && state.s[state.pos] !== "," && state.s[state.pos] !== "}") state.pos++;
        keyRaw = state.s.slice(start, state.pos).trim();
      }
      const key = parseKey(keyRaw, lineNo, this.file);
      if (seen.has(key)) throw new YamlError("clave duplicada '" + key + "' en mapa en flujo", lineNo, this.file);
      seen.add(key);
      this.skipFlowWs(state);
      if (state.s[state.pos] !== ":") throw new YamlError("se esperaba ':' tras la clave '" + key + "' en mapa en flujo", lineNo, this.file);
      state.pos++;
      const value = this.parseFlowValue(state, lineNo);
      obj[key] = value;
      this.skipFlowWs(state);
      if (state.s[state.pos] === ",") { state.pos++; continue; }
      if (state.s[state.pos] === "}") { state.pos++; return obj; }
      throw new YamlError("se esperaba ',' o '}' en mapa en flujo", lineNo, this.file);
    }
  }
}

function findKeySeparator(text: string): number {
  if (text.startsWith('"') || text.startsWith("'")) {
    const q = text[0];
    let k = 1;
    while (k < text.length) {
      const ch = text[k];
      if (q === '"' && ch === "\\") { k += 2; continue; }
      if (ch === q) {
        if (q === "'" && text[k + 1] === "'") { k += 2; continue; }
        break;
      }
      k++;
    }
    let j = k + 1;
    while (j < text.length && text[j] === " ") j++;
    if (text[j] === ":" && (j + 1 === text.length || text[j + 1] === " " || text[j + 1] === "\t")) return j;
    return -1;
  }
  for (let k = 0; k < text.length; k++) {
    if (text[k] === ":" && (k + 1 === text.length || text[k + 1] === " " || text[k + 1] === "\t")) return k;
  }
  return -1;
}

function parseKey(rawKey: string, lineNo: number, file: string | undefined): string {
  if (rawKey === "") throw new YamlError("clave vacía en mapa", lineNo, file);
  if (rawKey.startsWith('"') || rawKey.startsWith("'")) {
    const q = rawKey[0];
    let out = "";
    let k = 1;
    while (k < rawKey.length) {
      const ch = rawKey[k];
      if (q === '"' && ch === "\\") {
        const nx = rawKey[k + 1];
        if (nx === "n") out += "\n";
        else if (nx === "t") out += "\t";
        else if (nx === '"') out += '"';
        else if (nx === "\\") out += "\\";
        else out += nx ?? "";
        k += 2;
        continue;
      }
      if (ch === q) {
        if (q === "'" && rawKey[k + 1] === "'") { out += "'"; k += 2; continue; }
        if (k !== rawKey.length - 1) throw new YamlError("texto inesperado tras la clave entre comillas", lineNo, file);
        return out;
      }
      out += ch;
      k++;
    }
    throw new YamlError("clave entre comillas sin cerrar", lineNo, file);
  }
  return rawKey.trim();
}

export function parseYaml(source: string, file?: string): YamlDocument {
  const parser = new Parser(source, file);
  const value = parser.parse();
  // Acceso controlado al mapa de líneas mediante un documento nuevo con el mismo mapa.
  const doc = new YamlDocument(value, new Map<string, number>());
  // Reconstruir el mapa: el parser ya lo rellenó; se expone a través de lineOf.
  (doc as unknown as { lineMap: Map<string, number> }).lineMap = (parser as unknown as { lineMap: Map<string, number> }).lineMap;
  return doc;
}
