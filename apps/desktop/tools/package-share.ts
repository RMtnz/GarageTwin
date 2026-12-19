#!/usr/bin/env node
// apps/desktop/tools/package-share.ts
// Genera el paquete portable de GarageTwin para compartir la app (sin dependencias, Node >= 26).
// Uso: node apps/desktop/tools/package-share.ts [--out <dir>]
// Salida por defecto: dist/compartir/garage-twin-compartible/ y dist/compartir/garage-twin-compartible.zip
//
// Copia COMPLETA del workspace con la misma estructura de rutas (ambos packs, packages/** con
// preview-out, apps/**, docs/**, visual/**, tests/** y los archivos de la raíz; e incluye
// biblioteca-privada/** si el proyecto local la tiene). Únicas exclusiones, puramente técnicas:
// la carpeta de salida / dist/ de la raíz (para no recursar), .git/, node_modules/ y *.tmp de la
// raíz. Añade en la raíz del paquete Iniciar-GarageTwin.cmd, iniciar-garage-twin.sh y
// LEEME-COMPARTIR.md.
//
// El ZIP se escribe en streaming directo a disco (sin cargar todo en memoria): store para
// binarios ya comprimidos y deflate nivel 1 para texto; nombres en UTF-8 (flag 0x0800).
// Autoverifica integridad comparando recuento y bytes de cada entrada de primer nivel con el
// workspace, que están los dos packs y que no hay dist/, .git ni node_modules dentro del paquete.
// Si biblioteca-privada/ existe, comprueba que está completa (12 PDF, GLB de 37 399 636 B en la
// ruta de la biblioteca); si no existe, el paquete se genera sin manuales y se verifica el GLB
// en su ruta pública versionada (packages/viewer-3d/assets/models/mpgs/).

import {
  closeSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
  writeSync,
} from "node:fs";
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateRawSync } from "node:zlib";

export const WORKSPACE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const PACKAGE_NAME = "garage-twin-compartible";
export const TOP_EXCLUDED = ["dist", ".git", "node_modules"];
const ANYWHERE_EXCLUDED_DIRS = [".git", "node_modules"];
const GENERATED_ROOT_FILES = ["Iniciar-GarageTwin.cmd", "iniciar-garage-twin.sh", "LEEME-COMPARTIR.md"];
export const BP_PREFIX = "biblioteca-privada/";
export const EXPECTED_BP_PDF = 12;
export const EXPECTED_GLB_BYTES = 37399636;
export const EXPECTED_GLB_REL = "biblioteca-privada/GT86/modelos-3d/mpgs-toyota-gt86-ccby/toyota_gt86_3d_model_free.glb";
export const PUBLIC_MODEL_DIR_REL = "packages/viewer-3d/assets/models/mpgs";
export const PUBLIC_GLB_REL = PUBLIC_MODEL_DIR_REL + "/toyota_gt86_3d_model_free.glb";
export const PUBLIC_ATRIBUCION_REL = PUBLIC_MODEL_DIR_REL + "/ATRIBUCION.md";
export const EXPECTED_PACKS = ["vehicle-packs/toyota-gt86-zn6", "vehicle-packs/subaru-brz-zc6-2020"];

// --- Archivos generados de la raíz del paquete --------------------------------------------

const START_CMD = [
  "@echo off",
  "setlocal",
  "cd /d \"%~dp0\"",
  "rem Modo red opcional: define GT_HOST=0.0.0.0 y GT_ACCESS_TOKEN=<token de 16+ caracteres> antes de ejecutar.",
  "where node >nul 2>nul",
  "if errorlevel 1 (",
  "  echo No se encontro Node.js. Instala Node.js 26 o superior y vuelve a intentarlo.",
  "  pause",
  "  exit /b 1",
  ")",
  "node apps\\desktop\\server.ts",
  "if errorlevel 1 pause",
  "",
].join("\r\n");

const START_SH = [
  "#!/bin/sh",
  "set -eu",
  "cd \"$(dirname \"$0\")\"",
  "if ! command -v node >/dev/null 2>&1; then",
  "  echo \"No se encontró Node.js. Instala Node.js 26 o superior y vuelve a intentarlo.\" >&2",
  "  exit 1",
  "fi",
  "exec node apps/desktop/server.ts \"$@\"",
  "",
].join("\n");

const LEEME = [
  "# GarageTwin · paquete completo del proyecto",
  "",
  "## Qué incluye",
  "",
  "Copia completa del proyecto GarageTwin con la misma estructura de rutas: la aplicación de escritorio (apps/desktop), los dos packs de vehículos (vehicle-packs/toyota-gt86-zn6 y vehicle-packs/subaru-brz-zc6-2020), el núcleo y el compilador (packages/sim-core, packages/pack-compiler, packages/viewer-2d, packages/viewer-3d con su modelo 3D en packages/viewer-3d/assets/models/mpgs/ y sus capturas preview-out), la documentación (docs/), el material visual (visual/), las pruebas (tests/), README.md, AGENTS.md y el resto de archivos de la raíz. Si el proyecto local tiene biblioteca-privada/, también se copia (manuales, imágenes y demás documentación local); si no existe, el paquete se genera sin ella.",
  "",
  "## Requisitos",
  "",
  "- Node.js 26 o superior.",
  "- No hace falta ejecutar npm install: la app no tiene dependencias externas.",
  "- No hace falta conexión a internet.",
  "",
  "## Cómo arrancar",
  "",
  "- **Windows:** doble clic en Iniciar-GarageTwin.cmd, o en una terminal dentro de esta carpeta:",
  "",
  "      node apps/desktop/server.ts",
  "",
  "- **macOS / Linux:** ejecuta ./iniciar-garage-twin.sh o node apps/desktop/server.ts.",
  "- Abre en el navegador: http://127.0.0.1:4173/",
  "- Otro puerto: define GT_PORT (por ejemplo 4500). Detén el servidor con Ctrl+C.",
  "",
  "## Qué es",
  "",
  "GarageTwin es un simulador formativo local de reparación y mantenimiento de automóviles; el procedimiento guiado de la app es el cambio de aceite y filtro del Toyota GT86 (ZN6, 23 pasos). Es una herramienta de formación: no sustituye al manual oficial del vehículo ni a un profesional cualificado.",
  "",
  "GarageTwin no está afiliado, patrocinado ni respaldado por Toyota, Subaru ni sus marcas asociadas. Las denominaciones Toyota, GT86, Subaru y BRZ se usan de forma nominativa para identificar los vehículos simulados.",
  "",
  "## Modelo 3D y atribución",
  "",
  "El modelo 3D fiel «Toyota GT86 3D Model (Free)» es de Mpgs.studio3DModels (@mpgs.studio) y se distribuye bajo licencia Creative Commons Attribution 4.0 International (CC BY 4.0): https://creativecommons.org/licenses/by/4.0/",
  "",
  "- Fuente: https://sketchfab.com/3d-models/toyota-gt86-3d-model-free-ec05296ddf2f4c22a570512245d1fba0",
  "- Atribución y licencia completas: packages/viewer-3d/assets/models/mpgs/ATRIBUCION.md (también en el panel «Información y avisos» de la app).",
  "- Mantener esta atribución es obligatorio por la licencia CC BY 4.0.",
  "",
  "## Privacidad",
  "",
  "La app es local: sin cuentas, sin telemetría y sin nube. Las sesiones viven en memoria del servidor y en el almacenamiento local del navegador; los informes y checklists exportados se guardan donde elija el usuario.",
  "",
  "## Modo red opcional",
  "",
  "Por defecto la app solo escucha en 127.0.0.1. Para compartirla por URL en la misma red, VPN o túnel:",
  "",
  "- GT_HOST: dirección de escucha (127.0.0.1 por defecto; 0.0.0.0 o :: para toda la red; o una IP concreta del equipo).",
  "- GT_ACCESS_TOKEN: token de acceso de 16 caracteres o más; si se define, todas las rutas piden cookie gt_access o cabecera x-gt-token. Abre http://<IP-del-equipo>:4173/?token=<token>.",
  "- GT_ALLOWED_HOSTS: hosts externos admitidos en la cabecera Host, separados por comas y sin puerto (útil detrás de un túnel, VPN o reverse proxy que conserve Host y puerto).",
  "",
  "Ejemplo (PowerShell): $env:GT_HOST=\"0.0.0.0\"; $env:GT_ACCESS_TOKEN=\"<token-de-16-o-mas-caracteres>\"; node apps/desktop/server.ts",
  "",
  "**Advertencia de seguridad:** el modo red no tiene TLS ni cuentas de usuario. Úsalo solo en una red o VPN de confianza y no lo expongas directamente a internet abierta; para internet, usa un túnel o VPN con HTTPS.",
  "",
].join("\n");

// --- Utilidades de árbol ------------------------------------------------------------------

export function toPosix(p: string): string {
  return p.split(sep).join("/");
}

export interface TreeFile {
  readonly rel: string;
  readonly abs: string;
  readonly size: number;
}

export interface TreeStats {
  files: number;
  bytes: number;
}

function isExcludedDir(name: string, relPosix: string, topSkip: ReadonlySet<string>): boolean {
  if (ANYWHERE_EXCLUDED_DIRS.indexOf(name) !== -1) return true;
  if (relPosix.indexOf("/") === -1 && topSkip.has(name)) return true;
  return false;
}

export function collectWorkspaceFiles(topSkip: ReadonlySet<string>): TreeFile[] {
  const out: TreeFile[] = [];
  const visit = (absDir: string, relDir: string): void => {
    const names = readdirSync(absDir).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    for (const name of names) {
      const abs = join(absDir, name);
      const rel = relDir === "" ? name : relDir + "/" + name;
      const st = statSync(abs);
      if (st.isDirectory()) {
        if (isExcludedDir(name, rel, topSkip)) continue;
        visit(abs, rel);
      } else if (st.isFile()) {
        if (rel.indexOf("/") === -1) {
          if (TOP_EXCLUDED.indexOf(name) !== -1) continue;
          if (name.toLowerCase().endsWith(".tmp")) continue;
        }
        out.push({ rel, abs, size: st.size });
      }
    }
  };
  visit(WORKSPACE_ROOT, "");
  return out;
}

export function scanTree(rootDir: string): { files: TreeFile[]; top: Map<string, TreeStats>; total: TreeStats; forbiddenDirs: string[] } {
  const files: TreeFile[] = [];
  const top = new Map<string, TreeStats>();
  const forbiddenDirs: string[] = [];
  const total: TreeStats = { files: 0, bytes: 0 };
  const visit = (absDir: string, relDir: string): void => {
    const names = readdirSync(absDir).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    for (const name of names) {
      const abs = join(absDir, name);
      const rel = relDir === "" ? name : relDir + "/" + name;
      const st = statSync(abs);
      if (st.isDirectory()) {
        if (name === ".git" || name === "node_modules" || (relDir === "" && name === "dist")) {
          if (relDir === "" && name === "dist") forbiddenDirs.push(rel);
          else forbiddenDirs.push(rel);
        }
        visit(abs, rel);
      } else if (st.isFile()) {
        const topKey = rel.indexOf("/") === -1 ? rel : rel.slice(0, rel.indexOf("/"));
        const t = top.get(topKey) ?? { files: 0, bytes: 0 };
        t.files += 1;
        t.bytes += st.size;
        top.set(topKey, t);
        total.files += 1;
        total.bytes += st.size;
        files.push({ rel, abs, size: st.size });
      }
    }
  };
  visit(rootDir, "");
  return { files, top, total, forbiddenDirs };
}

// --- ZIP estándar en streaming (PKZIP 2.0, sin ZIP64; el paquete son ~373 MB / < 65 535 archivos) ---

const STORE_EXTENSIONS: ReadonlySet<string> = new Set([
  ".png", ".jpg", ".jpeg", ".glb", ".pdf", ".webp", ".woff2", ".zip", ".gz", ".tgz", ".7z", ".rar",
  ".mp4", ".webm", ".mov", ".ogg", ".mp3", ".woff", ".ttf", ".otf", ".eot", ".avif", ".heic",
]);
const DEFLATE_EXTENSIONS: ReadonlySet<string> = new Set([
  ".html", ".htm", ".svg", ".md", ".ts", ".tsx", ".js", ".mjs", ".cjs", ".json", ".yaml", ".yml",
  ".css", ".txt", ".xml", ".csv", ".tsv", ".jsonl", ".sh", ".cmd", ".bat", ".ps1", ".toml", ".ini", ".map",
]);
const SMALL_STORE_BUFFER = 8 * 1024 * 1024;
const STREAM_CHUNK = 1024 * 1024;

const CRC_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) !== 0 ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32Update(crc: number, chunk: Uint8Array): number {
  let c = crc;
  for (let i = 0; i < chunk.length; i++) {
    c = (CRC_TABLE[(c ^ chunk[i]) & 0xff] as number) ^ (c >>> 8);
  }
  return c;
}

function crc32Buffer(data: Uint8Array): number {
  return (crc32Update(0xffffffff, data) ^ 0xffffffff) >>> 0;
}

function writeAllSync(fd: number, data: Buffer): void {
  let off = 0;
  while (off < data.length) off += writeSync(fd, data, off, data.length - off);
}

class BufferedFileWriter {
  private readonly fd: number;
  private readonly buffer: Buffer;
  private len: number;

  constructor(path: string) {
    this.fd = openSync(path, "w");
    this.buffer = Buffer.allocUnsafe(1024 * 1024);
    this.len = 0;
  }

  private flush(): void {
    if (this.len > 0) {
      writeAllSync(this.fd, this.buffer.subarray(0, this.len));
      this.len = 0;
    }
  }

  write(chunk: Buffer): void {
    if (chunk.length >= this.buffer.length) {
      this.flush();
      writeAllSync(this.fd, chunk);
      return;
    }
    if (this.len + chunk.length > this.buffer.length) this.flush();
    chunk.copy(this.buffer, this.len);
    this.len += chunk.length;
  }

  close(): void {
    this.flush();
    closeSync(this.fd);
  }
}

function hasNullByte(data: Buffer): boolean {
  const limit = Math.min(data.length, 8192);
  for (let i = 0; i < limit; i++) {
    if (data[i] === 0) return true;
  }
  return false;
}

function selectMethod(file: TreeFile): "store" | "deflate" {
  const ext = extname(file.rel).toLowerCase();
  if (STORE_EXTENSIONS.has(ext)) return "store";
  if (DEFLATE_EXTENSIONS.has(ext)) return "deflate";
  if (file.size === 0) return "store";
  if (file.size > SMALL_STORE_BUFFER) return "store";
  const sample = readFileSync(file.abs).subarray(0, 8192);
  return hasNullByte(sample) ? "store" : "deflate";
}

function crc32LargeFileStreaming(abs: string, size: number): number {
  const fd = openSync(abs, "r");
  const chunk = Buffer.allocUnsafe(STREAM_CHUNK);
  try {
    let crc = 0xffffffff;
    let pos = 0;
    while (pos < size) {
      const n = readSync(fd, chunk, 0, Math.min(STREAM_CHUNK, size - pos), pos);
      if (n <= 0) throw new Error("lectura incompleta del archivo: " + abs);
      crc = crc32Update(crc, chunk.subarray(0, n));
      pos += n;
    }
    return (crc ^ 0xffffffff) >>> 0;
  } finally {
    closeSync(fd);
  }
}

function writeLargeFileStreaming(writer: BufferedFileWriter, abs: string, size: number): void {
  const fd = openSync(abs, "r");
  const chunk = Buffer.allocUnsafe(STREAM_CHUNK);
  try {
    let pos = 0;
    while (pos < size) {
      const n = readSync(fd, chunk, 0, Math.min(STREAM_CHUNK, size - pos), pos);
      if (n <= 0) throw new Error("lectura incompleta del archivo: " + abs);
      writer.write(chunk.subarray(0, n));
      pos += n;
    }
  } finally {
    closeSync(fd);
  }
}

function makeLocalHeader(nameBytes: Buffer, method: number, crc: number, compSize: number, uncompSize: number): Buffer {
  // Fecha DOS fija (2026-12-19 00:00:00) para que el ZIP sea reproducible byte a byte.
  const dosTime = 0;
  const dosDate = ((2026 - 1980) << 9) | (12 << 5) | 19;
  const b = Buffer.alloc(30);
  b.writeUInt32LE(0x04034b50, 0);
  b.writeUInt16LE(20, 4);
  b.writeUInt16LE(0x0800, 6); // bit 11: nombres en UTF-8
  b.writeUInt16LE(method, 8);
  b.writeUInt16LE(dosTime, 10);
  b.writeUInt16LE(dosDate, 12);
  b.writeUInt32LE(crc >>> 0, 14);
  b.writeUInt32LE(compSize >>> 0, 18);
  b.writeUInt32LE(uncompSize >>> 0, 22);
  b.writeUInt16LE(nameBytes.length, 26);
  b.writeUInt16LE(0, 28);
  return b;
}

function makeCentralHeader(
  nameBytes: Buffer,
  method: number,
  crc: number,
  compSize: number,
  uncompSize: number,
  offset: number,
  executable: boolean,
): Buffer {
  const dosTime = 0;
  const dosDate = ((2026 - 1980) << 9) | (12 << 5) | 19;
  const b = Buffer.alloc(46);
  b.writeUInt32LE(0x02014b50, 0);
  b.writeUInt16LE((3 << 8) | 20, 4); // creado por Unix, versión 2.0
  b.writeUInt16LE(20, 6);
  b.writeUInt16LE(0x0800, 8); // UTF-8
  b.writeUInt16LE(method, 10);
  b.writeUInt16LE(dosTime, 12);
  b.writeUInt16LE(dosDate, 14);
  b.writeUInt32LE(crc >>> 0, 16);
  b.writeUInt32LE(compSize >>> 0, 20);
  b.writeUInt32LE(uncompSize >>> 0, 24);
  b.writeUInt16LE(nameBytes.length, 28);
  b.writeUInt16LE(0, 30);
  b.writeUInt16LE(0, 32);
  b.writeUInt16LE(0, 34);
  b.writeUInt16LE(0, 36);
  b.writeUInt32LE(((executable ? 0o100755 : 0o100644) << 16) >>> 0, 38);
  b.writeUInt32LE(offset >>> 0, 42);
  return b;
}

export interface ZipSummary {
  readonly entries: number;
  readonly bytes: number;
  readonly stored: number;
  readonly deflated: number;
}

export function writeZipStreaming(zipPath: string, zipRootName: string, files: ReadonlyArray<TreeFile>): ZipSummary {
  if (files.length >= 65535) throw new Error("demasiados archivos para ZIP sin ZIP64: " + String(files.length));
  const writer = new BufferedFileWriter(zipPath);
  const central: Buffer[] = [];
  let offset = 0;
  let stored = 0;
  let deflated = 0;
  try {
    for (const file of files) {
      const name = zipRootName + "/" + file.rel;
      const nameBytes = Buffer.from(name, "utf8");
      const executable = file.rel.endsWith(".sh") || file.rel.endsWith(".cmd");
      const method = selectMethod(file);
      if (method === "deflate") {
        const data = readFileSync(file.abs);
        const crc = crc32Buffer(data);
        const deflatedData = deflateRawSync(data, { level: 1 });
        let comp: Buffer;
        let usedMethod: number;
        if (deflatedData.length < data.length) {
          comp = deflatedData;
          usedMethod = 8;
        } else {
          comp = data;
          usedMethod = 0;
        }
        const header = makeLocalHeader(nameBytes, usedMethod, crc, comp.length, data.length);
        writer.write(header);
        writer.write(nameBytes);
        writer.write(comp);
        central.push(makeCentralHeader(nameBytes, usedMethod, crc, comp.length, data.length, offset, executable), nameBytes);
        offset += header.length + nameBytes.length + comp.length;
        if (usedMethod === 8) deflated += 1;
        else stored += 1;
      } else if (file.size <= SMALL_STORE_BUFFER) {
        const data = readFileSync(file.abs);
        const crc = crc32Buffer(data);
        const header = makeLocalHeader(nameBytes, 0, crc, data.length, data.length);
        writer.write(header);
        writer.write(nameBytes);
        writer.write(data);
        central.push(makeCentralHeader(nameBytes, 0, crc, data.length, data.length, offset, executable), nameBytes);
        offset += header.length + nameBytes.length + data.length;
        stored += 1;
      } else {
        // Binario grande (GLB, PDFs): CRC en una pasada en streaming y copia en otra; sin cargarlo en memoria.
        const crc = crc32LargeFileStreaming(file.abs, file.size);
        const header = makeLocalHeader(nameBytes, 0, crc, file.size, file.size);
        writer.write(header);
        writer.write(nameBytes);
        writeLargeFileStreaming(writer, file.abs, file.size);
        central.push(makeCentralHeader(nameBytes, 0, crc, file.size, file.size, offset, executable), nameBytes);
        offset += header.length + nameBytes.length + file.size;
        stored += 1;
      }
    }
    const centralOffset = offset;
    let centralSize = 0;
    for (const c of central) {
      writer.write(c);
      centralSize += c.length;
    }
    if (offset + centralSize > 0xffffffff) throw new Error("el ZIP supera 4 GB: haría falta ZIP64");
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(0, 4);
    eocd.writeUInt16LE(0, 6);
    eocd.writeUInt16LE(files.length, 8);
    eocd.writeUInt16LE(files.length, 10);
    eocd.writeUInt32LE(centralSize, 12);
    eocd.writeUInt32LE(centralOffset, 16);
    eocd.writeUInt16LE(0, 20);
    writer.write(eocd);
  } finally {
    writer.close();
  }
  return { entries: files.length, bytes: statSync(zipPath).size, stored, deflated };
}

// --- Construcción -------------------------------------------------------------------------

function buildPackage(outDir: string): void {
  const started = Date.now();
  const targetDir = join(outDir, PACKAGE_NAME);
  const zipPath = join(outDir, PACKAGE_NAME + ".zip");

  if (existsSync(targetDir)) rmSync(targetDir, { recursive: true, force: true });
  if (existsSync(zipPath)) rmSync(zipPath, { force: true });
  mkdirSync(targetDir, { recursive: true });

  // Exclusiones técnicas: dist/ de la raíz, .git/, node_modules/ y, si --out cae dentro del
  // workspace, la propia carpeta de salida para no recursar.
  const topSkip = new Set<string>(TOP_EXCLUDED);
  const outRel = toPosix(relative(WORKSPACE_ROOT, outDir));
  if (outRel !== "" && !outRel.startsWith("..") && !outRel.startsWith("/")) {
    topSkip.add(outRel.split("/")[0] as string);
  }
  if (outDir === WORKSPACE_ROOT) topSkip.add(PACKAGE_NAME);

  const workspaceFiles = collectWorkspaceFiles(topSkip);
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

  // 1) Copia completa con la misma estructura de rutas.
  for (const f of workspaceFiles) {
    const dest = join(targetDir, ...f.rel.split("/"));
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(f.abs, dest);
  }

  // 2) Archivos generados de la raíz (sin pisar nada del workspace).
  const generated: Array<{ name: string; data: Buffer }> = [
    { name: "Iniciar-GarageTwin.cmd", data: Buffer.from(START_CMD, "utf8") },
    { name: "iniciar-garage-twin.sh", data: Buffer.from(START_SH, "utf8") },
    { name: "LEEME-COMPARTIR.md", data: Buffer.from(LEEME, "utf8") },
  ];
  for (const g of generated) {
    const dest = join(targetDir, g.name);
    if (existsSync(dest)) throw new Error("el workspace ya contiene un archivo con el nombre generado: " + g.name);
    writeFileSync(dest, g.data);
  }

  // 3) Verificación de integridad del árbol copiado frente al workspace.
  const pkg = scanTree(targetDir);
  if (pkg.forbiddenDirs.length > 0) {
    throw new Error("el paquete contiene carpetas excluidas técnicamente: " + pkg.forbiddenDirs.join(", "));
  }
  for (const [topKey, expected] of workspaceTop) {
    const actual = pkg.top.get(topKey);
    if (actual === undefined) throw new Error("falta en el paquete la entrada de primer nivel: " + topKey);
    if (actual.files !== expected.files || actual.bytes !== expected.bytes) {
      throw new Error(
        "integridad: " + topKey + " copiado " + String(actual.files) + " archivos / " + String(actual.bytes) +
          " B, en el workspace " + String(expected.files) + " archivos / " + String(expected.bytes) + " B",
      );
    }
  }
  const generatedNames = new Set(GENERATED_ROOT_FILES);
  for (const [topKey] of pkg.top) {
    if (!workspaceTop.has(topKey) && !generatedNames.has(topKey)) {
      throw new Error("el paquete tiene una entrada de primer nivel que no está en el workspace: " + topKey);
    }
  }
  const generatedBytes = generated.reduce((acc, g) => acc + g.data.length, 0);
  if (pkg.total.files !== workspaceTotal.files + generated.length || pkg.total.bytes !== workspaceTotal.bytes + generatedBytes) {
    throw new Error(
      "integridad: total del paquete " + String(pkg.total.files) + " archivos / " + String(pkg.total.bytes) +
        " B, esperado " + String(workspaceTotal.files + generated.length) + " archivos / " + String(workspaceTotal.bytes + generatedBytes) + " B",
    );
  }

  // biblioteca-privada (opcional): si existe, se copia completa (recuento y bytes iguales al
  // workspace, 12 PDF y GLB de 37 399 636 B en la ruta de la biblioteca). Si no existe, el paquete
  // se genera sin manuales y se verifica el GLB en su ruta pública versionada.
  const hasBiblioteca = existsSync(join(WORKSPACE_ROOT, "biblioteca-privada"));
  const bpFiles = pkg.files.filter((f) => f.rel.startsWith(BP_PREFIX));
  const bpWorkspace = workspaceFiles.filter((f) => f.rel.startsWith(BP_PREFIX));
  const bpBytes = bpFiles.reduce((acc, f) => acc + f.size, 0);
  const bpWorkspaceBytes = bpWorkspace.reduce((acc, f) => acc + f.size, 0);
  const bpPdf = bpFiles.filter((f) => extname(f.rel).toLowerCase() === ".pdf").length;
  const bpPdfWorkspace = bpWorkspace.filter((f) => extname(f.rel).toLowerCase() === ".pdf").length;
  let glb: TreeFile | undefined;
  if (hasBiblioteca) {
    if (bpFiles.length !== bpWorkspace.length || bpBytes !== bpWorkspaceBytes) {
      throw new Error(
        "integridad: biblioteca-privada copiada " + String(bpFiles.length) + " archivos / " + String(bpBytes) +
          " B, en el workspace " + String(bpWorkspace.length) + " archivos / " + String(bpWorkspaceBytes) + " B",
      );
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
      throw new Error("integridad: aparecen archivos de biblioteca-privada en un paquete sin biblioteca-privada (" + String(bpFiles.length) + ")");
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
      throw new Error("integridad: falta el pack " + pack + " en el paquete");
    }
  }

  // 4) ZIP en streaming (carpeta raíz garage-twin-compartible/ dentro del ZIP).
  const sorted = pkg.files.slice().sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
  const zip = writeZipStreaming(zipPath, PACKAGE_NAME, sorted);
  const elapsed = Date.now() - started;
  const mb = (n: number): string => (n / 1048576).toFixed(2) + " MB";

  process.stdout.write("Paquete completo generado en " + String(elapsed) + " ms:\n");
  process.stdout.write("  Carpeta: " + targetDir + " (" + String(pkg.total.files) + " archivos, " + String(pkg.total.bytes) + " B / " + mb(pkg.total.bytes) + ")\n");
  process.stdout.write("  ZIP:     " + zipPath + " (" + String(zip.bytes) + " B / " + mb(zip.bytes) + ", " + String(zip.entries) + " entradas; " + String(zip.deflated) + " deflate nivel 1, " + String(zip.stored) + " store)\n");
  process.stdout.write("  Integridad: OK frente al workspace (" + String(workspaceTotal.files) + " archivos / " + String(workspaceTotal.bytes) + " B + " + String(generated.length) + " generados)\n");
  if (hasBiblioteca) {
    process.stdout.write("  biblioteca-privada: " + String(bpFiles.length) + " archivos, " + String(bpBytes) + " B, " + String(bpPdf) + " PDF; GLB " + String(glb.size) + " B\n");
  } else {
    process.stdout.write("  biblioteca-privada: ausente (paquete sin manuales); GLB público " + PUBLIC_GLB_REL + " (" + String(glb.size) + " B)\n");
  }
  process.stdout.write("  Packs: " + EXPECTED_PACKS.join(", ") + "\n");
  process.stdout.write("  Excluido (solo técnico): dist/, .git/, node_modules/, *.tmp de la raíz\n");
}

function main(): number {
  const args = process.argv.slice(2);
  let outArg: string | null = null;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] as string;
    if (arg === "--out") {
      const next = args[i + 1];
      if (next === undefined || next.startsWith("--")) {
        process.stderr.write("Falta la carpeta después de --out. Uso: node apps/desktop/tools/package-share.ts [--out <dir>]\n");
        return 2;
      }
      outArg = next;
      i += 1;
    } else if (arg.startsWith("--out=")) {
      outArg = arg.slice("--out=".length);
      if (outArg === "") {
        process.stderr.write("Falta la carpeta en --out=. Uso: node apps/desktop/tools/package-share.ts [--out <dir>]\n");
        return 2;
      }
    } else if (arg === "--help" || arg === "-h") {
      process.stdout.write("Uso: node apps/desktop/tools/package-share.ts [--out <dir>]\n");
      process.stdout.write("Por defecto genera dist/compartir/garage-twin-compartible/ y garage-twin-compartible.zip\n");
      return 0;
    } else {
      process.stderr.write("Argumento no admitido: " + arg + "\nUso: node apps/desktop/tools/package-share.ts [--out <dir>]\n");
      return 2;
    }
  }
  const outDir = outArg === null ? join(WORKSPACE_ROOT, "dist", "compartir") : resolve(process.cwd(), outArg);
  const targetDir = join(outDir, PACKAGE_NAME);
  const zipPath = join(outDir, PACKAGE_NAME + ".zip");
  try {
    buildPackage(outDir);
    return 0;
  } catch (err) {
    process.stderr.write("Error al generar el paquete portable: " + (err instanceof Error ? err.message : String(err)) + "\n");
    try { rmSync(targetDir, { recursive: true, force: true }); } catch { /* limpieza best-effort */ }
    try { rmSync(zipPath, { force: true }); } catch { /* limpieza best-effort */ }
    return 1;
  }
}

// Ejecución directa (node package-share.ts); al importarlo desde build-app.ts no se ejecuta main().
function isDirectRun(): boolean {
  const entry = process.argv[1];
  if (entry === undefined) return false;
  return resolve(entry).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase();
}

if (isDirectRun()) {
  process.exitCode = main();
}
