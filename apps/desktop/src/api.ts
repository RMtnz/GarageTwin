// apps/desktop/src/api.ts
// Capa de aplicación local de GarageTwin: API JSON + servidor de la UI estática.
// Reglas (AGENTS.md; docs/03 §1 y §6): aquí NO hay reglas de dominio. La validación del pack
// la hace @garage-twin/pack-compiler y toda la lógica de sesión, gates y fail-closed vive en
// @garage-twin/sim-core, ambos invocados en este proceso de servidor. La UI del navegador
// solo pinta el estado devuelto y envía acciones; nunca decide si una acción es válida.
//
// El pack se abre en solo lectura (compilación en memoria, sin --out, sin escritura en disco).
// El servidor solo escucha en 127.0.0.1 (ver server.ts) y no hace ninguna petición de red.

import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { isIP } from "node:net";
import { hostname as osHostname, networkInterfaces } from "node:os";
import { extname, join, normalize, resolve, sep } from "node:path";
import {
  applyAction,
  computeProgress,
  createSession,
  isSessionRejection,
  replay,
  sha256HexFromBytes,
  stateDigest,
} from "../../../packages/sim-core/src/index.ts";
import type { Action, PackBundle, SessionMode, SessionState } from "../../../packages/sim-core/src/index.ts";
import { compilePack } from "../../../packages/pack-compiler/src/index.ts";
import { createNodeAdapter } from "../../../packages/pack-compiler/src/node-input.ts";
import { buildReportExport, cautionsForState } from "./report-export.ts";

export const DEFAULT_PACK_ID = "toyota-gt86-zn6";
// Packs ocultos en la aplicación de escritorio (decisión de producto): su directorio y sus
// archivos siguen intactos en el workspace, pero la app no los carga, no los lista en
// /api/packs y responde 404 como pack desconocido en cualquier ruta que los nombre.
export const HIDDEN_PACK_IDS: ReadonlyArray<string> = Object.freeze(["subaru-brz-zc6-2020"]);
const MAX_BODY_BYTES = 262144;

// Límites de la capa de aplicación (P3-03): servidor local de un solo usuario, pero sin
// crecimiento sin tope en memoria ni campos desconocidos colándose en el registro de acciones.
export const MAX_SESSIONS = 50;
export const MAX_ACTIONS_PER_SESSION = 500;
export const ALLOWED_ACTION_FIELDS: ReadonlyArray<string> = Object.freeze([
  "type",
  "target",
  "tool",
  "parameters",
  "measurement",
  "reason",
]);

export interface PackIssueView {
  readonly code: string;
  readonly severity: string;
  readonly file: string;
  readonly path: string;
  readonly message: string;
}

export interface PackEntry {
  readonly id: string;
  readonly dir: string | null;
  readonly bundle: PackBundle | null;
  readonly compile_issues: ReadonlyArray<PackIssueView>;
  readonly is_default: boolean;
}

// Rutas de presentación del visor 3D (capa de presentación; no hay reglas de dominio aquí).
// Son opcionales: si no se informan, las rutas del visor 3D responden 404 y la UI se queda en 2D.
export interface Viewer3dOptions {
  readonly bundlePath: string;
  readonly cssPath: string;
  // Carpetas de las que se sirve el modelo fiel de terceros (CC BY 4.0): primero el paquete del
  // visor y, después, la biblioteca privada del workspace. Solo .glb y .md en el primer nivel.
  readonly modelDirs: ReadonlyArray<string>;
}

export interface ApiOptions {
  readonly packs: ReadonlyArray<PackEntry>;
  readonly publicDir: string;
  readonly viewerModulePath: string;
  readonly viewer3d?: Viewer3dOptions;
}

export interface ApiRequest {
  readonly method: string;
  readonly url: string;
  readonly body?: string | null;
  // Opcional: solo lo informa el servidor HTTP real. Si se informa (incluido null = ausente),
  // la API exige JSON en los cuerpos de POST/PUT/PATCH.
  readonly content_type?: string | null;
}

export interface ApiResponse {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
  // Cuerpo binario opcional (p. ej. el GLB del modelo fiel). Si viene, el servidor lo escribe
  // tal cual en lugar de `body`; `body` queda como cadena vacía.
  readonly body_bytes?: Uint8Array;
}

export type ApiHandler = (req: ApiRequest) => ApiResponse;

function compilePackEntry(dirName: string, dir: string, isDefault: boolean): PackEntry {
  const result = compilePack(createNodeAdapter(dir));
  const issues: PackIssueView[] = result.issues.map((i) => ({
    code: i.code,
    severity: i.severity,
    file: i.file,
    path: i.path,
    message: i.message,
  }));
  if (!result.ok || result.bundle === null) {
    return { id: dirName, dir, bundle: null, compile_issues: issues, is_default: isDefault };
  }
  const raw = result.files["pack.bundle.json"];
  const bundle = (raw !== undefined ? JSON.parse(raw) : result.bundle) as PackBundle;
  return { id: String(bundle.id), dir, bundle, compile_issues: issues, is_default: isDefault };
}

function isHiddenPackId(id: string): boolean {
  return HIDDEN_PACK_IDS.indexOf(id) !== -1;
}

function dirBasename(dir: string | null): string {
  if (dir === null) return "";
  const parts = dir.split(/[\\/]/).filter((p) => p !== "");
  return parts.length > 0 ? parts[parts.length - 1] : "";
}

function isHiddenPack(entry: { readonly id: string; readonly dir: string | null }): boolean {
  return isHiddenPackId(entry.id) || isHiddenPackId(dirBasename(entry.dir));
}

// Carga en memoria (solo lectura) los packs del workspace que declaran pack.yaml.
export function loadPacksFromWorkspace(workspaceRoot: string, defaultPackId: string = DEFAULT_PACK_ID): PackEntry[] {
  const packsRoot = join(workspaceRoot, "vehicle-packs");
  let names: string[] = [];
  try {
    names = readdirSync(packsRoot, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort();
  } catch {
    names = [];
  }
  const entries: PackEntry[] = [];
  for (const name of names) {
    // Los packs ocultos no se leen ni se compilan: no existen para la aplicación.
    if (isHiddenPackId(name)) continue;
    const dir = join(packsRoot, name);
    if (!existsSync(join(dir, "pack.yaml"))) continue;
    entries.push(compilePackEntry(name, dir, name === defaultPackId));
  }
  if (entries.length === 0) {
    throw new Error("no se encontró ningún pack en " + packsRoot);
  }
  return entries;
}

interface StoredSession {
  readonly id: string;
  readonly pack_id: string;
  readonly procedure_id: string;
  readonly mode: SessionMode;
  readonly unit_profile: unknown;
  state: SessionState;
  actions: Action[];
}

function jsonResponse(status: number, value: unknown): ApiResponse {
  return {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
    body: JSON.stringify(value),
  };
}

function textResponse(status: number, contentType: string, body: string): ApiResponse {
  return {
    status,
    headers: { "content-type": contentType, "cache-control": "no-store" },
    body,
  };
}

function errorResponse(status: number, code: string, message: string, howToFix: string | null = null): ApiResponse {
  return jsonResponse(status, { error: { code, message, how_to_fix: howToFix } });
}

function methodNotAllowed(allow: string): ApiResponse {
  const res = errorResponse(405, "method_not_allowed", "método no admitido para esta ruta", "Métodos admitidos: " + allow + ".");
  return { status: 405, headers: { ...res.headers, allow }, body: res.body };
}

// Métodos admitidos por ruta de API conocida (P3-08). HEAD se trata como GET: el servidor
// real responde con las mismas cabeceras y sin cuerpo. Devuelve null si la ruta no existe.
function allowedMethodsFor(path: string): string | null {
  if (path === "/api/health" || path === "/api/packs" || path === "/api/pack" || path === "/api/asset") return "GET, HEAD";
  if (path === "/api/session") return "POST";
  const match = /^\/api\/session\/([^/]+)(?:\/(action|actions|replay|report))?$/.exec(path);
  if (match === null) return null;
  const sub = match[2];
  if (sub === undefined || sub === "actions" || sub === "report") return "GET, HEAD";
  return "POST";
}

function isJsonContentType(contentType: string | null | undefined): boolean {
  if (typeof contentType !== "string") return false;
  return /^application\/json\s*(;.*)?$/i.test(contentType.trim());
}

// Forma del contrato de acción (P3-03): se rechazan los campos desconocidos en lugar de
// ignorarlos, para que el registro de la sesión (y el localStorage de la UI) solo contenga
// acciones del contrato. No decide si la acción es válida: eso lo hace sim-core.
type ActionShape =
  | { readonly ok: true; readonly action: Action }
  | { readonly ok: false; readonly message: string };

function validateActionShape(value: unknown): ActionShape {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return { ok: false, message: "action debe ser un objeto JSON" };
  }
  const raw = value as Record<string, unknown>;
  const unknownFields = Object.keys(raw).filter((key) => ALLOWED_ACTION_FIELDS.indexOf(key) === -1);
  if (unknownFields.length > 0) {
    return {
      ok: false,
      message: "campos no admitidos en action: " + unknownFields.join(", "),
    };
  }
  if (typeof raw["type"] !== "string" || (raw["type"] as string).length === 0) {
    return { ok: false, message: "action.type debe ser una cadena no vacía" };
  }
  const parameters = raw["parameters"];
  if (parameters !== undefined && parameters !== null && (typeof parameters !== "object" || Array.isArray(parameters))) {
    return { ok: false, message: "action.parameters debe ser un objeto" };
  }
  const measurement = raw["measurement"];
  if (measurement !== undefined && measurement !== null) {
    if (typeof measurement !== "object" || Array.isArray(measurement)) {
      return { ok: false, message: "action.measurement debe ser un objeto { value, unit }" };
    }
    const m = measurement as Record<string, unknown>;
    if (typeof m["value"] !== "number" || typeof m["unit"] !== "string") {
      return { ok: false, message: "action.measurement necesita value numérico y unit de texto" };
    }
  }
  return { ok: true, action: JSON.parse(JSON.stringify(raw)) as Action };
}

// --- Política de Host y modo red ---------------------------------------------------------
// Por defecto el servidor solo admite loopback (127.0.0.1, localhost, [::1]) con el puerto
// real de escucha; se rechaza el Host ausente, cualquier otro nombre y cualquier puerto
// distinto. En modo red (GT_HOST no loopback) se añaden las direcciones locales del equipo y
// su hostname; GT_ALLOWED_HOSTS añade hosts explícitos (p. ej. tras un túnel o reverse proxy
// que conserva el Host externo). Sin esas variables el comportamiento es el estricto de
// siempre (P2-02). El servidor (server.ts) la aplica a todas las peticiones antes de leer el
// cuerpo y antes de comprobar el token.

const LOOPBACK_HOSTNAMES: ReadonlyArray<string> = Object.freeze(["127.0.0.1", "localhost", "::1"]);

// Normaliza un nombre de host para compararlo: minúsculas, sin corchetes, sin zona IPv6 y
// con la forma canónica de IPv6 cuando aplica.
export function normalizeHostName(name: string): string {
  let host = name.trim().toLowerCase();
  if (host.startsWith("[") && host.endsWith("]")) host = host.slice(1, -1);
  const zone = host.indexOf("%");
  if (zone !== -1) host = host.slice(0, zone);
  if (host.includes(":")) {
    try {
      const canonical = new URL("http://[" + host + "]/").hostname;
      host = canonical.startsWith("[") && canonical.endsWith("]") ? canonical.slice(1, -1) : canonical;
    } catch {
      // Si no es una IPv6 válida se deja tal cual: la comparación fallará.
    }
  }
  return host;
}

export function formatUrlHost(host: string): string {
  return host.includes(":") ? "[" + host + "]" : host;
}

export function isLoopbackHostName(host: string): boolean {
  const h = normalizeHostName(host);
  if (h === "localhost" || h === "::1") return true;
  return /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h);
}

export interface ParsedAllowedHosts {
  readonly ok: boolean;
  readonly hosts: ReadonlyArray<string>;
  readonly message: string;
}

// GT_ALLOWED_HOSTS: lista separada por comas, sin esquema, sin ruta, sin espacios y sin
// puerto; se recorta y se compara sin distinguir mayúsculas. Cualquier entrada inválida
// invalida la variable completa (fail-closed: no se ignora en silencio).
export function parseAllowedHosts(raw: string | null | undefined): ParsedAllowedHosts {
  if (raw === undefined || raw === null) return { ok: true, hosts: [], message: "" };
  if (raw.trim() === "") return { ok: true, hosts: [], message: "" };
  const hosts: string[] = [];
  for (const part of raw.split(",")) {
    const entry = part.trim();
    if (entry === "") continue;
    const lower = entry.toLowerCase();
    if (lower.includes("://")) {
      return { ok: false, hosts: [], message: "entrada con esquema no admitida: \"" + entry + "\" (escribe solo el nombre de host, sin http:// ni https://)" };
    }
    if (lower.includes("/") || lower.includes("\\") || lower.includes("?") || lower.includes("#")) {
      return { ok: false, hosts: [], message: "entrada con ruta no admitida: \"" + entry + "\" (escribe solo el nombre de host, sin ruta)" };
    }
    if (/\s/.test(entry)) {
      return { ok: false, hosts: [], message: "entrada con espacios no admitida: \"" + entry + "\"" };
    }
    if (lower.includes(":")) {
      return { ok: false, hosts: [], message: "entrada con puerto o dos puntos no admitida: \"" + entry + "\" (sin puerto)" };
    }
    if (lower.includes("@") || lower.includes("*") || lower.includes("[") || lower.includes("]")) {
      return { ok: false, hosts: [], message: "entrada no admitida: \"" + entry + "\"" };
    }
    if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*$/.test(lower)) {
      return { ok: false, hosts: [], message: "nombre de host no válido: \"" + entry + "\"" };
    }
    const normalized = normalizeHostName(lower);
    if (hosts.indexOf(normalized) === -1) hosts.push(normalized);
  }
  if (hosts.length === 0) {
    return { ok: false, hosts: [], message: "no contiene ningún host válido (lista separada por comas, sin puerto)" };
  }
  return { ok: true, hosts, message: "" };
}

// Direcciones IP de las interfaces de este equipo (sin zona IPv6, normalizadas).
export function localHostAddresses(interfaces: ReturnType<typeof networkInterfaces> = networkInterfaces()): string[] {
  const out: string[] = [];
  for (const list of Object.values(interfaces)) {
    if (!Array.isArray(list)) continue;
    for (const info of list) {
      const address = normalizeHostName(String(info.address));
      if (address !== "" && out.indexOf(address) === -1) out.push(address);
    }
  }
  return out;
}

// Nombres que el servidor acepta en modo red además del loopback: direcciones IP locales y
// el hostname del equipo (case-insensitive, sin zona IPv6).
export function collectLocalHostNames(
  interfaces: ReturnType<typeof networkInterfaces> = networkInterfaces(),
  hostname: string = osHostname(),
): string[] {
  const out: string[] = [];
  for (const address of localHostAddresses(interfaces)) {
    if (out.indexOf(address) === -1) out.push(address);
  }
  const host = normalizeHostName(hostname);
  if (host !== "" && out.indexOf(host) === -1) out.push(host);
  return out;
}

export interface NormalizedBindHost {
  readonly host: string;
  readonly loopback: boolean;
  readonly unspecified: boolean;
  readonly displayHost: string;
}

// GT_HOST: dirección de escucha. Admite loopback (127.0.0.1, ::1, localhost), comodines
// (0.0.0.0, ::) y direcciones IP concretas de este equipo. Cualquier otra cosa es un error
// de configuración (exit 2 en server.ts).
export function normalizeBindHost(
  raw: string | null | undefined,
  localAddresses: ReadonlyArray<string> = localHostAddresses(),
): { readonly ok: true; readonly value: NormalizedBindHost } | { readonly ok: false; readonly message: string } {
  if (raw === undefined || raw === null) {
    return { ok: true, value: { host: "127.0.0.1", loopback: true, unspecified: false, displayHost: "127.0.0.1" } };
  }
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === "") {
    return { ok: false, message: "GT_HOST está vacío. Usa 127.0.0.1, ::1 o localhost (solo local); 0.0.0.0 o :: (toda la red); o una IP concreta de este equipo." };
  }
  let candidate = trimmed;
  if (candidate.startsWith("[") && candidate.endsWith("]")) candidate = candidate.slice(1, -1);
  if (candidate === "localhost") {
    return { ok: true, value: { host: "127.0.0.1", loopback: true, unspecified: false, displayHost: "127.0.0.1" } };
  }
  if (isIP(candidate) === 0) {
    return { ok: false, message: "GT_HOST inválido: \"" + raw + "\". Usa 127.0.0.1, ::1 o localhost (solo local); 0.0.0.0 o :: (toda la red); o una IP concreta de este equipo." };
  }
  const ip = normalizeHostName(candidate);
  if (ip === "0.0.0.0" || ip === "::") {
    return { ok: true, value: { host: ip, loopback: false, unspecified: true, displayHost: "127.0.0.1" } };
  }
  if (isLoopbackHostName(ip)) {
    return { ok: true, value: { host: ip, loopback: true, unspecified: false, displayHost: formatUrlHost(ip) } };
  }
  const local = localAddresses.map((a) => normalizeHostName(a));
  if (local.indexOf(ip) === -1) {
    return {
      ok: false,
      message:
        "GT_HOST inválido: \"" + raw + "\" no es una dirección local de este equipo" +
        (local.length > 0 ? " (disponibles: " + local.join(", ") + ")" : "") +
        ". Usa 127.0.0.1, ::1 o localhost (solo local); 0.0.0.0 o :: (toda la red); o una IP local.",
    };
  }
  return { ok: true, value: { host: ip, loopback: false, unspecified: false, displayHost: formatUrlHost(ip) } };
}

// Validación de la cabecera Host. El tercer parámetro (opcional) añade hosts permitidos
// además del loopback: en modo red, las IP/hostname locales y GT_ALLOWED_HOSTS. Sin tercer
// parámetro el comportamiento es el de siempre: solo loopback con el puerto real.
export function isAllowedHostHeader(
  hostHeader: string | null | undefined,
  port: number,
  extraAllowedHosts?: ReadonlyArray<string> | ReadonlySet<string>,
): boolean {
  if (typeof hostHeader !== "string") return false;
  const raw = hostHeader.trim().toLowerCase();
  if (raw === "") return false;
  let hostname = raw;
  let portPart: string | null = null;
  const bracketed = /^\[([^\]]+)\](?::(\d+))?$/.exec(raw);
  if (bracketed !== null) {
    hostname = normalizeHostName(bracketed[1] as string);
    portPart = bracketed[2] ?? null;
  } else {
    const colon = raw.lastIndexOf(":");
    if (colon !== -1) {
      hostname = raw.slice(0, colon);
      portPart = raw.slice(colon + 1);
    }
    if (hostname === "" || hostname.includes(":")) return false;
    hostname = normalizeHostName(hostname);
  }
  if (hostname === "") return false;
  const loopback = LOOPBACK_HOSTNAMES.indexOf(hostname) !== -1;
  let extra = false;
  if (!loopback && extraAllowedHosts !== undefined) {
    if (extraAllowedHosts instanceof Set) {
      extra = extraAllowedHosts.has(hostname);
    } else {
      for (const entry of extraAllowedHosts as ReadonlyArray<string>) {
        if (normalizeHostName(entry) === hostname) {
          extra = true;
          break;
        }
      }
    }
  }
  if (!loopback && !extra) return false;
  if (portPart === null) return port === 80;
  if (!/^\d+$/.test(portPart)) return false;
  return Number(portPart) === port;
}

// --- Token de acceso opcional (GT_ACCESS_TOKEN) -------------------------------------------
// La cookie guarda sha256(token) en hex (nunca el token en claro). Cabecera, query y cookie se
// comparan en tiempo constante con crypto.timingSafeEqual sobre digests SHA-256.
export const ACCESS_COOKIE_NAME = "gt_access";
export const ACCESS_HEADER_NAME = "x-gt-token";
export const ACCESS_COOKIE_MAX_AGE_SECONDS = 43200;

export function sha256AccessToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

function constantTimeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    timingSafeEqual(bufA, bufA);
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

// Compara un token en claro (cabecera x-gt-token o ?token=) con el token esperado.
export function verifyAccessToken(provided: string | null | undefined, expectedToken: string): boolean {
  if (typeof provided !== "string" || provided.length === 0) return false;
  return constantTimeEqualText(sha256AccessToken(provided), sha256AccessToken(expectedToken));
}

// La cookie llega con sha256(token) en hex; se compara contra el digest esperado.
export function verifyAccessCookie(providedCookie: string | null | undefined, expectedToken: string): boolean {
  if (typeof providedCookie !== "string" || providedCookie.length === 0) return false;
  return constantTimeEqualText(providedCookie.trim().toLowerCase(), sha256AccessToken(expectedToken));
}

export function cookieValue(cookieHeader: string | null | undefined, name: string): string | null {
  if (typeof cookieHeader !== "string" || cookieHeader === "") return null;
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() !== name) continue;
    let value = part.slice(eq + 1).trim();
    if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
    return value;
  }
  return null;
}

function safeAssetPath(asset: string): string | null {
  if (typeof asset !== "string" || asset.length === 0) return null;
  if (asset.includes("\\") || asset.includes("..") || asset.startsWith("/")) return null;
  if (!/^assets\/[A-Za-z0-9._-]+\.svg$/.test(asset)) return null;
  return asset;
}

// Ruta del modelo fiel de terceros (CC BY 4.0). Mismas reglas que
// packages/viewer-3d/tools/serve.ts: solo .glb y .md en el primer nivel de las carpetas
// admitidas, sin separadores ni "..". El GLB no se copia al paquete del visor.
export const MODEL_ROUTE_PREFIX = "/assets/models/mpgs/";
const MODEL_EXTENSIONS = new Set([".glb", ".md"]);

function fileExists(path: string): boolean {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

export function resolveModelFile(
  pathname: string,
  dirs: ReadonlyArray<string>,
  exists: (path: string) => boolean = fileExists,
): string | null {
  if (!pathname.startsWith(MODEL_ROUTE_PREFIX)) return null;
  const name = pathname.slice(MODEL_ROUTE_PREFIX.length);
  if (name.length === 0 || name.includes("/") || name.includes("\\") || name.includes("\0")) return null;
  if (!MODEL_EXTENSIONS.has(extname(name).toLowerCase())) return null;
  for (const dir of dirs) {
    const target = normalize(join(dir, name));
    if (!target.startsWith(dir + sep)) return null;
    if (exists(target)) return target;
  }
  return null;
}

function bytesResponse(status: number, contentType: string, bytes: Uint8Array): ApiResponse {
  return {
    status,
    headers: { "content-type": contentType, "cache-control": "no-store" },
    body: "",
    body_bytes: bytes,
  };
}

function isInside(root: string, candidate: string): boolean {
  const a = resolve(root);
  const b = resolve(candidate);
  if (a === b) return true;
  return b.startsWith(a + sep);
}

function parseJsonBody(body: string | null | undefined): { ok: true; value: Record<string, unknown> } | { ok: false; message: string } {
  if (body === null || body === undefined || body.trim() === "") return { ok: true, value: {} };
  if (body.length > MAX_BODY_BYTES) return { ok: false, message: "cuerpo demasiado grande" };
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return { ok: false, message: "cuerpo JSON inválido" };
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return { ok: false, message: "el cuerpo debe ser un objeto JSON" };
  }
  return { ok: true, value: parsed as Record<string, unknown> };
}

function summarizeBundle(entry: PackEntry): Record<string, unknown> {
  const bundle = entry.bundle;
  if (bundle === null) {
    return {
      pack_id: entry.id,
      compilable: false,
      is_default: entry.is_default,
      compile_issues: entry.compile_issues,
    };
  }
  const manifest = bundle.manifest as unknown as Record<string, unknown>;
  const manifestProcedures = Array.isArray(manifest["procedures"]) ? (manifest["procedures"] as unknown[]) : [];
  return {
    pack_id: String(bundle.id),
    compilable: true,
    is_default: entry.is_default,
    title: manifest["title"] ?? null,
    version: String(bundle.version),
    status: String(bundle.status),
    schema_version: String(bundle.schema_version),
    pack_hash: String(bundle.pack_hash),
    manifest_procedures: manifestProcedures,
    procedures: (bundle.procedures as ReadonlyArray<Record<string, unknown>>).map((p) => ({
      id: String(p["id"]),
      title: String(p["title"]),
      system: String(p["system"]),
      risk: String(p["risk"]),
      status: String(p["status"]),
      steps_count: Array.isArray(p["steps"]) ? (p["steps"] as unknown[]).length : 0,
      optional_steps_count: Array.isArray(p["steps"])
        ? (p["steps"] as Array<Record<string, unknown>>).filter((s) => s["optional"] === true).length
        : 0,
    })),
    counts: {
      sources: bundle.sources.length,
      specs: bundle.specs.length,
      states: bundle.states.length,
      parts: bundle.parts.length,
      tools: bundle.tools.length,
      consumables: bundle.consumables.length,
      procedures: bundle.procedures.length,
    },
  };
}

export function createApi(options: ApiOptions): ApiHandler {
  // Defensa en profundidad: aunque quien llama pase un PackEntry de un pack oculto, la API no
  // lo lista, no lo resuelve por pack_id y responde 404 como pack desconocido en todas las rutas.
  const visiblePacks = options.packs.filter((entry) => !isHiddenPack(entry));
  const packsById = new Map<string, PackEntry>();
  for (const entry of visiblePacks) packsById.set(entry.id, entry);
  const sessions = new Map<string, StoredSession>();
  let counter = 0;

  const nextSessionId = (): string => {
    counter += 1;
    return "ses-" + String(counter).padStart(4, "0") + "-" + randomUUID().slice(0, 8);
  };

  const requirePack = (packId: unknown): PackEntry | null => {
    if (typeof packId !== "string" || packId.length === 0) return null;
    return packsById.get(packId) ?? null;
  };

  const requireSession = (id: string): StoredSession | null => sessions.get(id) ?? null;

  // Tope de sesiones en memoria (P3-03): al alcanzar el máximo se libera la sesión terminada
  // más antigua (completada, abortada o bloqueada); si todas siguen vivas se rechaza con 429
  // y un mensaje claro. No afecta al flujo normal (una sesión por persona usuaria).
  const reserveSessionSlot = (): ApiResponse | null => {
    if (sessions.size < MAX_SESSIONS) return null;
    for (const [id, existing] of sessions) {
      const status = existing.state.status;
      if (status === "completed" || status === "aborted" || status === "blocked") {
        sessions.delete(id);
        return null;
      }
    }
    return errorResponse(
      429,
      "too_many_sessions",
      "hay " + String(sessions.size) + " sesiones activas en memoria (máximo " + String(MAX_SESSIONS) + ")",
      "Las sesiones no se persisten en disco: reinicia el servidor local para vaciarlas.",
    );
  };

  const packCatalog = (entry: PackEntry): Record<string, unknown> => {
    const bundle = entry.bundle;
    if (bundle === null) {
      return {
        pack_id: entry.id,
        compilable: false,
        compile_issues: entry.compile_issues,
      };
    }
    const manifest = bundle.manifest as unknown as Record<string, unknown>;
    return {
      pack_id: String(bundle.id),
      compilable: true,
      title: manifest["title"] ?? null,
      version: String(bundle.version),
      status: String(bundle.status),
      schema_version: String(bundle.schema_version),
      pack_hash: String(bundle.pack_hash),
      // Avisos y errores del compilador (solo lectura), para poder mostrar por qué un pack o un
      // procedimiento no es ejecutable sin inventar el motivo en la capa de presentación.
      compile_issues: entry.compile_issues,
      // Procedimientos estructurados del pack, tal cual los compila el compilador (solo lectura).
      // Se añaden para poder mostrar un procedimiento no ejecutable en modo consulta: la UI no
      // decide si es ejecutable (eso lo siguen diciendo el manifiesto y sim-core).
      procedures: bundle.procedures,
      manifest: {
        schema: manifest["schema"] ?? null,
        title: manifest["title"] ?? null,
        procedures: Array.isArray(manifest["procedures"]) ? manifest["procedures"] : [],
        scope: manifest["scope"] ?? null,
      },
      persistent_notice: bundle.persistent_notice,
      sources: bundle.sources,
      specs: bundle.specs,
      states: bundle.states,
      parts: bundle.parts,
      tools: bundle.tools,
      consumables: bundle.consumables,
      counts: {
        sources: bundle.sources.length,
        specs: bundle.specs.length,
        states: bundle.states.length,
        parts: bundle.parts.length,
        tools: bundle.tools.length,
        consumables: bundle.consumables.length,
        procedures: bundle.procedures.length,
      },
    };
  };

  const sessionView = (stored: StoredSession): Record<string, unknown> => ({
    session_id: stored.id,
    pack_id: stored.pack_id,
    procedure_id: stored.procedure_id,
    mode: stored.mode,
    actions_count: stored.actions.length,
    presentation_cautions: cautionsForState(stored.state),
    state: stored.state,
    progress: computeProgress(stored.state),
    state_digest: stateDigest(stored.state),
  });

  const handleApi = (methodRaw: string, url: URL, body: string | null | undefined, contentType?: string | null): ApiResponse => {
    const path = url.pathname;
    // HEAD se sirve como GET (mismas cabeceras, sin cuerpo: lo aplica el servidor real).
    const method = methodRaw === "HEAD" ? "GET" : methodRaw;

    const allow = allowedMethodsFor(path);
    if (allow !== null && allow.split(", ").indexOf(method) === -1) {
      return methodNotAllowed(allow);
    }
    if (contentType !== undefined && (method === "POST" || method === "PUT" || method === "PATCH") && body !== null && body !== undefined && body.trim() !== "") {
      if (!isJsonContentType(contentType)) {
        return errorResponse(415, "unsupported_media_type", "el cuerpo debe enviarse como application/json", "Añade la cabecera content-type: application/json.");
      }
    }

    if (path === "/api/health" && method === "GET") {
      return jsonResponse(200, { ok: true, app: "garage-twin-desktop", packs: visiblePacks.length });
    }

    if (path === "/api/packs" && method === "GET") {
      return jsonResponse(200, { packs: visiblePacks.map(summarizeBundle) });
    }

    if (path === "/api/pack" && method === "GET") {
      const entry = requirePack(url.searchParams.get("pack_id") ?? DEFAULT_PACK_ID);
      if (entry === null) return errorResponse(404, "pack_not_found", "pack desconocido", "Usa un pack_id devuelto por /api/packs.");
      return jsonResponse(200, packCatalog(entry));
    }

    if (path === "/api/asset" && method === "GET") {
      const entry = requirePack(url.searchParams.get("pack_id") ?? DEFAULT_PACK_ID);
      if (entry === null || entry.dir === null) {
        return errorResponse(404, "pack_not_found", "pack desconocido o sin directorio de assets", "Usa un pack_id devuelto por /api/packs.");
      }
      const asset = safeAssetPath(url.searchParams.get("asset") ?? "");
      if (asset === null) {
        return errorResponse(400, "asset_invalid", "ruta de asset no admitida", "Usa una ruta relativa assets/<nombre>.svg sin '..' ni barras invertidas.");
      }
      const full = join(entry.dir, ...asset.split("/"));
      if (!isInside(entry.dir, full) || !existsSync(full) || !statSync(full).isFile()) {
        return errorResponse(404, "asset_not_found", "el asset no existe en el pack", "Revisa visual_bindings.schematic_2d del pack.");
      }
      const bytes = readFileSync(full);
      return {
        status: 200,
        headers: {
          "content-type": "image/svg+xml; charset=utf-8",
          "cache-control": "no-store",
          "x-gt-asset-sha256": sha256HexFromBytes(new Uint8Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))),
        },
        body: bytes.toString("utf8"),
      };
    }

    if (path === "/api/session" && method === "POST") {
      const parsed = parseJsonBody(body);
      if (!parsed.ok) return errorResponse(400, "bad_request", parsed.message, "Envía un objeto JSON válido.");
      const packId = parsed.value["pack_id"] ?? DEFAULT_PACK_ID;
      const entry = requirePack(packId);
      if (entry === null) return errorResponse(404, "pack_not_found", "pack desconocido: " + String(packId), "Usa un pack_id devuelto por /api/packs.");
      if (entry.bundle === null) {
        return errorResponse(409, "pack_not_compilable", "el pack no compila sin errores; no se puede abrir sesión", "Corrige los errores del pack y vuelve a compilar.");
      }
      const procedureId = parsed.value["procedure_id"];
      if (typeof procedureId !== "string" || procedureId.length === 0) {
        return errorResponse(400, "bad_request", "falta procedure_id", "Indica el id del procedimiento del pack.");
      }
      const modeRaw = parsed.value["mode"] ?? "learn";
      const mode = modeRaw === "exam" ? "exam" : modeRaw === "learn" ? "learn" : String(modeRaw);
      const unitProfile = parsed.value["unit_profile_snapshot"] ?? entry.bundle.unit_profile;
      const rawActions = parsed.value["actions"];
      if (rawActions !== undefined && rawActions !== null && !Array.isArray(rawActions)) {
        return errorResponse(400, "bad_request", "actions debe ser una lista", "Envía actions como lista de acciones del contrato.");
      }
      const actionList: unknown[] = Array.isArray(rawActions) ? (rawActions as unknown[]) : [];
      if (actionList.length > MAX_ACTIONS_PER_SESSION) {
        return errorResponse(429, "too_many_actions", "el registro supera el máximo de " + String(MAX_ACTIONS_PER_SESSION) + " acciones por sesión", "Abre una sesión nueva.");
      }
      const actions: Action[] = [];
      for (const item of actionList) {
        const shape = validateActionShape(item);
        if (!shape.ok) {
          return errorResponse(400, "bad_request", shape.message, "Envía acciones con los campos del contrato: " + ALLOWED_ACTION_FIELDS.join(", ") + ".");
        }
        actions.push(shape.action);
      }

      if (actions.length > 0) {
        const result = replay(entry.bundle, {
          procedure_id: procedureId,
          mode: mode as SessionMode,
          unit_profile_snapshot: unitProfile,
          actions,
        });
        if (!result.ok || result.final_state === null) {
          return jsonResponse(409, {
            accepted: false,
            rejection: result.rejection,
            digest: result.digest,
          });
        }
        const full = reserveSessionSlot();
        if (full !== null) return full;
        const stored: StoredSession = {
          id: nextSessionId(),
          pack_id: entry.id,
          procedure_id: procedureId,
          mode: mode as SessionMode,
          unit_profile: unitProfile,
          state: result.final_state,
          actions: actions.slice(),
        };
        sessions.set(stored.id, stored);
        return jsonResponse(201, sessionView(stored));
      }

      const created = createSession(entry.bundle, procedureId, mode as SessionMode, unitProfile);
      if (isSessionRejection(created)) {
        return jsonResponse(409, { accepted: false, rejection: created });
      }
      const full = reserveSessionSlot();
      if (full !== null) return full;
      const stored: StoredSession = {
        id: nextSessionId(),
        pack_id: entry.id,
        procedure_id: procedureId,
        mode: mode as SessionMode,
        unit_profile: unitProfile,
        state: created,
        actions: [],
      };
      sessions.set(stored.id, stored);
      return jsonResponse(201, sessionView(stored));
    }

    const sessionMatch = /^\/api\/session\/([^/]+)(?:\/(action|actions|replay|report))?$/.exec(path);
    if (sessionMatch !== null) {
      const id = decodeURIComponent(sessionMatch[1] as string);
      const sub = sessionMatch[2];
      const stored = requireSession(id);
      if (stored === null) {
        return errorResponse(404, "session_not_found", "sesión desconocida: " + id, "Abre una sesión nueva con POST /api/session.");
      }
      if (sub === undefined && method === "GET") {
        return jsonResponse(200, sessionView(stored));
      }
      if (sub === "actions" && method === "GET") {
        return jsonResponse(200, { session_id: stored.id, actions: stored.actions });
      }
      if (sub === "action" && method === "POST") {
        const parsed = parseJsonBody(body);
        if (!parsed.ok) return errorResponse(400, "bad_request", parsed.message, "Envía un objeto JSON válido.");
        const shape = validateActionShape(parsed.value["action"]);
        if (!shape.ok) {
          return errorResponse(400, "bad_request", shape.message, "Envía { action: { type, target, tool, parameters } } con los campos del contrato: " + ALLOWED_ACTION_FIELDS.join(", ") + ".");
        }
        if (stored.actions.length >= MAX_ACTIONS_PER_SESSION) {
          return errorResponse(429, "too_many_actions", "la sesión alcanzó el máximo de " + String(MAX_ACTIONS_PER_SESSION) + " acciones", "Abre una sesión nueva para seguir practicando.");
        }
        const action = shape.action;
        const result = applyAction(stored.state, action);
        stored.state = result.nextState;
        stored.actions = [...stored.actions, action];
        return jsonResponse(200, {
          session_id: stored.id,
          feedback: result.feedback,
          events: result.events,
          progress: result.progress,
          state: result.nextState,
          state_digest: stateDigest(result.nextState),
          actions_count: stored.actions.length,
        });
      }
      if (sub === "replay" && method === "POST") {
        const entry = packsById.get(stored.pack_id);
        if (entry === null || entry.bundle === null) {
          return errorResponse(409, "pack_not_compilable", "el pack de la sesión ya no está disponible", "Abre una sesión nueva.");
        }
        const result = replay(entry.bundle, {
          procedure_id: stored.procedure_id,
          mode: stored.mode,
          unit_profile_snapshot: stored.unit_profile,
          actions: stored.actions,
        });
        if (!result.ok || result.final_state === null) {
          return jsonResponse(409, { ok: false, rejection: result.rejection, digest: result.digest });
        }
        const replayDigest = stateDigest(result.final_state);
        return jsonResponse(200, {
          ok: true,
          session_id: stored.id,
          actions_replayed: stored.actions.length,
          replay_state_digest: replayDigest,
          current_state_digest: stateDigest(stored.state),
          matches_current_state: replayDigest === stateDigest(stored.state),
          replay_digest: result.digest,
          report_markdown: result.report_markdown,
          feedback_log: result.feedback_log.map((step) => ({
            index: step.index,
            action_type: step.action_type,
            outcome: step.feedback.outcome,
            code: step.feedback.code,
            state_digest: step.state_digest,
          })),
        });
      }
      if (sub === "report" && method === "GET") {
        const format = url.searchParams.get("format") ?? "markdown";
        // La trazabilidad de specs del anexo necesita el catálogo de fuentes del pack de la
        // sesión (el plan de sim-core solo lleva los ids de fuente). El anexo «Aproximaciones»
        // (ADR-0014 §5) necesita además las specs del bundle: el bloque approximation (basis,
        // caution, declared_on) vive en el catálogo, no en el plan de la sesión.
        const packEntry = packsById.get(stored.pack_id);
        const packSources = packEntry !== undefined && packEntry.bundle !== null ? packEntry.bundle.sources : [];
        const packSpecs = packEntry !== undefined && packEntry.bundle !== null ? packEntry.bundle.specs : [];
        const exported = buildReportExport(stored.state, packSources, packSpecs);
        if (format === "json") {
          return textResponse(200, "application/json; charset=utf-8", exported.json);
        }
        if (format === "markdown" || format === "md") {
          return textResponse(200, "text/markdown; charset=utf-8", exported.markdown);
        }
        return errorResponse(400, "bad_request", "formato no admitido: " + format, "Usa format=markdown o format=json.");
      }
      return methodNotAllowed(allowedMethodsFor(path) ?? "GET, HEAD");
    }

    return errorResponse(404, "not_found", "ruta de API desconocida: " + path, "Revisa la API en apps/desktop/README.md.");
  };

  const handleStatic = (methodRaw: string, url: URL): ApiResponse => {
    const method = methodRaw === "HEAD" ? "GET" : methodRaw;
    if (method !== "GET") return methodNotAllowed("GET, HEAD");
    const path = url.pathname;
    if (path === "/viewer/viewer-2d.js") {
      try {
        return textResponse(200, "text/javascript; charset=utf-8", readFileSync(options.viewerModulePath, "utf8"));
      } catch {
        return errorResponse(404, "viewer_module_not_found", "no se encontró el módulo del visor 2D", "Revisa packages/viewer-2d/src/viewer-2d.js.");
      }
    }
    // Visor 3D (capa de presentación): bundle y hoja de estilos del paquete del visor, más el
    // modelo fiel de terceros. Si la ruta no está configurada, se responde 404 y la UI se queda
    // en el esquema 2D: el 3D nunca es requisito.
    const viewer3d = options.viewer3d;
    if (viewer3d !== undefined) {
      if (path === "/viewer3d/viewer-3d.bundle.js") {
        try {
          return textResponse(200, "text/javascript; charset=utf-8", readFileSync(viewer3d.bundlePath, "utf8"));
        } catch {
          return errorResponse(404, "viewer3d_bundle_not_found", "no se encontró el bundle del visor 3D", "Regenera el bundle con node packages/viewer-3d/tools/build-bundle.ts.");
        }
      }
      if (path === "/viewer3d/viewer-3d.css") {
        try {
          return textResponse(200, "text/css; charset=utf-8", readFileSync(viewer3d.cssPath, "utf8"));
        } catch {
          return errorResponse(404, "viewer3d_css_not_found", "no se encontró la hoja de estilos del visor 3D", "Revisa packages/viewer-3d/src/viewer-3d.css.");
        }
      }
      if (path.startsWith(MODEL_ROUTE_PREFIX)) {
        const modelFile = resolveModelFile(path, viewer3d.modelDirs);
        if (modelFile === null) {
          return errorResponse(404, "model_not_found", "el modelo fiel no está disponible en este equipo", "Sin el GLB, la UI usa el modelo técnico o el esquema 2D (fallback).");
        }
        // La atribución es texto (cuerpo de texto, como el resto de la API); el GLB es binario.
        if (extname(modelFile).toLowerCase() === ".md") {
          return textResponse(200, "text/markdown; charset=utf-8", readFileSync(modelFile, "utf8"));
        }
        const bytes = readFileSync(modelFile);
        return bytesResponse(200, "model/gltf-binary", new Uint8Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)));
      }
    }
    const rel = path === "/" ? "index.html" : path.replace(/^\/+/, "");
    if (rel.includes("..") || rel.includes("\\")) {
      return errorResponse(400, "bad_path", "ruta no admitida", null);
    }
    const full = join(options.publicDir, ...rel.split("/"));
    if (!isInside(options.publicDir, full) || !existsSync(full) || !statSync(full).isFile()) {
      return errorResponse(404, "not_found", "recurso no encontrado: " + path, null);
    }
    const ext = rel.slice(rel.lastIndexOf(".") + 1).toLowerCase();
    const types: Record<string, string> = {
      html: "text/html; charset=utf-8",
      css: "text/css; charset=utf-8",
      js: "text/javascript; charset=utf-8",
      json: "application/json; charset=utf-8",
      svg: "image/svg+xml; charset=utf-8",
      txt: "text/plain; charset=utf-8",
    };
    return textResponse(200, types[ext] ?? "application/octet-stream", readFileSync(full, "utf8"));
  };

  return (req: ApiRequest): ApiResponse => {
    let url: URL;
    try {
      url = new URL(req.url, "http://127.0.0.1");
    } catch {
      return errorResponse(400, "bad_url", "URL inválida", null);
    }
    if (url.pathname.startsWith("/api/")) {
      return handleApi(req.method, url, req.body ?? null, req.content_type);
    }
    return handleStatic(req.method, url);
  };
}
