// Helpers de prueba del contrato v0.2: cargan el fixture example-pack-v02 desde disco.
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const FIXTURE_V02_DIR = resolve(HERE, "fixtures", "example-pack-v02");
export const FIXTURE_V02_FILES = [
  "README.md",
  "assets/example-support.svg",
  "assets/licenses.yaml",
  "consumables/example.yaml",
  "diagnostics/example-case.md",
  "diagnostics/example-case.yaml",
  "pack.yaml",
  "parts/example.yaml",
  "procedures/example-support.yaml",
  "sources.yaml",
  "specs/example-pending.yaml",
  "states.yaml",
  "tools/example.yaml",
  "vehicle.yaml",
];

export function loadFixtureV02Files(): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (dir: string, prefix: string): void => {
    const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const entry of entries) {
      const rel = prefix === "" ? entry.name : prefix + "/" + entry.name;
      if (entry.isDirectory()) walk(join(dir, entry.name), rel);
      else if (entry.isFile()) out[rel] = readFileSync(join(dir, entry.name), "utf8");
    }
  };
  walk(FIXTURE_V02_DIR, "");
  return out;
}
