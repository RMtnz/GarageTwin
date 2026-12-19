#!/usr/bin/env node
// apps/desktop/tools/build-app.ts
// Construye la aplicación de escritorio Windows x64 de doble clic, portable y autocontenida (sin dependencias).
// Uso: node apps/desktop/tools/build-app.ts [--out <dir>]
// Salida por defecto: dist/GarageTwin/ (carpeta ejecutable) y dist/GarageTwin-win-x64.zip (misma carpeta comprimida,
// con la carpeta superior GarageTwin/ dentro del ZIP).
//
// Contenido de dist/GarageTwin/:
//   - Copia COMPLETA del workspace con la misma estructura de rutas y las mismas exclusiones técnicas que
//     package-share.ts (dist/, .git/, node_modules/ y *.tmp de la raíz): incluye biblioteca-privada/** completa
//     si el proyecto local la tiene (si no existe, build sin manuales), ambos packs, packages/**, apps/**,
//     docs/**, visual/**, tests/** y los archivos de la raíz.
//     Los artefactos generados de la raíz (GarageTwin.exe, LEEME-APP.txt y runtime/) pueden existir ya
//     versionados en el workspace: se excluyen de la línea base y de la copia y se regeneran frescos aquí.
//   - GarageTwin.exe: lanzador nativo compilado con csc.exe de .NET Framework 4.x (/platform:x64).
//   - runtime/node.exe (copia del Node que ejecuta este script) y runtime/Node-LICENSE.txt (licencia MIT oficial).
//   - LEEME-APP.txt en la raíz de la app.
//
// Autoverificación: la copia coincide con el workspace (recuento/bytes por entrada de primer nivel), biblioteca-privada
// completa si existe (12 PDF, GLB de 37 399 636 B, 10 261 archivos) o, si no existe, el GLB en su ruta pública
// versionada (packages/viewer-3d/assets/models/mpgs, 37 399 636 B), ambos packs, GarageTwin.exe y runtime/node.exe
// presentes, sin dist/, .git ni node_modules dentro, y el ZIP se extrae con tar en %TEMP% para comprobar recuento y bytes.
// El ZIP se escribe en streaming (misma implementación que package-share.ts): store para binarios ya comprimidos
// y deflate nivel 1 para texto; nombres en UTF-8.

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  closeSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  openSync,
  readSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, relative, resolve } from "node:path";

import {
  BP_PREFIX,
  EXPECTED_BP_PDF,
  EXPECTED_GLB_BYTES,
  EXPECTED_GLB_REL,
  EXPECTED_PACKS,
  PUBLIC_ATRIBUCION_REL,
  PUBLIC_GLB_REL,
  TOP_EXCLUDED,
  WORKSPACE_ROOT,
  collectWorkspaceFiles,
  scanTree,
  toPosix,
  writeZipStreaming,
  type TreeStats,
} from "./package-share.ts";

const APP_NAME = "GarageTwin";
const ZIP_NAME = "GarageTwin-win-x64.zip";
const APP_EXE = "GarageTwin.exe";
const APP_README = "LEEME-APP.txt";
// Artefactos generados que pueden estar versionados en la raíz del workspace: nunca entran en la línea
// base ni en la copia del workspace; se regeneran frescos en la carpeta de salida.
const GENERATED_ROOT_ENTRIES = [APP_EXE, APP_README, "runtime"];
const EXPECTED_BP_FILES = 10261;

const LAUNCHER_DIR = join(WORKSPACE_ROOT, "apps", "desktop", "tools", "launcher");
const LAUNCHER_SRC = join(LAUNCHER_DIR, "Program.cs");
const NODE_LICENSE_SRC = join(LAUNCHER_DIR, "Node-LICENSE.txt");
const CSC_CANDIDATES = [
  "C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe",
  "C:\\Windows\\Microsoft.NET\\Framework\\v4.0.30319\\csc.exe",
];

const LEEME_APP = [
  "GarageTwin · aplicación portable para Windows x64",
  "",
  "## Cómo se usa",
  "",
  "- Haz doble clic en GarageTwin.exe (en esta misma carpeta).",
  "- Se abre una ventana de consola con el servidor local y el navegador por defecto en http://127.0.0.1:4173/ (o el puerto indicado en GT_PORT).",
  "- Cierra la ventana de consola o pulsa Ctrl+C en ella para detener el servidor.",
  "- No hace falta instalar Node.js ni conexión a internet.",
  "",
  "## Requisitos",
  "",
  "- Windows x64 (64 bits).",
  "- Un navegador moderno (Edge, Chrome, Firefox...).",
  "- No requiere Node.js instalado en el equipo: la carpeta incluye runtime\\node.exe (Node.js v26.3.0, licencia MIT en runtime\\Node-LICENSE.txt).",
  "",
  "## Qué incluye",
  "",
  "- Copia completa del proyecto GarageTwin con la misma estructura de rutas: apps/desktop (aplicación), vehicle-packs/toyota-gt86-zn6 y vehicle-packs/subaru-brz-zc6-2020 (packs), packages/ (sim-core, pack-compiler, viewer-2d, viewer-3d con el modelo 3D en packages/viewer-3d/assets/models/mpgs/ y su atribución), docs/, visual/, tests/ y archivos de la raíz. La carpeta biblioteca-privada/ solo está si el proyecto local la incluye; el paquete público no lleva manuales.",
  "- GarageTwin.exe: lanzador nativo que arranca el servidor con runtime\\node.exe y abre el navegador.",
  "- runtime\\node.exe y runtime\\Node-LICENSE.txt: runtime Node.js v26.3.0 incluido.",
  "- LEEME-APP.txt: este archivo.",
  "",
  "## Privacidad",
  "",
  "La app es local: sin cuentas, sin telemetría y sin nube. Por defecto escucha solo en 127.0.0.1 (este equipo). Las sesiones viven en memoria del servidor y en el almacenamiento local del navegador; los informes y checklists exportados se guardan donde elija el usuario. No escribe nada en la carpeta de la app ni en el proyecto.",
  "",
  "## Opciones (variables de entorno)",
  "",
  "- GT_PORT: otro puerto local (entero 1..65535; por defecto 4173). Ejemplo en PowerShell: $env:GT_PORT=\"4500\"; .\\GarageTwin.exe",
  "- GARAGE_TWIN_NO_BROWSER=1: no abre el navegador automáticamente (útil para pruebas o para abrirlo a mano).",
  "- Modo red opcional (mismas variables que el servidor): GT_HOST (dirección de escucha; 0.0.0.0 o :: para toda la red), GT_ACCESS_TOKEN (token de 16 o más caracteres) y GT_ALLOWED_HOSTS (hosts externos admitidos separados por comas).",
  "- Advertencia de seguridad: el modo red no tiene TLS ni cuentas de usuario. Úsalo solo en una red o VPN de confianza y no lo expongas directamente a internet abierta; para internet, usa un túnel o VPN con HTTPS.",
  "- Si el puerto ya está ocupado por un GarageTwin en marcha, GarageTwin.exe solo abre el navegador y no arranca otro servidor.",
  "",
  "## Avisos",
  "",
  "- GarageTwin es un simulador formativo local de reparación y mantenimiento de automóviles; el procedimiento guiado de la app es el cambio de aceite y filtro del Toyota GT86 (ZN6, 23 pasos). No sustituye al manual oficial del vehículo ni a un profesional cualificado ni es una guía de taller para la unidad real.",
  "- GarageTwin no está afiliado, patrocinado ni respaldado por Toyota, Subaru ni sus marcas asociadas. Las denominaciones Toyota, GT86, Subaru y BRZ se usan de forma nominativa para identificar los vehículos simulados.",
  "",
  "## Modelo 3D y atribución (CC BY 4.0)",
  "",
  "- El modelo 3D fiel «Toyota GT86 3D Model (Free)» es de Mpgs.studio3DModels (@mpgs.studio) y se distribuye bajo licencia Creative Commons Attribution 4.0 International (CC BY 4.0): https://creativecommons.org/licenses/by/4.0/",
  "- Fuente: https://sketchfab.com/3d-models/toyota-gt86-3d-model-free-ec05296ddf2f4c22a570512245d1fba0",
  "- Atribución y licencia completas: packages/viewer-3d/assets/models/mpgs/ATRIBUCION.md (también en el panel «Información y avisos» de la app). Mantener esta atribución es obligatorio por la licencia CC BY 4.0.",
  "",
  "## Nota técnica",
  "",
  "- GarageTwin.exe no es un único ejecutable autocontenido: necesita runtime\\node.exe y el resto de la carpeta. No muevas GarageTwin.exe fuera de esta carpeta.",
  "- La ventana de consola permanece visible mientras el servidor está en marcha.",
  "",
].join("\r\n");

function mb(n: number): string {
  return (n / 1048576).toFixed(2) + " MB";
}

function sha256File(abs: string): string {
  const size = statSync(abs).size;
  const hash = createHash("sha256");
  const fd = openSync(abs, "r");
  const buf = Buffer.allocUnsafe(1024 * 1024);
  try {
    let pos = 0;
    while (pos < size) {
      const n = readSync(fd, buf, 0, Math.min(buf.length, size - pos), pos);
      if (n <= 0) throw new Error("lectura incompleta del archivo: " + abs);
      hash.update(buf.subarray(0, n));
      pos += n;
    }
  } finally {
    closeSync(fd);
  }
  return hash.digest("hex");
}

function compareTop(label: string, expected: Map<string, TreeStats>, actual: Map<string, TreeStats>, allowedExtra: ReadonlySet<string>): void {
  for (const [topKey, exp] of expected) {
    const act = actual.get(topKey);
    if (act === undefined) throw new Error("integridad (" + label + "): falta la entrada de primer nivel " + topKey);
    if (act.files !== exp.files || act.bytes !== exp.bytes) {
      throw new Error(
        "integridad (" + label + "): " + topKey + " tiene " + String(act.files) + " archivos / " + String(act.bytes) +
          " B, esperado " + String(exp.files) + " archivos / " + String(exp.bytes) + " B",
      );
    }
  }
  for (const [topKey] of actual) {
    if (!expected.has(topKey) && !allowedExtra.has(topKey)) {
      throw new Error("integridad (" + label + "): entrada de primer nivel inesperada: " + topKey);
    }
  }
}

function verifyZipWithTar(zipPath: string, targetDir: string, expectedFiles: number, expectedBytes: number, expectedTop: Map<string, TreeStats>): { files: number; bytes: number } {
  // 1) Listado de entradas del ZIP: todas cuelgan de GarageTwin/ y coinciden en número.
  const list = spawnSync("tar", ["-tf", zipPath], { encoding: "utf8", windowsHide: true, maxBuffer: 64 * 1024 * 1024 });
  if (list.error) throw new Error("no se pudo ejecutar tar para verificar el ZIP: " + list.error.message);
  if (list.status !== 0) throw new Error("tar -tf falló sobre el ZIP (código " + String(list.status) + "): " + (list.stderr ?? ""));
  const names = (list.stdout ?? "").split(/\r?\n/).filter((l) => l.length > 0);
  if (names.length !== expectedFiles) {
    throw new Error("ZIP: tar lista " + String(names.length) + " entradas, esperadas " + String(expectedFiles));
  }
  for (const n of names) {
    if (!n.startsWith(APP_NAME + "/")) throw new Error("ZIP: entrada fuera de la carpeta " + APP_NAME + "/: " + n);
  }

  // 2) Extracción real en %TEMP% y comparación de recuento/bytes por entrada de primer nivel.
  const tmpRoot = join(tmpdir(), "garagetwin-zip-check-" + String(process.pid) + "-" + String(Date.now()));
  mkdirSync(tmpRoot, { recursive: true });
  try {
    const ex = spawnSync("tar", ["-xf", zipPath, "-C", tmpRoot], { encoding: "utf8", windowsHide: true, maxBuffer: 64 * 1024 * 1024 });
    if (ex.error) throw new Error("no se pudo ejecutar tar para extraer el ZIP: " + ex.error.message);
    if (ex.status !== 0) throw new Error("tar -xf falló sobre el ZIP (código " + String(ex.status) + "): " + (ex.stderr ?? ""));
    const extractedDir = join(tmpRoot, APP_NAME);
    if (!existsSync(extractedDir)) throw new Error("ZIP: la extracción no contiene la carpeta " + APP_NAME + "/");
    const ext = scanTree(extractedDir);
    if (ext.forbiddenDirs.length > 0) throw new Error("ZIP: contiene carpetas excluidas: " + ext.forbiddenDirs.join(", "));
    compareTop("ZIP extraído", expectedTop, ext.top, new Set<string>());
    if (ext.total.files !== expectedFiles || ext.total.bytes !== expectedBytes) {
      throw new Error(
        "ZIP extraído: " + String(ext.total.files) + " archivos / " + String(ext.total.bytes) +
          " B, esperado " + String(expectedFiles) + " archivos / " + String(expectedBytes) + " B",
      );
    }
    if (!existsSync(join(extractedDir, APP_EXE))) throw new Error("ZIP: falta " + APP_EXE + " tras extraer");
    if (!existsSync(join(extractedDir, "runtime", "node.exe"))) throw new Error("ZIP: falta runtime/node.exe tras extraer");
    if (!existsSync(join(extractedDir, APP_README))) throw new Error("ZIP: falta " + APP_README + " tras extraer");
    return { files: ext.total.files, bytes: ext.total.bytes };
  } finally {
    try { rmSync(tmpRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
    catch { /* limpieza best-effort del temporal */ }
  }
}

function buildApp(outDir: string): void {
  const started = Date.now();
  const targetDir = join(outDir, APP_NAME);
  const zipPath = join(outDir, ZIP_NAME);

  // --- Comprobaciones previas -----------------------------------------------------------------
  if (!existsSync(LAUNCHER_SRC)) throw new Error("falta el código del lanzador: " + LAUNCHER_SRC);
  if (!existsSync(NODE_LICENSE_SRC)) throw new Error("falta la licencia del runtime Node: " + NODE_LICENSE_SRC + " (descarga la licencia oficial de Node v26.3.0)");
  const csc = CSC_CANDIDATES.find((p) => existsSync(p));
  if (csc === undefined) {
    throw new Error("no se encuentra csc.exe de .NET Framework 4.x (probado: " + CSC_CANDIDATES.join(", ") + "). Compila en un equipo Windows con .NET Framework 4.x instalado.");
  }
  const nodeExe = process.execPath;
  if (!existsSync(nodeExe)) throw new Error("no se encuentra el ejecutable de Node en ejecución: " + nodeExe);
  const nodeSize = statSync(nodeExe).size;

  if (existsSync(targetDir)) rmSync(targetDir, { recursive: true, force: true });
  if (existsSync(zipPath)) rmSync(zipPath, { force: true });
  mkdirSync(targetDir, { recursive: true });

  // Exclusiones técnicas: dist/ de la raíz, .git/, node_modules/, *.tmp de la raíz y, si --out cae
  // dentro del workspace, la propia carpeta de salida para no recursar.
  const topSkip = new Set<string>(TOP_EXCLUDED);
  const outRel = toPosix(relative(WORKSPACE_ROOT, outDir));
  if (outRel !== "" && !outRel.startsWith("..") && !outRel.startsWith("/")) {
    topSkip.add(outRel.split("/")[0] as string);
  }
  if (outDir === WORKSPACE_ROOT) topSkip.add(APP_NAME);
  // Excluye de la raíz los artefactos generados de la salida: topSkip omite la carpeta runtime/ y el
  // filtro posterior omite los archivos de primer nivel (collectWorkspaceFiles solo aplica topSkip a carpetas).
  for (const name of GENERATED_ROOT_ENTRIES) topSkip.add(name);

  const workspaceFiles = collectWorkspaceFiles(topSkip).filter(
    (f) => GENERATED_ROOT_ENTRIES.indexOf(f.rel.split("/")[0] as string) === -1,
  );
  const workspaceTop = new Map<string, TreeStats>();
  const workspaceTotal: TreeStats = { files: 0, bytes: 0 };
  for (const f of workspaceFiles) {
    const topKey = f.rel.indexOf("/") === -1 ? f.rel : f.rel.slice(0, f.rel.indexOf("/"));
    const t = workspaceTop.get(topKey) ?? { files: 0, bytes: 0 };
    t.files += 1;
    t.bytes += f.size;
    workspaceTop.set(topKey, t);
    workspaceTotal.files += 1;
    workspaceTotal.bytes += f.size;
  }

  // 1) Copia completa del workspace con la misma estructura de rutas.
  for (const f of workspaceFiles) {
    const dest = join(targetDir, ...f.rel.split("/"));
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(f.abs, dest);
  }

  // 2) Runtime Node incluido + licencia MIT.
  mkdirSync(join(targetDir, "runtime"), { recursive: true });
  const runtimeNode = join(targetDir, "runtime", "node.exe");
  const runtimeLicense = join(targetDir, "runtime", "Node-LICENSE.txt");
  copyFileSync(nodeExe, runtimeNode);
  copyFileSync(NODE_LICENSE_SRC, runtimeLicense);
  if (statSync(runtimeNode).size !== nodeSize) throw new Error("la copia de runtime/node.exe no coincide en bytes con " + nodeExe);

  // 3) Lanzador nativo GarageTwin.exe (csc.exe de .NET Framework 4.x, x64).
  const exePath = join(targetDir, APP_EXE);
  const cscArgs = [
    "/nologo",
    "/target:exe",
    "/platform:x64",
    "/optimize+",
    "/codepage:65001",
    "/out:" + exePath,
    LAUNCHER_SRC,
  ];
  const compiled = spawnSync(csc, cscArgs, { cwd: WORKSPACE_ROOT, encoding: "utf8", windowsHide: true, maxBuffer: 16 * 1024 * 1024 });
  if (compiled.error) throw new Error("no se pudo ejecutar csc.exe (" + csc + "): " + compiled.error.message);
  if (compiled.status !== 0) {
    throw new Error("csc.exe falló (código " + String(compiled.status) + "):\n" + (compiled.stdout ?? "") + (compiled.stderr ?? ""));
  }
  if (!existsSync(exePath)) throw new Error("csc.exe terminó sin error pero no generó " + exePath);

  // 4) LEEME-APP.txt en la raíz de la app (la raíz del workspace puede tener ya uno versionado; no se
  //    copió, así que este es siempre el generado; si apareciera aquí, algo se copió de más).
  const readmePath = join(targetDir, APP_README);
  if (existsSync(readmePath)) throw new Error("el workspace ya contiene un archivo con el nombre generado: " + APP_README);
  const readmeBytes = Buffer.from(LEEME_APP, "utf8");
  writeFileSync(readmePath, readmeBytes);

  // 5) Verificación de integridad del árbol copiado frente al workspace.
  const pkg = scanTree(targetDir);
  if (pkg.forbiddenDirs.length > 0) {
    throw new Error("la app contiene carpetas excluidas técnicamente: " + pkg.forbiddenDirs.join(", "));
  }
  const addedTop = new Set<string>([APP_EXE, APP_README, "runtime"]);
  compareTop("carpeta", workspaceTop, pkg.top, addedTop);

  const exeSize = statSync(exePath).size;
  const licenseSize = statSync(runtimeLicense).size;
  const addedFiles = 4;
  const addedBytes = exeSize + readmeBytes.length + nodeSize + licenseSize;
  if (pkg.total.files !== workspaceTotal.files + addedFiles || pkg.total.bytes !== workspaceTotal.bytes + addedBytes) {
    throw new Error(
      "integridad: total de la app " + String(pkg.total.files) + " archivos / " + String(pkg.total.bytes) +
        " B, esperado " + String(workspaceTotal.files + addedFiles) + " archivos / " + String(workspaceTotal.bytes + addedBytes) + " B",
    );
  }

  // biblioteca-privada (opcional): si existe, se copia completa (recuento y bytes iguales al
  // workspace, 10 261 archivos, 12 PDF y GLB de 37 399 636 B en la ruta de la biblioteca). Si no
  // existe, la app se genera sin manuales y se verifica el GLB en su ruta pública versionada.
  const hasBiblioteca = existsSync(join(WORKSPACE_ROOT, "biblioteca-privada"));
  const bpFiles = pkg.files.filter((f) => f.rel.startsWith(BP_PREFIX));
  const bpWorkspace = workspaceFiles.filter((f) => f.rel.startsWith(BP_PREFIX));
  const bpBytes = bpFiles.reduce((acc, f) => acc + f.size, 0);
  const bpWorkspaceBytes = bpWorkspace.reduce((acc, f) => acc + f.size, 0);
  const bpPdf = bpFiles.filter((f) => extname(f.rel).toLowerCase() === ".pdf").length;
  const bpPdfWorkspace = bpWorkspace.filter((f) => extname(f.rel).toLowerCase() === ".pdf").length;
  let glb: { rel: string; size: number } | undefined;
  if (hasBiblioteca) {
    if (bpFiles.length !== bpWorkspace.length || bpBytes !== bpWorkspaceBytes) {
      throw new Error(
        "integridad: biblioteca-privada copiada " + String(bpFiles.length) + " archivos / " + String(bpBytes) +
          " B, en el workspace " + String(bpWorkspace.length) + " archivos / " + String(bpWorkspaceBytes) + " B",
      );
    }
    if (bpFiles.length !== EXPECTED_BP_FILES) {
      throw new Error("integridad: biblioteca-privada tiene " + String(bpFiles.length) + " archivos (esperados " + String(EXPECTED_BP_FILES) + ")");
    }
    if (bpPdf !== EXPECTED_BP_PDF || bpPdfWorkspace !== EXPECTED_BP_PDF) {
      throw new Error("integridad: biblioteca-privada tiene " + String(bpPdf) + " PDF (esperados " + String(EXPECTED_BP_PDF) + ")");
    }
    glb = pkg.files.find((f) => f.rel === EXPECTED_GLB_REL);
    if (glb === undefined) throw new Error("integridad: falta el GLB en " + EXPECTED_GLB_REL);
    if (glb.size !== EXPECTED_GLB_BYTES) {
      throw new Error("integridad: el GLB mide " + String(glb.size) + " B (esperados " + String(EXPECTED_GLB_BYTES) + " B)");
    }
  } else {
    if (bpFiles.length !== 0 || bpWorkspace.length !== 0) {
      throw new Error("integridad: aparecen archivos de biblioteca-privada en una app sin biblioteca-privada (" + String(bpFiles.length) + ")");
    }
    const publicGlb = pkg.files.find((f) => f.rel === PUBLIC_GLB_REL);
    if (publicGlb === undefined) throw new Error("integridad: falta el GLB en la ruta pública " + PUBLIC_GLB_REL);
    if (publicGlb.size !== EXPECTED_GLB_BYTES) {
      throw new Error("integridad: el GLB mide " + String(publicGlb.size) + " B (esperados " + String(EXPECTED_GLB_BYTES) + " B)");
    }
    if (!existsSync(join(targetDir, ...PUBLIC_ATRIBUCION_REL.split("/")))) {
      throw new Error("integridad: falta la atribución del modelo en " + PUBLIC_ATRIBUCION_REL);
    }
    glb = publicGlb;
  }
  for (const pack of EXPECTED_PACKS) {
    if (!existsSync(join(targetDir, ...pack.split("/"), "pack.yaml"))) {
      throw new Error("integridad: falta el pack " + pack + " en la app");
    }
  }
  if (statSync(join(targetDir, "runtime", "node.exe")).size !== nodeSize) throw new Error("integridad: runtime/node.exe no coincide en bytes");
  if (!existsSync(join(targetDir, "runtime", "Node-LICENSE.txt"))) throw new Error("integridad: falta runtime/Node-LICENSE.txt");
  if (!existsSync(exePath) || exeSize <= 0) throw new Error("integridad: falta " + APP_EXE);

  // 6) ZIP en streaming (carpeta superior GarageTwin/ dentro del ZIP).
  const sorted = pkg.files.slice().sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
  const zip = writeZipStreaming(zipPath, APP_NAME, sorted);
  if (zip.entries !== pkg.total.files) throw new Error("ZIP: " + String(zip.entries) + " entradas, esperadas " + String(pkg.total.files));

  // 7) Verificación del ZIP: listado + extracción con tar en %TEMP% y comparación con la carpeta.
  const extracted = verifyZipWithTar(zipPath, targetDir, pkg.total.files, pkg.total.bytes, pkg.top);

  // 8) Hashes y resumen.
  const exeSha = sha256File(exePath);
  const zipSha = sha256File(zipPath);
  const elapsed = Date.now() - started;

  process.stdout.write("Aplicación Windows x64 generada en " + String(elapsed) + " ms:\n");
  process.stdout.write("  Carpeta: " + targetDir + " (" + String(pkg.total.files) + " archivos, " + String(pkg.total.bytes) + " B / " + mb(pkg.total.bytes) + ")\n");
  process.stdout.write("  EXE:     " + exePath + " (" + String(exeSize) + " B, SHA-256 " + exeSha + ")\n");
  process.stdout.write("  Runtime: " + runtimeNode + " (" + String(nodeSize) + " B / " + mb(nodeSize) + ", copia de " + nodeExe + ") + runtime/Node-LICENSE.txt (" + String(licenseSize) + " B)\n");
  process.stdout.write("  ZIP:     " + zipPath + " (" + String(zip.bytes) + " B / " + mb(zip.bytes) + ", " + String(zip.entries) + " entradas; " + String(zip.deflated) + " deflate nivel 1, " + String(zip.stored) + " store, SHA-256 " + zipSha + ")\n");
  process.stdout.write("  Integridad: OK frente al workspace (sin artefactos generados de la raíz: " + String(workspaceTotal.files) + " archivos / " + String(workspaceTotal.bytes) + " B + " + String(addedFiles) + " añadidos: " + APP_EXE + ", " + APP_README + ", runtime/node.exe, runtime/Node-LICENSE.txt)\n");
  if (hasBiblioteca) {
    process.stdout.write("  biblioteca-privada: " + String(bpFiles.length) + " archivos, " + String(bpBytes) + " B, " + String(bpPdf) + " PDF; GLB " + String(glb.size) + " B\n");
  } else {
    process.stdout.write("  biblioteca-privada: ausente: build sin manuales; GLB público " + PUBLIC_GLB_REL + " (" + String(glb.size) + " B)\n");
  }
  process.stdout.write("  Packs: " + EXPECTED_PACKS.join(", ") + "\n");
  process.stdout.write("  ZIP verificado con tar en %TEMP%: " + String(extracted.files) + " archivos / " + String(extracted.bytes) + " B idénticos a la carpeta (sin dist/, .git/ ni node_modules/)\n");
}

function main(): number {
  const args = process.argv.slice(2);
  let outArg: string | null = null;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] as string;
    if (arg === "--out") {
      const next = args[i + 1];
      if (next === undefined || next.startsWith("--")) {
        process.stderr.write("Falta la carpeta después de --out. Uso: node apps/desktop/tools/build-app.ts [--out <dir>]\n");
        return 2;
      }
      outArg = next;
      i += 1;
    } else if (arg.startsWith("--out=")) {
      outArg = arg.slice("--out=".length);
      if (outArg === "") {
        process.stderr.write("Falta la carpeta en --out=. Uso: node apps/desktop/tools/build-app.ts [--out <dir>]\n");
        return 2;
      }
    } else if (arg === "--help" || arg === "-h") {
      process.stdout.write("Uso: node apps/desktop/tools/build-app.ts [--out <dir>]\n");
      process.stdout.write("Por defecto genera dist/GarageTwin/ (carpeta ejecutable con GarageTwin.exe y runtime/node.exe) y dist/GarageTwin-win-x64.zip\n");
      return 0;
    } else {
      process.stderr.write("Argumento no admitido: " + arg + "\nUso: node apps/desktop/tools/build-app.ts [--out <dir>]\n");
      return 2;
    }
  }
  const outDir = outArg === null ? join(WORKSPACE_ROOT, "dist") : resolve(process.cwd(), outArg);
  const targetDir = join(outDir, APP_NAME);
  const zipPath = join(outDir, ZIP_NAME);
  try {
    buildApp(outDir);
    return 0;
  } catch (err) {
    process.stderr.write("Error al generar la aplicación ejecutable: " + (err instanceof Error ? err.message : String(err)) + "\n");
    try { rmSync(targetDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }); } catch { /* limpieza best-effort */ }
    try { rmSync(zipPath, { force: true }); } catch { /* limpieza best-effort */ }
    return 1;
  }
}

process.exitCode = main();
