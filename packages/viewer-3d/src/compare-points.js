// packages/viewer-3d/src/compare-points.js
// Evaluación pura de puntos de control para el modo comparación foto↔render (base de la parte 2).
//
// SOLO PRESENTACIÓN E INFORMATIVO: los puntos viven en coordenadas normalizadas [0,1]² sobre el
// encuadre; el error euclídeo normalizado por punto sirve para ajustar encuadres y parámetros de
// presentación, nunca como medida de ingeniería ni como dato del pack. Sin fotos, sin DOM, sin red,
// sin reloj ni azar; determinista.

export const COMPARISON_NOTE =
  "Puntos de control de presentación: el error euclídeo normalizado en [0,1]² es informativo y no es una medida de ingeniería ni un dato del pack.";

// Normaliza un punto [x, y] a [0,1]². Si se pasa tamaño { width, height } (píxeles del encuadre),
// divide por él; si no, toma el punto como ya normalizado. Devuelve [u, v] o null si no es válido
// (no numérico, no finito, tamaño no positivo o fuera de [0,1]).
export function normalizarPunto(punto, tamano = null) {
  if (!Array.isArray(punto) || punto.length !== 2) return null;
  const x = punto[0];
  const y = punto[1];
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  let u = x;
  let v = y;
  if (tamano !== null && tamano !== undefined) {
    if (typeof tamano !== "object") return null;
    const width = tamano.width;
    const height = tamano.height;
    if (typeof width !== "number" || typeof height !== "number" || !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;
    u = x / width;
    v = y / height;
  }
  if (!(u >= 0 && u <= 1 && v >= 0 && v <= 1)) return null;
  return [u, v];
}

// Error euclídeo normalizado entre un punto del render y su punto correspondiente en la foto.
// Devuelve un número en [0, √2] o null si alguno de los dos puntos no es válido.
export function errorEntrePuntos(puntoRender, puntoFoto) {
  const render = normalizarPunto(puntoRender);
  const foto = normalizarPunto(puntoFoto);
  if (render === null || foto === null) return null;
  return Math.hypot(render[0] - foto[0], render[1] - foto[1]);
}

function resultadoFallo(reason) {
  return { ok: false, reason, count: 0, points: [], meanError: null, maxError: null, worstId: null };
}

// Evalúa una lista determinista de pares de control { id, label?, render, photo } (o un objeto
// { points: [...] }). Fail-closed: cualquier punto inválido o id duplicado invalida la evaluación
// completa (ok:false, points: []). label ausente se sustituye por id; presente debe ser cadena no
// vacía ni solo espacios (si no, etiqueta_invalida:<id>). El orden de salida es el de entrada;
// worstId es el primer punto con error máximo (empates: gana el primero).
export function evaluarComparacion(entrada) {
  let lista = null;
  if (Array.isArray(entrada)) lista = entrada;
  else if (entrada !== null && typeof entrada === "object" && Array.isArray(entrada.points)) lista = entrada.points;
  if (lista === null) return resultadoFallo("puntos_no_declarados");
  const vistos = new Set();
  const points = [];
  let suma = 0;
  let maxError = null;
  let worstId = null;
  for (let i = 0; i < lista.length; i++) {
    const raw = lista[i];
    if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return resultadoFallo("punto_invalido:" + String(i));
    if (typeof raw.id !== "string" || raw.id.length === 0) return resultadoFallo("punto_sin_id:" + String(i));
    if (vistos.has(raw.id)) return resultadoFallo("id_duplicado:" + raw.id);
    vistos.add(raw.id);
    if (raw.label !== undefined) {
      if (typeof raw.label !== "string") return resultadoFallo("etiqueta_invalida:" + raw.id);
      if (raw.label.trim().length === 0) return resultadoFallo("etiqueta_invalida:" + raw.id);
    }
    const render = normalizarPunto(raw.render);
    if (render === null) return resultadoFallo("punto_render_invalido:" + raw.id);
    const photo = normalizarPunto(raw.photo);
    if (photo === null) return resultadoFallo("punto_foto_invalido:" + raw.id);
    const error = Math.hypot(render[0] - photo[0], render[1] - photo[1]);
    suma += error;
    if (maxError === null || error > maxError) {
      maxError = error;
      worstId = raw.id;
    }
    points.push({ id: raw.id, label: raw.label !== undefined ? raw.label : raw.id, render, photo, error });
  }
  const count = points.length;
  return {
    ok: true,
    reason: null,
    count,
    points,
    meanError: count === 0 ? null : suma / count,
    maxError,
    worstId,
  };
}
