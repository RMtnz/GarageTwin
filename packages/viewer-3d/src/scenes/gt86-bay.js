// packages/viewer-3d/src/scenes/gt86-bay.js
// Especificación de PRESENTACIÓN de la escena del vano motor del Toyota GT86 (ZN6, primera generación).
// Contrato: garagetwin/scene-presentation@0.1 (ver src/scene-spec.js y README §26).
//
// Esto es SOLO presentación: zonas, piezas, materiales de escena, anclas, presets de cámara y presupuesto.
// No contiene reglas de dominio, ni pasos, ni pares, ni capacidades, ni datos del pack; la geometría la
// generan los builders procedurales registrados en src/bay.js (el JSON nunca contiene código). Los
// estados visuales siguen llegando ya resueltos desde fuera (resolveBayState).
//
// Etiquetas: el aviso y la licencia declaran que la geometría es ILUSTRATIVA (geometría procedural
// propia de GarageTwin); jamás se presenta como verificada ni fiel. Las anclas deben reproducir
// exactamente BAY_PART_POSITIONS y los presets los cinco de GAME_CAMERA_PRESETS (pruebas de regresión).
// Los valores de material son de presentación (color lineal, metallic, roughness, superficie).

import { DEG } from "../math3d.js";

// Material de escena: nombre de presentación + parámetros PBR de presentación.
const mat = (name, color, metallic, roughness, surface) => ({ name, color, metallic, roughness, surface });

function deepFreeze(value) {
  if (value === null || typeof value !== "object" || Object.isFrozen(value)) return value;
  for (const key of Object.keys(value)) deepFreeze(value[key]);
  return Object.freeze(value);
}

export const GT86_BAY_SCENE = deepFreeze({
  schema: "garagetwin/scene-presentation@0.1",
  vehicle: { id: "toyota-gt86-zn6", label: "Toyota GT86 (ZN6) — vano motor (ilustrativo)" },
  license:
    "Vano motor, motor bóxer, piezas de lubricación, consumibles, residuos (garrafa, caja del filtro, bandeja de junta, trapo), herramientas en mano y gestos: geometría procedural original de GarageTwin (Diseñador de Taller 3D); no procede de terceros, de Toyota ni de videojuegos; uso interno; sin licencia pública elegida. Las fotos privadas de la unidad del propietario solo se usaron como referencia de presentación (formas, proporciones, colores y disposición) y no se copian ni incrustan en el código, los assets ni los renders.",
  notice:
    "Vano motor y piezas ilustrativos: geometría procedural propia de GarageTwin (sin cotas del pack, sin escala). Presentación orientada por fotos privadas de la unidad del propietario (referencia visual interna, no versionada ni incrustada); sigue siendo ilustrativo y aproximado. El estado visual de cada pieza es una proyección de lo que devuelve el núcleo; el visor no decide nada del procedimiento.",
  axes: "x-front,y-up,z-right",
  triangle_budget: 180000,
  zones: [
    { id: "vano", label: "Vano motor" },
    { id: "lubricacion", label: "Lubricación y tapones" },
    { id: "residuos", label: "Residuos de vaciado" },
    { id: "consumibles", label: "Consumibles y orden del taller" },
    { id: "herramientas", label: "Herramientas y embudo" },
  ],
  // Anclas de presentación (metros de escena, sin elevación): igualdad exacta con BAY_PART_POSITIONS.
  // Se derivan de las constantes de geometría de src/bay.js (FILLER, DIPSTICK, FILTER_AXIS, UNION,
  // DRAIN y ANCHOR_Y); mover una pieza allí exige actualizar aquí y la prueba lo comprueba.
  anchors: {
    tapa_llenado: [1.29, 0.745, -0.41],
    varilla_nivel: [1.455, 0.88, 0.25],
    filtro_aceite: [1.6, 0.46, -0.18],
    union_filtro: [1.49, 0.46, -0.18],
    carter: [1.16, 0.17, 0],
    tapon_vaciado: [1.09, 0.085, 0],
    motor: [1.15, 0.6, 0],
  },
  // Orden de construcción del vano (el mismo que buildBay): los builders condicionales devuelven null
  // cuando su pieza no aplica y el constructor los omite (nunca pinta a medias).
  parts: [
    { id: "bay_vano", label: "Vano motor (ilustrativo)", zone: "vano", anchor: null, builder: "bayWalls", material: mat("bayWall", [0.52, 0.535, 0.555], 0.05, 0.82, 5), flags: ["hide_below_ground"] },
    { id: "bay_juntas", label: "Juntas de goma del vano (ilustrativas)", zone: "vano", anchor: null, builder: "baySeals", material: mat("seal", [0.06, 0.063, 0.068], 0, 0.9, 3), flags: ["hide_below_ground"] },
    { id: "bay_piso", label: "Piso del vano (ilustrativo)", zone: "vano", anchor: null, builder: "bayFloor", material: mat("bayFloor", [0.44, 0.455, 0.475], 0.05, 0.85, 5), flags: ["hide_below_ground"] },
    { id: "bay_radiador", label: "Radiador (ilustrativo)", zone: "vano", anchor: null, builder: "radiator", material: mat("radiator", [0.11, 0.115, 0.125], 0.45, 0.48, 1), flags: ["hide_below_ground"] },
    { id: "bay_ventilador", label: "Ventilador del radiador (ilustrativo)", zone: "vano", anchor: null, builder: "radiatorFan", material: mat("fanShroud", [0.075, 0.08, 0.09], 0.08, 0.62, 2), flags: ["hide_below_ground"] },
    { id: "bay_soporte_frontal", label: "Soporte frontal y cierre del capó (ilustrativo)", zone: "vano", anchor: null, builder: "frontSupport", material: mat("bayWall", [0.52, 0.535, 0.555], 0.25, 0.55, 5), flags: ["hide_below_ground"] },
    { id: "bay_motor", label: "Motor FA20 (ilustrativo)", pick_id: "motor", zone: "vano", anchor: "motor", builder: "engine", material: mat("alu", [0.5, 0.52, 0.55], 0.55, 0.42, 1) },
    { id: "bay_motor_tapas", label: "Tapas de balancines (ilustrativo)", pick_id: "motor", zone: "vano", anchor: null, builder: "engineCovers", material: mat("cover", [0.085, 0.09, 0.1], 0.08, 0.55, 2) },
    { id: "bay_filtro_tapa", label: "Tapa del filtro de aceite (ilustrativa)", zone: "lubricacion", anchor: null, builder: "filterCap", material: mat("cover", [0.085, 0.09, 0.1], 0.2, 0.5, 2) },
    { id: "bay_motor_admision", label: "Colector de admisión (ilustrativo)", pick_id: "motor", zone: "vano", anchor: null, builder: "intake", material: mat("plastic", [0.08, 0.085, 0.095], 0.06, 0.52, 2) },
    { id: "bay_motor_frente", label: "Tapa de distribución (ilustrativa)", pick_id: "motor", zone: "vano", anchor: null, builder: "engineFront", material: mat("aluLight", [0.68, 0.7, 0.73], 0.55, 0.4, 1) },
    { id: "bay_motor_poleas", label: "Poleas del motor (ilustrativas)", pick_id: "motor", zone: "vano", anchor: null, builder: "pulleys", material: mat("steelDark", [0.38, 0.4, 0.43], 0.6, 0.38, 4) },
    { id: "bay_motor_correa", label: "Correa de accesorios (ilustrativa)", zone: "vano", anchor: null, builder: "belt", material: mat("belt", [0.09, 0.085, 0.08], 0.05, 0.88, 3) },
    { id: "bay_motor_escape", label: "Colectores de escape (ilustrativos)", zone: "vano", anchor: null, builder: "exhaustDetails", material: mat("exhaust", [0.34, 0.27, 0.215], 0.35, 0.72, 1) },
    { id: "bay_caja_aire", label: "Caja de aire (ilustrativa)", zone: "vano", anchor: null, builder: "airbox", material: mat("plastic", [0.08, 0.085, 0.095], 0.05, 0.68, 2) },
    { id: "bay_resonador", label: "Resonador de admisión (ilustrativo)", zone: "vano", anchor: null, builder: "resonator", material: mat("plastic", [0.08, 0.085, 0.095], 0.04, 0.7, 2) },
    { id: "bay_bateria", label: "Batería (ilustrativa)", zone: "vano", anchor: null, builder: "battery", material: mat("battery", [0.1, 0.105, 0.118], 0.1, 0.6, 5) },
    { id: "bay_bateria_borne", label: "Borne positivo de la batería (ilustrativo)", zone: "vano", anchor: null, builder: "batteryTerminal", material: mat("red", [0.76, 0.14, 0.1], 0.15, 0.5, 5) },
    { id: "bay_caja_fusibles", label: "Caja de fusibles y relés (ilustrativa)", zone: "vano", anchor: null, builder: "fuseBox", material: mat("plastic", [0.08, 0.085, 0.095], 0.04, 0.68, 2) },
    { id: "bay_torretas", label: "Torretas de suspensión (ilustrativas)", zone: "vano", anchor: null, builder: "strutTowers", material: mat("aluDark", [0.31, 0.33, 0.36], 0.35, 0.55, 5) },
    { id: "bay_deposito", label: "Depósito y cuello de refrigerante (ilustrativo)", zone: "vano", anchor: null, builder: "coolantReservoir", material: mat("reservoir", [0.72, 0.74, 0.76], 0.05, 0.35, 5) },
    { id: "bay_mangueras", label: "Manguitos del radiador (ilustrativos)", zone: "vano", anchor: null, builder: "radiatorHoses", material: mat("hose", [0.06, 0.063, 0.07], 0, 0.78, 3) },
    { id: "bay_abrazaderas", label: "Abrazaderas de manguito (ilustrativas)", zone: "vano", anchor: null, builder: "hoseClamps", material: mat("steelDark", [0.38, 0.4, 0.43], 0.6, 0.4, 4) },
    { id: "bay_motor_accesorios", label: "Alternador y accesorios del motor (ilustrativos)", pick_id: "motor", zone: "vano", anchor: null, builder: "alternator", material: mat("alu", [0.5, 0.52, 0.55], 0.55, 0.42, 1) },
    { id: "bay_barra_torretas", label: "Barra de torretas (ilustrativa)", zone: "vano", anchor: null, builder: "strutBar", material: mat("cover", [0.085, 0.09, 0.1], 0.25, 0.5, 5) },
    { id: "bay_deposito_frenos", label: "Depósito de líquido de frenos (ilustrativo)", zone: "vano", anchor: null, builder: "brakeReservoir", material: mat("reservoir", [0.72, 0.74, 0.76], 0.05, 0.35, 5) },
    { id: "bay_mazos", label: "Mazos eléctricos con forro corrugado (ilustrativos)", zone: "vano", anchor: null, builder: "engineLoom", material: mat("hose", [0.06, 0.063, 0.07], 0.02, 0.8, 3) },
    { id: "bay_tapa_llenado", label: "Tapa de llenado de aceite", pick_id: "tapa_llenado", zone: "lubricacion", anchor: "tapa_llenado", builder: "fillerNeck", material: mat("yellow", [0.95, 0.74, 0.1], 0.12, 0.42, 5), states: { removed: { label: "Boca de llenado (tapa extraída)", material: mat("aluDark", [0.31, 0.33, 0.36], 0.4, 0.42, 1) } } },
    { id: "bay_varilla_tubo", label: "Tubo guía de la varilla", zone: "lubricacion", anchor: null, builder: "dipstickTube", material: mat("steelDark", [0.38, 0.4, 0.43], 0.45, 0.45, 4) },
    { id: "bay_varilla_nivel", label: "Varilla de nivel de aceite", pick_id: "varilla_nivel", zone: "lubricacion", anchor: "varilla_nivel", builder: "dipstick", material: mat("yellow", [0.95, 0.74, 0.1], 0.12, 0.42, 5) },
    { id: "bay_varilla_collar", label: "Cuello de la varilla", pick_id: "varilla_nivel", zone: "lubricacion", anchor: null, builder: "dipstickCollar", material: mat("red", [0.76, 0.14, 0.1], 0.2, 0.45, 5) },
    { id: "bay_varilla_astil", label: "Ástil extraído de la varilla", pick_id: "varilla_nivel", zone: "lubricacion", anchor: null, builder: "dipstickShaft", material: mat("steel", [0.8, 0.82, 0.86], 0.6, 0.3, 4) },
    { id: "bay_varilla_marca", label: "Marca de nivel en la varilla", zone: "lubricacion", anchor: null, builder: "dipstickHandle", material: mat("oil", [0.74, 0.46, 0.08], 0, 0.3, 6) },
    { id: "bay_union_filtro", label: "Unión del filtro de aceite", pick_id: "union_filtro", zone: "lubricacion", anchor: "union_filtro", builder: "union", material: mat("steel", [0.8, 0.82, 0.86], 0.72, 0.3, 4), states: { removed: { label: "Unión del filtro extraída", material: mat("aluDark", [0.31, 0.33, 0.36], 0.72, 0.3, 1) } } },
    { id: "bay_union_aro", label: "Marca visual de unión apretada", pick_id: "union_filtro", zone: "lubricacion", anchor: null, builder: "unionRing", material: mat("gold", [0.95, 0.78, 0.26], 0.65, 0.25, 0) },
    { id: "bay_filtro_asiento", label: "Asiento del filtro de aceite", pick_id: "filtro_aceite", zone: "lubricacion", anchor: null, builder: "filterSeat", material: mat("aluDark", [0.31, 0.33, 0.36], 0.5, 0.42, 1) },
    { id: "bay_filtro_aceite", label: "Filtro de aceite", pick_id: "filtro_aceite", zone: "lubricacion", anchor: "filtro_aceite", builder: "filter", material: mat("filterDirty", [0.15, 0.3, 0.58], 0.12, 0.42, 5), states: { installed_new: { label: "Filtro de aceite nuevo", material: mat("filterNew", [0.07, 0.42, 0.93], 0.12, 0.42, 5) }, presented_new: { label: "Filtro nuevo listo para colocar", material: mat("filterNew", [0.07, 0.42, 0.93], 0.12, 0.42, 5) } } },
    { id: "bay_filtro_goma", label: "Goma de sellado del filtro", pick_id: "filtro_aceite", zone: "lubricacion", anchor: null, builder: "filterGasket", material: mat("rubber", [0.045, 0.047, 0.052], 0, 0.8, 3), states: { new: { material: mat("gasketGreen", [0.16, 0.6, 0.3], 0, 0.8, 3) } } },
    { id: "bay_filtro_aro", label: "Marca visual de filtro apretado", pick_id: "filtro_aceite", zone: "lubricacion", anchor: null, builder: "filterRing", material: mat("gold", [0.95, 0.78, 0.26], 0.65, 0.25, 0) },
    { id: "bay_carter", label: "Cárter de aceite", pick_id: "carter", zone: "lubricacion", anchor: "carter", builder: "oilPan", material: mat("pan", [0.28, 0.295, 0.315], 0.6, 0.42, 4), states: { filled: { material: mat("aluDark", [0.31, 0.33, 0.36], 0.6, 0.42, 4) } } },
    { id: "bay_carter_tornillos", label: "Tornillos de la brida del cárter", pick_id: "carter", zone: "lubricacion", anchor: null, builder: "panBolts", material: mat("steelDark", [0.38, 0.4, 0.43], 0.65, 0.38, 4) },
    { id: "bay_tapon_vaciado", label: "Tapón de vaciado del cárter", pick_id: "tapon_vaciado", zone: "lubricacion", anchor: "tapon_vaciado", builder: "drainPlug", material: mat("steel", [0.8, 0.82, 0.86], 0.75, 0.28, 4), states: { removed: { label: "Orificio de vaciado (tapón extraído)", material: mat("hole", [0.05, 0.052, 0.058], 0.05, 0.7, 0) } } },
    { id: "bay_tapon_junta", label: "Junta del tapón de vaciado", pick_id: "tapon_vaciado", zone: "lubricacion", anchor: null, builder: "plugGasket", material: mat("gasketOld", [0.38, 0.4, 0.43], 0.4, 0.32, 0), states: { new: { label: "Junta nueva del tapón (cobriza)", material: mat("copper", [0.86, 0.5, 0.2], 0.7, 0.32, 4) } } },
    { id: "bay_tapon_aro", label: "Marca visual de tapón apretado", pick_id: "tapon_vaciado", zone: "lubricacion", anchor: null, builder: "plugRing", material: mat("gold", [0.95, 0.78, 0.26], 0.65, 0.25, 0) },
    { id: "bay_embudo", label: "Embudo (ilustrativo)", zone: "herramientas", anchor: null, builder: "funnel", material: mat("aluLight", [0.68, 0.7, 0.73], 0.3, 0.45, 0) },
    { id: "bay_embudo_aceite", label: "Aceite nuevo en el embudo (ilustrativo)", zone: "herramientas", anchor: null, builder: "funnelOil", material: mat("oil", [0.74, 0.46, 0.08], 0, 0.22, 0) },
    { id: "bay_bandeja", label: "Bandeja de recogida de aceite usado", zone: "residuos", anchor: null, builder: "drainTray", material: mat("tray", [0.16, 0.17, 0.19], 0.2, 0.65, 0), flags: ["no_lift"] },
    { id: "bay_bandeja_aceite", label: "Aceite usado en la bandeja", zone: "residuos", anchor: null, builder: "trayOil", material: mat("oilDark", [0.4, 0.25, 0.07], 0, 0.22, 0), flags: ["no_lift"] },
    { id: "bay_chorro_vaciado", label: "Chorro de aceite usado (ilustrativo)", zone: "residuos", anchor: null, builder: "drainStream", material: mat("oil", [0.74, 0.46, 0.08], 0, 0.22, 0), flags: ["no_lift"] },
    { id: "bay_garrafa_aceite", label: "Garrafa de aceite nuevo (ilustrativa)", zone: "consumibles", anchor: null, builder: "oilBottle", material: mat("bottle", [0.2, 0.21, 0.23], 0.03, 0.5, 2), flags: ["hide_below_ground", "no_lift"] },
    { id: "bay_caja_filtro", label: "Caja con filtro de aceite nuevo (ilustrativa)", zone: "consumibles", anchor: null, builder: "filterBox", material: mat("cardboard", [0.56, 0.43, 0.27], 0.04, 0.74, 0), flags: ["hide_below_ground", "no_lift"] },
    { id: "bay_bandeja_junta", label: "Bandeja con la junta nueva del tapón (ilustrativa)", zone: "consumibles", anchor: null, builder: "gasketTray", material: mat("blister", [0.22, 0.24, 0.27], 0.08, 0.46, 2), flags: ["no_lift"] },
    { id: "bay_trapo", label: "Trapo de taller plegado (ilustrativo)", zone: "consumibles", anchor: null, builder: "workshopRag", material: mat("rag", [0.8, 0.72, 0.56], 0, 0.92, 0), flags: ["hide_below_ground", "no_lift"] },
    { id: "bay_herramienta_llave_dinamometrica", label: "Llave dinamométrica (ilustrativa)", zone: "herramientas", anchor: null, builder: "handToolLlaveDinamometrica", material: mat("steel", [0.8, 0.82, 0.86], 0.62, 0.34, 0) },
    { id: "bay_herramienta_llave_especial", label: "SST de copa con carraca (ilustrativa)", zone: "herramientas", anchor: null, builder: "handToolLlaveEspecial", material: mat("steel", [0.8, 0.82, 0.86], 0.62, 0.34, 0) },
    { id: "bay_herramienta_llave", label: "Llave de mano (ilustrativa)", zone: "herramientas", anchor: null, builder: "handToolLlave", material: mat("chrome", [0.9, 0.92, 0.96], 0.95, 0.12, 6) },
    { id: "bay_herramienta_trapo", label: "Trapo de taller (ilustrativo)", zone: "herramientas", anchor: null, builder: "handToolTrapo", material: mat("rag", [0.8, 0.72, 0.56], 0, 0.92, 0) },
  ],
  // Presets de cámara del modo juego (presentación): fuente única de GAME_CAMERA_PRESETS.
  presets: [
    { id: "juego_general", key: "general", label: "General", target: [0, 0.62, 0], yaw: 76 * DEG, pitch: 15 * DEG, distance: null, zoom: 1.45, shiftX: 0.31, shiftY: 0.07 },
    { id: "juego_motor", key: "motor", label: "Motor", target: [1.22, 0.58, 0.0], yaw: 26 * DEG, pitch: 43 * DEG, distance: 2.8, shiftX: 0.44, shiftY: 0.14 },
    { id: "juego_bajos", key: "bajos", label: "Bajos", target: [1.14, 0.2, 0.03], yaw: 52 * DEG, pitch: -18 * DEG, distance: 2.05, shiftX: 0.34, shiftY: 0.08 },
    { id: "juego_perfil", key: "perfil", label: "Perfil", target: [0.2, 0.6, 0], yaw: 76 * DEG, pitch: 15 * DEG, distance: 5.0, shiftX: 0.30, shiftY: 0.08 },
    { id: "juego_marcha", key: "marcha", label: "Motor en marcha", target: [0.45, 0.62, 0], yaw: 76 * DEG, pitch: 14 * DEG, distance: 4.8, shiftX: 0.335, shiftY: 0.08 },
  ],
});
