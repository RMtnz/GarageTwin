// packages/viewer-3d/src/scene-builder.js
// Constructor de escena de PRESENTACIÓN puro y determinista (sin DOM, sin red, sin reloj, sin azar).
//
// construirEscena(spec, estadoVisual, options) recorre spec.parts en orden, invoca el builder
// procedural registrado para cada pieza ({ builders: { nombre: fn } }) y aplica la presentación que
// declara la especificación (id, etiqueta, pick_id, material de escena, flags, variantes de estado).
// - La geometría y la animación las produce SIEMPRE el builder registrado; el JSON no contiene código.
// - El estado visual llega ya decidido desde fuera (resolveBayState); aquí no se interpreta ni decide.
// - Devuelve { ok, reason, parts, state }: misma forma { parts, state } que buildBay más el
//   diagnóstico ok/reason. Cualquier fallo (spec inválida, builder ausente o que lanza, pieza que no
//   coincide con su id, variante no declarada, presupuesto superado) devuelve ok:false y parts: []
//   (fail-closed: nunca una escena a medias; el llamador cae al vano actual).
// - Variantes: un builder puede devolver { part, variant } para elegir una entrada de part.states;
//   si variant es null o la pieza devuelta es null, el constructor no aplica override / omite la pieza.
// - Zonas: zones[].hideBelowGround === true oculta bajo el suelo a todas las piezas de la zona
//   (se suma al flag hide_below_ground de la pieza); zones[].lifted === false deja fijas a las
//   piezas de la zona (no las eleva aplicarElevacion); el flag no_lift de la pieza siempre gana.
//   Sin declarar, el comportamiento es el histórico: elevables salvo no_lift y hideBelowGround
//   solo por flag.
// - Los builders comparten un contexto por construcción (ctx.memo) para trabajos auxiliares (p. ej.
//   resolver las piezas de un grupo que se construyen juntas); la memoización muere con la llamada.

import { validateSceneSpec } from "./scene-spec.js";

function fallo(reason, estadoVisual) {
  return { ok: false, reason, parts: [], state: estadoVisual };
}

export function construirEscena(spec, estadoVisual, options = {}) {
  const builders = options !== null && typeof options === "object" ? options.builders : undefined;
  if (builders === null || builders === undefined || typeof builders !== "object" || Array.isArray(builders)) {
    return fallo("builders_no_declarados", estadoVisual);
  }
  const names = Object.keys(builders);
  for (const name of names) {
    if (typeof builders[name] !== "function") return fallo("builder_no_funcion:" + name, estadoVisual);
  }
  const maxTriangleBudget = options !== null && typeof options === "object" ? options.maxTriangleBudget : undefined;
  const check = validateSceneSpec(spec, { builders: names, maxTriangleBudget });
  if (!check.ok) return fallo(check.reason, estadoVisual);

  const ctx = { memo: new Map(), spec, state: estadoVisual };
  const zonesById = new Map();
  for (const zone of spec.zones) zonesById.set(zone.id, zone);
  const parts = [];
  let triangles = 0;
  for (const partSpec of spec.parts) {
    let produced;
    try {
      produced = builders[partSpec.builder](estadoVisual, partSpec, ctx);
    } catch (error) {
      const detail = error !== null && error !== undefined && typeof error.message === "string" ? error.message : "error";
      return fallo("builder_fallo:" + partSpec.builder + ":" + detail, estadoVisual);
    }
    let variant = null;
    if (produced !== null && produced !== undefined && typeof produced === "object" && Object.prototype.hasOwnProperty.call(produced, "part")) {
      variant = typeof produced.variant === "string" && produced.variant.length > 0 ? produced.variant : null;
      produced = produced.part;
    }
    if (produced === null || produced === undefined) continue;
    if (typeof produced !== "object" || produced.geometry === null || produced.geometry === undefined) {
      return fallo("builder_resultado_invalido:" + partSpec.builder, estadoVisual);
    }
    if (produced.id !== partSpec.id) return fallo("pieza_no_coincide:" + partSpec.id + ":" + String(produced.id), estadoVisual);
    let override = null;
    if (variant !== null) {
      if (partSpec.states === undefined || !Object.prototype.hasOwnProperty.call(partSpec.states, variant)) {
        return fallo("variante_desconocida:" + partSpec.id + ":" + variant, estadoVisual);
      }
      override = partSpec.states[variant];
    }
    const material = override !== null && override.material !== undefined ? override.material : partSpec.material;
    produced.label = override !== null && override.label !== undefined ? override.label : partSpec.label;
    produced.pickId = override !== null && override.pick_id !== undefined ? override.pick_id : partSpec.pick_id !== undefined && partSpec.pick_id !== null ? partSpec.pick_id : null;
    produced.color = material.color.slice();
    produced.metallic = material.metallic;
    produced.roughness = material.roughness;
    produced.surface = material.surface;
    const flags = partSpec.flags !== undefined ? partSpec.flags : [];
    const zone = zonesById.get(partSpec.zone);
    produced.hideBelowGround = flags.includes("hide_below_ground") || (zone !== undefined && zone.hideBelowGround === true);
    produced.lifted = !flags.includes("no_lift") && !(zone !== undefined && zone.lifted === false);
    const tris = produced.geometry.triangleCount;
    if (typeof tris !== "number" || !Number.isFinite(tris) || tris < 0) return fallo("geometria_invalida:" + partSpec.id, estadoVisual);
    triangles += tris;
    parts.push(produced);
  }
  if (triangles > spec.triangle_budget) return fallo("presupuesto_excedido:" + String(triangles) + ":" + String(spec.triangle_budget), estadoVisual);
  return { ok: true, reason: null, parts, state: estadoVisual };
}
