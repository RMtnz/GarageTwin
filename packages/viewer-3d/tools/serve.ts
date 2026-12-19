// packages/viewer-3d/tools/serve.ts
// Servidor estático mínimo para la demo del visor 3D (solo 127.0.0.1, sin dependencias ni red).
// Sirve únicamente packages/viewer-3d/demo y packages/viewer-3d/src, más la ruta del modelo fiel
// (/assets/models/mpgs/<fichero>.glb|.md). No escribe nada en disco.
// Uso: node packages/viewer-3d/tools/serve.ts [puerto]   (por defecto 4174)

import { createServer } from "node:http";
import { statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..");
const HOST = "127.0.0.1";
const DEFAULT_PORT = 4174;

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".glb": "model/gltf-binary",
  ".md": "text/markdown; charset=utf-8",
};

const SECURITY_HEADERS: Record<string, string> = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "x-frame-options": "DENY",
  "content-security-policy":
    "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
};

// Ruta del modelo fiel de terceros (CC BY 4.0). La ubicación versionada pública es
// packages/viewer-3d/assets/models/mpgs/ (assets/models/mpgs bajo ROOT); si el fichero falta
// ahí, se busca en la biblioteca privada local del workspace (respaldo opcional).
// Solo se admiten ficheros .glb y .md en el primer nivel de esas carpetas.
export const MODEL_ROUTE_PREFIX = "/assets/models/mpgs/";
export const MODEL_DIRS: ReadonlyArray<string> = [
  join(ROOT, "assets", "models", "mpgs"),
  resolve(ROOT, "..", "..", "biblioteca-privada", "GT86", "modelos-3d", "mpgs-toyota-gt86-ccby"),
];
const MODEL_EXTENSIONS = new Set([".glb", ".md"]);

function fileExists(path: string): boolean {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

export function resolveModelPath(pathname: string, exists: (path: string) => boolean = fileExists): string | null {
  if (!pathname.startsWith(MODEL_ROUTE_PREFIX)) return null;
  const name = pathname.slice(MODEL_ROUTE_PREFIX.length);
  if (name.length === 0 || name.includes("/") || name.includes("\\") || name.includes("\0")) return null;
  if (!MODEL_EXTENSIONS.has(extname(name).toLowerCase())) return null;
  for (const dir of MODEL_DIRS) {
    const target = normalize(join(dir, name));
    if (!target.startsWith(dir + sep)) return null;
    if (exists(target)) return target;
  }
  return null;
}

// Devuelve la ruta absoluta del fichero a servir, o null si la ruta no está permitida.
export function resolveRequestPath(url: string): string | null {
  const raw = (url ?? "/").split("?")[0].split("#")[0];
  let pathname: string;
  try {
    pathname = decodeURIComponent(raw);
  } catch {
    return null;
  }
  if (pathname === "/") pathname = "/demo/index.html";
  if (pathname.includes("\0")) return null;
  const model = resolveModelPath(pathname);
  if (model !== null) return model;
  const target = normalize(join(ROOT, pathname));
  const allowed = [join(ROOT, "demo") + sep, join(ROOT, "src") + sep];
  if (!allowed.some((dir) => target.startsWith(dir))) return null;
  return target;
}

// Redirección de la raíz. En `/` los recursos relativos de demo/index.html
// (viewer-3d.bundle.js, demo.css, demo.js) resolverían a `/…` y darían 404: el navegador pide
// la página con URL raíz y resuelve los relativos contra esa raíz. Se responde 302 a
// `/demo/index.html` conservando la query (los enlaces directos ?zona=…&vista=… siguen valiendo).
export function redirectLocation(url: string): string | null {
  const raw = (url ?? "/").split("#")[0];
  const queryIndex = raw.indexOf("?");
  const path = queryIndex === -1 ? raw : raw.slice(0, queryIndex);
  const query = queryIndex === -1 ? "" : raw.slice(queryIndex);
  if (path === "/" || path === "/demo" || path === "/demo/") return "/demo/index.html" + query;
  return null;
}

export function isAllowedHostHeader(host: string | undefined, port: number): boolean {
  if (typeof host !== "string" || host.length === 0) return false;
  return host === "127.0.0.1:" + String(port) || host === "localhost:" + String(port) || host === "[::1]:" + String(port);
}

function main(): number {
  const rawPort = process.env["GT_VIEWER_PORT"] ?? process.argv[2] ?? String(DEFAULT_PORT);
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    process.stderr.write("Puerto inválido: " + String(rawPort) + "\n");
    return 2;
  }

  const server = createServer((req, res) => {
    const method = req.method ?? "GET";
    const address = server.address();
    const listenPort = typeof address === "object" && address !== null ? address.port : port;
    if (!isAllowedHostHeader(req.headers.host, listenPort)) {
      res.writeHead(403, { "content-type": "text/plain; charset=utf-8", ...SECURITY_HEADERS });
      res.end(method === "HEAD" ? undefined : "Host no admitido");
      req.resume();
      return;
    }
    if (method !== "GET" && method !== "HEAD") {
      res.writeHead(405, { allow: "GET, HEAD", "content-type": "text/plain; charset=utf-8", ...SECURITY_HEADERS });
      res.end("Método no admitido");
      return;
    }
    const redirect = redirectLocation(req.url ?? "/");
    if (redirect !== null) {
      res.writeHead(302, {
        location: redirect,
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
        ...SECURITY_HEADERS,
      });
      res.end(method === "HEAD" ? undefined : "Redirigido a " + redirect);
      return;
    }
    const target = resolveRequestPath(req.url ?? "/");
    if (target === null) {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8", ...SECURITY_HEADERS });
      res.end(method === "HEAD" ? undefined : "No encontrado");
      return;
    }
    readFile(target)
      .then((data) => {
        res.writeHead(200, {
          "content-type": TYPES[extname(target).toLowerCase()] ?? "application/octet-stream",
          "content-length": String(data.byteLength),
          "cache-control": "no-store",
          ...SECURITY_HEADERS,
        });
        res.end(method === "HEAD" ? undefined : data);
      })
      .catch(() => {
        res.writeHead(404, { "content-type": "text/plain; charset=utf-8", ...SECURITY_HEADERS });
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
    process.stdout.write("GarageTwin · demo del visor 3D (prototipo ilustrativo)\n");
    process.stdout.write("URL: http://" + HOST + ":" + String(actualPort) + "/\n");
    process.stdout.write("Pulsa Ctrl+C para detener.\n");
  });

  const shutdown = (): void => {
    server.close(() => process.exit(0));
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  return 0;
}

// Solo arranca el servidor si se invoca directamente (importarlo desde una prueba no debe abrir un puerto).
const invokedDirectly =
  typeof process !== "undefined" &&
  typeof process.argv[1] === "string" &&
  resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase();

if (invokedDirectly) process.exitCode = main();
