// apps/desktop/test/server.test.ts
// Pruebas del servidor real (apps/desktop/server.ts): arranque en 127.0.0.1, UI estática y API
// JSON, cabeceras de seguridad, validación de la cabecera Host, HEAD y métodos no admitidos.

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import http from "node:http";
import os from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const SERVER = join(ROOT, "apps", "desktop", "server.ts");

interface RunningServer {
  readonly baseUrl: string;
  readonly port: number;
  readonly output: () => string;
  readonly stop: () => void;
}

// Entorno limpio: quita GT_HOST/GT_ALLOWED_HOSTS/GT_ACCESS_TOKEN/GT_PORT heredados para que
// cada prueba controle exactamente su configuración (modo local por defecto si no se pasa nada).
function baseEnv(overrides: Record<string, string>): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env["GT_HOST"];
  delete env["GT_ALLOWED_HOSTS"];
  delete env["GT_ACCESS_TOKEN"];
  delete env["GT_PORT"];
  return { ...env, ...overrides };
}

async function startServer(overrides: Record<string, string> = {}): Promise<RunningServer> {
  const child = spawn(process.execPath, [SERVER], {
    cwd: ROOT,
    env: baseEnv({ GT_PORT: "0", ...overrides }),
  });
  let output = "";
  child.stdout.on("data", (chunk) => { output += String(chunk); });
  child.stderr.on("data", (chunk) => { output += String(chunk); });

  const baseUrl = await new Promise<string>((resolvePromise, rejectPromise) => {
    const timer = setTimeout(() => { rejectPromise(new Error("el servidor no arrancó: " + output)); }, 60000);
    const poll = setInterval(() => {
      const m = /URL: (http:\/\/127\.0\.0\.1:(\d+)\/)/.exec(output);
      if (m !== null) {
        clearInterval(poll);
        clearTimeout(timer);
        resolvePromise(m[1] as string);
      }
    }, 100);
    child.on("exit", (code) => {
      clearInterval(poll);
      clearTimeout(timer);
      rejectPromise(new Error("el servidor terminó con código " + String(code) + ": " + output));
    });
  });
  const port = Number(/127\.0\.0\.1:(\d+)/.exec(baseUrl)?.[1] ?? "0");
  return { baseUrl, port, output: () => output, stop: () => { child.kill("SIGTERM"); } };
}

// Arranca el servidor esperando a que termine (para configuraciones inválidas: exit 2).
function runServerExpectExit(overrides: Record<string, string>): Promise<{ code: number | null; output: string }> {
  return new Promise((resolvePromise) => {
    const child = spawn(process.execPath, [SERVER], {
      cwd: ROOT,
      env: baseEnv({ GT_PORT: "0", ...overrides }),
    });
    let output = "";
    child.stdout.on("data", (chunk) => { output += String(chunk); });
    child.stderr.on("data", (chunk) => { output += String(chunk); });
    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      resolvePromise({ code: -1, output: output + "\n(timeout)" });
    }, 30000);
    child.on("exit", (code) => {
      clearTimeout(timer);
      resolvePromise({ code, output });
    });
  });
}

// Petición cruda: permite fijar (o quitar) la cabecera Host, que fetch no deja manipular.
function rawRequest(
  port: number,
  method: string,
  path: string,
  headers: Record<string, string> | null,
  body?: string,
): Promise<{ status: number; headers: Record<string, string | string[] | undefined>; body: string }> {
  return new Promise((resolvePromise, rejectPromise) => {
    const options: http.RequestOptions = { host: "127.0.0.1", port, method, path };
    if (headers !== null) options["headers"] = headers;
    else options["setHost"] = false;
    const req = http.request(options, (res) => {
      let data = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => { data += String(chunk); });
      res.on("end", () => {
        resolvePromise({ status: res.statusCode ?? 0, headers: res.headers as Record<string, string | string[] | undefined>, body: data });
      });
    });
    req.on("error", rejectPromise);
    req.end(body);
  });
}

// Petición que solo espera a las cabeceras y cierra la conexión (para el GLB de ~37 MB, que no
// hace falta descargar entero en las pruebas).
function rawStatusAndHeaders(
  port: number,
  method: string,
  path: string,
  headers: Record<string, string>,
): Promise<{ status: number; headers: Record<string, string | string[] | undefined> }> {
  return new Promise((resolvePromise, rejectPromise) => {
    let settled = false;
    const req = http.request({ host: "127.0.0.1", port, method, path, headers }, (res) => {
      settled = true;
      res.on("error", () => { /* conexión cerrada a propósito tras leer cabeceras */ });
      resolvePromise({ status: res.statusCode ?? 0, headers: res.headers as Record<string, string | string[] | undefined> });
      res.destroy();
      req.destroy();
    });
    req.on("error", (err) => {
      if (!settled) rejectPromise(err);
    });
    req.end();
  });
}

test("servidor real: escucha solo en 127.0.0.1, sirve la UI y la API y aplica cabeceras de seguridad", async () => {
  const server = await startServer();
  const baseUrl = server.baseUrl;
  try {
    const health = await fetch(baseUrl + "api/health");
    assert.equal(health.status, 200);
    assert.equal(health.headers.get("x-content-type-options"), "nosniff");
    assert.equal(health.headers.get("x-frame-options"), "DENY");
    const csp = health.headers.get("content-security-policy") ?? "";
    assert.ok(csp.includes("default-src 'self'"));
    assert.ok(csp.includes("frame-ancestors 'none'"));
    assert.equal(health.headers.get("access-control-allow-origin"), null, "sin CORS");
    const healthJson = (await health.json()) as { ok: boolean };
    assert.equal(healthJson.ok, true);

    const index = await fetch(baseUrl);
    assert.equal(index.status, 200);
    assert.equal(index.headers.get("x-frame-options"), "DENY");
    assert.ok((index.headers.get("content-security-policy") ?? "").includes("frame-ancestors 'none'"));
    assert.ok((index.headers.get("content-type") ?? "").includes("text/html"));
    const html = await index.text();
    assert.ok(html.includes("id=\"juego\""), "la UI abre en la vista única de juego");
    assert.ok(html.includes("id=\"viewer3d\""), "la escena 3D vive dentro de #juego");
    assert.ok(html.includes("id=\"juego-pack-select\""));
    assert.equal(/subaru|brz/i.test(html), false, "el HTML no nombra el pack oculto");
    const faviconHref = /<link\b[^>]*\brel="icon"[^>]*\bhref="([^"]+)"/.exec(html)?.[1] ?? "";
    assert.ok(faviconHref.startsWith("/"), "el HTML declara un favicon local: " + faviconHref);
    assert.equal(/^https?:\/\//i.test(faviconHref), false, "sin favicon externo");
    const favicon = await fetch(baseUrl.replace(/\/$/, "") + faviconHref);
    assert.equal(favicon.status, 200, "el favicon declarado se sirve (GT-158/P3-03)");
    assert.ok((favicon.headers.get("content-type") ?? "").includes("image/svg+xml"));
    assert.ok((await favicon.text()).includes("<svg"));

    const viewer = await fetch(baseUrl + "viewer/viewer-2d.js");
    assert.equal(viewer.status, 200);
    assert.ok((await viewer.text()).includes("loadSchematic"));

    const packs = await fetch(baseUrl + "api/packs");
    assert.equal(packs.status, 200);
    const packsJson = (await packs.json()) as { packs: Array<{ pack_id: string; pack_hash: string; is_default: boolean }> };
    assert.equal(packsJson.packs.length, 1, "solo se lista el pack del vehículo de la aplicación");
    const gt86 = packsJson.packs.find((p) => p.pack_id === "toyota-gt86-zn6");
    assert.ok(gt86 !== undefined);
    assert.equal(gt86.is_default, true);
    assert.equal(gt86.pack_hash, "db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28");
    assert.equal(packsJson.packs.some((p) => p.pack_id === "subaru-brz-zc6-2020"), false, "el pack oculto no se lista");

    const hiddenPack = await fetch(baseUrl + "api/pack?pack_id=subaru-brz-zc6-2020");
    assert.equal(hiddenPack.status, 404);
    const hiddenSession = await fetch(baseUrl + "api/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ pack_id: "subaru-brz-zc6-2020", procedure_id: "maint.oil_and_filter", mode: "learn" }),
    });
    assert.equal(hiddenSession.status, 404);

    const created = await fetch(baseUrl + "api/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ pack_id: "toyota-gt86-zn6", procedure_id: "maint.oil_and_filter", mode: "learn" }),
    });
    assert.equal(created.status, 201);
    const createdJson = (await created.json()) as { session_id: string; state: { status: string; steps: unknown[] } };
    assert.equal(createdJson.state.status, "ready");
    assert.equal(createdJson.state.steps.length, 23);

    const started = await fetch(baseUrl + "api/session/" + createdJson.session_id + "/action", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: { type: "start_session" } }),
    });
    assert.equal(started.status, 200);
    const startedJson = (await started.json()) as { feedback: { outcome: string } };
    assert.equal(startedJson.feedback.outcome, "accepted");

    const traversal = await fetch(baseUrl + "api/asset?pack_id=toyota-gt86-zn6&asset=assets/../../package.json");
    assert.equal(traversal.status, 400);
    const hiddenAsset = await fetch(baseUrl + "api/asset?pack_id=subaru-brz-zc6-2020&asset=assets/lubrication-2d.svg");
    assert.equal(hiddenAsset.status, 404);

    const tooLarge = await fetch(baseUrl + "api/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ pack_id: "toyota-gt86-zn6", procedure_id: "maint.oil_and_filter", mode: "learn", actions: [], padding: "x".repeat(300000) }),
    });
    assert.equal(tooLarge.status, 413);
  } finally {
    server.stop();
  }
});

test("servidor real: rechaza con 403 los Host ajenos, ausentes o con otro puerto (P2-02)", async () => {
  const server = await startServer();
  const port = server.port;
  try {
    const foreign = await rawRequest(port, "GET", "/", { host: "evil.example:" + String(port) });
    assert.equal(foreign.status, 403);
    assert.ok(foreign.body.includes("host_not_allowed"));
    assert.equal(foreign.headers["x-frame-options"], "DENY");
    assert.ok(String(foreign.headers["content-security-policy"] ?? "").includes("frame-ancestors 'none'"));

    const foreignApi = await rawRequest(port, "GET", "/api/packs", { host: "attacker.test:" + String(port) });
    assert.equal(foreignApi.status, 403);

    const wrongPort = await rawRequest(port, "GET", "/api/health", { host: "127.0.0.1:" + String(port + 1) });
    assert.equal(wrongPort.status, 403);

    // Sin cabecera Host: el propio parser HTTP de Node rechaza la petición HTTP/1.1 con 400
    // antes de llegar a nuestro manejador (que también la rechazaría: isAllowedHostHeader
    // devuelve false con Host ausente). En ningún caso se sirve contenido.
    const absent = await rawRequest(port, "GET", "/api/health", null);
    assert.equal(absent.status === 400 || absent.status === 403, true, "una petición sin cabecera Host se rechaza");
    assert.notEqual(absent.status, 200);

    const ok = await rawRequest(port, "GET", "/api/health", { host: "127.0.0.1:" + String(port) });
    assert.equal(ok.status, 200);
    const okLocalhost = await rawRequest(port, "GET", "/api/health", { host: "localhost:" + String(port) });
    assert.equal(okLocalhost.status, 200);
  } finally {
    server.stop();
  }
});

test("servidor real: HEAD sin cuerpo y 405 con Allow en métodos no admitidos (P3-08)", async () => {
  const server = await startServer();
  const port = server.port;
  try {
    const head = await rawRequest(port, "HEAD", "/", { host: "127.0.0.1:" + String(port) });
    assert.equal(head.status, 200);
    assert.equal(head.body, "", "HEAD no devuelve cuerpo");
    assert.ok(String(head.headers["content-type"] ?? "").includes("text/html"));
    assert.equal(head.headers["x-frame-options"], "DENY");

    const headApi = await rawRequest(port, "HEAD", "/api/health", { host: "127.0.0.1:" + String(port) });
    assert.equal(headApi.status, 200);
    assert.equal(headApi.body, "");

    const del = await rawRequest(port, "DELETE", "/api/packs", { host: "127.0.0.1:" + String(port) });
    assert.equal(del.status, 405);
    assert.equal(del.headers["allow"], "GET, HEAD");

    const postStatic = await rawRequest(port, "POST", "/index.html", { host: "127.0.0.1:" + String(port) });
    assert.equal(postStatic.status, 405);
    assert.equal(postStatic.headers["allow"], "GET, HEAD");
  } finally {
    server.stop();
  }
});


// --- Modo red opcional y token de acceso (2026-12-19) -------------------------------------

const TEST_TOKEN = "token-de-prueba-2026-seguro";

test("servidor real: sin GT_HOST, GT_ALLOWED_HOSTS ni GT_ACCESS_TOKEN el comportamiento local no cambia", async () => {
  const server = await startServer();
  const port = server.port;
  try {
    const log = server.output();
    assert.equal(log.includes("Modo red"), false, "sin variables de red no se anuncia modo red");
    assert.equal(log.includes("Token de acceso"), false);
    assert.equal((await rawRequest(port, "GET", "/api/health", { host: "127.0.0.1:" + String(port) })).status, 200);
    assert.equal((await rawRequest(port, "GET", "/api/health", { host: "evil.example:" + String(port) })).status, 403);
    assert.equal((await rawRequest(port, "GET", "/api/health", { host: "localhost:" + String(port) })).status, 200);
  } finally {
    server.stop();
  }
});

test("servidor real: modo red (GT_HOST=0.0.0.0) admite loopback, IP/hostname locales y GT_ALLOWED_HOSTS", async () => {
  const server = await startServer({ GT_HOST: "0.0.0.0", GT_ALLOWED_HOSTS: " Tunel.Example , mi-pc.local " });
  const port = server.port;
  try {
    const log = server.output();
    assert.ok(log.includes("Modo red: sin TLS ni cuentas; úsalo solo en red/VPN de confianza y no lo expongas a internet sin protección"));
    assert.ok(log.includes("URL: http://127.0.0.1:" + String(port) + "/"));
    assert.ok(log.includes("Hosts adicionales permitidos (GT_ALLOWED_HOSTS): tunel.example, mi-pc.local"));

    // Loopback sigue admitido.
    assert.equal((await rawRequest(port, "GET", "/api/health", { host: "127.0.0.1:" + String(port) })).status, 200);
    assert.equal((await rawRequest(port, "GET", "/api/health", { host: "localhost:" + String(port) })).status, 200);
    assert.equal((await rawRequest(port, "GET", "/api/health", { host: "[::1]:" + String(port) })).status, 200);

    // Hosts extra de GT_ALLOWED_HOSTS (case-insensitive, recortados) con el puerto real.
    assert.equal((await rawRequest(port, "GET", "/api/health", { host: "tunel.example:" + String(port) })).status, 200);
    assert.equal((await rawRequest(port, "GET", "/api/health", { host: "TUNEL.EXAMPLE:" + String(port) })).status, 200);
    assert.equal((await rawRequest(port, "GET", "/api/health", { host: "mi-pc.local:" + String(port) })).status, 200);

    // Ajeno o con otro puerto: 403 host_not_allowed.
    const foreign = await rawRequest(port, "GET", "/api/health", { host: "otro.example:" + String(port) });
    assert.equal(foreign.status, 403);
    assert.ok(foreign.body.includes("host_not_allowed"));
    assert.equal((await rawRequest(port, "GET", "/api/health", { host: "tunel.example:" + String(port + 1) })).status, 403);

    // IP local concreta (si el equipo tiene alguna no loopback) y hostname local del equipo.
    const localIps: string[] = [];
    for (const list of Object.values(os.networkInterfaces())) {
      for (const info of list ?? []) {
        const addr = String(info.address).split("%")[0].toLowerCase();
        if (!addr.startsWith("127.") && addr !== "::1" && localIps.indexOf(addr) === -1) localIps.push(addr);
      }
    }
    if (localIps.length > 0) {
      const ip = localIps[0] as string;
      const hostValue = ip.includes(":") ? "[" + ip + "]:" + String(port) : ip + ":" + String(port);
      const localResp = await rawRequest(port, "GET", "/api/health", { host: hostValue });
      assert.equal(localResp.status, 200, "la IP local del equipo se admite en modo red: " + hostValue);
    }
    const hostName = os.hostname().trim().toLowerCase();
    if (hostName !== "") {
      const hnResp = await rawRequest(port, "GET", "/api/health", { host: hostName + ":" + String(port) });
      assert.equal(hnResp.status, 200, "el hostname local del equipo se admite en modo red");
    }
  } finally {
    server.stop();
  }
});

test("servidor real: GT_ALLOWED_HOSTS funciona también con bind loopback (túnel/reverse proxy)", async () => {
  const server = await startServer({ GT_ALLOWED_HOSTS: "panel.example" });
  const port = server.port;
  try {
    assert.ok(server.output().includes("Modo red: sin TLS ni cuentas"));
    assert.equal((await rawRequest(port, "GET", "/api/health", { host: "panel.example:" + String(port) })).status, 200);
    assert.equal((await rawRequest(port, "GET", "/api/health", { host: "PANEL.EXAMPLE:" + String(port) })).status, 200);
    assert.equal((await rawRequest(port, "GET", "/api/health", { host: "panel.example:" + String(port + 1) })).status, 403);
    assert.equal((await rawRequest(port, "GET", "/api/health", { host: "evil.example:" + String(port) })).status, 403);
    assert.equal((await rawRequest(port, "GET", "/api/health", { host: "127.0.0.1:" + String(port) })).status, 200);
  } finally {
    server.stop();
  }
});

test("servidor real: GT_HOST, GT_ALLOWED_HOSTS y GT_ACCESS_TOKEN inválidos terminan con exit 2 y mensaje claro", async () => {
  const cases: Array<{ env: Record<string, string>; needle: string }> = [
    { env: { GT_HOST: "evil.example" }, needle: "GT_HOST inválido" },
    { env: { GT_HOST: "203.0.113.7" }, needle: "GT_HOST inválido" },
    { env: { GT_HOST: " " }, needle: "GT_HOST" },
    { env: { GT_HOST: "127.0.0.1:4173" }, needle: "GT_HOST inválido" },
    { env: { GT_ALLOWED_HOSTS: "https://panel.example" }, needle: "GT_ALLOWED_HOSTS inválido" },
    { env: { GT_ALLOWED_HOSTS: "panel.example:4173" }, needle: "GT_ALLOWED_HOSTS inválido" },
    { env: { GT_ALLOWED_HOSTS: "panel.example/ruta" }, needle: "GT_ALLOWED_HOSTS inválido" },
    { env: { GT_ALLOWED_HOSTS: "panel mal.example" }, needle: "GT_ALLOWED_HOSTS inválido" },
    { env: { GT_ALLOWED_HOSTS: "panel.example, otro.example:80" }, needle: "GT_ALLOWED_HOSTS inválido" },
    { env: { GT_ALLOWED_HOSTS: "*.example" }, needle: "GT_ALLOWED_HOSTS inválido" },
    { env: { GT_ACCESS_TOKEN: "corto" }, needle: "GT_ACCESS_TOKEN inválido" },
    { env: { GT_ACCESS_TOKEN: "               " }, needle: "GT_ACCESS_TOKEN inválido" },
  ];
  for (const c of cases) {
    const result = await runServerExpectExit(c.env);
    assert.equal(result.code, 2, "exit 2 para " + JSON.stringify(c.env) + ": " + result.output);
    assert.ok(result.output.includes(c.needle), "mensaje claro para " + JSON.stringify(c.env) + ": " + result.output);
  }
});

test("servidor real: con GT_ACCESS_TOKEN todas las rutas exigen credencial; ?token= deja cookie y redirige con 303", async () => {
  const server = await startServer({ GT_ACCESS_TOKEN: TEST_TOKEN });
  const port = server.port;
  const host = "127.0.0.1:" + String(port);
  const digest = createHash("sha256").update(TEST_TOKEN, "utf8").digest("hex");
  try {
    const log = server.output();
    assert.ok(log.includes("Modo red: sin TLS ni cuentas"));
    assert.ok(log.includes("Token de acceso: activado"));
    assert.equal(log.includes(TEST_TOKEN), false, "el token nunca se imprime en el log");
    assert.equal(server.baseUrl.includes(TEST_TOKEN), false);

    // Sin credencial: 401 auth_required en API, estáticos y modelo (HEAD sin cuerpo).
    const protectedPaths = [
      "/api/health",
      "/api/packs",
      "/",
      "/viewer/viewer-2d.js",
      "/viewer3d/viewer-3d.bundle.js",
      "/assets/models/mpgs/toyota_gt86_3d_model_free.glb",
      "/assets/models/mpgs/ATRIBUCION.md",
    ];
    for (const path of protectedPaths) {
      const res = await rawRequest(port, "GET", path, { host });
      assert.equal(res.status, 401, "401 sin token en " + path);
      const json = JSON.parse(res.body) as { error: { code: string; message: string; how_to_fix: string } };
      assert.equal(json.error.code, "auth_required");
      assert.equal(json.error.how_to_fix, "Abre http://" + host + "/?token=<token>");
      assert.equal(res.headers["cache-control"], "no-store");
      assert.equal(res.headers["x-frame-options"], "DENY");
      assert.equal(res.headers["x-content-type-options"], "nosniff");
      assert.ok(String(res.headers["content-security-policy"] ?? "").includes("frame-ancestors 'none'"));
      assert.equal(res.body.includes(TEST_TOKEN), false, "la respuesta no contiene el token");
      assert.equal(JSON.stringify(res.headers).includes(digest), false);
    }
    const headUnauth = await rawRequest(port, "HEAD", "/api/health", { host });
    assert.equal(headUnauth.status, 401);
    assert.equal(headUnauth.body, "", "HEAD sin cuerpo");
    assert.equal(headUnauth.headers["x-frame-options"], "DENY");

    // Token incorrecto en query: 403 invalid_token, sin cookie.
    const badQuery = await rawRequest(port, "GET", "/?token=incorrecto", { host });
    assert.equal(badQuery.status, 403);
    assert.equal((JSON.parse(badQuery.body) as { error: { code: string } }).error.code, "invalid_token");
    assert.equal(badQuery.headers["set-cookie"], undefined);
    assert.equal(badQuery.headers["cache-control"], "no-store");
    assert.equal(badQuery.body.includes("token=incorrecto"), false, "la respuesta no repite el token enviado");

    // Token correcto en query: 303 a la misma ruta sin token, conservando el resto de la query.
    const login = await rawRequest(port, "GET", "/api/health?x=1&token=" + encodeURIComponent(TEST_TOKEN) + "&y=2", { host });
    assert.equal(login.status, 303);
    assert.equal(login.headers["location"], "/api/health?x=1&y=2");
    assert.equal(String(login.headers["location"]).includes(TEST_TOKEN), false, "Location sin token");
    const setCookieHeader = login.headers["set-cookie"];
    const setCookie = Array.isArray(setCookieHeader) ? setCookieHeader[0] : setCookieHeader;
    assert.equal(setCookie, "gt_access=" + digest + "; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200");
    assert.equal(login.headers["cache-control"], "no-store");
    assert.equal(login.headers["x-frame-options"], "DENY");
    assert.equal(login.body.includes(TEST_TOKEN), false);

    const rootLogin = await rawRequest(port, "GET", "/?token=" + encodeURIComponent(TEST_TOKEN), { host });
    assert.equal(rootLogin.status, 303);
    assert.equal(rootLogin.headers["location"], "/");

    // Acceso con cookie (API, estáticos, visor y modelo).
    const withCookie = { host, cookie: "otra=1; gt_access=" + digest + "; x=2" };
    assert.equal((await rawRequest(port, "GET", "/api/health", withCookie)).status, 200);
    const home = await rawRequest(port, "GET", "/", withCookie);
    assert.equal(home.status, 200);
    assert.ok(home.body.includes("id=\"juego\""));
    assert.equal((await rawRequest(port, "GET", "/viewer3d/viewer-3d.bundle.js", withCookie)).status, 200);
    assert.equal((await rawRequest(port, "GET", "/viewer/viewer-2d.js", withCookie)).status, 200);
    const model = await rawStatusAndHeaders(port, "GET", "/assets/models/mpgs/toyota_gt86_3d_model_free.glb", withCookie);
    assert.equal(model.status, 200, "modelo servido con cookie");
    assert.ok(String(model.headers["content-type"] ?? "").includes("model/gltf-binary"));

    // Acceso con cabecera x-gt-token.
    assert.equal((await rawRequest(port, "GET", "/api/packs", { host, "x-gt-token": TEST_TOKEN })).status, 200);

    // Credenciales inválidas: 401.
    assert.equal((await rawRequest(port, "GET", "/api/health", { host, cookie: "gt_access=" + "0".repeat(64) })).status, 401);
    assert.equal((await rawRequest(port, "GET", "/api/health", { host, "x-gt-token": "otro-token-largo-123456" })).status, 401);
    assert.equal((await rawRequest(port, "GET", "/api/health", { host, cookie: "gt_access=" + TEST_TOKEN })).status, 401, "la cookie no es el token en claro");

    // La API completa funciona con cookie (sesión GT86 de 23 pasos).
    const sessionRes = await rawRequest(
      port,
      "POST",
      "/api/session",
      { ...withCookie, "content-type": "application/json" },
      JSON.stringify({ pack_id: "toyota-gt86-zn6", procedure_id: "maint.oil_and_filter", mode: "learn" }),
    );
    assert.equal(sessionRes.status, 201);
    const sessionJson = JSON.parse(sessionRes.body) as { state: { steps: unknown[] } };
    assert.equal(sessionJson.state.steps.length, 23);
  } finally {
    server.stop();
  }
});
