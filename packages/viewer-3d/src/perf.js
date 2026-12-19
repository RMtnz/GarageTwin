// packages/viewer-3d/src/perf.js
// Vigilancia de rendimiento para la degradación automática a 2D (lógica pura).
// Mide el intervalo entre fotogramas mientras hay interacción; si la media supera el umbral
// durante una ventana mínima, el visor cambia a 2D. El umbral es configurable y aún no está
// calibrado con un equipo de referencia (ADR-0004, regla verificable 7: pendiente).

export const DEFAULT_PERF = Object.freeze({ thresholdMs: 50, windowSize: 30, minSamples: 20 });

export function pushSample(samples, ms, windowSize = DEFAULT_PERF.windowSize) {
  if (!Number.isFinite(ms) || ms < 0) return samples;
  const next = samples.concat([ms]);
  return next.length > windowSize ? next.slice(next.length - windowSize) : next;
}

export function averageMs(samples) {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (const s of samples) sum += s;
  return sum / samples.length;
}

export function shouldDegrade(samples, config = DEFAULT_PERF) {
  if (samples.length < config.minSamples) return false;
  return averageMs(samples) > config.thresholdMs;
}
