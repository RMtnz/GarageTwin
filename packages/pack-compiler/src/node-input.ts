// Adaptador de entrada Node (fs): única frontera de acceso a disco del paquete.
// La lógica del compilador (validate/semantics/compiler) no importa este módulo.

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import type { PackInputAdapter } from "./types.ts";

function safeRelative(rel: string): string | null {
  const normalized = rel.replace(/\\/g, "/").replace(/^\.\//, "");
  if (normalized === "" || normalized.startsWith("/") || /^[A-Za-z]:/.test(normalized)) return null;
  const parts = normalized.split("/");
  if (parts.some((p) => p === ".." || p === "")) return null;
  return parts.join("/");
}

export function createNodeAdapter(rootDir: string): PackInputAdapter {
  const root = resolve(rootDir);
  const full = (rel: string): string | null => {
    const safe = safeRelative(rel);
    if (safe === null) return null;
    return join(root, ...safe.split("/"));
  };
  const walk = (dir: string, relPrefix: string, out: string[]): void => {
    let entries: ReturnType<typeof readdirSync>;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const rel = relPrefix === "" ? entry.name : relPrefix + "/" + entry.name;
      if (entry.isDirectory()) walk(join(dir, entry.name), rel, out);
      else if (entry.isFile()) out.push(rel);
    }
  };
  return {
    readText(path: string): string | null {
      const p = full(path);
      if (p === null) return null;
      try {
        if (!statSync(p).isFile()) return null;
        return readFileSync(p, "utf8");
      } catch {
        return null;
      }
    },
    readBytes(path: string): Uint8Array | null {
      const p = full(path);
      if (p === null) return null;
      try {
        if (!statSync(p).isFile()) return null;
        const buf = readFileSync(p);
        return new Uint8Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
      } catch {
        return null;
      }
    },
    exists(path: string): boolean {
      const p = full(path);
      if (p === null) return false;
      try {
        return existsSync(p) && statSync(p).isFile();
      } catch {
        return false;
      }
    },
    listFiles(prefix?: string): ReadonlyArray<string> {
      const out: string[] = [];
      walk(root, "", out);
      out.sort();
      if (prefix === undefined || prefix === "") return out;
      const norm = prefix.replace(/\\/g, "/").replace(/^\.\//, "");
      return out.filter((f) => f.startsWith(norm));
    },
  };
}
