// Adaptador de entrada en memoria (puro): permite compilar packs desde un mapa de
// rutas relativas a contenidos, sin tocar disco ni red. Útil para pruebas y replay.

import type { PackInputAdapter } from "./types.ts";

function normalize(path: string): string {
  return path.replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "");
}

export function createMemoryAdapter(files: Readonly<Record<string, string | Uint8Array>>): PackInputAdapter {
  const map = new Map<string, string | Uint8Array>();
  for (const key of Object.keys(files)) {
    const value = files[key];
    if (value !== undefined) map.set(normalize(key), value);
  }
  const decoder = new TextDecoder("utf-8");
  const keys = Array.from(map.keys()).sort();
  return {
    readText(path: string): string | null {
      const value = map.get(normalize(path));
      if (value === undefined) return null;
      if (typeof value === "string") return value;
      return decoder.decode(value);
    },
    readBytes(path: string): Uint8Array | null {
      const value = map.get(normalize(path));
      if (value === undefined) return null;
      if (typeof value === "string") return new TextEncoder().encode(value);
      return value;
    },
    exists(path: string): boolean {
      return map.has(normalize(path));
    },
    listFiles(prefix?: string): ReadonlyArray<string> {
      if (prefix === undefined || prefix === "") return keys.slice();
      const norm = normalize(prefix);
      return keys.filter((k) => k.startsWith(norm));
    },
  };
}
