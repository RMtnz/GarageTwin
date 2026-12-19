// packages/viewer-3d/tools/generate.ts
// Herramienta local de desarrollo para generar una propuesta de vehículo y su checklist de
// fidelidad (GT-153 · F2 de ADR-0015). Servidor estático mínimo: solo 127.0.0.1, sin
// dependencias, sin red externa y sin escribir nada en disco.
//
// Sirve únicamente la página de la herramienta (tools/generate-page/: index.html, generate.js,
// generate.css, favicon.svg) y el bundle del visor (demo/viewer-3d.bundle.js). Lista blanca
// exacta de rutas: no sirve src/, tools/, test/, fixtures ni ninguna carpeta privada. Las
// entradas (metadatos JSON) se cargan en el navegador y viven solo en memoria; la propuesta y
// el checklist se exportan por descarga o copia del navegador.
//
// Uso: node packages/viewer-3d/tools/generate.ts [--puerto 4176]   (por defecto 4176)

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..");
const HOST = "127.0.0.1";
const DEFAULT_PORT = 4176;

export const GENERATE_PAGE_DIR = join(HERE, "generate-page");
export const GENERATE_DEMO_DIR = join(ROOT, "demo");

// Lista blanca exacta: ruta -> fichero. Todo lo que no esté aquí devuelve 404.
const ROUTES: Readonly<Record<string, string>> = Object.freeze({
  "/generate/index.html": join(GENERATE_PAGE_DIR, "index.html"),
  "/generate/generate.js": join(GENERATE_PAGE_DIR, "generate.js"),
  "/generate/generate.css": join(GENERATE_PAGE_DIR, "generate.css"),
  "/generate/favicon.svg": join(GENERATE_PAGE_DIR, "favicon.svg"),
  "/demo/viewer-3d.bundle.js": join(GENERATE_DEMO_DIR, "viewer-3d.bundle.js"),
});

const TYPES: Readonly<Record<string, string>> = Object.freeze({
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
});

// Cabeceras de seguridad: mismo criterio que tools/compare.ts y tools/serve.ts; la página no
// carga imágenes ni habla con la red (connect-src 'none', img-src 'self').
export const GENERATE_SECURITY_HEADERS: Readonly<Record<string, string>> = Object.freeze({
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "x-frame-options": "DENY",
  "content-security-policy":
    "default-src 'self'; img-src 'self'; style-src 'self'; script-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
});

// Devuelve la ruta absoluta del fichero a servir, o null. La comprobación es por lista blanca
// exacta sobre la ruta decodificada: cualquier traversal, ruta codificada rara, barra invertida,
// byte NUL, subcarpeta o ruta fuera de la lista blanca devuelve null.
export function resolveGeneratePath(url: string): string | null {
  const raw = (url ?? "/").split("?")[0].split("#")[0];
  let pathname: string;
  try {
    pathname = decodeURIComponent(raw);
  } catch {
    return null;
  }
  if (pathname.includes("\0") || pathname.includes("\\")) return null;
  if (!Object.prototype.hasOwnProperty.call(ROUTES, pathname)) return null;
  const target = ROUTES[pathname];
  const allowedDirs = [GENERATE_PAGE_DIR + sep, GENERATE_DEMO_DIR + sep];
  const resolved = resolve(target);
  if (!allowedDirs.some((dir) => resolved.startsWith(dir))) return null;
  return resolved;
}

// Raíz, /generate y /generate/ redirigen a la página; se conserva la query.
export function generateRedirectLocation(url: string): string | null {
  const raw = (url ?? "/").split("#")[0];
  const queryIndex = raw.indexOf("?");
  const path = queryIndex === -1 ? raw : raw.slice(0, queryIndex);
  const query = queryIndex === -1 ? "" : raw.slice(queryIndex);
  if (path === "/" || path === "/generate" || path === "/generate/") return "/generate/index.html" + query;
  return null;
}

export function isAllowedGenerateHostHeader(host: string | undefined, port: number): boolean {
  if (typeof host !== "string" || host.length === 0) return false;
  return host === "127.0.0.1:" + String(port) || host === "localhost:" + String(port) || host === "[::1]:" + String(port);
}

// Origen permitido: mismo origen local exacto (http y el puerto del servidor). Sin cabecera
// Origin (navegación normal) se admite; Origin: null o de otro origen se rechaza (403).
export function isAllowedGenerateOriginHeader(origin: string | undefined, port: number): boolean {
  if (origin === undefined) return true;
  if (typeof origin !== "string") return false;
  return origin === "http://127.0.0.1:" + String(port) || origin === "http://localhost:" + String(port) || origin === "http://[::1]:" + String(port);
}

// Sec-Fetch-Site permitido: ausente, same-origin o none. cross-site, same-site o cualquier otro
// valor se rechaza (403).
export function isAllowedGenerateSecFetchSiteHeader(secFetchSite: string | undefined): boolean {
  if (secFetchSite === undefined) return true;
  if (typeof secFetchSite !== "string") return false;
  const valor = secFetchSite.trim().toLowerCase();
  return valor === "same-origin" || valor === "none";
}

function parsePort(argv: string[]): { ok: true; port: number } | { ok: false; message: string } {
  let rawPort: string | null = process.env["GT_GENERATE_PORT"] ?? null;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--puerto") {
      if (i + 1 >= argv.length) return { ok: false, message: "Falta el número tras --puerto" };
      rawPort = argv[i + 1];
      i += 1;
    } else if (arg.startsWith("--puerto=")) {
      rawPort = arg.slice("--puerto=".length);
    } else {
      return { ok: false, message: "Argumento no reconocido: " + arg + " (uso: --puerto <n>)" };
    }
  }
  if (rawPort === null) rawPort = String(DEFAULT_PORT);
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 0 || port > 65535) return { ok: false, message: "Puerto inválido: " + String(rawPort) };
  return { ok: true, port };
}

function main(): number {
  const parsed = parsePort(process.argv.slice(2));
  if (!parsed.ok) {
    process.stderr.write(parsed.message + "\n");
    return 2;
  }
  const port = parsed.port;

  const server = createServer((req, res) => {
    const method = req.method ?? "GET";
    const address = server.address();
    const listenPort = typeof address === "object" && address !== null ? address.port : port;
    if (!isAllowedGenerateHostHeader(req.headers.host, listenPort)) {
      res.writeHead(403, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", ...GENERATE_SECURITY_HEADERS });
      res.end(method === "HEAD" ? undefined : "Host no admitido");
      req.resume();
      return;
    }
    if (!isAllowedGenerateOriginHeader(req.headers.origin, listenPort)) {
      res.writeHead(403, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", ...GENERATE_SECURITY_HEADERS });
      res.end(method === "HEAD" ? undefined : "Origen no admitido");
      req.resume();
      return;
    }
    if (!isAllowedGenerateSecFetchSiteHeader(req.headers["sec-fetch-site"])) {
      res.writeHead(403, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", ...GENERATE_SECURITY_HEADERS });
      res.end(method === "HEAD" ? undefined : "Contexto de petición no admitido");
      req.resume();
      return;
    }
    if (method !== "GET" && method !== "HEAD") {
      res.writeHead(405, { allow: "GET, HEAD", "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", ...GENERATE_SECURITY_HEADERS });
      res.end("Método no admitido");
      return;
    }
    const redirect = generateRedirectLocation(req.url ?? "/");
    if (redirect !== null) {
      res.writeHead(302, {
        location: redirect,
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
        ...GENERATE_SECURITY_HEADERS,
      });
      res.end(method === "HEAD" ? undefined : "Redirigido a " + redirect);
      return;
    }
    const target = resolveGeneratePath(req.url ?? "/");
    if (target === null) {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", ...GENERATE_SECURITY_HEADERS });
      res.end(method === "HEAD" ? undefined : "No encontrado");
      return;
    }
    readFile(target)
      .then((data) => {
        res.writeHead(200, {
          "content-type": TYPES[extname(target).toLowerCase()] ?? "application/octet-stream",
          "content-length": String(data.byteLength),
          "cache-control": "no-store",
          ...GENERATE_SECURITY_HEADERS,
        });
        res.end(method === "HEAD" ? undefined : data);
      })
      .catch(() => {
        res.writeHead(404, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", ...GENERATE_SECURITY_HEADERS });
        res.end(method === "HEAD" ? undefined : "No encontrado");
      });
  });

  server.on("error", (err) => {
    process.stderr.write("Error del servidor: " + err.message + "\n");
    process.exitCode = 1;
  });

  server.listen(port, HOST, () => {
    const address = server.address();
    const actualPort = typeof address === "object" && address !== null ? address.port : port;
    process.stdout.write("GarageTwin · propuesta de vehículo asistida (herramienta local de desarrollo, ilustrativa)\n");
    process.stdout.write("URL: http://" + HOST + ":" + String(actualPort) + "/generate/index.html\n");
    process.stdout.write("Las entradas se cargan en el navegador y viven solo en memoria; este servidor no sirve carpetas privadas.\n");
    process.stdout.write("Pulsa Ctrl+C para detener.\n");
  });

  const shutdown = (): void => {
    server.close(() => process.exit(0));
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  return 0;
}

const invokedDirectly =
  typeof process !== "undefined" &&
  typeof process.argv[1] === "string" &&
  resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase();

if (invokedDirectly) process.exitCode = main();
