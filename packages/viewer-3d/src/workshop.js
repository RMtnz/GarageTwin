// packages/viewer-3d/src/workshop.js
// Escena de taller 3D (GT-130/131/132): nave, elevador de dos columnas, gato, soportes, calzos,
// carro de herramientas, bandeja y rejilla. Geometría procedural propia (sin assets de terceros).
//
// IMPORTANTE (regla 3 de AGENTS.md): esto es una PROYECCIÓN de presentación.
//  - No contiene reglas de dominio: no valida acciones, no decide gates, no aplica efectos y no
//    comprueba si un paso es seguro. El estado llega ya decidido desde fuera (setWorkshopState).
//  - No contiene datos del pack: ni pares, ni capacidades, ni cotas de taller. Las posiciones
//    (apoyos en los faldones, ejes, alturas) son APROXIMADAS e ILUSTRATIVAS, pensadas para que
//    la escena se lea como un taller; no deben usarse como guía de taller real.
//  - Fail-closed: si el estado de sesión no está disponible (supported !== true/false), la escena
//    se queda ESTÁTICA y segura: vehículo en el suelo, elevador bajado, soportes apartados.
//  - Presupuesto de malla del entorno: WORKSHOP_TRIANGLE_BUDGET (se mide en las pruebas). El vano
//    motor tiene su propio presupuesto (BAY_TRIANGLE_BUDGET en bay.js) y va aparte.

import { createBuilder, buildGeometry } from "./geometry.js";
import { SURFACES } from "./light-rig.js";
import {
  ROOM,
  CART,
  MATS,
  buildFloor,
  bakeFloorGeometry,
  buildMarkings,
  buildDrain,
  buildDrainBars,
  buildWindows,
  buildSign,
  buildSignStripe,
  buildLamps,
  buildLampDiffuser,
  buildTray,
  buildTrayOil,
} from "./workshop-parts.js";
import { buildWalls, buildZocalo, buildStructure, buildStorage } from "./workshop-room.js";
import {
  buildLiftPosts,
  buildLiftDetails,
  buildLiftCarriages,
  buildLiftArms,
  buildLiftPads,
  buildStands,
  buildStandPads,
  buildChocks,
  buildJack,
  buildJackSteel,
  buildCart,
  buildCartDrawers,
  buildCartHandles,
  drawCartTool,
} from "./workshop-equipment.js";

export const WORKSHOP_SCENE_MODES = Object.freeze(["estudio", "taller"]);

// Altura ilustrativa de la elevación (m). No es una cota de taller ni un dato del pack.
export const WORKSHOP_LIFT_HEIGHT = 0.45;

// Altura ilustrativa del borde inferior del faldón sobre el suelo en los puntos de apoyo (m).
// Aproximación de modelado calibrada sobre el GLB fiel (borde del faldón a y ≈ 0,17-0,20 m):
// no procede del pack ni está verificada.
export const WORKSHOP_SILL_Y = 0.185;

// Presupuesto de triángulos del ENTORNO de taller (todas sus piezas juntas, sin el vano motor ni
// las piezas del coche). Se mide en test/workshop.test.ts y se documenta en README §22.
export const WORKSHOP_TRIANGLE_BUDGET = 120000;

export const WORKSHOP_NOTICE =
  "Escena de taller ilustrativa y sin escala: nave, elevador, gato, soportes, calzos, carro, bandeja y rejilla son geometría propia de presentación. " +
  "Las posiciones son aproximadas, no son un dato del pack y no sirven como referencia de taller. " +
  "El visor no decide nada del procedimiento: solo pinta el estado que recibe.";

export const WORKSHOP_LICENSE =
  "Geometría procedural original de GarageTwin (Diseñador de Taller 3D) para la escena de taller; no procede de terceros ni de Toyota; uso interno; sin licencia pública elegida.";

// Color de acento de la interfaz (#ffb224) para resaltar la herramienta del paso activo.
const ACCENT = [1.0, 0.7, 0.14];

// Puntos de apoyo aproximados (faldones): se usan para colocar brazos, gomas y soportes, y son
// la FUENTE ÚNICA de las anclas de los hotspots de apoyo (src/hotspots.js los importa: anchor
// es el id del marcador e y la altura de presentación del marcador sobre el borde inferior del
// faldón). Calibrados sobre el GLB fiel: entre los pasos de rueda (x ≈ +0,79 / −0,79 m) y en el
// borde exterior del faldón (|z| ≈ 0,845 m); borde inferior y ≈ 0,17 m delante y 0,20 m detrás.
export const SUPPORT_POINTS = Object.freeze([
  Object.freeze({ key: "delantero_derecho", anchor: "apoyo_del_der", x: 0.79, y: 0.18, z: 0.845 }),
  Object.freeze({ key: "delantero_izquierdo", anchor: "apoyo_del_izq", x: 0.79, y: 0.18, z: -0.845 }),
  Object.freeze({ key: "trasero_derecho", anchor: "apoyo_tras_der", x: -0.79, y: 0.2, z: 0.845 }),
  Object.freeze({ key: "trasero_izquierdo", anchor: "apoyo_tras_izq", x: -0.79, y: 0.2, z: -0.845 }),
]);

// Formas con las que se dibuja una herramienta. Son formas de presentación, sin vocabulario del
// pack: quien integra el visor puede indicar la forma con `kind` y, si no, se elige por el nombre.
export const TOOL_SHAPES = Object.freeze([
  "llave_dinamometrica",
  "llave_especial",
  "llave",
  "bandeja",
  "embudo",
  "trapo",
  "guantes",
  "ropa",
  "gato",
  "soportes",
  "calzos",
  "generica",
]);

// Elige la forma de una herramienta. No decide nada del procedimiento: solo cómo se dibuja.
export function toolKind(tool) {
  if (tool === null || typeof tool !== "object") return "generica";
  if (typeof tool.kind === "string" && TOOL_SHAPES.includes(tool.kind)) return tool.kind;
  const name = typeof tool.label === "string" ? tool.label : typeof tool.name === "string" ? tool.name : "";
  if (/guante/i.test(name)) return "guantes";
  if (/ropa|vestimenta|mono/i.test(name)) return "ropa";
  if (/dinamom/i.test(name)) return "llave_dinamometrica";
  if (/sst|especial/i.test(name)) return "llave_especial";
  if (/bandeja|recipiente|contenci/i.test(name)) return "bandeja";
  if (/embudo/i.test(name)) return "embudo";
  if (/trapo|toallita|pa[ñn]uelo/i.test(name)) return "trapo";
  if (/calzo/i.test(name)) return "calzos";
  if (/soporte/i.test(name)) return "soportes";
  if (/gato/i.test(name)) return "gato";
  if (/llave|vaso|carraca/i.test(name)) return "llave";
  return "generica";
}

function normalizeTools(tools) {
  if (!Array.isArray(tools)) return [];
  const out = [];
  for (const tool of tools) {
    if (tool === null || typeof tool !== "object") continue;
    const id = typeof tool.id === "string" ? tool.id : null;
    if (id === null || id.length === 0) continue;
    const label = typeof tool.label === "string" ? tool.label : typeof tool.name === "string" ? tool.name : id;
    out.push({ id, label, kind: toolKind(tool) });
  }
  return out;
}

// Estado de la escena de taller derivado de lo que llega de fuera. Fail-closed: sin un booleano
// explícito, la escena no eleva nada.
export function resolveWorkshopState(input) {
  const src = input !== null && typeof input === "object" ? input : {};
  const supported = src.supported === true ? true : src.supported === false ? false : null;
  const tools = normalizeTools(src.tools);
  const activeToolId = typeof src.activeToolId === "string" && src.activeToolId.length > 0 ? src.activeToolId : null;
  return {
    known: supported !== null,
    supported,
    raised: supported === true,
    liftY: supported === true ? WORKSHOP_LIFT_HEIGHT : 0,
    activeToolId,
    tools,
  };
}

// --- piezas ---------------------------------------------------------------------------------

function makePart(id, label, build, color, extra = {}) {
  const builder = createBuilder();
  build(builder);
  const { bake, ao, ...rest } = extra;
  const geometry = buildGeometry(builder, ao === false ? { ao: false } : {});
  if (bake === "floor") bakeFloorGeometry(geometry);
  return {
    id,
    label,
    geometry,
    color: Array.isArray(color) ? color.slice() : color,
    alpha: 1,
    cull: false,
    hideBelowGround: false,
    tint: ACCENT.slice(),
    tintAmount: 0,
    metallic: 0,
    roughness: 0.75,
    surface: SURFACES.painted,
    emissive: [0, 0, 0],
    toolIds: [],
    ...rest,
  };
}

// --- herramientas del carro -----------------------------------------------------------------

const TOOL_SLOTS = 11; // 4 columnas × 3 filas sobre la alfombrilla

function slotPosition(index) {
  const column = index % 4;
  const row = Math.floor(index / 4);
  return [CART.x - 0.3 + column * 0.2, CART.top + 0.016, CART.z - 0.16 + row * 0.16];
}

function toolPartColor(kind) {
  if (kind === "guantes") return [0.18, 0.34, 0.58];
  if (kind === "ropa") return [0.17, 0.34, 0.56];
  if (kind === "trapo") return [0.8, 0.76, 0.66];
  if (kind === "embudo") return [0.16, 0.36, 0.62];
  return MATS.aluminum.color;
}

function toolFallbackMaterial(kind) {
  if (kind === "llave_dinamometrica" || kind === "llave_especial" || kind === "llave") {
    return { metallic: 0.85, roughness: 0.24, surface: SURFACES.brushed };
  }
  if (kind === "guantes" || kind === "ropa" || kind === "embudo") return { metallic: 0.02, roughness: 0.7, surface: SURFACES.plastic };
  if (kind === "trapo") return { metallic: 0, roughness: 0.92, surface: 0 };
  return { metallic: 0.5, roughness: 0.5, surface: SURFACES.brushed };
}

function buildCartTools(tools, activeToolId) {
  const onCart = tools.filter((tool) => tool.kind !== "gato" && tool.kind !== "soportes" && tool.kind !== "calzos" && tool.kind !== "bandeja");
  const drawn = onCart.slice(0, TOOL_SLOTS);
  const parts = drawn.map((tool, index) => {
    const active = activeToolId !== null && activeToolId === tool.id;
    const fb = toolFallbackMaterial(tool.kind);
    return makePart(
      "herramienta_" + tool.id,
      tool.label,
      (b) => drawCartTool(b, tool.kind, slotPosition(index)),
      toolPartColor(tool.kind),
      {
        toolIds: [tool.id],
        tintAmount: active ? 0.65 : 0,
        // Resaltado de presentación de la herramienta activa (además del tinte cálido).
        emissive: active ? [0.1, 0.07, 0.02] : [0, 0, 0],
        metallic: fb.metallic,
        roughness: fb.roughness,
        surface: fb.surface,
      },
    );
  });
  return { parts, drawnToolIds: drawn.map((tool) => tool.id), skippedToolIds: onCart.slice(TOOL_SLOTS).map((tool) => tool.id) };
}

function buildTrayTool(tools, activeToolId) {
  const tray = tools.find((tool) => tool.kind === "bandeja") ?? null;
  return makePart(
    "bandeja_aceite",
    tray === null ? "Bandeja de recogida (forma ilustrativa)" : tray.label,
    buildTray,
    MATS.tray.color,
    {
      toolIds: tray === null ? [] : [tray.id],
      tintAmount: tray !== null && activeToolId === tray.id ? 0.45 : 0,
      metallic: 0.42,
      roughness: 0.56,
      surface: SURFACES.painted,
    },
  );
}

function buildTrayOilPart() {
  return makePart(
    "bandeja_aceite_contenido",
    "Interior de la bandeja de recogida",
    buildTrayOil,
    MATS.trayOil.color,
    { metallic: 0, roughness: 0.08, surface: 0 },
  );
}

function equipmentToolIds(tools, kind) {
  return tools.filter((tool) => tool.kind === kind).map((tool) => tool.id);
}

function highlightFor(toolIds, activeToolId) {
  return activeToolId !== null && toolIds.indexOf(activeToolId) !== -1 ? 0.55 : 0;
}

// Construye el entorno completo de la escena de taller. Es determinista: con el mismo estado
// devuelve siempre la misma geometría.
export function buildWorkshopEnvironment(input) {
  const state = resolveWorkshopState(input);
  const raised = state.raised;
  const liftY = state.liftY;
  const active = state.activeToolId;
  const standTop = WORKSHOP_SILL_Y + liftY;
  const armTop = raised ? standTop - 0.03 : 0.1;
  const armPivotY = armTop - 0.055;
  const carriageY = armPivotY + 0.14;
  const standToolIds = equipmentToolIds(state.tools, "soportes");
  const chockToolIds = equipmentToolIds(state.tools, "calzos");
  const jackToolIds = equipmentToolIds(state.tools, "gato");
  const cart = buildCartTools(state.tools, active);

  const parts = [
    makePart("taller_suelo", "Suelo de hormigón del puesto (juntas y manchas)", buildFloor, MATS.concrete.color, {
      hideBelowGround: true, bake: "floor", ao: false, roughness: 0.9, surface: SURFACES.brushed,
    }),
    makePart("taller_marcas", "Marcas del puesto (líneas y rayado de seguridad)", buildMarkings, MATS.floorPaintYellow.color, {
      hideBelowGround: true, ao: false, roughness: 0.62, surface: SURFACES.painted,
    }),
    makePart("taller_desague", "Rejilla de desagüe (marco y cubeta)", buildDrain, MATS.drainSteel.color, {
      hideBelowGround: true, metallic: 0.7, roughness: 0.48, surface: SURFACES.brushed,
    }),
    makePart("taller_desague_barras", "Barras de la rejilla", buildDrainBars, MATS.drainBars.color, {
      hideBelowGround: true, ao: false, metallic: 0.86, roughness: 0.38, surface: SURFACES.brushed,
    }),
    makePart("taller_paredes", "Paredes de la nave (paneles y equipamiento mural)", buildWalls, MATS.wallPanel.color, {
      cull: true, roughness: 0.76, surface: SURFACES.painted,
    }),
    makePart("taller_zocalo", "Zócalo de las paredes", buildZocalo, MATS.dado.color, {
      cull: true, roughness: 0.54, surface: SURFACES.painted,
    }),
    makePart("taller_ventanas", "Ventanas altas de la nave", buildWindows, MATS.glass.color, {
      cull: true, ao: false, emissive: [0.42, 0.48, 0.56], roughness: 0.3, surface: 0,
    }),
    makePart("taller_cartel", "Cartel de zona del puesto", buildSign, MATS.signBlue.color, {
      cull: true, roughness: 0.48, surface: SURFACES.painted,
    }),
    makePart("taller_cartel_franja", "Franja del cartel de zona", buildSignStripe, MATS.signYellow.color, {
      cull: true, roughness: 0.5, surface: SURFACES.painted,
    }),
    makePart("taller_luminarias", "Luminarias del puesto (carcasas y rejillas)", buildLamps, MATS.lampHousing.color, {
      metallic: 0.5, roughness: 0.46, surface: SURFACES.brushed,
    }),
    makePart("taller_luminarias_difusor", "Difusor de las luminarias", buildLampDiffuser, MATS.lampGlass.color, {
      ao: false, emissive: [0.52, 0.5, 0.42], roughness: 0.35, surface: 0,
    }),
    makePart("taller_estructura", "Estructura de cubierta y cerchas del fondo", buildStructure, MATS.steelBlue.color, {
      metallic: 0.4, roughness: 0.5, surface: SURFACES.painted,
    }),
    makePart("taller_almacen", "Estantería, consumibles y bidón de residuos", buildStorage, MATS.shelfSteel.color, {
      metallic: 0.4, roughness: 0.58, surface: SURFACES.brushed,
    }),
    makePart("elevador_columnas", "Elevador de dos columnas (columnas)", buildLiftPosts, MATS.postBlue.color, {
      metallic: 0.3, roughness: 0.44, surface: SURFACES.painted,
    }),
    makePart("elevador_detalles", "Elevador de dos columnas (central y cuadro de mando)", buildLiftDetails, MATS.steelDark.color, {
      metallic: 0.4, roughness: 0.5, surface: SURFACES.brushed,
    }),
    makePart("elevador_carros", "Elevador de dos columnas (carros móviles)", (b) => buildLiftCarriages(b, armTop), MATS.postBlue.color, {
      liftFollow: true, metallic: 0.3, roughness: 0.44, surface: SURFACES.painted,
    }),
    makePart("elevador_brazos", "Elevador de dos columnas (brazos oscilantes)", (b) => buildLiftArms(b, armTop, SUPPORT_POINTS), MATS.safetyYellow.color, {
      liftFollow: true, metallic: 0.2, roughness: 0.46, surface: SURFACES.painted,
    }),
    makePart("elevador_apoyos", "Apoyos de goma de los brazos del elevador", (b) => buildLiftPads(b, armTop, SUPPORT_POINTS), MATS.rubberGrey.color, {
      liftFollow: true, roughness: 0.88, surface: SURFACES.rubber,
    }),
    makePart("soportes_seguridad", raised ? "Soportes de seguridad bajo los puntos de apoyo (ilustrativo)" : "Soportes de seguridad apartados (vehículo en el suelo)", (b) => buildStands(b, raised, standTop, SUPPORT_POINTS), MATS.paintRed.color, {
      toolIds: standToolIds, metallic: 0.25, roughness: 0.5, surface: SURFACES.painted,
    }),
    makePart("soportes_goma", "Protecciones de goma de los soportes", (b) => buildStandPads(b, raised, standTop, SUPPORT_POINTS), MATS.rubber.color, {
      roughness: 0.92, surface: SURFACES.rubber,
    }),
    // Calzos solo con el vehículo en el suelo: con el coche elevado ninguna rueda queda apoyada.
    ...(raised ? [] : [makePart("calzos_rueda", "Calzos de rueda (vehículo en el suelo)", buildChocks, MATS.safetyOrange.color, {
      toolIds: chockToolIds, roughness: 0.82, surface: SURFACES.rubber,
    })]),
    makePart("gato_taller", "Gato de taller (apartado, no sostiene el vehículo)", buildJack, MATS.paintRed.color, {
      toolIds: jackToolIds, metallic: 0.2, roughness: 0.46, surface: SURFACES.painted,
    }),
    makePart("gato_taller_acero", "Gato de taller (acero, cromo y ruedas)", buildJackSteel, MATS.steelZinc.color, {
      metallic: 0.82, roughness: 0.32, surface: SURFACES.brushed,
    }),
    makePart("carro_herramientas", "Carro de herramientas", buildCart, MATS.cartRed.color, {
      metallic: 0.16, roughness: 0.44, surface: SURFACES.painted,
    }),
    makePart("carro_cajones", "Cajones del carro de herramientas", buildCartDrawers, MATS.cartDrawer.color, {
      metallic: 0.2, roughness: 0.56, surface: SURFACES.painted,
    }),
    makePart("carro_tiradores", "Tiradores del carro de herramientas", buildCartHandles, MATS.aluminum.color, {
      metallic: 0.9, roughness: 0.3, surface: SURFACES.brushed,
    }),
    buildTrayTool(state.tools, active),
    buildTrayOilPart(),
    ...cart.parts,
  ];
  for (const p of parts) {
    if (p.tintAmount === 0 && p.toolIds.length > 0) p.tintAmount = highlightFor(p.toolIds, active);
  }

  return {
    parts,
    state,
    raised,
    liftY,
    armTopY: armTop,
    carriageY,
    standTopY: raised ? standTop : 0.32,
    drawnToolIds: cart.drawnToolIds,
    skippedToolIds: cart.skippedToolIds,
    toolKinds: state.tools.map((tool) => ({ id: tool.id, kind: tool.kind })),
  };
}

// Texto de estado de la escena para la región viva y la etiqueta accesible del lienzo.
export function describeWorkshopState(state) {
  if (state.known === false) {
    return "Escena de taller sin estado de sesión: vehículo en el suelo, elevador bajado y soportes apartados (estático).";
  }
  return state.raised
    ? "Escena de taller: el estado de sesión dice que el vehículo está apoyado sobre soportes; se muestra elevado (ilustrativo)."
    : "Escena de taller: el estado de sesión dice que el vehículo está en el suelo; elevador bajado y soportes apartados (ilustrativo).";
}
