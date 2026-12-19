#!/usr/bin/env node
// apps/desktop/server.ts
// Servidor local de la UI 2D de GarageTwin (aplicación web local sin dependencias).
// Por defecto escucha SOLO en 127.0.0.1, sirve la UI estática y delega toda la lógica en
// src/api.ts, que a su vez invoca @garage-twin/sim-core y @garage-twin/pack-compiler en este
// proceso. No hace peticiones de red, no escribe en disco y abre el pack en solo lectura.
//
// Defensa en profundidad del servidor local (P2-02): además del enlace en loopback, se valida
// la cabecera Host de cada petición (se rechaza con 403 cualquier Host ausente, ajeno o con
// un puerto distinto del puerto real de escucha) y se envían `frame-ancestors 'none'` y
// `X-Frame-Options: DENY` en todas las respuestas. No se envía ningún CORS.
//
// Modo red opcional (sin dependencias, 2026-12-19):
//   GT_HOST             dirección de escucha (por defecto 127.0.0.1). Admite 127.0.0.1, ::1,
//                       localhost, 0.0.0.0, :: o una IP concreta de este equipo.
//   GT_ALLOWED_HOSTS    hosts extra admitidos en la cabecera Host (lista separada por comas,
//                       sin puerto; p. ej. tras un túnel/VPN/reverse proxy que conserva Host).
//   GT_ACCESS_TOKEN     token opcional (>= 16 caracteres). Si está definido, todas las rutas
//                       exigen cookie gt_access o cabecera x-gt-token; ?token= correcto en un
//                       GET deja la cookie y redirige con 303 a la misma URL sin el token.
// Sin esas variables el comportamiento es exactamente el local de siempre (127.0.0.1, Host
// estricto, sin auth). El modo red no añade TLS ni cuentas: úsalo solo en red/VPN de confianza.

import { createServer } from "node:http";
import type { ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ACCESS_COOKIE_MAX_AGE_SECONDS,
  ACCESS_COOKIE_NAME,
  ACCESS_HEADER_NAME,
  collectLocalHostNames,
  cookieValue,
  createApi,
  formatUrlHost,
  isAllowedHostHeader,
  isLoopbackHostName,
  loadPacksFromWorkspace,
  localHostAddresses,
  normalizeBindHost,
  normalizeHostName,
  parseAllowedHosts,
  sha256AccessToken,
  DEFAULT_PACK_ID,
  verifyAccessCookie,
  verifyAccessToken,
} from "./src/api.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = resolve(HERE, "..", "..");
const PUBLIC_DIR = join(HERE, "public");
const VIEWER_MODULE = join(WORKSPACE_ROOT, "packages", "viewer-2d", "src", "viewer-2d.js");
// Visor 3D (presentación): bundle ya generado y hoja de estilos del paquete del visor. El modelo
// fiel de terceros (CC BY 4.0) se sirve, en solo lectura, desde su ruta pública versionada
// (packages/viewer-3d/assets/models/mpgs) y, si falta ahí, desde la biblioteca privada local del
// workspace (respaldo opcional que no viaja en el repositorio público).
const VIEWER3D_BUNDLE = join(WORKSPACE_ROOT, "packages", "viewer-3d", "demo", "viewer-3d.bundle.js");
const VIEWER3D_CSS = join(WORKSPACE_ROOT, "packages", "viewer-3d", "src", "viewer-3d.css");
const VIEWER3D_MODEL_DIRS = [
  join(WORKSPACE_ROOT, "packages", "viewer-3d", "assets", "models", "mpgs"),
  join(WORKSPACE_ROOT, "biblioteca-privada", "GT86", "modelos-3d", "mpgs-toyota-gt86-ccby"),
];

const MAX_BODY_BYTES = 262144;

const SECURITY_HEADERS: Record<string, string> = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "x-frame-options": "DENY",
  // Sin CDN ni fuentes remotas: todo se sirve desde este origen local. `frame-ancestors 'none'`
  // impide que la UI se incruste en un iframe de otro origen.
  "content-security-policy":
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};

const NETWORK_WARNING =
  "Modo red: sin TLS ni cuentas; úsalo solo en red/VPN de confianza y no lo expongas a internet sin protección";

function sendRawJson(res: ServerResponse, status: number, payload: unknown, method: string): void {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    ...SECURITY_HEADERS,
  });
  res.end(method === "HEAD" ? undefined : JSON.stringify(payload));
}

function main(): number {
  const rawPort = process.env["GT_PORT"] ?? process.argv[2] ?? "4173";
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    process.stderr.write("Puerto inválido: " + String(rawPort) + "\n");
    return 2;
  }

  // GT_HOST: dirección de escucha (por defecto 127.0.0.1). Valor inválido => exit 2.
  const bindResult = normalizeBindHost(process.env["GT_HOST"]);
  if (!bindResult.ok) {
    process.stderr.write(bindResult.message + "\n");
    return 2;
  }
  const bind = bindResult.value;

  // GT_ALLOWED_HOSTS: hosts extra admitidos (también con bind loopback, p. ej. túnel).
  const allowedResult = parseAllowedHosts(process.env["GT_ALLOWED_HOSTS"]);
  if (!allowedResult.ok) {
    process.stderr.write("GT_ALLOWED_HOSTS inválido: " + allowedResult.message + "\n");
    return 2;
  }
  const extraHosts = allowedResult.hosts;

  // GT_ACCESS_TOKEN: token opcional (>= 16 caracteres). Nunca se imprime ni se registra.
  let accessToken: string | null = null;
  const rawToken = process.env["GT_ACCESS_TOKEN"];
  if (rawToken !== undefined && rawToken.length > 0) {
    const trimmedToken = rawToken.trim();
    if (trimmedToken.length === 0) {
      process.stderr.write("GT_ACCESS_TOKEN inválido: solo contiene espacios. Define un token de 16 caracteres o más, o quita la variable para desactivarlo.\n");
      return 2;
    }
    if (trimmedToken.length < 16) {
      process.stderr.write("GT_ACCESS_TOKEN inválido: debe tener al menos 16 caracteres (tiene " + String(trimmedToken.length) + ").\n");
      return 2;
    }
    accessToken = trimmedToken;
  }

  let packs;
  try {
    packs = loadPacksFromWorkspace(WORKSPACE_ROOT, DEFAULT_PACK_ID);
  } catch (err) {
    process.stderr.write("No se pudieron cargar los packs: " + (err instanceof Error ? err.message : String(err)) + "\n");
    return 1;
  }

  const handler = createApi({
    packs,
    publicDir: PUBLIC_DIR,
    viewerModulePath: VIEWER_MODULE,
    viewer3d: { bundlePath: VIEWER3D_BUNDLE, cssPath: VIEWER3D_CSS, modelDirs: VIEWER3D_MODEL_DIRS },
  });

  // Conjunto de hosts admitidos además del loopback: en modo red, IP y hostname locales;
  // siempre, los hosts extra de GT_ALLOWED_HOSTS (también con bind loopback).
  const networkMode = !bind.loopback;
  const allowedExtraHosts = new Set<string>();
  if (networkMode) {
    for (const name of collectLocalHostNames()) allowedExtraHosts.add(normalizeHostName(name));
  }
  for (const name of extraHosts) allowedExtraHosts.add(normalizeHostName(name));

  const server = createServer((req, res) => {
    const method = req.method ?? "GET";
    const address = server.address();
    const listenPort = typeof address === "object" && address !== null ? (address as AddressInfo).port : port;

    // Host no admitido (DNS rebinding, peticiones desde otro nombre): 403 y no se lee el cuerpo.
    const hostHeader = req.headers.host;
    if (!isAllowedHostHeader(hostHeader, listenPort, allowedExtraHosts)) {
      const howToFix =
        networkMode || allowedExtraHosts.size > 0
          ? "Usa http://127.0.0.1:" + String(listenPort) + "/, http://localhost:" + String(listenPort) + "/ o un host permitido (red local o GT_ALLOWED_HOSTS) con el puerto " + String(listenPort) + "."
          : "Usa http://127.0.0.1:" + String(listenPort) + "/ o http://localhost:" + String(listenPort) + "/.";
      sendRawJson(
        res,
        403,
        {
          error: {
            code: "host_not_allowed",
            message: "cabecera Host no admitida: " + (typeof hostHeader === "string" ? hostHeader : "(ausente)"),
            how_to_fix: howToFix,
          },
        },
        method,
      );
      req.resume();
      return;
    }

    // Token de acceso opcional: protege todas las rutas (estáticas, API y modelo). La cookie
    // gt_access o la cabecera x-gt-token deben ser válidas; un GET con ?token= correcto deja
    // la cookie y redirige con 303 a la misma URL sin el parámetro token.
    if (accessToken !== null) {
      let reqUrl: URL | null = null;
      try {
        reqUrl = new URL(req.url ?? "/", "http://127.0.0.1");
      } catch {
        reqUrl = null;
      }
      const hostForFix = typeof hostHeader === "string" && hostHeader.trim() !== "" ? hostHeader.trim() : "127.0.0.1:" + String(listenPort);
      const authHelp = "Abre http://" + hostForFix + "/?token=<token>";
      const readable = method === "GET" || method === "HEAD";
      if (reqUrl !== null && readable && reqUrl.searchParams.has("token")) {
        const provided = reqUrl.searchParams.get("token") ?? "";
        if (verifyAccessToken(provided, accessToken)) {
          reqUrl.searchParams.delete("token");
          const query = reqUrl.searchParams.toString();
          const location = reqUrl.pathname + (query === "" ? "" : "?" + query);
          const cookie =
            ACCESS_COOKIE_NAME +
            "=" +
            sha256AccessToken(accessToken) +
            "; HttpOnly; SameSite=Strict; Path=/; Max-Age=" +
            String(ACCESS_COOKIE_MAX_AGE_SECONDS);
          res.writeHead(303, {
            ...SECURITY_HEADERS,
            location,
            "set-cookie": cookie,
            "cache-control": "no-store",
            "content-type": "text/plain; charset=utf-8",
          });
          res.end(method === "HEAD" ? undefined : "");
          req.resume();
          return;
        }
        sendRawJson(
          res,
          403,
          {
            error: {
              code: "invalid_token",
              message: "token de acceso incorrecto",
              how_to_fix: authHelp,
            },
          },
          method,
        );
        req.resume();
        return;
      }
      const headerTokenRaw = req.headers[ACCESS_HEADER_NAME];
      const headerToken = typeof headerTokenRaw === "string" ? headerTokenRaw : null;
      const cookieToken = cookieValue(typeof req.headers.cookie === "string" ? req.headers.cookie : null, ACCESS_COOKIE_NAME);
      const authorized = verifyAccessToken(headerToken, accessToken) || verifyAccessCookie(cookieToken, accessToken);
      if (!authorized) {
        sendRawJson(
          res,
          401,
          {
            error: {
              code: "auth_required",
              message: "se requiere token de acceso (cookie gt_access o cabecera x-gt-token)",
              how_to_fix: authHelp,
            },
          },
          method,
        );
        req.resume();
        return;
      }
    }

    const chunks: Buffer[] = [];
    let size = 0;
    let aborted = false;
    req.on("data", (chunk: Buffer) => {
      if (aborted) return;
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        aborted = true;
        res.writeHead(413, { "content-type": "application/json; charset=utf-8", ...SECURITY_HEADERS });
        res.end(JSON.stringify({ error: { code: "payload_too_large", message: "cuerpo demasiado grande", how_to_fix: null } }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (aborted) return;
      const body = chunks.length === 0 ? null : Buffer.concat(chunks).toString("utf8");
      let response;
      try {
        response = handler({
          method,
          url: req.url ?? "/",
          body,
          content_type: req.headers["content-type"] ?? null,
        });
      } catch (err) {
        response = {
          status: 500,
          headers: { "content-type": "application/json; charset=utf-8" },
          body: JSON.stringify({ error: { code: "internal_error", message: err instanceof Error ? err.message : String(err), how_to_fix: null } }),
        };
      }
      res.writeHead(response.status, { ...SECURITY_HEADERS, ...response.headers });
      // HEAD: mismas cabeceras que GET y sin cuerpo (P3-08).
      // Cuerpo binario (p. ej. el GLB del modelo fiel) o texto.
      res.end(method === "HEAD" ? undefined : response.body_bytes ?? response.body);
    });
    req.on("error", () => {
      if (!aborted) res.destroy();
    });
  });

  server.on("error", (err) => {
    process.stderr.write("Error del servidor: " + err.message + "\n");
    process.exitCode = 1;
  });

  server.listen(port, bind.host, () => {
    const address = server.address();
    const actualPort = typeof address === "object" && address !== null ? address.port : port;
    process.stdout.write("GarageTwin · UI 2D local\n");
    process.stdout.write("URL: http://" + bind.displayHost + ":" + String(actualPort) + "/\n");
    if (networkMode) {
      const networkIps = localHostAddresses().filter((ip) => ip !== "::" && !isLoopbackHostName(ip));
      if (networkIps.length > 0) {
        process.stdout.write(
          "URL de red: " + networkIps.map((ip) => "http://" + formatUrlHost(ip) + ":" + String(actualPort) + "/").join(" ") + "\n",
        );
      }
    }
    if (networkMode || accessToken !== null || extraHosts.length > 0) {
      process.stdout.write(NETWORK_WARNING + "\n");
    }
    if (accessToken !== null) {
      process.stdout.write("Token de acceso: activado (cookie gt_access o cabecera x-gt-token)\n");
    }
    if (extraHosts.length > 0) {
      process.stdout.write("Hosts adicionales permitidos (GT_ALLOWED_HOSTS): " + extraHosts.join(", ") + "\n");
    }
    process.stdout.write("Packs cargados (solo lectura): " + packs.map((p) => p.id).join(", ") + "\n");
    process.stdout.write("Pulsa Ctrl+C para detener.\n");
  });

  const shutdown = (): void => {
    server.close(() => process.exit(0));
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  return 0;
}

process.exitCode = main();
