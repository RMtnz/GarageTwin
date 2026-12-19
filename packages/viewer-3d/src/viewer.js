// packages/viewer-3d/src/viewer.js
// Controlador del visor 3D por zonas (capa de navegador). Presenta la escena y la selección;
// no valida acciones ni aplica reglas: el estado de sesión y los bindings llegan desde fuera.
// Si WebGL no está disponible, el contexto se pierde o el rendimiento cae, usa el modo 2D
// esquemático (fallback permanente) sin bloquear nada.

import { DEG, cameraEye, cameraFit, cameraForBounds, cameraLerp, cameraOrbit, cameraPan, cameraViewProj, cameraZoom, dot3, projectToScreen, rayAabb, screenRay } from "./math3d.js";
import { aabbOffset } from "./geometry.js";
import {
  cameraForMarker,
  cameraForScene,
  cameraForSelection,
  clearMarker,
  createSelection,
  describeSelection,
  isPartVisible,
  markerById,
  markersOfZone,
  poseOffset,
  resolveGhostParts,
  resolvePose,
  selectMarker,
  selectView,
  selectZone,
  zoneBounds,
  zoneById,
} from "./scene.js";
import { isOccluded, pickPart } from "./picking.js";
import { buildSideSchematic, schematicToSvg } from "./schematic2d.js";
import { layoutChips } from "./layout.js";
import { DEFAULT_PERF, averageMs, pushSample, shouldDegrade } from "./perf.js";
import { createWebglRenderer } from "./renderer-webgl.js";
import { pickGlbMesh } from "./glb.js";
import { HOTSPOT_STATES, supportHiddenByBody } from "./hotspots.js";
import { buildOccluder, hotspotOcclusion } from "./occluder.js";
import { FAITHFUL_CAMERA_LIMITS, VIEW_PRESETS, presetById, presetCamera } from "./presets.js";
import { clearGameCamera, gameCameraLimitsFor, gamePresetById, gamePresetCamera } from "./game-camera.js";
import { WORKSHOP_NOTICE, buildWorkshopEnvironment, describeWorkshopState, resolveWorkshopState } from "./workshop.js";

// Duración de la animación ilustrativa de subida/bajada del elevador (ms). Con movimiento
// reducido no se anima: el coche y los carros pasan directamente a la altura del estado.
const LIFT_ANIM_MS = 650;
import { BAY_GESTURE_MS, BAY_NOTICE, BAY_PART_POSITIONS, applyBayMotion, buildBay, pickBay } from "./bay.js";

const ACCENT = [1.0, 0.7, 0.14]; // #ffb224
const MARKER_HALF = 14;
// Aviso fijo cuando se muestra un modelo de terceros: no tiene zonas ni marcadores del proyecto.
// Sobre él solo se pintan hotspots de pieza con posiciones aproximadas (ilustrativas), que no son
// dato del pack ni una referencia de taller.
const EXTERNAL_NOTICE =
  "Modelo fiel de terceros (CC BY 4.0): no tiene zonas ni marcadores del proyecto. Los hotspots que se pintan encima son posiciones aproximadas e ilustrativas, no un dato del pack ni una referencia de taller. La atribución y la licencia están en la página.";
const TECHNICAL_CANVAS_LABEL = "Modelo 3D esquemático del vehículo por zonas. Ilustrativo y sin escala.";
const EXTERNAL_CANVAS_LABEL =
  "Modelo fiel de terceros (CC BY 4.0): sin zonas ni marcadores del proyecto; los hotspots son posiciones aproximadas e ilustrativas. No es una referencia de taller.";
// Vista general 3/4 propia del modelo fiel. No se hereda la cámara de la zona técnica: el modelo de
// terceros no tiene zonas ni vistas, y heredar «Desde abajo» lo deja oscuro y con la panza a la vista.
const EXTERNAL_VIEW = Object.freeze({ yaw: 35 * DEG, pitch: 16 * DEG, margin: 1.25 });
const HOTSPOT_HALF = 14;
// Ángulo de apertura del capó practicable (presentación): el capó gira hacia arriba sobre su
// bisagra del lado del parabrisas y deja ver el vano motor.
const HOOD_OPEN_ANGLE = 55 * DEG;
// Velocidad del modo exhibición (celebración sobria al completar): giro lento de la cámara
// alrededor del coche (rad/s). Solo presentación: se detiene al interactuar y con movimiento
// reducido no se activa.
const SHOWCASE_YAW_RATE = 0.16;
// Fondo de la escena de taller (la nave se dibuja como geometría: no hay suelo de estudio).
const WORKSHOP_STUDIO = Object.freeze({
  top: [0.1, 0.12, 0.15],
  bottom: [0.04, 0.045, 0.05],
  glow: [0.04, 0.045, 0.05],
  floor: [0.33, 0.35, 0.37],
  shadow: [0.05, 0.05, 0.06],
});
const WORKSHOP_CANVAS_LABEL =
  "Escena de taller ilustrativa: nave, elevador, gato, soportes, calzos y carro de herramientas. Las posiciones son aproximadas y no es una referencia de taller.";
// Fondo y suelo de estudio del modelo fiel (degradado, halo central y sombra de contacto).
const STUDIO = Object.freeze({
  top: [0.17, 0.2, 0.25],
  bottom: [0.05, 0.06, 0.08],
  glow: [0.1, 0.11, 0.13],
  floor: [0.09, 0.1, 0.12],
  shadow: [0.02, 0.02, 0.03],
});

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "className") node.className = value;
    else if (key === "text") node.textContent = value;
    else node.setAttribute(key, String(value));
  }
  for (const child of children) node.appendChild(child);
  return node;
}

function hotspotAria(hotspot) {
  return "Pieza: " + hotspot.label + " (posición aproximada" + (hotspot.support ? ", punto de apoyo ilustrativo" : "") + ")";
}

function markerAria(marker, occluded) {
  return "Marcador: " + marker.label + " (ilustrativo" + (occluded ? ", tapado por la carrocería" : "") + ")";
}

export function createViewer3D(options) {
  const container = options.container;
  const scene = options.scene;
  if (!container || !scene) throw new Error("createViewer3D necesita { container, scene }");
  if (typeof document === "undefined") throw new Error("createViewer3D solo funciona en un navegador con DOM");

  const perfConfig = { ...DEFAULT_PERF, ...(options.perf ?? {}) };
  // Modo de hotspots del juego: sin selección persistente ni salto de cámara al pulsar; las
  // etiquetas solo se ven en el paso activo (si es único) y con puntero o foco. Se puede cambiar
  // en caliente con setCompactHotspots(bool) (la vista clásica usa el modo normal).
  let compactHotspots = options.compactHotspots === true;
  const reducedMotion =
    typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const animate = options.animate !== false && !reducedMotion;

  const root = el("div", { className: "gtv3d" });
  const stage = el("div", { className: "gtv3d-stage" });
  const canvas = el("canvas", {
    className: "gtv3d-canvas",
    tabindex: "0",
    role: "img",
    "aria-label": TECHNICAL_CANVAS_LABEL,
    "aria-describedby": "gtv3d-help",
  });
  const schematicBox = el("div", { className: "gtv3d-schematic" });
  const overlay = el("div", { className: "gtv3d-overlay" });
  const status = el("p", { className: "gtv3d-status", role: "status", "aria-live": "polite" });
  const help = el("p", { className: "gtv3d-help", id: "gtv3d-help" });
  help.textContent =
    "Controles: arrastra para orbitar; rueda para zoom; Shift + arrastrar (o botón secundario) para desplazar; " +
    "flechas para orbitar, Shift + flechas para desplazar, + y - para zoom, Inicio para la vista general, 1 a 6 para elegir zona, Esc para quitar el marcador. " +
    "También puedes usar la lista de zonas y marcadores.";
  stage.append(canvas, schematicBox, overlay);
  root.append(stage, status, help);
  container.replaceChildren(root);

  const renderer = createWebglRenderer(canvas, scene);
  const initialSelection = createSelection(scene);
  const state = {
    model: "tecnico",
    external: null,
    mode: renderer.ok ? "3d" : "2d",
    modeReason: renderer.ok ? "inicial" : "webgl",
    webgl: renderer.ok,
    webglReason: renderer.ok ? null : renderer.reason,
    selection: initialSelection,
    camera: cameraForSelection(scene, initialSelection),
    perfSamples: [],
    degraded: false,
    degradeReason: null,
    simulateSlow: false,
    lastFrameAt: null,
    hotspots: Array.isArray(options.hotspots) ? options.hotspots.slice() : [],
    // Modo de escena: «estudio» (el de siempre) o «taller» (GT-130/131/132). El estado de la
    // escena de taller llega ya decidido desde fuera; aquí solo se pinta.
    sceneMode: "estudio",
    workshopInput: {},
    workshopInputKey: null,
    workshop: resolveWorkshopState({}),
    environment: null,
    // Altura de elevación que se está dibujando (puede ir animada hacia state.workshop.liftY).
    liftDisplay: 0,
    liftAnim: null,
    hotspotId: null,
    hotspotStates: {},
    // Lista de hotspots visibles en este momento (null = todos). Solo presentación: la decide
    // quien integra el visor según el paso activo.
    hotspotFilter: null,
    // Contexto de cámara del modo juego: { preset, limits } mientras el último encuadre pedido sea
    // un preset juego_*; null en el resto de vistas (modelo fiel libre o modelo técnico).
    game: null,
    // Rejilla de oclusión de hotspots por la carrocería del modelo fiel (src/occluder.js).
    occluder: null,
    goal: null,
    lastEaseAt: null,
    // Vano motor y capó practicable (GT86). El estado visual llega ya decidido desde fuera.
    bayInput: null,
    bayInputKey: null,
    bay: null,
    bayParts: [],
    bayDrawn: false,
    hoodOpen: false,
    hoodAngle: 0,
    hoodAnim: null,
    // Gesto ilustrativo en curso (GT-138): se dispara cuando llega un `use` con secuencia nueva.
    // Solo presentación: no decide nada del procedimiento ni contiene valores técnicos.
    gestureAnim: null,
    gestureUse: null,
    // Modo exhibición al completar (solo presentación): giro lento de cámara; se detiene al
    // interactuar, con movimiento reducido no se activa y la degradación lo cancela.
    showcase: false,
    lastShowcaseAt: null,
  };

  let anim = null;
  let drag = null;
  let rafId = 0;
  let pending = false;
  let destroyed = false;
  let schematic = null;
  const markerNodes = new Map();
  const zoneNodes = new Map();
  const hotspotNodes = new Map();

  function setStatus(text) {
    status.textContent = text;
  }

  // --- Escena de taller (presentación; no decide nada del procedimiento) ----------------

  function tallerActive() {
    return state.sceneMode === "taller";
  }

  // Altura a la que se muestra el coche por el estado recibido (0 si no se sabe o está en el suelo).
  function carLift() {
    return tallerActive() ? state.liftDisplay : 0;
  }

  // En la escena de taller manda el estado recibido, no la pose de la zona técnica: el coche
  // solo se eleva si el estado de sesión lo dice (y el elevador y los soportes van con él).
  function effectivePose() {
    return tallerActive() ? "suelo" : resolvePose(scene, state.selection);
  }

  function carOffset() {
    const offset = poseOffset(scene, effectivePose());
    return [offset[0], offset[1] + carLift(), offset[2]];
  }

  function syncEnvironment() {
    if (!tallerActive()) {
      state.environment = null;
      state.bayParts = [];
      renderer.setEnvironment(null);
      return;
    }
    state.environment = buildWorkshopEnvironment(state.workshopInput);
    // Vano motor y piezas de lubricación: solo si la interfaz ha enviado su estado (setBayState).
    // Se construyen con la elevación ya aplicada a las piezas que suben con el coche; la bandeja
    // y el chorro de vaciado se quedan en el suelo.
    // Durante un gesto ilustrativo se construye con el `use` en curso (herramienta en mano,
    // embudo/bandeja/chorro del gesto); en reposo se ignora el `use` recibido y manda `tool`.
    const bay = state.bayInput === null
      ? null
      : buildBay({ ...state.bayInput, use: state.gestureUse, lifted: state.workshop.raised, liftY: state.workshop.liftY });
    state.bay = bay === null ? null : bay.state;
    state.bayParts = bay === null ? [] : bay.parts;
    renderer.setEnvironment(state.bayParts.length === 0 ? state.environment.parts : state.environment.parts.concat(state.bayParts));
  }

  // El vano motor solo se dibuja cuando se ve: con el capó practicable abierto (o abriéndose) o
  // con la cámara por debajo del suelo (vista de bajos). Con el capó cerrado y la cámara arriba se
  // omite: así ninguna pieza asoma por la carrocería y no se gasta dibujo.
  function bayVisibleNow(eye) {
    return state.bayParts.length > 0 && (state.hoodOpen || state.hoodAngle > 0.02 || eye[1] <= 0.03);
  }

  // Desplaza una pieza en vertical sin tocar su geometría (solo presentación): se usa durante la
  // animación ilustrativa de subida/bajada para que carros, brazos, apoyos y vano sigan al coche.
  function withLiftOffset(part, dy) {
    const base = part.motion;
    const offset = base !== undefined && base !== null && Array.isArray(base.offset)
      ? [base.offset[0], base.offset[1] + dy, base.offset[2]]
      : [0, dy, 0];
    if (base !== undefined && base !== null) return { ...part, motion: { ...base, offset } };
    return { ...part, motion: { pivot: [0, 0, 0], axis: [0, 1, 0], angle: 0, offset } };
  }

  function envPartsForDraw(eye) {
    if (state.environment === null) return null;
    let all = bayVisibleNow(eye) ? state.environment.parts.concat(state.bayParts) : state.environment.parts;
    // Animación ilustrativa de elevación: las piezas que suben con el coche se desplazan lo que
    // falte entre la altura dibujada y la del estado (sin reconstruir geometría).
    const dy = state.liftAnim !== null ? state.liftDisplay - state.workshop.liftY : 0;
    if (Math.abs(dy) > 1e-6) {
      all = all.map((p) => (p.liftFollow === true || (p.bay === true && p.lifted === true) ? withLiftOffset(p, dy) : p));
    }
    // Si la cámara baja del suelo (vista de bajos), no se dibuja el suelo ni lo que va a ras de él.
    if (eye[1] <= 0.03) return all.filter((p) => p.hideBelowGround !== true);
    return all;
  }

  function workshopStudio() {
    return {
      top: WORKSHOP_STUDIO.top,
      bottom: WORKSHOP_STUDIO.bottom,
      glow: WORKSHOP_STUDIO.glow,
      floor: WORKSHOP_STUDIO.floor,
      shadow: WORKSHOP_STUDIO.shadow,
      footprint: [0, 0, 1, 1],
      ground: false,
    };
  }

  // Cámaras calculadas desde cero (presets, caja envolvente, marcadores): se les suma la altura
  // a la que se muestra el coche para que siga centrado.
  function withLift(camera) {
    const lift = carLift();
    if (lift === 0 || camera === null || camera === undefined) return camera;
    return { ...camera, target: [camera.target[0], camera.target[1] + lift, camera.target[2]] };
  }

  // Cámara de la zona técnica. En la escena de taller no se aplica el desplazamiento de la pose
  // de la zona (la elevación la decide el estado recibido).
  function technicalCamera(selection) {
    const marker = selection.markerId === null ? null : markerById(scene, selection.markerId);
    const camera = marker === null ? cameraForSelection(scene, selection) : cameraForMarker(scene, marker);
    if (!tallerActive()) return camera;
    const poseOff = poseOffset(scene, resolvePose(scene, selection));
    return {
      ...camera,
      target: [camera.target[0] - poseOff[0], camera.target[1] - poseOff[1], camera.target[2] - poseOff[2]],
    };
  }

  function describeTechnical(selection) {
    if (!tallerActive()) return describeSelection(scene, selection);
    const zone = zoneById(scene, selection.zoneId);
    const parts = [];
    if (zone !== null) {
      parts.push("Zona: " + zone.label);
      const view = zone.views.find((v) => v.id === selection.viewId) ?? zone.views[0];
      if (zone.views.length > 1 && view !== undefined) parts.push("Vista: " + view.label);
    }
    if (selection.markerId !== null) {
      const marker = markerById(scene, selection.markerId);
      if (marker !== null) parts.push("Marcador: " + marker.label + " (posición ilustrativa)");
    }
    return parts.join(". ") + ".";
  }

  function statusText() {
    const base = isFaithful() ? EXTERNAL_NOTICE : describeTechnical(state.selection);
    return tallerActive() ? base + " " + WORKSHOP_NOTICE + " " + describeWorkshopState(state.workshop) : base;
  }

  // Al cambiar la altura del coche se desplaza el encuadre lo mismo, para no perderlo de vista.
  function shiftCamera(delta) {
    if (delta === 0) return;
    anim = null;
    state.camera = { ...state.camera, target: [state.camera.target[0], state.camera.target[1] + delta, state.camera.target[2]] };
    if (state.goal !== null) {
      state.goal = { ...state.goal, target: [state.goal.target[0], state.goal.target[1] + delta, state.goal.target[2]] };
    }
  }

  function notifyScene() {
    if (typeof options.onSceneModeChange === "function") options.onSceneModeChange(state.sceneMode, { ...state.workshop });
  }

  // El modelo fiel no tiene zonas, vistas ni marcadores: su estado nunca describe la selección
  // técnica (zona, vista y «vehículo elevado sobre soportes»), solo el aviso del modelo de terceros.
  function isFaithful() {
    return state.model === "fiel" && state.external !== null;
  }

  // Margen del encuadre por defecto del modelo fiel (solo presentación de cámara; 1 = la caja
  // envolvente justa). Por defecto es el del visor (1,25); quien integra puede acercarlo.
  let viewMargin = EXTERNAL_VIEW.margin;

  function clampViewMargin(value) {
    return typeof value === "number" && Number.isFinite(value) && value >= 1 && value <= 2 ? value : EXTERNAL_VIEW.margin;
  }

  function externalCamera() {
    return cameraForBounds(state.external.model.bounds, { yaw: EXTERNAL_VIEW.yaw, pitch: EXTERNAL_VIEW.pitch, margin: viewMargin });
  }

  function updateCanvasLabel() {
    const label = (isFaithful() ? EXTERNAL_CANVAS_LABEL : TECHNICAL_CANVAS_LABEL) + (tallerActive() ? " " + WORKSHOP_CANVAS_LABEL : "");
    if (canvas.getAttribute("aria-label") !== label) canvas.setAttribute("aria-label", label);
  }

  function notifyHotspot() {
    if (typeof options.onHotspotChange !== "function") return;
    const hotspot = state.hotspotId === null ? null : state.hotspots.find((h) => h.id === state.hotspotId) ?? null;
    options.onHotspotChange(hotspot === null ? null : { ...hotspot, state: state.hotspotStates[hotspot.id] ?? "idle" });
  }

  // Límites de cámara: en modo juego los del preset activo (órbita/zoom acotados y sin atravesar
  // la carrocería ni el capó abierto); si no, los amables del modelo fiel o los del modelo técnico.
  function inputLimits() {
    if (!isFaithful()) return undefined;
    return state.game !== null ? state.game.limits : FAITHFUL_CAMERA_LIMITS;
  }

  // Entrada de cámara: en el modelo técnico es inmediata; en el modelo fiel se suaviza con un
  // objetivo (goal) y una interpolación exponencial por fotograma (órbita, zoom y desplazamiento).
  function applyInput(update) {
    if (destroyed) return;
    if (!isFaithful()) {
      state.camera = update(state.camera);
      requestRender();
      return;
    }
    let next = update(state.goal ?? state.camera);
    if (state.game !== null) next = clearGameCamera(next, state.game.limits, { lift: carLift(), hoodOpen: state.hoodOpen });
    state.goal = next;
    anim = null;
    requestRender();
  }

  function easeCamera(from, to, now) {
    const dt = state.lastEaseAt === null ? 16 : Math.max(1, Math.min(64, now - state.lastEaseAt));
    state.lastEaseAt = now;
    const k = 1 - Math.exp(-dt / 70);
    return {
      target: [
        from.target[0] + (to.target[0] - from.target[0]) * k,
        from.target[1] + (to.target[1] - from.target[1]) * k,
        from.target[2] + (to.target[2] - from.target[2]) * k,
      ],
      yaw: from.yaw + (to.yaw - from.yaw) * k,
      pitch: from.pitch + (to.pitch - from.pitch) * k,
      distance: from.distance + (to.distance - from.distance) * k,
      fovY: to.fovY,
    };
  }

  function cameraClose(a, b) {
    return (
      Math.abs(a.yaw - b.yaw) < 1e-4 &&
      Math.abs(a.pitch - b.pitch) < 1e-4 &&
      Math.abs(a.distance - b.distance) < 1e-3 &&
      Math.abs(a.target[0] - b.target[0]) < 1e-3 &&
      Math.abs(a.target[1] - b.target[1]) < 1e-3 &&
      Math.abs(a.target[2] - b.target[2]) < 1e-3
    );
  }

  function studioFrame(eye) {
    const b = state.external.model.bounds;
    return {
      top: STUDIO.top,
      bottom: STUDIO.bottom,
      glow: STUDIO.glow,
      floor: STUDIO.floor,
      shadow: STUDIO.shadow,
      footprint: [
        (b.min[0] + b.max[0]) / 2,
        (b.min[2] + b.max[2]) / 2,
        (b.max[0] - b.min[0]) / 2 + 0.25,
        (b.max[2] - b.min[2]) / 2 + 0.25,
      ],
      // Si la cámara baja del suelo (vista de bajos), no se dibuja el suelo: taparía el coche.
      ground: eye[1] > 0.03,
    };
  }

  function hotspotAllowed(id) {
    return state.hotspotFilter === null || state.hotspotFilter.includes(id);
  }

  function updateHotspots(viewProj, viewport, eye) {
    const points = [];
    const lift = carLift();
    const eyeLocal = [eye[0], eye[1] - lift, eye[2]];
    for (const node of hotspotNodes.values()) {
      const p = node.hotspot.position;
      const s = projectToScreen(viewProj, [p[0], p[1] + lift, p[2]], viewport);
      const inside = s.x >= 0 && s.x <= viewport.width && s.y >= 0 && s.y <= viewport.height;
      // Los puntos de apoyo del lado opuesto a la cámara quedan tapados por la carrocería: no se
      // pintan flotando sobre la chapa (solo presentación).
      const hiddenByBody = node.hotspot.support === true && supportHiddenByBody(p, eye);
      // Oclusión por la carrocería del GLB: si el segmento cámara→pieza atraviesa chapa, techo,
      // capó o parachoques, el anillo y el rótulo no se pintan (no flotan sobre el coche).
      // Excepción: la PIEZA ACTIVA del paso nunca se oculta por la rejilla; si queda detrás de la
      // chapa se pinta atenuada (borde discontinuo) para que siga siendo pulsable y no bloquee la
      // sesión (p. ej. la varilla del paso 22 o la unión desde General).
      // (Los puntos de apoyo del faldón conservan su regla propia: quedan bajo el saliente de la
      // carrocería y desde el lateral se verían siempre tapados por la rejilla; se rigen por supportHiddenByBody.)
      const st = state.hotspotStates[node.hotspot.id] ?? "idle";
      const shell = node.hotspot.support === true
        ? { shellOccluded: false, hidden: false }
        : hotspotOcclusion({ occluder: state.occluder, eye: eyeLocal, point: [p[0], p[1], p[2]], active: st === "active" });
      points.push({ hotspot: node.hotspot, x: s.x, y: s.y, shellOccluded: shell.shellOccluded, visible: hotspotAllowed(node.hotspot.id) && s.visible && inside && !hiddenByBody && !shell.hidden });
    }
    const visible = points.filter((p) => p.visible);
    // En modo compacto (juego) solo se pinta la etiqueta del paso activo cuando hay UN único
    // objetivo; si hay varios (p. ej. los cuatro apoyos), solo con puntero o foco. Así no se
    // amontonan etiquetas largas sobre el coche.
    let activeCount = 0;
    for (const p of visible) if ((state.hotspotStates[p.hotspot.id] ?? "idle") === "active") activeCount += 1;
    const chipOf = (p) => {
      const node = hotspotNodes.get(p.hotspot.id);
      if (node === undefined) return false;
      const st = state.hotspotStates[p.hotspot.id] ?? "idle";
      if (node.hover === true || node.focus === true) return true;
      if (compactHotspots) return st === "active" && activeCount === 1;
      return state.hotspotId === p.hotspot.id || st === "active";
    };
    const withChip = visible.filter((p) => chipOf(p));
    let maxLabel = 0;
    for (const p of withChip) maxLabel = Math.max(maxLabel, p.hotspot.label.length);
    // En modo compacto (juego) el rótulo del objetivo va ENCIMA del anillo (centrado y retranqueado
    // 26 px) para no comerse la herramienta en mano sobre la pieza; en la vista clásica va al lado.
    const chipWidth = Math.min(300, 44 + maxLabel * 7.4);
    const layout = withChip.length === 0
      ? []
      : layoutChips(
        withChip.map((p) => ({ id: p.hotspot.id, x: p.x, y: p.y })),
        viewport,
        compactHotspots
          ? { chipWidth, chipHeight: 24, offsetX: -chipWidth / 2, offsetY: -(24 + 26) }
          : { chipWidth, chipHeight: 24 },
      );
    const byId = new Map(layout.map((l) => [l.id, l]));
    for (const p of points) {
      const node = hotspotNodes.get(p.hotspot.id);
      if (node === undefined) continue;
      if (!p.visible) {
        node.button.hidden = true;
        if (node.chip.hidden !== true) node.chip.hidden = true;
        continue;
      }
      node.button.hidden = false;
      node.button.style.left = p.x - HOTSPOT_HALF + "px";
      node.button.style.top = p.y - HOTSPOT_HALF + "px";
      const l = byId.get(p.hotspot.id);
      if (l !== undefined) {
        node.chip.style.left = l.chipX - p.x + HOTSPOT_HALF + "px";
        node.chip.style.top = l.chipY - p.y + HOTSPOT_HALF + "px";
      }
      const selected = state.hotspotId === p.hotspot.id;
      node.button.classList.toggle("gtv3d-selected", selected);
      node.button.setAttribute("aria-pressed", selected ? "true" : "false");
      const st = state.hotspotStates[p.hotspot.id] ?? "idle";
      if (node.button.getAttribute("data-gt-state") !== st) node.button.setAttribute("data-gt-state", st);
      // Objetivo activo detrás de la carrocería: se pinta atenuado y discontinuo (no se depende
      // solo del color: también cambia el borde y el texto accesible).
      const shellOccluded = p.shellOccluded === true;
      node.button.classList.toggle("gtv3d-shell-occluded", shellOccluded);
      if (shellOccluded) node.button.setAttribute("data-shell-occluded", "true");
      else if (node.button.getAttribute("data-shell-occluded") !== null) node.button.removeAttribute("data-shell-occluded");
      const aria = hotspotAria(node.hotspot) + (shellOccluded ? " (detrás de la carrocería: se muestra atenuado porque es la pieza del paso)" : "");
      if (node.button.getAttribute("aria-label") !== aria) node.button.setAttribute("aria-label", aria);
      const showChip = chipOf(p);
      if (node.chip.hidden === showChip) node.chip.hidden = !showChip;
    }
  }

  function notify() {
    if (typeof options.onSelectionChange === "function") {
      options.onSelectionChange(state.selection, describeTechnical(state.selection));
    }
    if (typeof options.onModeChange === "function") {
      options.onModeChange(state.mode, state.modeReason);
    }
    if (typeof options.onModelChange === "function") {
      options.onModelChange(state.model, state.external === null ? null : state.external.meta);
    }
  }

  function viewportSize() {
    return { width: Math.max(1, stage.clientWidth), height: Math.max(1, stage.clientHeight) };
  }

  // --- Overlay de marcadores (botones reales: foco, lector de pantalla y clic) -------------

  function rebuildOverlay() {
    overlay.replaceChildren();
    markerNodes.clear();
    zoneNodes.clear();
    hotspotNodes.clear();
    // El modelo de terceros no tiene zonas ni marcadores del proyecto: sobre él solo se pintan los
    // hotspots que se le pasan (posiciones aproximadas), nunca los marcadores técnicos.
    if (state.model === "fiel") {
      if (state.external === null || state.mode === "2d") return;
      for (const hotspot of state.hotspots) {
        if (!hotspotAllowed(hotspot.id)) continue;
        const button = el("button", {
          type: "button",
          className: "gtv3d-hotspot" + (compactHotspots ? " gtv3d-hotspot-compact" : ""),
          "data-hotspot-id": hotspot.id,
          "data-gt-state": state.hotspotStates[hotspot.id] ?? "idle",
          "aria-pressed": "false",
          "aria-label": hotspotAria(hotspot),
        });
        const dot = el("span", { className: "gtv3d-hotspot-dot", "aria-hidden": "true" });
        // La etiqueta visible se oculta en la vista general para no amontonar nombres: solo se
        // muestra al pasar el puntero, con el foco de teclado, en el hotspot seleccionado o en el
        // que la sesión marca como paso activo. El nombre accesible (aria-label del botón) y el
        // panel de pieza no cambian: la etiqueta es un refuerzo visual, no la única vía de acceso.
        const chip = el("span", { className: "gtv3d-hotspot-chip", "aria-hidden": "true" });
        chip.textContent = hotspot.label;
        chip.hidden = true;
        button.append(dot, chip);
        const node = { button, chip, hotspot, hover: false, focus: false };
        const chipByDefault = () => {
          const st = state.hotspotStates[hotspot.id] ?? "idle";
          if (compactHotspots) {
            if (st !== "active") return false;
            let activeCount = 0;
            for (const h of state.hotspots) if ((state.hotspotStates[h.id] ?? "idle") === "active") activeCount += 1;
            return activeCount === 1;
          }
          return state.hotspotId === hotspot.id || st === "active";
        };
        button.addEventListener("pointerenter", () => {
          node.hover = true;
          chip.hidden = false;
        });
        button.addEventListener("pointerleave", () => {
          node.hover = false;
          chip.hidden = !(chipByDefault() || node.focus === true);
        });
        button.addEventListener("focus", () => {
          node.focus = true;
          chip.hidden = false;
        });
        button.addEventListener("blur", () => {
          node.focus = false;
          chip.hidden = !(chipByDefault() || node.hover === true);
        });
        button.addEventListener("click", (ev) => {
          ev.stopPropagation();
          // En modo compacto (juego) pulsar un hotspot no lo deja «seleccionado» ni mueve la
          // cámara: la interfaz decide qué hacer con el clic y el paso activo manda.
          if (!compactHotspots) api.selectHotspot(hotspot.id);
          if (typeof options.onHotspotClick === "function") options.onHotspotClick({ ...hotspot, state: state.hotspotStates[hotspot.id] ?? "idle" });
        });
        overlay.appendChild(button);
        hotspotNodes.set(hotspot.id, node);
      }
      return;
    }
    const zone = zoneById(scene, state.selection.zoneId);
    for (const marker of markersOfZone(scene, state.selection.zoneId)) {
      // En 3D, cada vista muestra solo sus marcadores; en 2D (vista lateral) se muestran todos los de la zona.
      if (state.mode === "3d" && zone !== null && zone.views.length > 1 && marker.view !== state.selection.viewId) continue;
      const button = el("button", {
        type: "button",
        className: "gtv3d-marker",
        "data-marker-id": marker.id,
        "aria-pressed": "false",
        "aria-label": markerAria(marker, false),
      });
      const dot = el("span", { className: "gtv3d-marker-dot", "aria-hidden": "true" });
      const chip = el("span", { className: "gtv3d-marker-chip" });
      chip.textContent = marker.label;
      button.append(dot, chip);
      button.addEventListener("click", (ev) => {
        ev.stopPropagation();
        api.selectMarker(marker.id);
      });
      overlay.appendChild(button);
      markerNodes.set(marker.id, { button, chip, marker });
    }
    if (state.mode === "2d" && zone !== null) {
      for (const z of scene.zones) {
        const button = el("button", {
          type: "button",
          className: "gtv3d-zone-hotspot",
          "data-zone-id": z.id,
          "aria-pressed": z.id === state.selection.zoneId ? "true" : "false",
        });
        button.textContent = z.label;
        button.addEventListener("click", (ev) => {
          ev.stopPropagation();
          api.selectZone(z.id);
        });
        overlay.appendChild(button);
        zoneNodes.set(z.id, { button, zone: z });
      }
    }
  }

  function placeMarkers(points, viewport) {
    const visible = points.filter((p) => p.visible);
    let maxLabel = 0;
    for (const p of visible) maxLabel = Math.max(maxLabel, p.marker.label.length);
    const layout = layoutChips(
      visible.map((p) => ({ id: p.marker.id, x: p.x, y: p.y })),
      viewport,
      { chipWidth: Math.min(300, 44 + maxLabel * 7.4), chipHeight: 24 },
    );
    const byId = new Map(layout.map((l) => [l.id, l]));
    for (const p of points) {
      const node = markerNodes.get(p.marker.id);
      if (node === undefined) continue;
      if (!p.visible) {
        node.button.hidden = true;
        continue;
      }
      node.button.hidden = false;
      node.button.style.left = p.x - MARKER_HALF + "px";
      node.button.style.top = p.y - MARKER_HALF + "px";
      const l = byId.get(p.marker.id);
      if (l !== undefined) {
        node.chip.style.left = l.chipX - p.x + MARKER_HALF + "px";
        node.chip.style.top = l.chipY - p.y + MARKER_HALF + "px";
      }
      const selected = state.selection.markerId === p.marker.id;
      node.button.classList.toggle("gtv3d-selected", selected);
      node.button.classList.toggle("gtv3d-occluded", p.occluded);
      node.button.setAttribute("aria-pressed", selected ? "true" : "false");
      const label = markerAria(p.marker, p.occluded);
      if (node.button.getAttribute("aria-label") !== label) node.button.setAttribute("aria-label", label);
      const text = p.marker.label + (p.occluded ? " (tapado)" : "");
      if (node.chip.textContent !== text) node.chip.textContent = text;
    }
  }

  function updateOverlay3d(viewProj, viewport, offset, ghostIds) {
    const eye = cameraEye(state.camera);
    const pose = effectivePose();
    const points = [];
    for (const node of markerNodes.values()) {
      const world = [node.marker.position[0] + offset[0], node.marker.position[1] + offset[1], node.marker.position[2] + offset[2]];
      const s = projectToScreen(viewProj, world, viewport);
      let occluded = false;
      if (s.visible) {
        occluded = isOccluded(scene, eye, world, { offset, pose, skipPartIds: ghostIds.concat([node.marker.partId]) });
      }
      const inside = s.x >= 0 && s.x <= viewport.width && s.y >= 0 && s.y <= viewport.height;
      points.push({ marker: node.marker, x: s.x, y: s.y, visible: s.visible && inside, occluded });
    }
    placeMarkers(points, viewport);
  }

  function schematicTransform(viewport) {
    if (schematic === null) schematic = buildSideSchematic(scene);
    const scale = Math.min(viewport.width / schematic.width, viewport.height / schematic.height);
    const ox = (viewport.width - schematic.width * scale) / 2;
    const oy = (viewport.height - schematic.height * scale) / 2;
    return { scale, map: (x, y) => ({ x: ox + x * scale, y: oy + y * scale }) };
  }

  function renderSchematic() {
    if (schematic === null) schematic = buildSideSchematic(scene);
    const marker = state.selection.markerId === null ? null : markerById(scene, state.selection.markerId);
    schematicBox.innerHTML = schematicToSvg(schematic, {
      activeZoneId: state.selection.zoneId,
      selectedPartId: marker === null ? null : marker.partId,
      desc: "Vista lateral esquemática sin escala del vehículo por zonas. Los marcadores de la zona activa se muestran como botones.",
    });
  }

  function updateOverlay2d(viewport) {
    const t = schematicTransform(viewport);
    const points = [];
    for (const node of markerNodes.values()) {
      const m = schematic.markers.find((sm) => sm.markerId === node.marker.id);
      if (m === undefined) continue;
      const p = t.map(m.x, m.y);
      points.push({ marker: node.marker, x: p.x, y: p.y, visible: true, occluded: false });
    }
    placeMarkers(points, viewport);
    for (const node of zoneNodes.values()) {
      const z = schematic.zones.find((sz) => sz.zoneId === node.zone.id);
      if (z === undefined) continue;
      const p = t.map(z.hotspotX, z.hotspotY);
      const halfWidth = Math.max(40, node.button.offsetWidth / 2);
      const y = node.zone.hotspot === "bottom" ? p.y + 6 : p.y - 34;
      node.button.style.left = Math.max(4, p.x - halfWidth) + "px";
      node.button.style.top = y + "px";
    }
  }

  // --- Dibujo ------------------------------------------------------------------------------

  function draw(now) {
    if (destroyed) return;
    const viewport = viewportSize();
    if (state.mode === "2d") {
      updateOverlay2d(viewport);
      state.lastFrameAt = null;
      return;
    }
    if (state.simulateSlow) {
      const until = performance.now() + 90;
      while (performance.now() < until) {
        // espera activa solo para la prueba de fallback (opción "Simular rendimiento bajo")
      }
    }
    // Animación ilustrativa de subida/bajada del elevador: interpolación suave y la cámara
    // acompaña al coche lo mismo que sube (con movimiento reducido nunca hay animación).
    if (state.liftAnim !== null) {
      const a = state.liftAnim;
      if (a.start === null) a.start = now;
      const t = Math.min(1, Math.max(0, (now - a.start) / a.duration));
      const eased = t * t * (3 - 2 * t);
      const next = a.from + (a.to - a.from) * eased;
      const delta = next - state.liftDisplay;
      if (Math.abs(delta) > 1e-9) {
        state.liftDisplay = next;
        shiftCamera(delta);
      }
      if (t >= 1) {
        state.liftDisplay = a.to;
        state.liftAnim = null;
      }
    }
    // Apertura/cierre animado del capó practicable (con movimiento reducido se salta el animado).
    if (state.hoodAnim !== null) {
      const t = Math.min(1, (now - state.hoodAnim.start) / state.hoodAnim.duration);
      const eased = t * t * (3 - 2 * t);
      state.hoodAngle = state.hoodAnim.from + (state.hoodAnim.to - state.hoodAnim.from) * eased;
      if (t >= 1) {
        state.hoodAngle = state.hoodAnim.to;
        state.hoodAnim = null;
      }
    }
    // Modo exhibición: giro lento y continuo de la cámara alrededor del coche. Se detiene al
    // interactuar (puntero, rueda o teclado) y nunca corre mientras hay una transición de cámara.
    if (state.showcase && state.mode === "3d" && anim === null && state.goal === null) {
      if (state.lastShowcaseAt === null) state.lastShowcaseAt = now;
      const dt = Math.min(0.05, Math.max(0, (now - state.lastShowcaseAt) / 1000));
      state.lastShowcaseAt = now;
      if (dt > 0) state.camera = { ...state.camera, yaw: state.camera.yaw + SHOWCASE_YAW_RATE * dt };
    } else {
      state.lastShowcaseAt = null;
    }
    const hoodPivot = state.external !== null && state.external.model && state.external.model.hood ? state.external.model.hood.pivot : [0, 0];
    renderer.setHoodState({ angle: state.hoodAngle, pivot: hoodPivot });
    // Gesto ilustrativo en curso: avanza con el reloj de los fotogramas (sin bloquear la UI) y
    // mueve herramientas/piezas con transformaciones por pieza (sin resubir geometría).
    if (state.gestureAnim !== null) {
      const g = state.gestureAnim;
      if (g.start === null) g.start = now;
      const t = Math.min(1, Math.max(0, (now - g.start) / g.duration));
      if (t >= 1) {
        state.gestureAnim = null;
        state.gestureUse = null;
        if (tallerActive()) syncEnvironment();
      } else {
        applyBayMotion(state.bayParts, state.gestureUse, t);
      }
    }
    const continuous = drag !== null || anim !== null || state.simulateSlow || state.goal !== null || state.hoodAnim !== null || state.gestureAnim !== null || state.liftAnim !== null || state.showcase === true;
    if (continuous && state.lastFrameAt !== null) {
      state.perfSamples = pushSample(state.perfSamples, Math.min(1000, now - state.lastFrameAt), perfConfig.windowSize);
    }
    state.lastFrameAt = continuous ? now : null;

    // El modelo fiel pesa ~1,15 M triángulos: se limita el DPR para no perder fluidez.
    const dpr = Math.min(isFaithful() ? 1.5 : 2, (typeof window !== "undefined" && window.devicePixelRatio) || 1);
    renderer.resize(viewport.width, viewport.height, dpr);
    const aspect = viewport.width / viewport.height;
    const cam = cameraFit(state.camera, aspect);
    const viewProj = cameraViewProj(cam, aspect);
    const pose = effectivePose();
    const offset = carOffset();
    const ghostIds = resolveGhostParts(scene, state.selection);
    const ghost = new Set(ghostIds);
    const marker = state.selection.markerId === null ? null : markerById(scene, state.selection.markerId);
    const faithful = state.model === "fiel" && state.external !== null;
    const items = [];
    if (!faithful) {
      for (const part of scene.parts) {
        if (!isPartVisible(part, pose)) continue;
        items.push({
          part,
          alpha: ghost.has(part.id) ? 0.16 : 1,
          tint: ACCENT,
          tintAmount: marker !== null && marker.partId === part.id ? 0.6 : 0,
          dim: part.zone === state.selection.zoneId ? 0 : 0.6,
        });
      }
    }
    const box = faithful ? null : zoneBounds(scene, state.selection.zoneId);
    const eye = cameraEye(cam);
    state.bayDrawn = bayVisibleNow(eye);
    const drawn = renderer.draw({
      viewProj,
      eye,
      offset,
      carOffset: offset,
      items,
      external: faithful,
      grid: !faithful && !tallerActive(),
      box: box === null ? null : aabbOffset(box, offset),
      studio: tallerActive() ? workshopStudio() : faithful ? studioFrame(eye) : null,
      env: tallerActive(),
      envParts: envPartsForDraw(eye),
      // Luz extra de taller en el vano siempre que el vano se dibuja (capó abierto o vista de bajos).
      bayLight: state.bayDrawn === true,
      // Ángulo por píxel del búfer de dibujo (rad/px) para el filtro LOD del detalle procedural.
      pixelAngle: (2 * Math.tan(cam.fovY / 2)) / Math.max(1, Math.round(viewport.height * dpr)),
    });
    if (drawn === false) {
      setMode("2d", "contexto");
      return;
    }
    if (faithful) updateHotspots(viewProj, viewport, eye);
    else updateOverlay3d(viewProj, viewport, offset, ghostIds);

    if (shouldDegrade(state.perfSamples, perfConfig)) {
      state.degraded = true;
      if (faithful) {
        // Degradación progresiva: con el modelo fiel se vuelve primero al modelo técnico,
        // que sigue siendo 3D; solo si vuelve a caer se pasa a 2D.
        stopShowcase();
        state.degradeReason = "rendimiento_modelo_fiel";
        state.perfSamples = [];
        state.model = "tecnico";
        state.hotspotId = null;
        rebuildOverlay();
        updateCanvasLabel();
        setStatus("Rendimiento por debajo del umbral con el modelo fiel: se vuelve al modelo técnico. " + describeTechnical(state.selection));
        notify();
        requestRender();
        return;
      }
      state.degradeReason = "rendimiento";
      setMode("2d", "rendimiento");
      return;
    }
    if (continuous) requestRender();
  }

  function frame(now) {
    pending = false;
    if (destroyed) return;
    if (anim !== null) {
      const t = Math.min(1, (now - anim.start) / anim.duration);
      const eased = t * t * (3 - 2 * t);
      state.camera = cameraLerp(anim.from, anim.to, eased);
      state.goal = null;
      if (t >= 1) anim = null;
    } else if (state.goal !== null) {
      state.camera = easeCamera(state.camera, state.goal, now);
      if (cameraClose(state.camera, state.goal)) {
        state.camera = state.goal;
        state.goal = null;
      }
    } else {
      state.lastEaseAt = null;
    }
    draw(now);
  }

  function requestRender() {
    if (pending || destroyed) return;
    pending = true;
    rafId = requestAnimationFrame(frame);
  }

  // Detiene el modo exhibición. Al detenerlo por interacción de la persona se olvidan los
  // límites del preset de juego: la órbita manual continúa desde el ángulo actual sin saltos.
  function stopShowcase() {
    if (!state.showcase) return;
    state.showcase = false;
    state.lastShowcaseAt = null;
    state.game = null;
  }

  function moveCamera(to, durationMs = 320) {
    if (destroyed) return;
    // Cualquier transición de cámara pedida por la interfaz (paso, preset, foco) detiene el
    // modo exhibición; quien quiera reactivarlo lo vuelve a pedir con setShowcase(true).
    state.showcase = false;
    state.lastShowcaseAt = null;
    state.goal = null;
    if (!animate || durationMs <= 0) {
      anim = null;
      state.camera = to;
      requestRender();
      return;
    }
    anim = { from: state.camera, to, start: performance.now(), duration: durationMs };
    requestRender();
  }

  // --- Selección y modo --------------------------------------------------------------------

  function applySelection(next, opts = {}) {
    if (destroyed) return;
    state.selection = next;
    if (opts.focus !== false) moveCamera(withLift(technicalCamera(next)));
    rebuildOverlay();
    if (state.mode === "2d") renderSchematic();
    setStatus(statusText());
    notify();
    requestRender();
  }

  function setMode(mode, reason = "usuario") {
    if (destroyed) return;
    const next = mode === "3d" && !renderer.ok ? "2d" : mode;
    if (next !== "3d") stopShowcase();
    if (next === "3d" && state.mode !== "3d") {
      state.perfSamples = [];
      state.degraded = false;
      state.degradeReason = null;
    }
    state.mode = next;
    state.modeReason = next === "3d" ? reason : reason === "inicial" ? "inicial" : reason;
    root.setAttribute("data-mode", next);
    canvas.hidden = next !== "3d";
    schematicBox.hidden = next !== "2d";
    rebuildOverlay();
    if (next === "2d") {
      renderSchematic();
      if (isFaithful()) {
        setStatus("Modo 2D esquemático del modelo técnico: el modelo fiel de terceros solo se dibuja en 3D. " + EXTERNAL_NOTICE);
      } else if (reason === "webgl") setStatus("WebGL no está disponible: se usa el modo 2D esquemático. " + describeTechnical(state.selection));
      else if (reason === "rendimiento") setStatus("Rendimiento por debajo del umbral: se usa el modo 2D esquemático. " + describeTechnical(state.selection));
      else if (reason === "contexto") setStatus("Se perdió el contexto WebGL: se usa el modo 2D esquemático. " + describeTechnical(state.selection));
      else setStatus("Modo 2D esquemático. " + describeTechnical(state.selection));
    } else {
      setStatus(statusText());
    }
    notify();
    requestRender();
  }

  function pickAt(sx, sy) {
    const viewport = viewportSize();
    const aspect = viewport.width / viewport.height;
    const ray = screenRay(cameraFit(state.camera, aspect), aspect, sx, sy, viewport);
    const pose = effectivePose();
    return pickPart(scene, ray, {
      offset: carOffset(),
      pose,
      skipPartIds: resolveGhostParts(scene, state.selection),
    });
  }

  // Picking de la escena con vano motor: piezas del vano, capó practicable (cerrado) y puntos de
  // apoyo. Compara distancias con el modelo fiel para no atravesar la carrocería. No decide nada
  // del procedimiento: solo dice QUÉ se ha pulsado y avisa a quien integra el visor (onPick).
  function pickFaithful(ray) {
    const glbHit = pickGlbMesh(state.external.model, ray);
    const glbT = glbHit === null ? Infinity : glbHit.t;
    let best = null;
    const consider = (hit, slack) => {
      if (hit === null || hit.t > glbT + slack) return;
      if (best === null || hit.t < best.t) best = hit;
    };
    const bayHit = state.bayParts.length > 0 ? pickBay(state.bayParts, ray) : null;
    if (bayHit !== null) consider({ kind: "part", partId: bayHit.partId, part: bayHit.part, label: bayHit.label, t: bayHit.t }, 0.03);
    // Puntos de apoyo: proximidad del rayo al punto de apoyo (botón del hotspot en la escena).
    const lift = carLift();
    for (const hotspot of state.hotspots) {
      if (hotspot.support !== true) continue;
      if (supportHiddenByBody(hotspot.position, ray.origin)) continue;
      const p = [hotspot.position[0], hotspot.position[1] + lift, hotspot.position[2]];
      const rel = [p[0] - ray.origin[0], p[1] - ray.origin[1], p[2] - ray.origin[2]];
      const t = dot3(rel, ray.dir);
      if (t <= 0.05) continue;
      const cx = ray.origin[0] + ray.dir[0] * t - p[0];
      const cy = ray.origin[1] + ray.dir[1] * t - p[1];
      const cz = ray.origin[2] + ray.dir[2] * t - p[2];
      if (Math.hypot(cx, cy, cz) > 0.13) continue;
      consider({ kind: "support", hotspotId: hotspot.id, label: hotspot.label, t }, 0.28);
    }
    // Capó practicable cerrado: caja de la región del capó.
    const hood = state.external.model.hood;
    if (hood !== undefined && hood !== null && !state.hoodOpen) {
      const r = hood.region;
      const box = { min: [r.x0, r.yMin, -r.halfWidth], max: [r.x1, hood.pivot[1] + 0.05, r.halfWidth] };
      const tHood = rayAabb(ray.origin, ray.dir, box);
      if (tHood !== null) consider({ kind: "hood", label: "Capó", t: tHood }, 0.06);
    }
    return { best, glbHit };
  }

  function onCanvasClick(sx, sy) {
    if (state.mode !== "3d") return;
    if (state.model === "fiel" && state.external !== null) {
      // Picking sobre el modelo de terceros: informa del nombre de la malla, que es el del fichero
      // de terceros y no corresponde a ninguna zona ni pieza del proyecto. Si la escena tiene vano
      // motor, capó practicable o puntos de apoyo, esas piezas tienen prioridad y se avisa con
      // onPick (la interfaz decide qué hacer; el visor no valida nada).
      const viewport = viewportSize();
      const aspect = viewport.width / viewport.height;
      const ray = screenRay(cameraFit(state.camera, aspect), aspect, sx, sy, viewport);
      const picked = pickFaithful(ray);
      if (picked.best !== null && typeof options.onPick === "function") {
        const info = { ...picked.best };
        delete info.t;
        options.onPick(info);
        return;
      }
      const hitExternal = picked.glbHit;
      if (hitExternal === null) {
        setStatus(EXTERNAL_NOTICE + " No hay ninguna malla bajo el cursor.");
      } else {
        const name = hitExternal.mesh.name ?? hitExternal.mesh.meshName ?? "sin nombre";
        const material = hitExternal.mesh.material.name ?? "sin material";
        setStatus(EXTERNAL_NOTICE + " Malla del fichero de terceros: «" + name + "» · material «" + material + "».");
      }
      return;
    }
    const hit = pickAt(sx, sy);
    if (hit === null) return;
    const marker = scene.markers.find((m) => m.partId === hit.part.id && m.zone === state.selection.zoneId) ?? null;
    if (marker !== null) {
      api.selectMarker(marker.id);
      return;
    }
    if (hit.part.zone !== state.selection.zoneId) {
      api.selectZone(hit.part.zone);
      return;
    }
    const zone = zoneById(scene, hit.part.zone);
    setStatus("Pieza: " + hit.part.label + (zone === null ? "" : " · " + zone.label) + " (forma esquemática). " + describeTechnical(state.selection));
  }

  // --- Entrada: puntero, rueda y teclado ---------------------------------------------------

  function onPointerDown(ev) {
    if (state.mode !== "3d") return;
    stopShowcase();
    canvas.focus({ preventScroll: true });
    try {
      canvas.setPointerCapture(ev.pointerId);
    } catch (err) {
      // sin captura: el arrastre sigue funcionando dentro del lienzo
    }
    drag = {
      id: ev.pointerId,
      x: ev.clientX,
      y: ev.clientY,
      moved: 0,
      pan: ev.shiftKey || ev.button === 1 || ev.button === 2,
    };
    anim = null;
  }

  function onPointerMove(ev) {
    if (drag === null || ev.pointerId !== drag.id) return;
    const dx = ev.clientX - drag.x;
    const dy = ev.clientY - drag.y;
    drag.x = ev.clientX;
    drag.y = ev.clientY;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    if (drag.moved < 4) return;
    drag.vx = dx;
    drag.vy = dy;
    if (drag.pan) {
      // En modo juego no se desplaza el objetivo (el encuadre del HUD es fijo): solo órbita y zoom.
      if (state.game === null) applyInput((cam) => cameraPan(cam, dx, dy, viewportSize().height, inputLimits()));
    } else applyInput((cam) => cameraOrbit(cam, -dx * 0.008, dy * 0.008, inputLimits()));
  }

  function onPointerUp(ev) {
    if (drag === null || ev.pointerId !== drag.id) return;
    const wasClick = drag.moved < 4 && ev.type === "pointerup" && ev.button === 0;
    const vx = drag.vx ?? 0;
    const vy = drag.vy ?? 0;
    drag = null;
    if (wasClick) {
      const rect = canvas.getBoundingClientRect();
      onCanvasClick(ev.clientX - rect.left, ev.clientY - rect.top);
    } else if (isFaithful() && (vx !== 0 || vy !== 0)) {
      // Inercia: la cámara sigue girando un poco y se frena sola con el suavizado.
      applyInput((cam) => cameraOrbit(cam, -vx * 0.008 * 4, vy * 0.008 * 4, inputLimits()));
    }
    requestRender();
  }

  function onWheel(ev) {
    if (state.mode !== "3d") return;
    stopShowcase();
    ev.preventDefault();
    const factor = Math.min(2, Math.max(0.5, Math.exp(ev.deltaY * 0.0012)));
    applyInput((cam) => cameraZoom(cam, factor, inputLimits()));
  }

  function onKeyDown(ev) {
    if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
    if (state.mode !== "3d") return;
    const step = 5 * DEG;
    let handled = true;
    switch (ev.key) {
      case "ArrowLeft":
        if (ev.shiftKey) {
          if (state.game === null) applyInput((cam) => cameraPan(cam, -24, 0, viewportSize().height, inputLimits()));
        } else applyInput((cam) => cameraOrbit(cam, -step, 0, inputLimits()));
        break;
      case "ArrowRight":
        if (ev.shiftKey) {
          if (state.game === null) applyInput((cam) => cameraPan(cam, 24, 0, viewportSize().height, inputLimits()));
        } else applyInput((cam) => cameraOrbit(cam, step, 0, inputLimits()));
        break;
      case "ArrowUp":
        if (ev.shiftKey) {
          if (state.game === null) applyInput((cam) => cameraPan(cam, 0, -24, viewportSize().height, inputLimits()));
        } else applyInput((cam) => cameraOrbit(cam, 0, step, inputLimits()));
        break;
      case "ArrowDown":
        if (ev.shiftKey) {
          if (state.game === null) applyInput((cam) => cameraPan(cam, 0, 24, viewportSize().height, inputLimits()));
        } else applyInput((cam) => cameraOrbit(cam, 0, -step, inputLimits()));
        break;
      case "+":
      case "=":
        applyInput((cam) => cameraZoom(cam, 0.9, inputLimits()));
        break;
      case "-":
      case "_":
        applyInput((cam) => cameraZoom(cam, 1.1, inputLimits()));
        break;
      case "Home":
      case "0":
        api.resetCamera();
        break;
      case "Escape":
        if (isFaithful()) api.clearHotspot();
        else api.clearMarker();
        break;
      default:
        if (ev.key >= "1" && ev.key <= "9") {
          const index = Number(ev.key) - 1;
          if (isFaithful()) {
            const preset = VIEW_PRESETS[index];
            if (preset === undefined) handled = false;
            else api.setViewPreset(preset.id);
          } else {
            const zone = scene.zones[index];
            if (zone === undefined) handled = false;
            else api.selectZone(zone.id);
          }
        } else {
          handled = false;
        }
    }
    if (handled) {
      stopShowcase();
      ev.preventDefault();
      requestRender();
    }
  }

  function onContextMenu(ev) {
    ev.preventDefault();
  }

  function onContextLost(ev) {
    ev.preventDefault();
    setMode("2d", "contexto");
  }

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("keydown", onKeyDown);
  canvas.addEventListener("contextmenu", onContextMenu);
  canvas.addEventListener("webglcontextlost", onContextLost);

  let resizeObserver = null;
  if (typeof ResizeObserver === "function") {
    resizeObserver = new ResizeObserver(() => requestRender());
    resizeObserver.observe(stage);
  } else if (typeof window !== "undefined") {
    window.addEventListener("resize", requestRender);
  }

  const api = {
    scene,
    root,
    canvas,
    selectZone(zoneId) {
      const next = selectZone(scene, state.selection, zoneId);
      if (next.zoneId !== state.selection.zoneId || next.viewId !== state.selection.viewId || next.markerId !== state.selection.markerId) {
        applySelection(next);
      }
    },
    selectView(viewId) {
      const next = selectView(scene, state.selection, viewId);
      if (next.viewId !== state.selection.viewId || next.markerId !== state.selection.markerId) applySelection(next);
    },
    selectMarker(markerId) {
      const next = selectMarker(scene, state.selection, markerId);
      if (next.markerId !== state.selection.markerId || next.zoneId !== state.selection.zoneId || next.viewId !== state.selection.viewId) {
        applySelection(next);
      }
    },
    clearMarker() {
      if (state.selection.markerId !== null) applySelection(clearMarker(state.selection));
    },
    focusSelection() {
      if (isFaithful()) {
        moveCamera(withLift(externalCamera()));
        return;
      }
      moveCamera(withLift(technicalCamera(state.selection)));
    },
    resetCamera() {
      // En modo fiel «Vista general» encuadra el modelo de terceros completo, no la escena técnica.
      state.game = null;
      moveCamera(withLift(isFaithful() ? externalCamera() : cameraForScene(scene)));
    },
    // Modelo externo (p. ej. un GLB de terceros con licencia registrada). null lo quita.
    // Devuelve { ok, reason }: si el renderizador no puede (sin WebGL o sin índices de 32 bits),
    // el visor se queda con el modelo técnico y no cambia de modelo.
    setExternalModel(model, meta = {}) {
      if (destroyed) return { ok: false, reason: "destruido" };
      stopShowcase();
      if (model === null || model === undefined) {
        renderer.setExternalModel(null);
        state.external = null;
        state.game = null;
        state.occluder = null;
        if (state.model === "fiel") state.model = "tecnico";
        rebuildOverlay();
        updateCanvasLabel();
        setStatus("Modelo técnico. " + statusText());
        notify();
        requestRender();
        return { ok: true, reason: null };
      }
      if (!renderer.ok) return { ok: false, reason: "webgl_no_disponible" };
      const result = renderer.setExternalModel(model);
      if (!result.ok) return result;
      state.external = { model, meta: meta ?? {} };
      state.model = "fiel";
      state.hotspotId = null;
      state.game = null;
      // Rejilla de oclusión de hotspots (solo presentación; se reconstruye al cargar el modelo).
      state.occluder = buildOccluder(model);
      // Capó practicable: al cargar un modelo nuevo se coloca en el ángulo que pida la interfaz.
      state.hoodAnim = null;
      state.hoodAngle = state.hoodOpen ? HOOD_OPEN_ANGLE : 0;
      state.perfSamples = [];
      state.degraded = false;
      state.degradeReason = null;
      rebuildOverlay();
      updateCanvasLabel();
      // El modelo fiel solo se dibuja en 3D: si se estaba en 2D, se vuelve a 3D al terminar la carga.
      if (state.mode !== "3d") setMode("3d", "modelo_fiel");
      // Vista general 3/4 propia: no se hereda la cámara de la zona técnica.
      moveCamera(withLift(externalCamera()), 0);
      setStatus(statusText());
      notify();
      requestRender();
      return { ok: true, reason: null };
    },
    setModel(which) {
      if (destroyed) return { ok: false, reason: "destruido" };
      stopShowcase();
      const next = which === "fiel" ? "fiel" : "tecnico";
      if (next === "fiel" && state.external === null) return { ok: false, reason: "sin_modelo_fiel" };
      if (next === state.model) {
        // GT-155/P3-05: «Volver al modelo fiel» con el modelo ya en «fiel» pero en modo 2D debe
        // salir del 2D igual que la rama de cambio de modelo; en 3D sigue siendo un no-op.
        if (next === "fiel" && state.mode !== "3d") {
          setMode("3d", "modelo_fiel");
          moveCamera(withLift(externalCamera()), 0);
          setStatus(statusText());
          notify();
          requestRender();
        }
        return { ok: true, reason: null };
      }
      state.model = next;
      state.hotspotId = null;
      state.game = null;
      state.perfSamples = [];
      rebuildOverlay();
      updateCanvasLabel();
      if (next === "fiel") {
        if (state.mode !== "3d") setMode("3d", "modelo_fiel");
        moveCamera(withLift(externalCamera()), 0);
        setStatus(statusText());
      } else {
        setStatus("Modelo técnico. " + statusText());
      }
      notify();
      requestRender();
      return { ok: true, reason: null };
    },
    // --- Hotspots del modelo fiel (posiciones aproximadas; no deciden nada) ---------------
    selectHotspot(id) {
      if (destroyed) return;
      const hotspot = state.hotspots.find((h) => h.id === id) ?? null;
      if (hotspot === null) return;
      state.hotspotId = hotspot.id;
      state.game = null;
      const cam = state.goal ?? state.camera;
      moveCamera(withLift({ ...cam, target: hotspot.position.slice(), distance: Math.min(cam.distance, hotspot.focusDistance ?? 2.2) }), 520);
      setStatus(statusText());
      notifyHotspot();
      requestRender();
    },
    clearHotspot() {
      if (destroyed || state.hotspotId === null) return;
      state.hotspotId = null;
      notifyHotspot();
      requestRender();
    },
    // Estado de sesión ya decidido fuera (paso activo, completado, bloqueado). Solo se pinta.
    setHotspotStates(states) {
      if (destroyed) return;
      const map = states !== null && typeof states === "object" ? states : {};
      const next = {};
      for (const id of Object.keys(map)) if (HOTSPOT_STATES.includes(map[id])) next[id] = map[id];
      // Sin cambios reales no se reconstruye el overlay (no se pierde el foco del teclado en un
      // hotspot mientras se repinta la interfaz por otro motivo).
      const prev = state.hotspotStates;
      const prevKeys = Object.keys(prev);
      const nextKeys = Object.keys(next);
      if (prevKeys.length === nextKeys.length && nextKeys.every((id) => prev[id] === next[id])) {
        requestRender();
        return;
      }
      state.hotspotStates = next;
      rebuildOverlay();
      notifyHotspot();
      requestRender();
    },
    getHotspots() {
      return state.hotspots.map((h) => ({ ...h, state: state.hotspotStates[h.id] ?? "idle" }));
    },
    // Modo de hotspots del juego (compacto) o normal (clásico/demo). No cambia los estados ni
    // las reglas de nadie: solo cómo se pulsan y cuándo se muestra la etiqueta.
    setCompactHotspots(enabled) {
      if (destroyed) return { ok: false, reason: "destruido" };
      const next = enabled === true;
      if (next === compactHotspots) return { ok: true, reason: null };
      compactHotspots = next;
      if (next) state.hotspotId = null; // en modo juego no hay selección persistente
      rebuildOverlay();
      requestRender();
      return { ok: true, reason: null };
    },
    isCompactHotspots() {
      return compactHotspots;
    },
    // Hotspots visibles ahora mismo (lista de ids) o null para mostrar todos. Solo presentación:
    // quien integra el visor decide qué marcadores estorban en cada paso.
    setHotspotFilter(ids) {
      if (destroyed) return { ok: false, reason: "destruido" };
      let next;
      if (ids === null || ids === undefined) next = null;
      else if (Array.isArray(ids)) next = ids.filter((id) => typeof id === "string");
      else return { ok: false, reason: "filtro_invalido" };
      const prev = state.hotspotFilter;
      const same = (next === null && prev === null) || (next !== null && prev !== null && next.length === prev.length && next.every((id, i) => prev[i] === id));
      if (same) return { ok: true, reason: null };
      state.hotspotFilter = next;
      rebuildOverlay();
      requestRender();
      return { ok: true, reason: null };
    },
    getHotspotFilter() {
      return state.hotspotFilter === null ? null : state.hotspotFilter.slice();
    },
    // Margen del encuadre por defecto del modelo fiel. Solo cambia la cámara: no afecta a los
    // límites, a los presets con distancia propia ni a los hotspots. Un valor no numérico o fuera de
    // [1, 2] vuelve al margen por defecto del visor.
    setViewMargin(margin) {
      if (destroyed) return { ok: false, reason: "destruido" };
      viewMargin = clampViewMargin(margin);
      if (isFaithful()) moveCamera(withLift(externalCamera()), 0);
      return { ok: true, reason: null };
    },
    // --- Escena de taller (GT-130/131/132) ---------------------------------------------
    // Modo de escena: «taller» (nave, elevador, gato, soportes, calzos y carro) o «estudio»
    // (el de siempre). No cambia el modelo, ni los presets, ni el fallback 2D.
    setSceneMode(mode) {
      if (destroyed) return { ok: false, reason: "destruido" };
      stopShowcase();
      const next = mode === "taller" ? "taller" : mode === "estudio" ? "estudio" : null;
      if (next === null) return { ok: false, reason: "modo_desconocido" };
      if (next === state.sceneMode) return { ok: true, reason: null };
      state.sceneMode = next;
      root.setAttribute("data-scene", next);
      state.liftAnim = null;
      state.liftDisplay = tallerActive() ? state.workshop.liftY : 0;
      syncEnvironment();
      updateCanvasLabel();
      setStatus(statusText());
      notifyScene();
      requestRender();
      return { ok: true, reason: null };
    },
    getSceneMode() {
      return state.sceneMode;
    },
    // Estado de la escena de taller, ya decidido fuera: { supported, activeToolId, tools }.
    // supported === true → el coche se muestra elevado sobre los soportes; false → en el suelo;
    // cualquier otro valor (o sin estado) → escena estática y segura: coche en el suelo, elevador
    // bajado y soportes apartados. El visor no valida nada: solo pinta lo que recibe.
    setWorkshopState(input) {
      if (destroyed) return { ok: false, reason: "destruido" };
      const src = input !== null && typeof input === "object" ? input : {};
      const nextInput = {
        supported: src.supported,
        activeToolId: src.activeToolId,
        tools: Array.isArray(src.tools) ? src.tools.slice() : [],
      };
      const key = JSON.stringify(nextInput);
      // Mismo estado que el último recibido: no se reconstruye el entorno ni se reinicia nada.
      if (key === state.workshopInputKey) return { ok: true, reason: null };
      state.workshopInput = nextInput;
      state.workshopInputKey = key;
      state.workshop = resolveWorkshopState(state.workshopInput);
      if (tallerActive()) {
        syncEnvironment();
        const target = state.workshop.liftY;
        if (animate && target !== state.liftDisplay) {
          // Subida/bajada ilustrativa: carros, brazos, apoyos y vano siguen al coche.
          state.liftAnim = { from: state.liftDisplay, to: target, start: null, duration: LIFT_ANIM_MS };
        } else {
          state.liftAnim = null;
          const delta = target - state.liftDisplay;
          state.liftDisplay = target;
          shiftCamera(delta);
        }
      }
      setStatus(statusText());
      notifyScene();
      requestRender();
      return { ok: true, reason: null };
    },
    getWorkshopState() {
      const env = state.environment;
      return {
        sceneMode: state.sceneMode,
        known: state.workshop.known,
        supported: state.workshop.supported,
        raised: state.workshop.raised,
        liftY: state.workshop.liftY,
        activeToolId: state.workshop.activeToolId,
        tools: state.workshop.tools.map((tool) => ({ id: tool.id, label: tool.label, kind: tool.kind })),
        drawnToolIds: env === null ? [] : env.drawnToolIds.slice(),
        skippedToolIds: env === null ? [] : env.skippedToolIds.slice(),
        parts: env === null ? 0 : env.parts.length,
        liftDisplay: state.liftDisplay,
        liftAnimating: state.liftAnim !== null,
        showcase: state.showcase,
      };
    },
    // --- Vano motor, capó practicable y piezas (GT86) ------------------------------------
    // Estado visual del vano ya decidido fuera (piezas extraídas, junta nueva, filtro nuevo…).
    // El visor solo construye la geometría y la pinta; no interpreta el procedimiento. null lo quita.
    setBayState(input) {
      if (destroyed) return { ok: false, reason: "destruido" };
      const next = input !== null && typeof input === "object" ? { ...input } : null;
      const key = next === null ? null : JSON.stringify(next);
      if (key === state.bayInputKey) return { ok: true, reason: null };
      const prev = state.bayInput;
      const prevUse = prev !== null && prev !== undefined && prev.use !== null && typeof prev.use === "object" ? prev.use : null;
      state.bayInput = next;
      state.bayInputKey = key;
      const nextUse = next !== null && next.use !== null && typeof next.use === "object" ? next.use : null;
      const prevPart = prev !== null && prev !== undefined ? prev.activePart ?? null : null;
      const nextPart = next !== null ? next.activePart ?? null : null;
      const sameUseSeq = nextUse !== null && prevUse !== null && nextUse.seq === prevUse.seq;
      if (nextUse === null) {
        state.gestureAnim = null;
        state.gestureUse = null;
      } else if (sameUseSeq && prevPart !== nextPart) {
        // Resto de un paso anterior: el gesto viejo no debe seguir sobre otra pieza al cambiar de
        // paso. Se cancela en vez de reproducirse sobre la pieza nueva (solo presentación).
        state.gestureAnim = null;
        state.gestureUse = null;
      } else if (prevUse === null || nextUse.seq !== prevUse.seq) {
        // Secuencia nueva de uso: gesto ilustrativo breve. Con movimiento reducido no se anima
        // (solo cambia el estado, que ya viene decidido por el núcleo). Un gesto de una pieza que
        // no es la activa del paso no se reproduce (resto de otro paso).
        if (animate && nextPart !== null && nextUse.part === nextPart) {
          state.gestureUse = { ...nextUse };
          state.gestureAnim = { start: null, duration: BAY_GESTURE_MS };
        } else {
          state.gestureAnim = null;
          state.gestureUse = null;
        }
      }
      if (tallerActive()) syncEnvironment();
      setStatus(statusText());
      requestRender();
      return { ok: true, reason: null };
    },
    // Abre o cierra el capó practicable. Solo presentación: el ángulo no depende del estado de la
    // sesión; la interfaz decide cuándo abrirlo (botón, clic en el capó o paso activo).
    // Modo exhibición (celebración sobria al completar): giro lento de cámara alrededor del
    // coche. Solo presentación: con movimiento reducido no se activa, en 2D no se activa, se
    // detiene al interactuar (puntero, rueda o teclado) y la degradación automática lo cancela.
    setShowcase(enabled) {
      if (destroyed) return { ok: false, reason: "destruido" };
      const want = enabled === true;
      if (!want) {
        stopShowcase();
        requestRender();
        return { ok: true, reason: null, enabled: false };
      }
      if (!animate) return { ok: true, reason: "reduced_motion", enabled: false };
      if (state.mode !== "3d") return { ok: true, reason: "modo_2d", enabled: false };
      if (state.showcase) return { ok: true, reason: null, enabled: true };
      state.showcase = true;
      state.lastShowcaseAt = null;
      requestRender();
      return { ok: true, reason: null, enabled: true };
    },
    setHoodOpen(open) {
      if (destroyed) return { ok: false, reason: "destruido" };
      const next = open === true;
      if (next === state.hoodOpen) return { ok: true, reason: null };
      state.hoodOpen = next;
      const target = next ? HOOD_OPEN_ANGLE : 0;
      if (animate) state.hoodAnim = { from: state.hoodAngle, to: target, start: performance.now(), duration: 420 };
      else {
        state.hoodAngle = target;
        state.hoodAnim = null;
      }
      requestRender();
      return { ok: true, reason: null };
    },
    getBayState() {
      return {
        enabled: state.bayInput !== null,
        drawn: state.bayDrawn === true,
        hoodOpen: state.hoodOpen,
        hoodAngle: state.hoodAngle,
        hoodAnimating: state.hoodAnim !== null,
        hoodAvailable: state.external !== null && state.external.model && state.external.model.hood !== undefined,
        parts: state.bayParts.length,
        pickable: state.bayParts.filter((p) => p.pickId !== null).map((p) => p.pickId),
        activePart: state.bay === null ? null : state.bay.activePart,
        tool: state.bay === null ? null : state.bay.tool,
        handToolIds: state.bayParts.filter((p) => p.id.startsWith("bay_herramienta_")).map((p) => p.id),
        gesture: state.gestureAnim !== null && state.gestureUse !== null ? state.gestureUse.gesture : null,
        gestureTool: state.gestureAnim !== null && state.gestureUse !== null ? state.gestureUse.toolKind : null,
        animating: state.gestureAnim !== null,
        reducedMotion: !animate,
      };
    },
    // Enfoque de cámara pedido por la interfaz para el paso activo (solo modelo fiel). Acepta un
    // preset por id o una cámara { target, yaw, pitch, distance } en grados y metros de presentación.
    focusView(spec) {
      if (destroyed) return { ok: false, reason: "destruido" };
      if (!isFaithful()) return { ok: false, reason: "solo_modelo_fiel" };
      const src = spec !== null && typeof spec === "object" ? spec : {};
      // Presets del modelo fiel (vistas de estudio) y presets de juego (con su encuadre de HUD).
      // Los de juego se calculan con gamePresetCamera para aplicar su desplazamiento de encuadre.
      const viewPreset = typeof src.preset === "string" ? presetById(src.preset) : null;
      if (viewPreset !== null) {
        state.game = null;
        moveCamera(withLift(presetCamera(viewPreset, state.external.model.bounds, { margin: viewMargin })), 520);
        return { ok: true, reason: null };
      }
      const gamePreset = typeof src.preset === "string" ? gamePresetById(src.preset) : null;
      if (gamePreset !== null) {
        // Preset de juego: se fijan los límites de órbita/zoom a partir de su distancia base.
        const base = withLift(gamePresetCamera(gamePreset, state.external.model.bounds, { margin: viewMargin }));
        state.game = { preset: gamePreset.id, limits: gameCameraLimitsFor(gamePreset, base) };
        moveCamera(base, 520);
        return { ok: true, reason: null };
      }
      state.game = null;
      const base = externalCamera();
      const cam = {
        ...base,
        yaw: typeof src.yaw === "number" && Number.isFinite(src.yaw) ? src.yaw * DEG : base.yaw,
        pitch: typeof src.pitch === "number" && Number.isFinite(src.pitch) ? src.pitch * DEG : base.pitch,
        distance: typeof src.distance === "number" && Number.isFinite(src.distance) ? src.distance : base.distance,
        target: Array.isArray(src.target) && src.target.length === 3 ? [Number(src.target[0]) || 0, Number(src.target[1]) || 0, Number(src.target[2]) || 0] : base.target.slice(),
      };
      moveCamera(withLift(cam), 520);
      return { ok: true, reason: null };
    },
    // Posición ilustrativa de una pieza del vano (coordenadas del coche, sin la elevación) para
    // que la interfaz pueda enfocar la cámara. Son las posiciones aproximadas del visor.
    getBayPartPosition(id) {
      const p = BAY_PART_POSITIONS[id];
      return Array.isArray(p) ? p.slice() : null;
    },
    // Presets de cámara del modelo fiel, con transición suave.
    setViewPreset(id) {
      if (destroyed) return { ok: false, reason: "destruido" };
      const preset = presetById(id);
      if (preset === null) return { ok: false, reason: "sin_preset" };
      if (state.external === null) return { ok: false, reason: "sin_modelo_fiel" };
      state.game = null;
      moveCamera(withLift(presetCamera(preset, state.external.model.bounds, { margin: viewMargin })), 650);
      return { ok: true, reason: null };
    },
    getViewPresets() {
      return VIEW_PRESETS.map((p) => ({ id: p.id, label: p.label }));
    },
    setPaint(paintId) {
      if (destroyed) return { ok: false, reason: "destruido" };
      renderer.setPaint(paintId);
      requestRender();
      return { ok: true, reason: null };
    },
    setMode(mode) {
      setMode(mode === "3d" ? "3d" : "2d", "usuario");
    },
    setSimulateSlow(enabled) {
      if (destroyed) return;
      state.simulateSlow = enabled === true;
      state.perfSamples = [];
      requestRender();
    },
    getState() {
      return {
        model: state.model,
        external: state.external === null ? null : { meta: state.external.meta, meshes: state.external.model.meshes.length, triangles: state.external.model.triangleCount },
        mode: state.mode,
        modeReason: state.modeReason,
        sceneMode: state.sceneMode,
        workshop: {
          known: state.workshop.known,
          raised: state.workshop.raised,
          liftY: state.workshop.liftY,
          activeToolId: state.workshop.activeToolId,
          environmentParts: state.environment === null ? 0 : state.environment.parts.length,
        },
        bay: {
          enabled: state.bayInput !== null,
          parts: state.bayParts.length,
          hoodOpen: state.hoodOpen,
          hoodAngle: state.hoodAngle,
          hoodAvailable: state.external !== null && state.external.model && state.external.model.hood !== undefined,
        },
        hotspotId: state.hotspotId,
        paint: typeof renderer.paint === "function" ? renderer.paint() : null,
        webgl: state.webgl,
        webglReason: state.webglReason,
        selection: { ...state.selection },
        camera: { ...state.camera, target: state.camera.target.slice() },
        perf: {
          samples: state.perfSamples.length,
          averageMs: averageMs(state.perfSamples),
          thresholdMs: perfConfig.thresholdMs,
          degraded: state.degraded,
          degradeReason: state.degradeReason,
        },
        simulateSlow: state.simulateSlow,
        showcase: state.showcase,
      };
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("keydown", onKeyDown);
      canvas.removeEventListener("contextmenu", onContextMenu);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      if (resizeObserver !== null) resizeObserver.disconnect();
      else if (typeof window !== "undefined") window.removeEventListener("resize", requestRender);
      if (typeof renderer.dispose === "function") renderer.dispose();
      root.remove();
    },
  };

  root.setAttribute("data-scene", state.sceneMode);
  setMode(state.mode, state.modeReason);
  return api;
}
