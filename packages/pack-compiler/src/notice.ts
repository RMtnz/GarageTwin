// Extracción del aviso persistente del pack: primer bloque de cita (">") del
// README.md antes del primer encabezado de nivel 2. Si no existe, el bundle lo
// declara como no declarado (declared: false) y el informe no inventa ninguno.

import type { PersistentNotice } from "./types.ts";

export function emptyNotice(): PersistentNotice {
  return { declared: false, text: null, paragraphs: [], source: null };
}

export function extractPersistentNotice(markdown: string | null | undefined): PersistentNotice {
  if (typeof markdown !== "string" || markdown.length === 0) return emptyNotice();
  const lines = markdown.split(/\r?\n/);
  let limit = lines.length;
  for (let i = 0; i < lines.length; i++) {
    if (/^##\s/.test(lines[i] ?? "")) {
      limit = i;
      break;
    }
  }
  let start = -1;
  for (let i = 0; i < limit; i++) {
    if (/^\s*>/.test(lines[i] ?? "")) {
      start = i;
      break;
    }
  }
  if (start === -1) return emptyNotice();
  const inner: string[] = [];
  for (let i = start; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (/^\s*>/.test(line)) {
      inner.push(line.replace(/^\s*>\s?/, ""));
    } else if (line.trim() === "") {
      break;
    } else {
      break;
    }
  }
  const paragraphs: string[] = [];
  let current: string[] = [];
  for (const raw of inner) {
    if (raw.trim() === "") {
      if (current.length > 0) {
        paragraphs.push(current.join(" ").trim());
        current = [];
      }
    } else {
      current.push(raw.trim());
    }
  }
  if (current.length > 0) paragraphs.push(current.join(" ").trim());
  const clean = paragraphs.filter((p) => p.length > 0);
  if (clean.length === 0) return emptyNotice();
  return {
    declared: true,
    text: clean.join("\n\n"),
    paragraphs: clean,
    source: "README.md",
  };
}
