// apps/desktop/public/app.js
// Interfaz de GarageTwin (capa de presentación, sin dependencias).
// Regla (AGENTS.md; docs/03 §1 y §6): esta UI NO contiene reglas de dominio. No valida acciones,
// no resuelve specs, no aplica efectos ni decide seguridad: pide el estado y las acciones a la
// API JSON local (apps/desktop/src/api.ts), que invoca @garage-twin/sim-core en el servidor,
// y pinta lo que recibe. El visor 3D del modelo fiel, el modelo técnico y el esquema 2D del
// visor son proyecciones: no deciden nada y no contienen datos técnicos (los valores salen del
// bundle de la sesión). La aplicación abre directamente en el modo juego (#juego): una única
// vista sobre el visor 3D, cuyo menú ☰ reúne las acciones de sesión y los respaldos del visor.

const STORAGE_KEY = "garagetwin.sesion.v1";
const NONE = "(ninguno)";

const STATUS_META = {
  locked: { label: "Bloqueado", icon: "lock" },
  available: { label: "Disponible", icon: "available" },
  active: { label: "Activo", icon: "play" },
  done: { label: "Hecho", icon: "check" },
  skipped: { label: "Omitido", icon: "skip" },
  failed: { label: "Fallido", icon: "cross" },
};

const TOOL_ICONS = {
  containment: "tray",
  safety_stands: "stands",
  special_service_tool: "filter-wrench",
  torque_tool: "torque-wrench",
  hand_tool: "wrench",
};

const app = {
  packs: [],
  packId: null,
  procedureId: null,
  catalog: null,
  // "sesion": hay sesión abierta y la UI puede enviar acciones. "consulta": la API rechazó abrir
  // sesión (procedimiento no ejecutable) y la UI solo muestra el pack en lectura.
  mode: "sesion",
  sessionRejection: null,
  draft: null,
  viewer3d: null,
  sessionId: null,
  state: null,
  progress: null,
  feedback: null,
  actions: [],
  cautions: [],
  replay: null,
  reportPreview: null,
  focusTargets: new Map(),
  // Modo juego (GT86): estado solo de presentación. No contiene reglas de dominio: la validez de
  // cada acción la sigue decidiendo sim-core a través de la API.
  juego: {
    hoodManual: null, // null = automático según el paso activo; true/false = elección de la persona
    selectedToolId: null, // herramienta elegida en el cinturón
    verify: {}, // condiciones marcadas en el panel de comprobación (solo confirmación de la persona)
    menuOpen: false,
    infoOpen: false,
    helpOpen: false,
    stepKey: null,
    focusKey: null,
    // Cámara de juego: preset actual, encargo pendiente (se aplica una vez y no pelea con la
    // órbita manual) y claves para detectar cambio de paso o de herramienta.
    cameraPreset: "general",
    cameraWant: { preset: "general", seq: 0 },
    cameraSent: -1,
    cameraStepKey: null,
    cameraToolId: null,
    cameraOpen: false,
    hint: null, // { kind: "ok" | "warn" | "error" | "info", text }
    lastFeedback: null,
    // Gesto ilustrativo de la última acción aceptada (GT-138): { part, gesture, toolKind, seq }.
    // Solo presentación; el visor lo reproduce una vez por secuencia. No contiene valores técnicos.
    use: null,
    useSeq: 0,
    useKey: null, // paso al que pertenece el gesto de `use` (para no arrastrarlo a otro paso)
    // Contador local de presentación de ayuda («?» y «Ver fuente»): no se persiste entre sesiones.
    helpViews: 0,
    // Paso al que pertenece la pista actual (se limpia al cambiar de paso) y modo exhibición.
    hintKey: null,
    showcaseSent: false,
    // Foco de la ayuda (P3-01): al abrirla el foco entra en el diálogo y al cerrarla vuelve al
    // control que la abrió (helpReturn). focusHelp fuerza el foco en el diálogo tras el render.
    focusHelp: false,
    helpReturn: null,
    returnFocus: null,
  },
};

function h(tag, attrs, ...kids) {
  const node = document.createElement(tag);
  if (attrs) {
    for (const key of Object.keys(attrs)) {
      const value = attrs[key];
      if (value === null || value === undefined || value === false) continue;
      if (key === "class") node.className = String(value);
      else if (key === "text") node.textContent = String(value);
      else if (key.indexOf("on") === 0 && typeof value === "function") {
        node.addEventListener(key.slice(2).toLowerCase(), value);
      } else node.setAttribute(key, value === true ? "" : String(value));
    }
  }
  for (const kid of kids.flat()) {
    if (kid === null || kid === undefined || kid === false) continue;
    node.appendChild(typeof kid === "string" || typeof kid === "number" ? document.createTextNode(String(kid)) : kid);
  }
  return node;
}

function clear(node) {
  node.replaceChildren();
}

function byId(id) {
  return document.getElementById(id);
}

function setDisabled(id, value) {
  const el = byId(id);
  if (el !== null) el.disabled = value;
}

// Icono SVG propio (public/icons) aplicado como máscara CSS: hereda el color del texto.
function icon(name) {
  return h("span", { class: "icon icon-" + name, "aria-hidden": "true" });
}

// ---------------------------------------------------------------- foco de teclado
// render() reconstruye las listas con replaceChildren(); para no perder el foco de teclado
// se guarda el "foco lógico" del elemento activo antes de reconstruir (clave data-focus-key o
// id) y se restaura sobre el elemento equivalente creado en el nuevo render. Si no hay
// equivalente (sesión completada o abortada, control que deja de existir), el foco pasa a un
// destino estable del HUD: el botón del capó o el título del paso.

function registerFocusTarget(key, element) {
  app.focusTargets.set(key, element);
  return element;
}

function captureFocus() {
  const active = document.activeElement;
  if (!active || typeof active.getAttribute !== "function") return null;
  const key = active.getAttribute("data-focus-key");
  if (typeof key === "string" && key !== "") return { key: key };
  if (typeof active.id === "string" && active.id !== "") return { id: active.id };
  return null;
}

function restoreFocus(saved) {
  if (saved === null) return;
  let target = null;
  if (saved.key !== undefined) target = app.focusTargets.get(saved.key) ?? null;
  else if (saved.id !== undefined) target = byId(saved.id);
  if (target === null || target === undefined) {
    target = byId("juego-btn-capo") ?? byId("juego-titulo") ?? byId("juego-btn-menu");
  }
  if (target !== null && target !== undefined && typeof target.focus === "function") target.focus();
}

async function api(path, options) {
  const res = await fetch(path, options);
  const contentType = res.headers.get("content-type") || "";
  if (contentType.indexOf("application/json") !== -1) {
    const json = await res.json();
    return { status: res.status, ok: res.ok, json, text: null };
  }
  const text = await res.text();
  return { status: res.status, ok: res.ok, json: null, text };
}

function loadSaved() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    return parsed;
  } catch (err) {
    return null;
  }
}

function saveSession() {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ pack_id: app.packId, procedure_id: app.procedureId, mode: "learn", actions: app.actions }),
    );
  } catch (err) {
    // Sin almacenamiento local disponible: la sesión sigue siendo usable, pero no se reanuda.
  }
}

function clearSaved() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch (err) {
    // sin almacenamiento
  }
}

function statusLabel(status) {
  const meta = STATUS_META[status];
  return meta ? meta.label : String(status);
}

function sessionStatusLabel(status) {
  const map = { ready: "Lista para iniciar", in_progress: "En curso", blocked: "Bloqueada", completed: "Completada", aborted: "Abortada" };
  return map[status] || String(status);
}

function toolIcon(tool) {
  if (tool === null || tool === undefined) return "wrench";
  return TOOL_ICONS[tool.type] || "wrench";
}

function toolById(id) {
  const tools = app.state && app.state.plan && Array.isArray(app.state.plan.tools) ? app.state.plan.tools : [];
  for (const tool of tools) if (tool.id === id) return tool;
  return null;
}

function specById(id) {
  const specs = app.state && app.state.plan && Array.isArray(app.state.plan.specs) ? app.state.plan.specs : [];
  for (const spec of specs) if (spec.id === id) return spec;
  return null;
}

function sourceById(id) {
  const sources = app.catalog && Array.isArray(app.catalog.sources) ? app.catalog.sources : [];
  for (const src of sources) if (src.id === id) return src;
  return null;
}

function parseSpecRef(value) {
  if (typeof value !== "string") return null;
  const m = /^@spec\(([^()]+)\)$/.exec(value);
  return m === null ? null : m[1];
}

function specBadge(spec) {
  const status = spec.status || "desconocido";
  const ok = status === "verified";
  return h("span", { class: "chip chip-spec chip-spec-" + status }, icon(ok ? "check" : "alert"), h("span", { text: status }));
}

// ---------------------------------------------------------------- aproximaciones (ADR-0014)
// Esta capa no decide nada sobre una aproximación: pinta lo que el plan de la sesión proyecta
// (parts/consumables con approximate y caution) y, si viene, el bloque approximation de la spec.
// El aviso es visible y no descartable: no hay ningún control para ocultarlo. El chip lleva
// icono y texto («Aprox.»), de modo que el estado no depende solo del color.

const APPROX_CHIP_LABEL = "Aprox.";
const APPROX_CHIP_TITLE = "Aproximación no verificada: usable en simulación con aviso; no usar en el taller real";
const APPROX_WORKSHOP_WARNING = "No usar en el taller real: confirma con el catálogo oficial antes de comprar o instalar.";
const APPROX_REFERENCE_NOTE = "Referencia orientativa: no es una instrucción de compra ni de instalación.";
const APPROX_MISSING_CAUTION = "El pack no declara cautela para esta aproximación.";

function approximationOf(spec) {
  const block = spec && typeof spec === "object" ? spec.approximation : null;
  return block && typeof block === "object" && !Array.isArray(block) ? block : null;
}

function approxChip() {
  return h("span", { class: "chip chip-approx", "data-approx-chip": "true", title: APPROX_CHIP_TITLE },
    icon("alert"),
    h("span", { class: "visually-hidden", text: "Aproximación no verificada: " }),
    h("span", { text: APPROX_CHIP_LABEL }),
  );
}

function approxCautionBlock(cautionText, originText) {
  return h("div", { class: "caution caution-approx", role: "note", "data-approx-caution": "true" },
    h("p", { class: "caution-title" }, icon("alert"), h("span", { text: "Aprox. · aproximación de identificación no verificada" })),
    h("p", { text: "Cautela: " + cautionText }),
    h("p", { class: "approx-warning", text: APPROX_WORKSHOP_WARNING }),
    originText === null || originText === undefined ? null : h("p", { class: "hint", text: originText }),
  );
}

// Piezas y consumibles del plan de la sesión (proyección del núcleo), en el orden del plan.
function planCatalogItems() {
  const plan = app.state && app.state.plan ? app.state.plan : null;
  const parts = plan && Array.isArray(plan.parts) ? plan.parts : [];
  const consumables = plan && Array.isArray(plan.consumables) ? plan.consumables : [];
  return parts.map((item) => ({ kind: "pieza", item: item })).concat(consumables.map((item) => ({ kind: "consumible", item: item })));
}

function approximateItems() {
  return planCatalogItems().filter((entry) => entry.item !== null && entry.item !== undefined && entry.item.approximate === true);
}

// Respaldo para «Información y avisos» sin sesión (modo consulta, GT-158/P3-04): el catálogo no
// trae la proyección del plan, así que se proyectan aquí SOLO para presentación las piezas y
// consumibles cuyas specs referenciadas son aproximaciones (mismo criterio que la proyección de
// sim-core), más las specs aproximadas del catálogo que no cuelguen de ninguna pieza. No decide
// nada: pinta lo que el catálogo declara.
function catalogApproxItems() {
  const cat = app.catalog;
  if (cat === null) return [];
  const specs = Array.isArray(cat.specs) ? cat.specs : [];
  const findSpec = (id) => {
    for (const spec of specs) if (spec !== null && typeof spec === "object" && spec.id === id) return spec;
    return null;
  };
  const projectSpec = (spec, block) => ({
    spec_id: spec.id,
    label: typeof spec.label === "string" ? spec.label : null,
    value: spec.value === undefined ? null : spec.value,
    unit: typeof spec.unit === "string" ? spec.unit : null,
    status: typeof spec.status === "string" ? spec.status : null,
    approximate: true,
    caution: block !== null && typeof block.caution === "string" ? block.caution : null,
  });
  const seen = new Set();
  const project = (kind, list) => {
    const out = [];
    for (const raw of Array.isArray(list) ? list : []) {
      if (raw === null || typeof raw !== "object" || typeof raw.id !== "string") continue;
      const refs = Array.isArray(raw.spec_refs) ? raw.spec_refs : [];
      const approxSpecs = [];
      for (const ref of refs) {
        const spec = findSpec(ref);
        const block = spec !== null ? approximationOf(spec) : null;
        if (block === null) continue;
        seen.add(spec.id);
        approxSpecs.push(projectSpec(spec, block));
      }
      if (approxSpecs.length === 0) continue;
      out.push({ kind: kind, item: { id: raw.id, name: typeof raw.name === "string" ? raw.name : raw.id, specs: approxSpecs, approximate: true } });
    }
    return out;
  };
  const items = project("pieza", cat.parts).concat(project("consumible", cat.consumables));
  for (const spec of specs) {
    if (spec === null || typeof spec !== "object" || typeof spec.id !== "string" || seen.has(spec.id)) continue;
    const block = approximationOf(spec);
    if (block === null) continue;
    seen.add(spec.id);
    items.push({ kind: "especificación", item: { id: spec.id, name: typeof spec.label === "string" && spec.label !== "" ? spec.label : spec.id, specs: [projectSpec(spec, block)], approximate: true } });
  }
  return items;
}

function approxOriginText(block) {
  if (block === null) return null;
  const declaredOn = typeof block.declared_on === "string" && block.declared_on !== "" ? block.declared_on : "fecha no declarada";
  const declaredBy = typeof block.declared_by === "string" && block.declared_by !== "" ? " · por: " + block.declared_by : "";
  const basis = typeof block.basis === "string" && block.basis !== "" ? " · base: " + block.basis : "";
  return "Declarada el " + declaredOn + declaredBy + basis;
}

function approxSpecNode(spec) {
  const block = approximationOf(spec);
  const label = spec.label === null || spec.label === undefined || spec.label === "" ? String(spec.spec_id) : String(spec.label);
  const value = spec.value === null || spec.value === undefined
    ? "sin valor declarado"
    : String(spec.value) + (spec.unit ? " " + String(spec.unit) : "");
  const declaredCaution = block !== null && typeof block.caution === "string" && block.caution.trim() !== "" ? block.caution : null;
  const caution = typeof spec.caution === "string" && spec.caution.trim() !== "" ? spec.caution : (declaredCaution === null ? APPROX_MISSING_CAUTION : declaredCaution);
  return h("li", { class: "approx-spec", "data-approx-spec": String(spec.spec_id) },
    h("div", { class: "spec-head" },
      h("strong", { text: label }),
      typeof spec.status === "string" && spec.status !== "" ? specBadge({ status: spec.status }) : null,
      approxChip(),
    ),
    h("div", { class: "spec-value" },
      h("span", { class: "spec-number", text: value }),
      h("span", { class: "hint mono", text: "Spec: " + String(spec.spec_id) }),
    ),
    approxCautionBlock(caution, approxOriginText(block)),
  );
}

function approxItemNode(entry) {
  const item = entry.item;
  const specs = Array.isArray(item.specs) ? item.specs.filter((s) => s !== null && s !== undefined && s.approximate === true) : [];
  return h("li", { class: "approx-item", "data-approx-item": String(item.id) },
    h("div", { class: "spec-head" },
      h("strong", { text: item.name ? String(item.name) : String(item.id) }),
      h("span", { class: "chip chip-muted", text: entry.kind }),
      approxChip(),
    ),
    h("div", { class: "hint mono", text: "id: " + String(item.id) }),
    h("p", { class: "hint", text: APPROX_REFERENCE_NOTE }),
    specs.length === 0 ? h("p", { class: "hint", text: "Sin specs aproximadas resueltas." }) : h("ul", { class: "plain approx-spec-list" }, specs.map(approxSpecNode)),
  );
}

function sourceText(source) {
  const parts = [source.id];
  if (source.title) parts.push(source.title);
  if (source.edition) parts.push(source.edition);
  if (source.locator) parts.push(source.locator);
  return parts.join(" · ");
}

// Nivel de revisión de la fuente: evita que "verified" se lea como revisión del texto completo.
function sourceReviewText(source) {
  const parts = [];
  if (source.review_level) parts.push("nivel de revisión: " + source.review_level);
  if (typeof source.full_text_reviewed === "boolean") parts.push("texto completo revisado: " + (source.full_text_reviewed ? "sí" : "no"));
  if (source.status) parts.push("estado de la fuente: " + source.status);
  return parts.join(" · ");
}

function activeIndex() {
  if (!app.state) return -1;
  // Una sesión terminal (completada o abortada) no tiene paso activo (GT-158/P3-02): el núcleo
  // deja los pasos como estaban al abortar, así que se decide por el estado de la sesión y no
  // por el status de los pasos. Es solo presentación: no altera el estado ni la lógica del núcleo.
  if (app.state.status === "completed" || app.state.status === "aborted") return -1;
  return app.state.steps.findIndex((s) => s.status === "active" || s.status === "failed");
}

// Pasos del procedimiento: los del plan de la sesión o, en modo consulta, los del procedimiento
// estructurado del catálogo (solo lectura).
function stepsOf() {
  if (app.state) return app.state.plan.procedure.steps;
  if (app.mode === "consulta" && app.draft !== null && app.draft.procedure !== null && Array.isArray(app.draft.procedure.steps)) {
    return app.draft.procedure.steps;
  }
  return [];
}

function bindingOf(step) {
  const vb = step && step.visual_bindings ? step.visual_bindings.schematic_2d : null;
  if (!vb || typeof vb.node_id !== "string") return null;
  return vb;
}

function cautionsForStep(stepId) {
  return app.cautions.filter((c) => c.step_id === stepId);
}

// ---------------------------------------------------------------- arranque

async function boot() {
  const packsRes = await api("/api/packs");
  if (!packsRes.ok || packsRes.json === null || !Array.isArray(packsRes.json.packs)) {
    app.feedback = { outcome: "rejected", code: "api_error", message: "No se pudo listar los packs.", how_to_fix: "Revisa que el servidor local siga en marcha." };
    render();
    return;
  }
  app.packs = packsRes.json.packs;
  if (app.packs.length === 0) {
    app.feedback = { outcome: "rejected", code: "no_packs", message: "No hay ningún vehículo disponible.", how_to_fix: "Revisa que el servidor local siga en marcha." };
    render();
    return;
  }
  const params = queryParams();
  const wanted = params.get("pack");
  // Un ?pack= que la API no liste (p. ej. un pack oculto en la app) no se monta: se elige el
  // pack por defecto que declara /api/packs (is_default) o, en su defecto, el primero.
  const def = app.packs.find((p) => p.pack_id === wanted) || app.packs.find((p) => p.is_default) || app.packs[0];
  await selectPack(def.pack_id);
}

// Elige un pack: carga su catálogo real y pide una sesión a la API. La API (sim-core) decide si
// el procedimiento es ejecutable; si lo rechaza, la UI pasa a modo consulta con el motivo real.
async function selectPack(packId) {
  app.packId = packId;
  app.catalog = null;
  app.state = null;
  app.sessionId = null;
  app.actions = [];
  app.progress = null;
  app.cautions = [];
  app.replay = null;
  app.reportPreview = null;
  app.draft = null;
  app.sessionRejection = null;
  app.mode = "sesion";
  destroyViewer3d();
  app.feedback = null;
  resetJuego();
  render();
  const catRes = await api("/api/pack?pack_id=" + encodeURIComponent(app.packId));
  if (!catRes.ok || catRes.json === null) {
    app.feedback = { outcome: "rejected", code: "api_error", message: "No se pudo cargar el catálogo del pack.", how_to_fix: null };
    render();
    return;
  }
  app.catalog = catRes.json;
  app.procedureId = defaultProcedureId();
  const entry = manifestEntryFor(app.procedureId);
  const declaredExecutable = entry !== null && entry.executable === true;
  const saved = loadSaved();
  const resume = saved !== null && saved.pack_id === app.packId && saved.procedure_id === app.procedureId && Array.isArray(saved.actions);
  if (declaredExecutable) {
    const opened = await createSession(resume ? saved.actions : []);
    if (!opened) {
      enterConsultation();
    } else if (resume && app.state !== null) {
      app.feedback = {
        outcome: "info",
        code: "session_resumed",
        message: "Sesión reanudada con " + String(app.actions.length) + " acciones registradas (replay determinista en el servidor).",
        how_to_fix: null,
      };
    }
  } else {
    // El manifiesto no declara el procedimiento como ejecutable. Antes de mostrar el modo consulta
    // se pide el motivo real al núcleo: se abre la sesión y se intenta iniciar; si el núcleo lo
    // rechaza, ese rechazo es el que se muestra. La sesión de sondeo se aborta para no dejarla viva.
    const rejection = await probeStartRejection();
    if (rejection !== null) {
      app.sessionRejection = rejection;
      enterConsultation();
    }
  }
  startViewer3d();
  render();
}

// Sondeo de presentación: devuelve el rechazo real del núcleo al intentar iniciar la sesión, o null
// si el núcleo la acepta (en cuyo caso la sesión queda abierta y es la de siempre).
async function probeStartRejection() {
  const opened = await createSession([]);
  if (!opened) return app.sessionRejection;
  const url = "/api/session/" + encodeURIComponent(app.sessionId) + "/action";
  const headers = { "content-type": "application/json" };
  const res = await api(url, { method: "POST", headers: headers, body: JSON.stringify({ action: { type: "start_session" } }) });
  const feedback = res.json !== null && res.json.feedback ? res.json.feedback : null;
  if (res.status === 200 && feedback !== null && feedback.outcome === "accepted") {
    app.state = res.json.state;
    app.progress = res.json.progress;
    app.feedback = feedback;
    app.actions = [{ type: "start_session" }];
    saveSession();
    return null;
  }
  const rejection = {
    code: feedback !== null && feedback.code ? String(feedback.code) : "session_error",
    detail: feedback !== null && feedback.message ? String(feedback.message) : "La API no permite iniciar la sesión.",
    how_to_fix: feedback !== null && feedback.how_to_fix ? String(feedback.how_to_fix) : null,
  };
  await api(url, { method: "POST", headers: headers, body: JSON.stringify({ action: { type: "abort_session", reason: "sondeo de presentación: procedimiento no ejecutable" } }) });
  app.state = null;
  app.sessionId = null;
  app.actions = [];
  app.progress = null;
  app.cautions = [];
  return rejection;
}

// Procedimiento que se intenta abrir: el que el manifiesto declara ejecutable; si no hay ninguno,
// el primero que tiene procedimiento estructurado en el catálogo; si no, el primero del manifiesto.
function defaultProcedureId() {
  const manifest = app.catalog && app.catalog.manifest && Array.isArray(app.catalog.manifest.procedures) ? app.catalog.manifest.procedures : [];
  const executable = manifest.find((p) => p.executable === true);
  if (executable) return executable.id;
  const structured = manifest.find((p) => catalogProcedure(p.id) !== null);
  if (structured) return structured.id;
  if (manifest.length > 0) return manifest[0].id;
  return null;
}

function manifestEntryFor(procedureId) {
  const manifest = app.catalog && app.catalog.manifest && Array.isArray(app.catalog.manifest.procedures) ? app.catalog.manifest.procedures : [];
  if (procedureId === null) return null;
  return manifest.find((p) => p && p.id === procedureId) ?? null;
}

// Procedimiento estructurado del catálogo (solo lectura), o null si el pack no lo trae.
function catalogProcedure(procedureId) {
  const list = app.catalog && Array.isArray(app.catalog.procedures) ? app.catalog.procedures : [];
  if (procedureId === null) return null;
  return list.find((p) => p && p.id === procedureId) ?? null;
}

// Modo consulta: la API rechazó abrir la sesión. Se muestra el motivo real y el procedimiento en
// lectura; no se crea ningún control que permita iniciar, simular ni saltarse el bloqueo.
function enterConsultation() {
  app.mode = "consulta";
  app.state = null;
  app.sessionId = null;
  app.actions = [];
  app.progress = null;
  app.cautions = [];
  app.replay = null;
  app.reportPreview = null;
  app.draft = {
    manifestEntry: manifestEntryFor(app.procedureId),
    procedure: catalogProcedure(app.procedureId),
    rejection: app.sessionRejection,
    compileIssues: app.catalog !== null && Array.isArray(app.catalog.compile_issues) ? app.catalog.compile_issues : [],
  };
  if (app.sessionRejection !== null) {
    app.feedback = {
      outcome: "blocked",
      code: app.sessionRejection.code,
      message: app.sessionRejection.detail,
      how_to_fix: app.sessionRejection.how_to_fix,
    };
  }
}

async function createSession(actions) {
  if (app.procedureId === null) {
    app.feedback = { outcome: "rejected", code: "no_procedure", message: "El pack no declara procedimientos.", how_to_fix: null };
    app.sessionRejection = { code: "no_procedure", detail: "El pack no declara procedimientos.", how_to_fix: null };
    app.state = null;
    return false;
  }
  const res = await api("/api/session", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ pack_id: app.packId, procedure_id: app.procedureId, mode: "learn", actions: actions }),
  });
  if (res.status === 201 && res.json !== null) {
    app.sessionId = res.json.session_id;
    app.state = res.json.state;
    app.progress = res.json.progress;
    app.cautions = Array.isArray(res.json.presentation_cautions) ? res.json.presentation_cautions : [];
    app.actions = actions.slice();
    app.replay = null;
    app.reportPreview = null;
    app.feedback = null;
    saveSession();
    app.sessionRejection = null;
    return true;
  }
  app.state = null;
  app.sessionId = null;
  const rejection = res.json && res.json.rejection ? res.json.rejection : null;
  const err = res.json && res.json.error ? res.json.error : null;
  // Motivo real devuelto por la API (sim-core): es el que se muestra en modo consulta.
  app.sessionRejection = {
    code: rejection ? rejection.code : err ? err.code : "session_error",
    detail: rejection ? rejection.detail : err ? err.message : "No se pudo abrir la sesión.",
    how_to_fix: rejection ? rejection.how_to_fix : err ? err.how_to_fix : null,
  };
  app.feedback = {
    outcome: "rejected",
    code: app.sessionRejection.code,
    message: app.sessionRejection.detail,
    how_to_fix: app.sessionRejection.how_to_fix,
  };
  return false;
}

// ---------------------------------------------------------------- acciones

async function sendAction(action) {
  if (app.sessionId === null) return;
  const before = activeStepKey();
  const res = await api("/api/session/" + encodeURIComponent(app.sessionId) + "/action", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: action }),
  });
  if (res.status === 200 && res.json !== null) {
    app.state = res.json.state;
    app.progress = res.json.progress;
    app.feedback = res.json.feedback;
    app.actions = app.actions.concat([action]);
    app.replay = null;
    saveSession();
  } else {
    const err = res.json && res.json.error ? res.json.error : null;
    app.feedback = {
      outcome: "rejected",
      code: err ? err.code : "api_error",
      message: err ? err.message : "La API rechazó la petición.",
      how_to_fix: err ? err.how_to_fix : null,
    };
  }
  juegoAfterAction(action, before);
  render();
  // El foco lo conserva el render (capturar/restaurar): no hay formulario clásico que enfocar.
}

async function doReplay() {
  if (app.sessionId === null) return;
  const res = await api("/api/session/" + encodeURIComponent(app.sessionId) + "/replay", { method: "POST" });
  app.replay = res.json;
  app.feedback = {
    outcome: res.ok ? "info" : "rejected",
    code: res.ok ? "replay_ok" : "replay_failed",
    message: res.ok
      ? "Replay determinista ejecutado sobre " + String(res.json.actions_replayed) + " acciones."
      : "El replay no se pudo ejecutar.",
    how_to_fix: null,
  };
  if (res.ok) {
    const match = res.json !== null && res.json.matches_current_state === true;
    setJuegoHint(match ? "ok" : "warn", match ? "Replay correcto: reproduce el mismo estado." : "El replay no coincide con el estado actual. Detalle en «?».");
  } else {
    setJuegoHint("error", "No se pudo ejecutar el replay. Detalle en «?».");
  }
  render();
}

async function exportReport(format) {
  if (app.sessionId === null) return;
  // El informe se descarga tal cual lo sirve el servidor (JSON o Markdown): se lee el cuerpo
  // crudo con fetch + text() sin pasar por api(), que devuelve text: null para application/json.
  let res = null;
  let raw = null;
  try {
    res = await fetch("/api/session/" + encodeURIComponent(app.sessionId) + "/report?format=" + format);
    raw = await res.text();
  } catch (err) {
    res = null;
    raw = null;
  }
  if (res === null || !res.ok || typeof raw !== "string") {
    app.feedback = { outcome: "rejected", code: "export_failed", message: "No se pudo exportar el informe.", how_to_fix: null };
    setJuegoHint("warn", "No se pudo exportar el informe.");
    render();
    return;
  }
  const name = "garagetwin-sesion-" + (app.state ? app.state.session.procedure_id : "sesion") + (format === "json" ? ".json" : ".md");
  const blob = new Blob([raw], { type: format === "json" ? "application/json" : "text/markdown" });
  const url = URL.createObjectURL(blob);
  const link = h("a", { href: url, download: name, class: "visually-hidden", text: "descarga" });
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  if (format !== "json") app.reportPreview = raw;
  app.feedback = {
    outcome: "info",
    code: "export_done",
    message: "Informe exportado (" + name + "). El documento es determinista y legible sin abrir la aplicación.",
    how_to_fix: null,
  };
  setJuegoHint("ok", "Informe exportado: " + name + ".");
  render();
}

async function newSession() {
  clearSaved();
  app.actions = [];
  app.juego.stepKey = null;
  app.juego.verify = {};
  app.juego.hoodManual = null;
  app.juego.selectedToolId = null;
  app.juego.hint = null;
  app.juego.hintKey = null;
  app.juego.use = null;
  app.juego.useKey = null;
  app.juego.helpViews = 0;
  // El modo exhibición NO se resetea aquí: syncJuegoViewer ve el estado nuevo (ready) y pide al
  // visor setShowcase(false) al detectar el cambio.
  const opened = await createSession([]);
  if (!opened) {
    enterConsultation();
  } else {
    app.feedback = { outcome: "info", code: "session_new", message: "Sesión nueva abierta (sin acciones).", how_to_fix: null };
    setJuegoHint("ok", "Sesión nueva abierta.");
  }
  render();
}

// ---------------------------------------------------------------- render

function render() {
  // Destino de vuelta del foco (p. ej. al cerrar la ayuda): si hay uno pendiente se usa ese; si
  // no, el control que tenía el foco antes de reconstruir.
  const savedFocus = app.juego.returnFocus !== null && app.juego.returnFocus !== undefined ? app.juego.returnFocus : captureFocus();
  app.juego.returnFocus = null;
  app.focusTargets = new Map();
  renderViewer3d();
  // Vista única: los hotspots los sincroniza syncJuegoViewer (filtro y estado del paso activo)
  // cuando hay sesión jugable; sin sesión (carga, consulta) se usa el estado derivado del pack.
  if (!juegoActivo()) syncViewer3dHotspots();
  syncViewer3dWorkshop();
  renderJuego();
  syncJuegoViewer();
  restoreFocus(savedFocus);
  // Al abrir la ayuda («?» o «Ver fuente») el foco entra en el diálogo (botón «Cerrar»), no se
  // queda en el botón que la abrió; al cerrarla, helpReturn lo devuelve a ese botón.
  if (app.juego.focusHelp === true) {
    app.juego.focusHelp = false;
    if (juegoActivo() && app.juego.helpOpen === true) {
      const cerrar = byId("juego-ayuda-cerrar");
      if (cerrar !== null && typeof cerrar.focus === "function") cerrar.focus();
    }
  }
}

// ---------------------------------------------------------------- aviso persistente del pack
// El aviso es texto del pack (su README) con marcado Markdown básico. Se pinta como párrafos y
// listas, con las negritas y el código en línea como elementos y el resto como nodos de texto:
// nunca se interpreta HTML del pack. El aviso se mantiene íntegro, visible y sin control de plegado.

const NOTICE_ITEM = /^\s*[-*•]\s+(.*)$/;

function noticeInline(text) {
  const out = [];
  for (const part of String(text).split(/(\*\*[^*]+\*\*|`[^`]+`)/g)) {
    if (part === "") continue;
    if (part.length > 4 && part.startsWith("**") && part.endsWith("**")) out.push(h("strong", { text: part.slice(2, -2) }));
    else if (part.length > 2 && part.startsWith("`") && part.endsWith("`")) out.push(h("code", { text: part.slice(1, -1) }));
    else out.push(document.createTextNode(part));
  }
  return out;
}

function noticeBlocks(notice) {
  const declared = Array.isArray(notice.paragraphs) && notice.paragraphs.length > 0
    ? notice.paragraphs
    : String(notice.text).split(/\n{2,}/);
  return declared.map((block) => String(block).trim()).filter((block) => block !== "");
}

function renderNotice(container, notice) {
  for (const block of noticeBlocks(notice)) {
    const lines = block.split(/\n/);
    const items = lines.map((line) => NOTICE_ITEM.exec(line));
    if (items.every((item) => item !== null)) {
      container.appendChild(h("ul", { class: "notice-list" }, items.map((item) => h("li", {}, noticeInline(item[1])))));
    } else {
      container.appendChild(h("p", { class: "notice-paragraph" }, noticeInline(lines.map((line) => line.trim()).join(" "))));
    }
  }
}

function feedbackBlock(f) {
  const labels = { accepted: "Acción aceptada", rejected: "Acción rechazada", blocked: "Sesión bloqueada", info: "Información" };
  const outcome = String(f.outcome);
  const iconName = outcome === "accepted" ? "check" : outcome === "info" ? "info" : "alert";
  return h("div", { class: "feedback feedback-" + outcome },
    icon(iconName),
    h("p", { class: "feedback-title", text: (labels[f.outcome] || outcome) + (f.code ? " · " + f.code : "") }),
    h("p", { text: f.message }),
    f.how_to_fix ? h("p", { text: "Cómo resolverlo: " + f.how_to_fix }) : null,
  );
}

// ---------------------------------------------------------------- selector de pack

function queryParams() {
  try {
    if (typeof window !== "undefined" && window.location && typeof window.location.search === "string") {
      return new URLSearchParams(window.location.search);
    }
  } catch (err) {
    // sin location: se usan los valores por defecto
  }
  return new URLSearchParams("");
}

function packLabel(pack) {
  const title = typeof pack.title === "string" && pack.title.trim() !== "" ? pack.title : String(pack.pack_id);
  const status = pack.compilable === false ? "no compila" : String(pack.status === undefined ? "estado desconocido" : pack.status);
  return title + " · " + status;
}

function catalogSpecById(id) {
  const specs = app.catalog !== null && Array.isArray(app.catalog.specs) ? app.catalog.specs : [];
  return specs.find((spec) => spec !== null && spec !== undefined && spec.id === id) ?? null;
}

function specRefsOfStep(step) {
  const refs = [];
  const params = step !== null && step !== undefined && step.parameters !== null && typeof step.parameters === "object" ? step.parameters : {};
  for (const key of Object.keys(params)) {
    const id = parseSpecRef(params[key]);
    if (id !== null) refs.push(id);
  }
  const checks = step !== null && step !== undefined && Array.isArray(step.checks) ? step.checks : [];
  for (const check of checks) {
    if (check !== null && check !== undefined && typeof check.spec === "string") {
      const id = parseSpecRef(check.spec);
      if (id !== null) refs.push(id);
    }
  }
  return refs;
}

// ---------------------------------------------------------------- visor 3D (modelo fiel, presentación)

// Proyección de presentación: ningún pack declara model_3d, así que el modelo fiel de terceros se
// enlaza aquí solo con el pack del GT86. No es un dato del pack ni una equivalencia técnica: si el
// pack no aparece en esta lista, la UI se queda con el esquema 2D.
const VIEWER3D_BINDINGS = Object.freeze({
  "toyota-gt86-zn6": Object.freeze({
    bundleUrl: "/viewer3d/viewer-3d.bundle.js",
    modelUrl: "/assets/models/mpgs/toyota_gt86_3d_model_free.glb",
  }),
});

// ---------------------------------------------------------------- escena de taller (GT-130/131/132)

// Formas de presentación de las herramientas en el carro. El visor 3D solo dibuja formas: no
// contiene vocabulario del pack ni valores técnicos. Aquí se traduce el tipo de herramienta del
// catálogo a una forma; si el tipo no está en la lista, el visor elige por el nombre.
const TOOL_SHAPES_BY_TYPE = {
  lifting_equipment: "gato",
  safety_stands: "soportes",
  wheel_chocks: "calzos",
  torque_tool: "llave_dinamometrica",
  special_service_tool: "llave_especial",
  hand_tool: "llave",
  containment: "bandeja",
  funnel: "embudo",
  cleaning_cloth: "trapo",
  ppe: "guantes",
};

// Herramientas del procedimiento activo (plan de la sesión o procedimiento estructurado del
// catálogo en modo consulta). Si el procedimiento declara su lista `tools`, el cinturón y el vano
// muestran solo esas herramientas (p. ej. las 11 del cambio de aceite), no todas las del pack
// (que con varios procedimientos incluiría las de otros trabajos). Sin lista declarada se cae a
// todas las del plan/catálogo. Solo id, nombre y forma: no se envía ningún valor técnico al visor.
function workshopTools() {
  const fromPlan = app.state !== null && app.state.plan !== null && app.state.plan !== undefined && Array.isArray(app.state.plan.tools);
  const source = fromPlan ? app.state.plan.tools : app.catalog !== null && Array.isArray(app.catalog.tools) ? app.catalog.tools : [];
  const procedure = fromPlan && app.state.plan.procedure !== null && app.state.plan.procedure !== undefined
    ? app.state.plan.procedure
    : app.draft !== null && app.draft.procedure !== null && app.draft.procedure !== undefined
      ? app.draft.procedure
      : null;
  const declared = procedure !== null && Array.isArray(procedure.tools) ? procedure.tools : null;
  const out = [];
  const pushTool = (tool) => {
    if (tool === null || typeof tool !== "object" || typeof tool.id !== "string") return;
    out.push({
      id: tool.id,
      label: typeof tool.name === "string" ? tool.name : tool.id,
      kind: TOOL_SHAPES_BY_TYPE[tool.type] ?? null,
    });
  };
  if (declared !== null) {
    for (const id of declared) {
      const tool = source.find((t) => t !== null && typeof t === "object" && t.id === id);
      if (tool !== undefined) pushTool(tool);
    }
    return out;
  }
  for (const tool of source) pushTool(tool);
  return out;
}

// Herramienta del paso activo según el estado que devuelve el núcleo (no se decide aquí).
function activeStepToolId() {
  if (app.state === null) return null;
  const index = activeIndex();
  if (index < 0) return null;
  const step = stepsOf()[index];
  if (step === null || step === undefined) return null;
  return typeof step.tool === "string" && step.tool.length > 0 ? step.tool : null;
}

// Estado de la escena de taller que se envía al visor. Fail-closed: sin sesión (o sin el estado
// del núcleo) supported queda en null y el visor muestra la escena estática y segura (coche en el
// suelo, elevador bajado y soportes apartados).
function workshopStateFromSession() {
  const domain = app.state !== null && app.state.domainStates !== null && typeof app.state.domainStates === "object" ? app.state.domainStates : null;
  const value = domain === null ? null : domain["vehicle.supported_on_jack_stands"];
  return {
    supported: value === true ? true : value === false ? false : null,
    activeToolId: activeStepToolId(),
    tools: workshopTools(),
  };
}

function syncViewer3dWorkshop() {
  const v3 = app.viewer3d;
  if (v3 === null || v3.viewer === null || typeof v3.viewer.setWorkshopState !== "function") return;
  v3.viewer.setWorkshopState(workshopStateFromSession());
}

function setViewer3dSceneMode(mode) {
  const v3 = app.viewer3d;
  if (v3 === null || v3.viewer === null || typeof v3.viewer.setSceneMode !== "function") return;
  const result = v3.viewer.setSceneMode(mode);
  if (result === null || result === undefined || result.ok !== true) return;
  v3.sceneMode = mode;
  setViewer3dStatus(
    mode === "taller"
      ? "Escena de taller (ilustrativa): nave, elevador, gato, soportes, calzos y carro de herramientas. Las posiciones son aproximadas y no son una referencia de taller."
      : "Escena de estudio.",
  );
  render();
}

// Lista accesible de las herramientas de la escena: el resaltado en el 3D no depende solo del
// color, y la herramienta del paso activo se marca con texto.
function renderViewer3dTools() {
  const box = byId("viewer3d-tools-box");
  const list = byId("viewer3d-tools");
  if (box === null || list === null) return;
  const v3 = app.viewer3d;
  const show = v3 !== null && v3.binding !== null && v3.sceneMode === "taller";
  box.hidden = !show;
  clear(list);
  if (!show) return;
  const tools = workshopTools();
  if (tools.length === 0) {
    list.appendChild(h("li", { class: "hint", text: "El pack no declara herramientas." }));
    return;
  }
  const active = activeStepToolId();
  for (const tool of tools) {
    const isActive = active !== null && active === tool.id;
    const onCart = tool.kind !== "gato" && tool.kind !== "soportes" && tool.kind !== "calzos" && tool.kind !== "bandeja";
    list.appendChild(h("li", { "data-tool-id": tool.id, "data-active": isActive ? "true" : "false" },
      h("span", { class: "chip " + (isActive ? "chip-tool-active" : "chip-muted"), text: isActive ? "Herramienta del paso activo" : onCart ? "En el carro" : "En la escena" }),
      h("span", { text: " " + tool.label }),
    ));
  }
}

function setViewer3dStatus(text) {
  if (app.viewer3d === null) return;
  app.viewer3d.status = text;
  const status = byId("viewer3d-status");
  if (status !== null) status.textContent = text;
}

function destroyViewer3d() {
  const v3 = app.viewer3d;
  if (v3 !== null && v3.viewer !== null && typeof v3.viewer.destroy === "function") {
    try {
      v3.viewer.destroy();
    } catch (err) {
      // el visor ya no existe: no queda nada que limpiar
    }
  }
  const container = byId("viewer3d");
  if (container !== null) clear(container);
  const presets = byId("viewer3d-presets");
  if (presets !== null) clear(presets);
  const panel = byId("viewer3d-panel");
  if (panel !== null) panel.hidden = true;
  app.viewer3d = null;
}

// Estado de los hotspots derivado de datos reales del pack (inspección, sin sesión):
// "blocked" si el pack no tiene una spec verificada de puntos de soporte (hotspots de apoyo) o si
// algún paso enlazado al nodo usa una spec no verificada; "idle" en el resto. Nunca se declara
// "available", "active" ni "done": eso solo puede venir de una sesión del núcleo.
function hotspotStatesFromPack(hotspots) {
  const map = {};
  const reasons = {};
  const steps = stepsOf();
  const specs = app.catalog !== null && Array.isArray(app.catalog.specs) ? app.catalog.specs : [];
  const verifiedSupport = specs.some((spec) => spec !== null && spec !== undefined && typeof spec.id === "string" && spec.id.indexOf("lift.support_points") === 0 && spec.status === "verified");
  for (const hotspot of hotspots) {
    let reason = null;
    if (hotspot.support === true && !verifiedSupport) {
      reason = "El pack no tiene una especificación verificada de puntos de soporte: la elevación no es ejecutable.";
    }
    const nodeId = hotspot.nodeId === undefined ? null : hotspot.nodeId;
    const bound = nodeId === null ? [] : steps.filter((step) => {
      const binding = bindingOf(step);
      return binding !== null && binding.node_id === nodeId;
    });
    for (const step of bound) {
      for (const ref of specRefsOfStep(step)) {
        const spec = catalogSpecById(ref);
        if (spec !== null && spec.status !== "verified") {
          reason = "El paso «" + String(step.title) + "» usa la spec " + ref + " (estado: " + String(spec.status) + ").";
          break;
        }
      }
      if (reason !== null) break;
    }
    map[hotspot.id] = reason === null ? "idle" : "blocked";
    reasons[hotspot.id] = reason;
  }
  return { map: map, reasons: reasons };
}

// Estado de los hotspots cuando hay sesión: traduce el estado de los pasos que devuelve el núcleo
// (locked / available / active / done / skipped / failed) al estado de presentación del hotspot
// enlazado a su nodo 2D. Aquí no se decide nada: el estado del paso lo decide sim-core. Un hotspot
// que el pack marca como bloqueado sigue bloqueado mientras ningún paso enlazado esté activo ni
// completado. Sin sesión se devuelve la derivación de pack (idle / blocked).
function hotspotStatesFromSession(hotspots, base) {
  const map = Object.assign({}, base.map);
  const reasons = Object.assign({}, base.reasons);
  const sessionSteps = app.state !== null && Array.isArray(app.state.steps) ? app.state.steps : null;
  if (sessionSteps === null) return { map: map, reasons: reasons };
  const plan = stepsOf();
  for (const hotspot of hotspots) {
    const nodeId = hotspot.nodeId === undefined ? null : hotspot.nodeId;
    if (nodeId === null) continue;
    const bound = plan.filter((step) => {
      const binding = bindingOf(step);
      return binding !== null && binding.node_id === nodeId;
    });
    if (bound.length === 0) continue;
    const statuses = bound.map((step) => {
      const runtime = sessionSteps.find((s) => s.id === step.id);
      return runtime === undefined || runtime === null ? "locked" : String(runtime.status);
    });
    const packReason = base.reasons[hotspot.id];
    let state = "available";
    if (statuses.indexOf("active") !== -1) state = "active";
    else if (statuses.every((s) => s === "done" || s === "skipped")) state = "done";
    else if (packReason !== null && packReason !== undefined) state = "blocked";
    map[hotspot.id] = state;
    reasons[hotspot.id] = state === "blocked" ? packReason : null;
  }
  return { map: map, reasons: reasons };
}

// Sincroniza los hotspots del visor 3D con el estado actual: derivación de pack y, si hay sesión,
// el estado de sesión. Solo pinta; no valida ni ordena nada.
function syncViewer3dHotspots() {
  const v3 = app.viewer3d;
  if (v3 === null || v3.viewer === null || !Array.isArray(v3.hotspots) || v3.hotspots.length === 0) return;
  const derived = hotspotStatesFromSession(v3.hotspots, hotspotStatesFromPack(v3.hotspots));
  v3.reasons = derived.reasons;
  if (typeof v3.viewer.setHotspotStates === "function") v3.viewer.setHotspotStates(derived.map);
}

const HOTSPOT_STATE_TEXT = {
  idle: "Sin estado de sesión",
  available: "Disponible",
  active: "Paso activo",
  done: "Completado",
  blocked: "Bloqueado",
};

function renderViewer3dPanel(hotspot) {
  const panel = byId("viewer3d-panel");
  const kind = byId("viewer3d-panel-kind");
  const title = byId("viewer3d-panel-title");
  const state = byId("viewer3d-panel-state");
  const note = byId("viewer3d-panel-note");
  const node = byId("viewer3d-panel-node");
  const reason = byId("viewer3d-panel-reason");
  if (panel === null || kind === null || title === null || state === null || note === null || node === null || reason === null) return;
  if (hotspot === null || hotspot === undefined) {
    panel.hidden = true;
    return;
  }
  panel.hidden = false;
  kind.textContent = hotspot.support === true ? "Punto de apoyo (ilustrativo)" : "Pieza";
  title.textContent = String(hotspot.label);
  const st = hotspot.state === undefined ? "idle" : String(hotspot.state);
  state.textContent = HOTSPOT_STATE_TEXT[st] || HOTSPOT_STATE_TEXT.idle;
  state.setAttribute("data-state", st);
  note.textContent = String(hotspot.note === undefined ? "" : hotspot.note);
  node.textContent = hotspot.nodeId ? "Nodo 2D del pack: " + String(hotspot.nodeId) : "Sin nodo 2D asociado.";
  const why = app.viewer3d !== null && app.viewer3d.reasons ? app.viewer3d.reasons[hotspot.id] : null;
  reason.textContent = why === null || why === undefined ? "" : "Motivo: " + String(why);
  reason.hidden = why === null || why === undefined;
}

// Encuadre por defecto del modelo fiel: en un contenedor apaisado se acerca un poco (margen 1,12
// sobre la caja envolvente) para que el coche no quede pequeño; en un contenedor vertical o de
// tamaño desconocido se deja el margen por defecto del visor. Es solo presentación de cámara: no
// cambia límites, presets con distancia propia ni hotspots. Devuelve null si no hay que tocarlo.
function viewer3dViewMargin(container) {
  if (container === null || container === undefined) return null;
  let width = typeof container.clientWidth === "number" ? container.clientWidth : 0;
  let height = typeof container.clientHeight === "number" ? container.clientHeight : 0;
  if (typeof container.getBoundingClientRect === "function") {
    const rect = container.getBoundingClientRect();
    if (rect !== null && rect !== undefined && typeof rect.width === "number" && typeof rect.height === "number") {
      width = rect.width;
      height = rect.height;
    }
  }
  if (!(width > 0) || !(height > 0)) return null;
  return width / height >= 1.2 ? 1.12 : null;
}

function mountViewer3d(V, binding) {
  const container = byId("viewer3d");
  if (container === null) {
    setViewer3dStatus("No hay contenedor del visor 3D en la página.");
    return;
  }
  const params = queryParams();
  const force2d = params.get("modo") === "2d";
  const fallback = params.get("fallback") === "1";
  let scene;
  let hotspots;
  let viewer;
  try {
    scene = V.createGt86Scene();
    hotspots = V.buildHotspots(scene);
    viewer = V.createViewer3D({
      container: container,
      scene: scene,
      hotspots: hotspots,
      onModeChange: function (mode, reason) {
        setViewer3dStatus("Modo " + String(mode) + " (" + String(reason) + "). Ilustrativo, sin escala.");
      },
      onModelChange: function (model) {
        if (app.viewer3d !== null) {
          app.viewer3d.model = model === "fiel" ? "fiel" : "tecnico";
          // Al cambiar de modelo (carga del fiel o vuelta desde el menú) se reaplica el encuadre
          // de juego del paso activo: el modelo fiel pudo cargarse después de pedirlo.
          app.juego.cameraSent = -1;
          app.juego.cameraStepKey = null;
          app.juego.cameraToolId = null;
        }
      },
      onHotspotChange: renderViewer3dPanel,
      onPick: onScenePick,
      onHotspotClick: onHotspotClick,
    });
  } catch (err) {
    setViewer3dStatus("No se pudo iniciar el visor 3D: " + (err && err.message ? String(err.message) : String(err)) + ". Se usa el esquema 2D.");
    return;
  }
  const v3 = app.viewer3d;
  v3.viewer = viewer;
  v3.hotspots = hotspots;
  v3.ready = true;
  syncViewer3dHotspots();
  // Escena: por defecto, taller cuando hay estado de sesión que mostrar; sin sesión (modo
  // consulta) se deja el estudio de siempre. ?escena=taller|estudio fuerza una u otra.
  const wantedScene = params.get("escena");
  const defaultScene = app.state !== null ? "taller" : "estudio";
  v3.sceneMode = wantedScene === "taller" || wantedScene === "estudio" ? wantedScene : defaultScene;
  if (typeof viewer.setSceneMode === "function") viewer.setSceneMode(v3.sceneMode);
  syncViewer3dWorkshop();

  const presets = byId("viewer3d-presets");
  if (presets !== null && typeof viewer.getViewPresets === "function") {
    for (const preset of viewer.getViewPresets()) {
      const button = h("button", {
        type: "button",
        "data-preset": String(preset.id),
        "aria-pressed": "false",
        text: String(preset.label),
        onclick: function () {
          for (const child of Array.from(presets.children)) {
            if (typeof child.getAttribute === "function") {
              child.setAttribute("aria-pressed", child.getAttribute("data-preset") === preset.id ? "true" : "false");
            }
          }
          viewer.setViewPreset(preset.id);
        },
      });
      presets.appendChild(button);
    }
  }

  if ((force2d || fallback) && app.state !== null && typeof viewer.resetCamera === "function") {
    // Respaldo sin modelo fiel: encuadre general del modelo técnico (no el primer plano de la zona).
    viewer.resetCamera();
  }
  if (force2d) {
    viewer.setMode("2d");
    setViewer3dStatus("Modo 2D esquemático del modelo técnico (fallback elegido por la persona usuaria).");
    return;
  }
  if (fallback) {
    setViewer3dStatus("Fallback: modelo técnico propio (ilustrativo, sin escala). El modelo fiel se carga al abrir el visor.");
    return;
  }
  loadFaithfulModel(V, viewer, scene, binding);
}

async function loadFaithfulModel(V, viewer, scene, binding) {
  setViewer3dStatus("Cargando el modelo fiel (CC BY 4.0, ~37 MB)…");
  if (app.viewer3d !== null) app.viewer3d.loading = true;
  render();
  try {
    const res = await fetch(binding.modelUrl);
    if (res === null || res === undefined || res.ok !== true) {
      throw new Error("el servidor respondió " + (res === null || res === undefined ? "sin respuesta" : String(res.status)));
    }
    if (typeof res.arrayBuffer !== "function") throw new Error("el navegador no permite leer el modelo");
    const buffer = await res.arrayBuffer();
    const glb = V.parseGlb(buffer);
    if (glb === null || glb === undefined || glb.ok !== true) throw new Error(glb && glb.error ? String(glb.error) : "GLB no válido");
    const model = V.buildGlbModel(glb);
    if (model === null || model === undefined || model.ok !== true) throw new Error(model && model.error ? String(model.error) : "modelo no válido");
    const bounds = V.sceneBounds(scene);
    V.placeGlbModel(model, {
      length: bounds.max[0] - bounds.min[0],
      centerX: (bounds.min[0] + bounds.max[0]) / 2,
      centerZ: 0,
      groundY: 0,
    });
    // Capó practicable: si el visor sabe separar el capó del GLB, se hace aquí (después de colocar
    // el modelo). Es solo presentación: con el capó cerrado el coche se ve exactamente igual.
    if (typeof V.detachHood === "function") {
      const hood = V.detachHood(model);
      if (hood !== null && hood !== undefined && hood.ok === true && app.viewer3d !== null) {
        app.viewer3d.hood = { triangles: hood.triangles };
      }
    }
    const margin = viewer3dViewMargin(byId("viewer3d"));
    if (margin !== null && typeof viewer.setViewMargin === "function") viewer.setViewMargin(margin);
    const result = viewer.setExternalModel(model, { source: binding.modelUrl });
    if (result === null || result === undefined || result.ok !== true) {
      throw new Error("el visor no puede dibujarlo (" + (result && result.reason ? String(result.reason) : "motivo desconocido") + ")");
    }
    if (app.viewer3d !== null) app.viewer3d.model = "fiel";
    // Cargar el modelo fiel reinicia la cámara del visor y detiene el modo exhibición: que el
    // próximo render lo vuelva a pedir si la sesión restaurada ya está completada.
    if (app.juego !== null && app.juego !== undefined) app.juego.showcaseSent = false;
    setViewer3dStatus(
      "Modelo fiel: " + String(model.meshes.length) + " mallas, " + String(model.triangleCount) + " triángulos." +
      (Array.isArray(model.warnings) && model.warnings.length > 0 ? " Avisos: " + model.warnings.join(" · ") : ""),
    );
  } catch (err) {
    const message = err && err.message ? String(err.message) : String(err);
    if (app.viewer3d !== null) app.viewer3d.model = "tecnico";
    setViewer3dStatus(
      "No se pudo cargar el modelo fiel: " + message +
      ". Se muestra el modelo técnico (fallback) y el esquema 2D sigue disponible.",
    );
  }
  if (app.viewer3d !== null) app.viewer3d.loading = false;
  render();
}

function startViewer3d() {
  const binding = VIEWER3D_BINDINGS[app.packId];
  app.viewer3d = { binding: binding === undefined ? null : binding, viewer: null, hotspots: [], reasons: {}, status: "", model: "tecnico", ready: false, sceneMode: "estudio", hood: null, loading: false };
  app.juego.focusKey = null;
  // La cámara de juego se vuelve a aplicar en cuanto el modelo fiel esté listo.
  app.juego.cameraSent = -1;
  app.juego.cameraStepKey = null;
  app.juego.cameraToolId = null;
  if (binding === undefined) {
    setViewer3dStatus("");
    return;
  }
  const V = typeof window !== "undefined" ? window.GTViewer3D : null;
  if (V !== null && V !== undefined && typeof V.createViewer3D === "function") {
    mountViewer3d(V, binding);
    return;
  }
  setViewer3dStatus("Cargando el visor 3D…");
  try {
    const script = document.createElement("script");
    script.setAttribute("src", binding.bundleUrl);
    script.addEventListener("load", function () {
      const loaded = typeof window !== "undefined" ? window.GTViewer3D : null;
      if (loaded === null || loaded === undefined || typeof loaded.createViewer3D !== "function") {
        setViewer3dStatus("No se pudo cargar el visor 3D: se usa el esquema 2D.");
        return;
      }
      mountViewer3d(loaded, binding);
      render();
    });
    script.addEventListener("error", function () {
      setViewer3dStatus("No se pudo cargar el visor 3D: se usa el esquema 2D.");
    });
    document.body.appendChild(script);
  } catch (err) {
    setViewer3dStatus("No se pudo cargar el visor 3D: se usa el esquema 2D.");
  }
}

function renderViewer3d() {
  const card = byId("viewer3d-card");
  const status = byId("viewer3d-status");
  const note = byId("viewer3d-note");
  if (card === null) return;
  const v3 = app.viewer3d;
  const hasBinding = v3 !== null && v3.binding !== null;
  card.hidden = !hasBinding;
  if (status !== null && v3 !== null) status.textContent = v3.status;
  renderViewer3dTools();
  if (note !== null) {
    note.hidden = hasBinding || app.catalog === null;
    note.textContent = hasBinding ? "" : "Este pack no tiene modelo 3D enlazado en la presentación: se usa el esquema 2D del pack.";
  }
}

// ---------------------------------------------------------------- modo juego (GT86)
// Capa de presentación limpia sobre el visor 3D. Todo lo que se muestra sale del estado que
// devuelve la API (sim-core): aquí no hay reglas de dominio, ni gates, ni resolución de specs, ni
// efectos. Un clic sobre una pieza solo construye la acción que el plan declara para el paso
// activo y la envía a la API; la validez la decide el núcleo. Los clics en piezas que no tocan o
// sin la herramienta elegida solo muestran una pista y no llaman a la API.

// Objetivo del paso → piezas de la escena que lo representan (proyección de presentación).
const JUEGO_PIECES_BY_TARGET = Object.freeze({
  "engine.oil_filler_cap": Object.freeze(["tapa_llenado"]),
  "engine.oil_level_dipstick": Object.freeze(["varilla_nivel"]),
  "engine.oil_filter": Object.freeze(["filtro_aceite"]),
  "engine.oil_filter_union": Object.freeze(["union_filtro"]),
  "engine.oil_drain_plug": Object.freeze(["tapon_vaciado"]),
  "engine.oil_drain_plug_gasket": Object.freeze(["tapon_vaciado", "carter"]),
  "engine.oil_pan": Object.freeze(["carter"]),
  "lift.support_points": Object.freeze(["apoyo"]),
});

// Objetivo del paso → pieza que se resalta en el vano (activePart del visor).
const JUEGO_ACTIVE_PART_BY_TARGET = Object.freeze({
  "engine.oil_filler_cap": "tapa_llenado",
  "engine.oil_level_dipstick": "varilla_nivel",
  "engine.oil_filter": "filtro_aceite",
  "engine.oil_filter_union": "union_filtro",
  "engine.oil_drain_plug": "tapon_vaciado",
  "engine.oil_drain_plug_gasket": "tapon_vaciado",
  "engine.oil_pan": "carter",
});

// Pasos en los que el capó se abre solo (el trabajo está en el vano motor).
const JUEGO_BAY_TARGETS = Object.freeze(["engine.oil_filler_cap", "engine.oil_filter", "engine.oil_filter_union", "engine.oil_level_dipstick"]);

// Presets de cámara del modo juego (se piden al visor como { preset: "juego_<id>" }). Son
// encuadres de presentación: no contienen datos técnicos ni reglas del procedimiento.
const JUEGO_CAMARAS = Object.freeze([
  Object.freeze({ id: "general", label: "General" }),
  Object.freeze({ id: "motor", label: "Motor" }),
  Object.freeze({ id: "bajos", label: "Bajos" }),
  Object.freeze({ id: "perfil", label: "Perfil" }),
  Object.freeze({ id: "marcha", label: "Motor en marcha" }),
]);

// Encuadre automático al entrar en un paso (clave: sufijo del id del paso; null → General).
//  - Motor: tapa, varilla, filtro y unión (están en la parte alta/frontal del vano; con el GLB real
//    el filtro y la unión no se ven desde abajo, así que se enfocan desde arriba-delante).
//  - Bajos: tapón, junta y cárter (pasos bajo el coche y comprobación de fugas).
//  - Perfil: elevar/bajar con gato, soportes y calzos.
//  - Motor en marcha: arrancar, esperar y parar.
//  - General: preparación y verificación final.
const JUEGO_CAMARA_POR_PASO = Object.freeze({
  prepare_vehicle: "general",
  final_verification: "general",
  place_jack_stands: "perfil",
  lower_vehicle_and_remove_jack_stands: "perfil",
  remove_filler_cap: "motor",
  drain_engine_oil: "bajos",
  install_new_gasket: "bajos",
  install_drain_plug: "bajos",
  torque_drain_plug: "bajos",
  remove_oil_filter: "motor",
  loosen_filter_union: "motor",
  install_filter_union: "motor",
  torque_filter_union: "motor",
  clean_filter_seat: "motor",
  lubricate_filter_gasket: "motor",
  install_oil_filter: "motor",
  torque_oil_filter: "motor",
  fill_engine_oil: "motor",
  install_filler_cap: "motor",
  start_engine_for_leak_check: "marcha",
  inspect_oil_leaks: "bajos",
  stop_engine_wait: "marcha",
  check_oil_level: "motor",
});

// Al elegir una herramienta en el cinturón se acerca la cámara a su zona de trabajo (solo las que
// tienen una zona clara; el resto conserva el encuadre del paso).
const JUEGO_CAMARA_POR_HERRAMIENTA = Object.freeze({
  "tool.jack": "perfil",
  "tool.jack_stands": "perfil",
  "tool.wheel_chocks": "perfil",
  "tool.drain_tray": "bajos",
  "tool.funnel": "motor",
});

// Títulos cortos y línea de instrucción en lenguaje llano (presentación; el texto completo del
// paso completo y sus pistas están en «?»). Clave: sufijo del id del paso.
const JUEGO_STEP_TITLES = Object.freeze({
  prepare_vehicle: "Prepara el vehículo",
  place_jack_stands: "Coloca gato y soportes",
  remove_filler_cap: "Quita la tapa de llenado",
  drain_engine_oil: "Vacía el aceite usado",
  install_new_gasket: "Junta nueva del tapón",
  install_drain_plug: "Coloca el tapón de vaciado",
  torque_drain_plug: "Aprieta el tapón de vaciado",
  remove_oil_filter: "Extrae el filtro de aceite",
  loosen_filter_union: "Extrae la unión del filtro",
  install_filter_union: "Coloca la unión del filtro",
  torque_filter_union: "Aprieta la unión del filtro",
  clean_filter_seat: "Limpia el asiento del filtro",
  lubricate_filter_gasket: "Lubrica la goma del filtro",
  install_oil_filter: "Coloca el filtro nuevo",
  torque_oil_filter: "Aprieta el filtro de aceite",
  fill_engine_oil: "Añade aceite nuevo",
  install_filler_cap: "Coloca la tapa de llenado",
  lower_vehicle_and_remove_jack_stands: "Baja el vehículo",
  start_engine_for_leak_check: "Arranca el motor",
  inspect_oil_leaks: "Comprueba fugas de aceite",
  stop_engine_wait: "Para el motor y espera",
  check_oil_level: "Comprueba el nivel de aceite",
  final_verification: "Verificación final",
});

const JUEGO_STEP_LINES = Object.freeze({
  prepare_vehicle: "Marca las seis condiciones y pulsa «Comprobar».",
  place_jack_stands: "Elige «Soportes» y haz clic en un punto de apoyo del faldón.",
  remove_filler_cap: "Haz clic en la tapa amarilla del motor.",
  drain_engine_oil: "Elige «Bandeja» y haz clic en el tapón de vaciado, bajo el cárter.",
  install_new_gasket: "Haz clic en el tapón de vaciado para poner la junta nueva.",
  install_drain_plug: "Haz clic en el tapón de vaciado para enroscarlo.",
  torque_drain_plug: "Elige «Llave dinamométrica» y haz clic en el tapón.",
  remove_oil_filter: "Elige la SST del filtro y haz clic en el filtro de aceite.",
  loosen_filter_union: "Elige «Llave de mano» y haz clic en la unión del filtro.",
  install_filter_union: "Con «Llave de mano», haz clic en la unión para colocarla.",
  torque_filter_union: "Elige «Llave dinamométrica» y haz clic en la unión.",
  clean_filter_seat: "Haz clic en la unión del filtro para limpiar el asiento.",
  lubricate_filter_gasket: "Haz clic en el filtro nuevo para lubricar la goma.",
  install_oil_filter: "Haz clic en el asiento del filtro para enroscar el filtro nuevo.",
  torque_oil_filter: "Elige la SST del filtro y haz clic en el filtro.",
  fill_engine_oil: "Elige «Embudo» y haz clic en la boca de llenado.",
  install_filler_cap: "Haz clic en la boca de llenado para colocar la tapa.",
  lower_vehicle_and_remove_jack_stands: "Elige «Soportes» y haz clic en un punto de apoyo para bajar.",
  start_engine_for_leak_check: "Pulsa «Arrancar motor».",
  inspect_oil_leaks: "Con el motor en marcha, haz clic en el cárter para revisar fugas.",
  stop_engine_wait: "Pulsa «Parar motor» y espera.",
  check_oil_level: "Haz clic en la varilla y lee el nivel (entre L y F).",
  final_verification: "Marca las comprobaciones finales y pulsa «Comprobar».",
});

// Nombres cortos de herramienta (sin ids ni jerga) para el cinturón.
const JUEGO_TOOL_SHORT = Object.freeze({
  "tool.jack": "Gato de taller",
  "tool.jack_stands": "Soportes",
  "tool.wheel_chocks": "Calzos",
  "tool.torque_wrench": "Llave dinamométrica",
  "tool.oil_filter_wrench_sst": "SST del filtro",
  "tool.wrench": "Llave de mano",
  "tool.drain_tray": "Bandeja",
  "tool.funnel": "Embudo",
  "tool.rag": "Trapo",
  "tool.oil_resistant_gloves": "Guantes",
  "tool.protective_clothing": "Ropa protectora",
});

// --- Herramienta en mano y gestos ilustrativos (GT-138) --------------------------------------
// Formas de herramienta que el visor sabe montar sobre una pieza del vano (mismos nombres que el
// carro). El gesto se deriva de la acción que el núcleo ha aceptado; es solo presentación.
const JUEGO_HAND_TOOL_KINDS = Object.freeze(["llave_dinamometrica", "llave_especial", "llave", "trapo"]);

const JUEGO_GESTURE_BY_ACTION = Object.freeze({
  torque: "girar",
  remove: "extraer",
  loosen: "extraer",
  install: "colocar",
  drain: "vaciar",
  fill: "llenar",
  clean: "limpiar",
  lubricate: "lubricar",
  inspect: "inspeccionar",
});

function toolKindForId(toolId) {
  if (typeof toolId !== "string" || toolId === "") return null;
  for (const tool of workshopTools()) {
    if (tool.id === toolId && typeof tool.kind === "string") return tool.kind;
  }
  return null;
}

// Gesto ilustrativo a partir de la acción aceptada (tipo, objetivo y herramienta que declara el
// plan). Si la acción no tiene gesto (verify, elevar/bajar, motor) devuelve null. No se envía
// ningún valor técnico al visor: solo pieza, gesto y forma de herramienta.
function juegoUseForAction(action) {
  if (action === null || typeof action !== "object") return null;
  const gesture = JUEGO_GESTURE_BY_ACTION[action.type];
  if (gesture === undefined) return null;
  const target = typeof action.target === "string" ? action.target : "";
  const part = JUEGO_ACTIVE_PART_BY_TARGET[target] !== undefined ? JUEGO_ACTIVE_PART_BY_TARGET[target] : null;
  if (part === null) return null;
  let toolKind = toolKindForId(action.tool);
  if (toolKind === null) {
    if (gesture === "limpiar") toolKind = "trapo";
    else if (gesture === "llenar") toolKind = "embudo";
    else if (gesture === "vaciar") toolKind = "bandeja";
    else if (gesture === "inspeccionar" && part === "carter") toolKind = "trapo";
  }
  return { part: part, gesture: gesture, toolKind: toolKind };
}

// Etiquetas en lenguaje llano de los estados de dominio que aparecen en las comprobaciones.
const JUEGO_STATE_LABELS = Object.freeze({
  "vehicle.supported_on_jack_stands": "Vehículo elevado sobre soportes",
  "vehicle.parking_brake_set": "Freno de mano puesto",
  "vehicle.shift_in_park": "Palanca en P",
  "vehicle.shift_in_reverse": "Palanca en R",
  "vehicle.engine_off": "Motor apagado",
  "vehicle.level_hard_surface": "Superficie llana y firme",
  "vehicle.wheel_chocks_placed": "Calzos colocados",
  "vehicle.unloaded": "Vehículo sin carga",
  "engine.oil_filler_cap_removed": "Tapa de llenado extraída",
  "engine.oil_drained": "Aceite usado vaciado",
  "engine.oil_drain_plug_gasket_installed": "Junta nueva colocada",
  "engine.oil_drain_plug_installed": "Tapón de vaciado colocado",
  "engine.oil_drain_plug_torqued": "Tapón de vaciado apretado",
  "engine.oil_filter_removed": "Filtro de aceite extraído",
  "engine.oil_filter_union_removed": "Unión del filtro extraída",
  "engine.oil_filter_union_installed": "Unión del filtro colocada",
  "engine.oil_filter_union_torqued": "Unión del filtro apretada",
  "engine.oil_filter_seat_clean": "Asiento del filtro limpio",
  "engine.oil_filter_gasket_lubricated": "Goma del filtro lubricada",
  "engine.oil_filter_installed": "Filtro de aceite colocado",
  "engine.oil_filter_torqued": "Filtro de aceite apretado",
  "engine.oil_filled": "Aceite nuevo añadido",
  "engine.oil_filler_cap_installed": "Tapa de llenado colocada",
  "engine.oil_engine_started_for_leaks": "Motor arrancado para comprobar fugas",
  "engine.oil_leaks_checked": "Comprobado que no hay fugas",
  "engine.oil_engine_stopped_for_level": "Motor parado y espera completada",
  "engine.oil_level_checked": "Nivel de aceite comprobado",
});

// Etiqueta corta de la acción para el botón de respaldo (cuando no hay escena 3D interactiva).
const JUEGO_ACTION_LABELS = Object.freeze({
  place_tool: "Colocar",
  lower_vehicle: "Bajar",
  remove: "Extraer",
  install: "Instalar",
  loosen: "Extraer",
  drain: "Vaciar",
  torque: "Apretar",
  clean: "Limpiar",
  lubricate: "Lubricar",
  fill: "Añadir aceite",
  inspect: "Comprobar",
  start_engine: "Arrancar motor",
  stop_engine: "Parar motor",
});

const JUEGO_TARGET_SHORT = Object.freeze({
  "lift.support_points": "gato y soportes",
  "engine.oil_filler_cap": "tapa de llenado",
  "engine.oil_drain_plug": "tapón de vaciado",
  "engine.oil_drain_plug_gasket": "junta del tapón",
  "engine.oil_filter": "filtro de aceite",
  "engine.oil_filter_union": "unión del filtro",
  "engine.oil_pan": "cárter",
  "engine.oil_level_dipstick": "varilla de nivel",
  "engine.oil_circuit": "motor",
});

function resetJuego() {
  app.juego.hoodManual = null;
  app.juego.selectedToolId = null;
  app.juego.verify = {};
  app.juego.menuOpen = false;
  app.juego.infoOpen = false;
  app.juego.helpOpen = false;
  app.juego.stepKey = null;
  app.juego.focusKey = null;
  app.juego.cameraPreset = "general";
  app.juego.cameraWant = { preset: "general", seq: 0 };
  app.juego.cameraSent = -1;
  app.juego.cameraStepKey = null;
  app.juego.cameraToolId = null;
  app.juego.cameraOpen = false;
  app.juego.hint = null;
  app.juego.lastFeedback = null;
  app.juego.use = null;
  app.juego.useSeq = 0;
  app.juego.useKey = null;
  app.juego.helpViews = 0;
  app.juego.hintKey = null;
  app.juego.showcaseSent = false;
  app.juego.focusHelp = false;
  app.juego.helpReturn = null;
  app.juego.returnFocus = null;
}

// El modo juego solo existe para un pack con modelo 3D enlazado en la presentación y una sesión
// real abierta. En modo consulta (pack no ejecutable) la vista única muestra el motivo real
// (fail-closed) sin controles que permitan iniciar ni simular.
function juegoDisponible() {
  return app.mode === "sesion" && app.state !== null && app.sessionId !== null && app.viewer3d !== null && app.viewer3d.binding !== null;
}

// La vista única de la aplicación ES el modo juego: no hay una segunda vista que active o
// desactive el HUD.
function juegoActivo() {
  return juegoDisponible();
}

// ¿La escena 3D se puede pulsar? (modelo fiel dibujado en 3D). Si no, el panel inferior ofrece un
// botón de acción equivalente para que el trabajo se pueda completar igualmente.
function juegoEscenaFiel() {
  const v3 = app.viewer3d;
  if (v3 === null || v3.viewer === null || v3.model !== "fiel") return false;
  if (typeof v3.viewer.getState !== "function") return false;
  try {
    const st = v3.viewer.getState();
    return st !== null && st !== undefined && st.mode === "3d";
  } catch (err) {
    return false;
  }
}

function activeStepKey() {
  if (app.state === null) return "none";
  const step = activeStepObject();
  return step !== null ? "step:" + step.id : "status:" + String(app.state.status);
}

function activeStepObject() {
  if (app.state === null) return null;
  const index = activeIndex();
  if (index < 0) return null;
  return stepsOf()[index] ?? null;
}

function stepSuffix(step) {
  return String(step.id).split(".").pop();
}

function shortTitle(step) {
  const suffix = stepSuffix(step);
  if (JUEGO_STEP_TITLES[suffix] !== undefined) return JUEGO_STEP_TITLES[suffix];
  const title = String(step.title);
  const cut = title.split(/[(:.]/)[0].trim();
  return cut.length > 42 ? cut.slice(0, 42) + "…" : cut;
}

function shortLine(step) {
  const suffix = stepSuffix(step);
  if (JUEGO_STEP_LINES[suffix] !== undefined) return JUEGO_STEP_LINES[suffix];
  const text = String(step.instruction);
  const first = text.split(/(?<=\.)\s/)[0];
  return first.length > 140 ? first.slice(0, 137) + "…" : first;
}

function shortToolName(toolId) {
  if (typeof toolId !== "string") return "";
  if (JUEGO_TOOL_SHORT[toolId] !== undefined) return JUEGO_TOOL_SHORT[toolId];
  const tool = toolById(toolId);
  if (tool !== null && typeof tool.name === "string") {
    const short = tool.name.split("(")[0].trim();
    return short.length > 26 ? short.slice(0, 26) + "…" : short;
  }
  return "Herramienta";
}

// Par de apriete guiado (GT-135). En un paso `torque`, la UI lee la spec que referencia el propio
// paso (@spec(...) en parameters.torque) desde el plan de la sesión: nunca hay un valor escrito
// en el código. Si la spec falta o no está `verified`, se avisa y no se muestra un valor usable:
// la decisión de bloquear sigue siendo del núcleo (el visor y la UI solo presentan).
function torqueInfoForStep(step) {
  if (step === null || step === undefined || step.action_type !== "torque") return null;
  const params = step.parameters !== null && step.parameters !== undefined && typeof step.parameters === "object" ? step.parameters : {};
  const specId = parseSpecRef(params.torque);
  const spec = specId === null ? null : specById(specId);
  return { spec: spec, verified: spec !== null && spec.status === "verified" };
}

function torqueSpecSourceIds(spec) {
  const refs = spec !== null && spec !== undefined && Array.isArray(spec.source_refs) ? spec.source_refs : [];
  return refs.filter((id) => typeof id === "string" && id.length > 0);
}

function torqueSpecTitle(spec) {
  const label = spec !== null && typeof spec.label === "string" && spec.label.trim() !== "" ? spec.label.trim() : "Par de apriete";
  const refs = torqueSpecSourceIds(spec);
  const sources = refs.map((id) => sourceById(id)).filter((s) => s !== null);
  const sourceLine = sources.length > 0 ? sources.map(sourceText).join(" | ") : refs.join(", ");
  return sourceLine === "" ? label : label + " — " + sourceLine;
}

// Fuente corta legible para el chip (p. ej. «RM2098-ES»): encabezado del título de la fuente del
// catálogo. No se muestran identificadores internos (S-…): si no hay fuente resuelta se indica.
function sourceShortLabel(source) {
  if (source === null || source === undefined) return null;
  if (typeof source.title === "string" && source.title.trim() !== "") {
    const head = source.title.trim().split(" · ")[0].trim();
    if (head !== "") return head;
  }
  if (typeof source.publisher === "string" && source.publisher.trim() !== "") return source.publisher.trim();
  return null;
}

function torqueShortSource(spec) {
  const refs = torqueSpecSourceIds(spec);
  const labels = refs.map((id) => sourceShortLabel(sourceById(id))).filter((x) => x !== null && x !== "");
  if (labels.length > 0) return labels.join(", ");
  return refs.length === 0 ? "fuente no declarada" : refs.join(", ");
}

// Tolerancia de la spec de par, solo si la declara (hoy ninguna la declara; no se inventa nada).
function torqueToleranceText(spec) {
  const tol = spec !== null && spec !== undefined && spec.tolerance !== null && typeof spec.tolerance === "object" ? spec.tolerance : null;
  if (tol === null) return null;
  const unit = typeof tol.unit === "string" && tol.unit !== "" ? " " + tol.unit : "";
  if (tol.kind === "symmetric" && typeof tol.value === "number" && Number.isFinite(tol.value)) return "tolerancia ± " + String(tol.value) + unit;
  if (typeof tol.min === "number" && Number.isFinite(tol.min) && typeof tol.max === "number" && Number.isFinite(tol.max)) return "tolerancia " + String(tol.min) + "–" + String(tol.max) + unit;
  return null;
}

// Pinta el chip de par de apriete del paso activo (o lo oculta si el paso no es de apriete o la
// sesión no está en curso). El valor, la unidad, la tolerancia (si existe) y la fuente salen del
// plan de la sesión. El chip es una región viva (role="status") y ofrece un botón «Ver fuente»
// que abre la ayuda con la ficha completa (accesible con teclado y táctil, sin depender del hover).
function renderJuegoSpec(step, active) {
  const el = byId("juego-spec");
  if (el === null) return;
  const info = active ? torqueInfoForStep(step) : null;
  // Firma de presentación del chip: estado, valor, unidad, fuente corta, tolerancia y title. Si no
  // cambia, NO se reconstruye el contenido (P3-02): la región viva (aria-live) no se re-anuncia en
  // interacciones que no cambian de paso y el botón «Ver fuente» conserva su nodo y su foco.
  let view = null;
  let signature = "oculto";
  if (info !== null) {
    if (info.verified && info.spec !== null) {
      const spec = info.spec;
      const unit = typeof spec.unit === "string" && spec.unit !== "" ? " " + spec.unit : "";
      view = {
        kind: "verified",
        title: torqueSpecTitle(spec),
        value: "Par de apriete: " + String(spec.value) + unit,
        detail: "verificado · " + torqueShortSource(spec),
        tolerance: torqueToleranceText(spec),
      };
      signature = JSON.stringify(view);
    } else {
      view = { kind: "unverified" };
      signature = "unverified";
    }
  }
  if (el.getAttribute("data-firma") === signature) {
    // Sin cambios de contenido: solo se vuelve a registrar el botón para que la restauración de
    // foco (p. ej. al cerrar la ayuda) lo encuentre tras reiniciar app.focusTargets en cada render.
    if (view !== null && view.kind === "verified" && el.__gtSpecBtn !== undefined && el.__gtSpecBtn !== null) {
      registerFocusTarget("juego:spec-ayuda", el.__gtSpecBtn);
    }
    return;
  }
  el.setAttribute("data-firma", signature);
  el.__gtSpecBtn = null;
  clear(el);
  if (view === null) {
    el.hidden = true;
    el.removeAttribute("data-kind");
    el.removeAttribute("title");
    return;
  }
  el.hidden = false;
  if (view.kind === "verified") {
    el.setAttribute("data-kind", "verified");
    el.setAttribute("title", view.title);
    el.appendChild(icon("torque-wrench"));
    el.appendChild(h("span", { class: "juego-spec-valor", text: view.value }));
    el.appendChild(h("span", { class: "juego-spec-detalle", text: view.detail }));
    if (view.tolerance !== null) el.appendChild(h("span", { class: "juego-spec-tol", text: view.tolerance }));
    const btn = registerFocusTarget("juego:spec-ayuda", h("button", {
      type: "button",
      class: "juego-spec-mas",
      "data-focus-key": "juego:spec-ayuda",
      "aria-label": "Ver el par de apriete y su fuente en la ayuda del paso",
      text: "Ver fuente",
      onclick: () => {
        if (app.state !== null && (app.state.status === "in_progress" || app.state.status === "ready")) app.juego.helpViews = (app.juego.helpViews ?? 0) + 1;
        app.juego.helpOpen = true;
        app.juego.menuOpen = false;
        app.juego.infoOpen = false;
        app.juego.cameraOpen = false;
        app.juego.helpReturn = { key: "juego:spec-ayuda" };
        app.juego.focusHelp = true;
        render();
      },
    }));
    el.__gtSpecBtn = btn;
    el.appendChild(btn);
  } else {
    el.setAttribute("data-kind", "unverified");
    el.removeAttribute("title");
    el.appendChild(icon("alert"));
    el.appendChild(h("span", { class: "juego-spec-valor", text: "Par sin verificar en el pack: el apriete no se puede completar." }));
  }
}

function juegoPackName() {
  const cat = app.catalog;
  if (cat === null) return "GT86";
  if (cat.pack_id === "toyota-gt86-zn6") return "Toyota GT86";
  return typeof cat.title === "string" && cat.title !== "" ? cat.title : String(cat.pack_id);
}

function stateLabel(stateId, expected) {
  if (stateId === "vehicle.supported_on_jack_stands" && expected === false) return "Vehículo en el suelo (sin soportes)";
  if (JUEGO_STATE_LABELS[stateId] !== undefined) return JUEGO_STATE_LABELS[stateId];
  return String(stateId).replace(/^[a-z]+\./, "").replace(/[._]+/g, " ");
}

function setJuegoHint(kind, text) {
  app.juego.hint = text === null || text === undefined || text === "" ? null : { kind: kind || "info", text: String(text) };
  app.juego.hintKey = app.juego.hint === null ? null : activeStepKey();
}

// Mensaje corto y en lenguaje llano a partir del feedback del núcleo (sin códigos crudos).
function plainReason(f) {
  if (f === null || f === undefined) return "No hay detalle.";
  let msg = typeof f.message === "string" && f.message.trim() !== "" ? f.message.trim() : "La acción no se pudo completar.";
  const dot = msg.indexOf(". ");
  if (dot > 20) msg = msg.slice(0, dot + 1);
  if (msg.length > 150) msg = msg.slice(0, 147) + "…";
  return msg;
}

function juegoAfterAction(action, beforeKey) {
  const f = app.feedback;
  if (f === null || f === undefined) return;
  const type = action && typeof action.type === "string" ? action.type : "";
  if (f.outcome === "accepted") {
    const use = juegoUseForAction(action);
    if (use !== null) {
      app.juego.useSeq = (app.juego.useSeq ?? 0) + 1;
      app.juego.use = { part: use.part, gesture: use.gesture, toolKind: use.toolKind, seq: app.juego.useSeq };
      app.juego.useKey = activeStepKey();
    }
    if (type === "start_session") { setJuegoHint("ok", "Sesión iniciada."); return; }
    if (type === "skip_step") { setJuegoHint("ok", "Paso omitido."); return; }
    // GT-159: el núcleo acepta abort_session (outcome accepted) y deja la sesión en estado
    // terminal; la pista debe reflejar el aborto y no el genérico «Hecho.» de la acción anterior.
    if (type === "abort_session" || (app.state !== null && app.state.status === "aborted")) { setJuegoHint("info", "Sesión abortada."); return; }
    if (app.state !== null && app.state.status === "completed") { setJuegoHint("ok", "Trabajo completado. Puedes exportar el informe desde ☰."); return; }
    // El título del paso nuevo ya aparece en el panel: la pista solo confirma «Hecho.» (sin
    // duplicar la instrucción larga).
    setJuegoHint("ok", "Hecho.");
    return;
  }
  if (f.outcome === "blocked") { setJuegoHint("error", plainReason(f) + " Abre «?» para ver el detalle."); return; }
  if (f.outcome === "rejected") {
    if (type === "abort_session") { setJuegoHint("info", "Sesión abortada."); return; }
    setJuegoHint("error", plainReason(f) + " Abre «?» para ver el detalle.");
    return;
  }
  if (f.outcome === "info") setJuegoHint("info", plainReason(f));
}

// Condiciones de una comprobación (paso verify): se derivan del plan que devuelve el núcleo.
// Son la confirmación de la persona; la validación real la hace sim-core al recibir la acción.
function verifyConditions(step) {
  const out = [];
  const seen = {};
  const push = (key, label, expected) => {
    if (seen[key] === true) return;
    seen[key] = true;
    out.push({ key: key, label: label, expected: expected === true });
  };
  const checks = Array.isArray(step.checks) ? step.checks : [];
  for (const check of checks) {
    if (check === null || typeof check !== "object") continue;
    if (check.type === "state") {
      push("s:" + check.state + "=" + String(check.equals), stateLabel(check.state, check.equals === true), check.equals === true);
    } else if (check.type === "safety_gate") {
      const rule = String(check.rule);
      const pos = rule.indexOf("==");
      const stateId = (pos === -1 ? rule : rule.slice(0, pos)).trim();
      const expected = pos === -1 ? true : rule.slice(pos + 2).trim() === "true";
      push("s:" + stateId + "=" + String(expected), stateLabel(stateId, expected), expected);
    }
  }
  if (out.length === 0) {
    const effects = Array.isArray(step.effects) ? step.effects : [];
    for (const eff of effects) {
      const stateId = typeof eff === "string" ? eff : eff && typeof eff.state === "string" ? eff.state : null;
      const expected = typeof eff === "string" ? true : eff && eff.value === true;
      if (stateId !== null) push("s:" + stateId + "=" + String(expected), stateLabel(stateId, expected), expected);
    }
  }
  return out;
}

function verifyNote(step) {
  const suffix = stepSuffix(step);
  if (suffix === "prepare_vehicle") return "Si alguna condición no se cumple, no eleves el vehículo ni trabajes debajo.";
  if (suffix === "final_verification") return "Cierra el paso solo si todo es correcto. El motor comprueba el estado real.";
  return "El motor comprueba el estado real; confirma solo si es correcto.";
}

// Acción real del paso activo, construida igual que el formulario clásico (valores declarados en
// el plan, incluidas las referencias @spec que el núcleo resuelve). No se valida nada aquí.
function buildActionForStep(step) {
  const action = { type: step.action_type };
  if (typeof step.target === "string" && step.target !== "") action.target = step.target;
  if (typeof step.tool === "string" && step.tool.length > 0) action.tool = step.tool;
  const parameters = {};
  const declared = step.parameters !== null && typeof step.parameters === "object" ? step.parameters : {};
  for (const key of Object.keys(declared)) parameters[key] = declared[key];
  action.parameters = parameters;
  return action;
}

function pieceMatchesStep(pieceId, step) {
  const accepted = JUEGO_PIECES_BY_TARGET[step.target];
  if (accepted === undefined) return false;
  return accepted.indexOf(pieceId) !== -1;
}

function executeStepAction(step) {
  if (typeof step.tool === "string" && step.tool.length > 0 && app.juego.selectedToolId !== step.tool) {
    setJuegoHint("warn", "Elige la herramienta: " + shortToolName(step.tool) + ".");
    render();
    return;
  }
  sendAction(buildActionForStep(step));
}

// Nombres en lenguaje llano de las piezas del vano y de los puntos de apoyo (solo presentación:
// se usan en la pista cuando se pulsa una pieza que no toca en el paso activo).
const JUEGO_PIECE_NAMES = Object.freeze({
  tapa_llenado: "Tapa de llenado",
  varilla_nivel: "Varilla de nivel",
  filtro_aceite: "Filtro de aceite",
  union_filtro: "Unión del filtro",
  carter: "Cárter de aceite",
  tapon_vaciado: "Tapón de vaciado",
  motor: "Motor",
  apoyo: "Punto de apoyo",
});

function juegoPieceName(pieceId, fallbackLabel) {
  if (typeof pieceId !== "string" || pieceId === "") return null;
  if (JUEGO_PIECE_NAMES[pieceId] !== undefined) return JUEGO_PIECE_NAMES[pieceId];
  if (typeof fallbackLabel === "string" && fallbackLabel.trim() !== "") return fallbackLabel.trim();
  if (app.viewer3d !== null && Array.isArray(app.viewer3d.hotspots)) {
    const spot = app.viewer3d.hotspots.find((h) => h !== null && h !== undefined && h.id === pieceId);
    if (spot !== undefined && typeof spot.label === "string" && spot.label.trim() !== "") return spot.label.trim();
  }
  return null;
}

// Clase CSS de animación que se reinicia aunque el nodo sea estático (si el DOM de prueba no
// tiene classList, no hace nada: la animación es solo presentación y nunca bloquea nada).
function restartCssClass(el, cls) {
  if (el === null || el === undefined) return;
  if (el.classList === null || el.classList === undefined || typeof el.classList.add !== "function") return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

// Resumen de resultados y logros («perks») al completar. Es SOLO PRESENTACIÓN: se deriva de los
// pasos y eventos reales que devuelve el núcleo (state.steps / state.events) y de un contador
// local de ayuda que no se guarda; no es una nota oficial ni se persiste entre sesiones. En modo
// examen (session.mode === "exam") no se muestran medallas lúdicas ni contadores de ayuda.
function juegoResumen(st) {
  if (st === null || st === undefined || st.status !== "completed") return null;
  const steps = Array.isArray(st.steps) ? st.steps : [];
  const total = steps.length;
  let done = 0;
  let skipped = 0;
  for (const s of steps) {
    if (s === null || typeof s !== "object") continue;
    if (s.status === "done") done += 1;
    else if (s.status === "skipped") skipped += 1;
  }
  const events = Array.isArray(st.events) ? st.events : [];
  let rejected = 0;
  let blocked = 0;
  let failed = 0;
  for (const ev of events) {
    if (ev === null || typeof ev !== "object") continue;
    const type = typeof ev.type === "string" ? ev.type : "";
    if (type === "ActionRejected") rejected += 1;
    else if (type === "SafetyBlocked" || type === "MissingVerifiedSpec") blocked += 1;
    else if (type === "StepFailed") failed += 1;
  }
  const help = typeof app.juego.helpViews === "number" && app.juego.helpViews > 0 ? app.juego.helpViews : 0;
  const mode = st.session !== null && st.session !== undefined && typeof st.session.mode === "string" ? st.session.mode : "learn";
  const exam = mode === "exam";
  const badges = [];
  if (!exam) {
    badges.push({ id: "completa", label: "Sesión completa" });
    if (rejected === 0 && blocked === 0 && failed === 0) badges.push({ id: "sin-rechazos", label: "Sin rechazos" });
    if (skipped === 0) badges.push({ id: "sin-omitir", label: "Sin omitir pasos" });
    if (help === 0) badges.push({ id: "sin-ayuda", label: "Sin ayuda" });
  }
  return { total: total, done: done, skipped: skipped, rejected: rejected, blocked: blocked, failed: failed, help: help, exam: exam, mode: mode, badges: badges };
}

// Pinta el resumen de resultados al completar. Región con data-firma: si el contenido no cambia
// no se reconstruye (no se re-anuncia ni se pierde el foco de sus botones).
function renderJuegoResumen(st) {
  const el = byId("juego-resumen");
  if (el === null) return;
  const res = juegoResumen(st);
  if (res === null) {
    if (el.getAttribute("data-firma") !== "oculto") {
      el.setAttribute("data-firma", "oculto");
      clear(el);
      el.__gtResumenBtns = null;
    }
    el.hidden = true;
    return;
  }
  const firma = JSON.stringify(res);
  if (el.getAttribute("data-firma") === firma) {
    // Si el resumen ya estaba pintado con la misma firma (mismo estado), se muestra de nuevo sin
    // reconstruir la región viva (no se re-anuncia ni se pierde el foco de sus botones; los
    // objetivos de foco se re-registran).
    el.hidden = false;
    if (el.__gtResumenBtns !== undefined && el.__gtResumenBtns !== null) {
      for (const entry of el.__gtResumenBtns) registerFocusTarget(entry[0], entry[1]);
    }
    return;
  }
  el.setAttribute("data-firma", firma);
  clear(el);
  el.hidden = false;
  el.appendChild(h("p", { class: "juego-resumen-titulo", text: res.exam ? "Sesión completada" : "Resumen de la sesión" }));
  const lista = h("ul", { class: "juego-resumen-datos" });
  lista.appendChild(h("li", { text: "Pasos completados: " + String(res.done) + "/" + String(res.total) }));
  lista.appendChild(h("li", { text: "Pasos omitidos: " + String(res.skipped) }));
  if (!res.exam) {
    lista.appendChild(h("li", { text: "Rechazos del núcleo: " + String(res.rejected) }));
    if (res.blocked > 0) lista.appendChild(h("li", { text: "Bloqueos de seguridad o de especificación: " + String(res.blocked) }));
    if (res.failed > 0) lista.appendChild(h("li", { text: "Intentos fallidos: " + String(res.failed) }));
    lista.appendChild(h("li", { text: "Consultas de ayuda: " + String(res.help) }));
  }
  el.appendChild(lista);
  if (res.badges.length > 0) {
    const medallas = h("ul", { class: "juego-medallas", "aria-label": "Logros de la sesión (presentación)" });
    for (const badge of res.badges) {
      medallas.appendChild(h("li", { class: "juego-medalla", "data-medalla": badge.id, text: badge.label }));
    }
    el.appendChild(medallas);
  }
  el.appendChild(h("p", {
    class: "juego-resumen-nota",
    text: res.exam
      ? "Resumen de presentación: no es una nota oficial ni se guarda entre sesiones."
      : "Resumen de presentación (logros lúdicos): no es una nota oficial ni se guarda entre sesiones.",
  }));
  const botones = [];
  const acciones = h("div", { class: "juego-resumen-acciones" });
  const md = registerFocusTarget("juego:resumen:md", h("button", {
    type: "button",
    class: "juego-accion-sec",
    "data-focus-key": "juego:resumen:md",
    text: "Exportar informe (Markdown)",
    onclick: () => { exportReport("markdown"); },
  }));
  const json = registerFocusTarget("juego:resumen:json", h("button", {
    type: "button",
    class: "juego-accion-sec",
    "data-focus-key": "juego:resumen:json",
    text: "Exportar checklist (JSON)",
    onclick: () => { exportReport("json"); },
  }));
  acciones.appendChild(md);
  acciones.appendChild(json);
  el.appendChild(acciones);
  botones.push(["juego:resumen:md", md]);
  botones.push(["juego:resumen:json", json]);
  el.__gtResumenBtns = botones;
}

// Clic sobre una pieza de la escena (hotspot o canvas). En el modo juego solo actúa si la pieza
// toca en el paso activo y la herramienta elegida es la que el plan declara para el paso.
function handlePieceClick(pieceId, label) {
  if (!juegoActivo()) return;
  const st = app.state;
  if (st.status === "ready") { setJuegoHint("warn", "Pulsa «Empezar» para iniciar."); render(); return; }
  const step = activeStepObject();
  if (step === null || st.status !== "in_progress") { setJuegoHint("warn", "No hay ningún paso activo."); render(); return; }
  if (step.action_type === "verify") { setJuegoHint("info", "Marca las condiciones y pulsa «Comprobar»."); render(); return; }
  if (!pieceMatchesStep(pieceId, step)) {
    // La instrucción del paso ya está en el panel: la pista dice qué pieza es y que no toca ahora.
    const name = juegoPieceName(pieceId, label);
    setJuegoHint("warn", name === null ? "Esa pieza no toca ahora." : "Esa pieza no toca ahora: " + name + ".");
    render();
    return;
  }
  executeStepAction(step);
}

function onScenePick(info) {
  if (!juegoActivo() || info === null || info === undefined) return;
  if (info.kind === "hood") { toggleJuegoHood(); return; }
  if (info.kind === "support") { handlePieceClick("apoyo", info.label); return; }
  if (info.kind === "part") handlePieceClick(String(info.partId), info.label);
}

function onHotspotClick(hotspot) {
  if (!juegoActivo() || hotspot === null || hotspot === undefined) return;
  handlePieceClick(hotspot.support === true ? "apoyo" : String(hotspot.id), hotspot.label);
}


function juegoHoodOpen() {
  if (app.juego.hoodManual !== null) return app.juego.hoodManual === true;
  const step = activeStepObject();
  return step !== null && app.state !== null && app.state.status === "in_progress" && JUEGO_BAY_TARGETS.indexOf(step.target) !== -1;
}

function toggleJuegoHood() {
  const wasOpen = juegoHoodOpen();
  app.juego.hoodManual = !wasOpen;
  app.juego.hint = null;
  // Al abrir el capó a mano, la cámara pasa a «Motor»; al cerrarlo, vuelve a «General».
  setJuegoCamera(wasOpen ? "general" : "motor");
  render();
}

// Estado visual del vano derivado de los estados de dominio que devuelve el núcleo
// (state.domainStates). Si un estado no llega, la pieza se queda en su estado inicial.
function bayInputFromSession() {
  const ds = app.state !== null && app.state.domainStates !== null && typeof app.state.domainStates === "object" ? app.state.domainStates : {};
  const on = (key) => ds[key] === true;
  const step = activeStepObject();
  const inProgress = app.state !== null && app.state.status === "in_progress" && step !== null;
  const target = inProgress ? step.target : null;
  const action = inProgress ? step.action_type : null;
  const suffix = inProgress ? stepSuffix(step) : "";
  const raised = on("vehicle.supported_on_jack_stands");
  const oilDrained = on("engine.oil_drained");
  const filled = on("engine.oil_filled");
  const capInstalled = on("engine.oil_filler_cap_installed");
  const filterNew = on("engine.oil_filter_gasket_lubricated") || on("engine.oil_filter_installed") || on("engine.oil_filter_torqued") || suffix === "lubricate_filter_gasket";
  const activePart = target !== null && JUEGO_ACTIVE_PART_BY_TARGET[target] !== undefined ? JUEGO_ACTIVE_PART_BY_TARGET[target] : null;
  // Herramienta elegida en el cinturón: se muestra sobre la pieza solo si es la que el plan pide
  // para el paso (o si el paso no exige herramienta; el visor descarta formas que no encajan).
  // Si la herramienta no es la requerida, no se monta nada y la pista dice cuál elegir.
  let tool = null;
  if (inProgress && activePart !== null) {
    const selectedId = app.juego.selectedToolId;
    const selectedKind = selectedId === null ? null : toolKindForId(selectedId);
    const requiredId = typeof step.tool === "string" && step.tool.length > 0 ? step.tool : null;
    const allowed = requiredId !== null ? selectedId === requiredId : true;
    if (allowed && selectedKind !== null && JUEGO_HAND_TOOL_KINDS.indexOf(selectedKind) !== -1) {
      tool = { kind: selectedKind, part: activePart };
    }
  }
  // Gesto ilustrativo de la última acción aceptada por el núcleo (el visor lo reproduce una sola
  // vez por secuencia). Solo se envía si sigue siendo la pieza activa del paso: un gesto de una
  // pieza que ya no toca no se arrastra como resto visual al paso nuevo. Al completar no hay gesto.
  const pendingUse = inProgress ? app.juego.use : null;
  const use = pendingUse !== null && activePart !== null && pendingUse.part === activePart ? pendingUse : null;
  return {
    known: true,
    activePart: activePart,
    tool: tool,
    use: use,
    capRemoved: on("engine.oil_filler_cap_removed") && !capInstalled,
    dipstickPulled: target === "engine.oil_level_dipstick" || suffix === "check_oil_level",
    filterRemoved: on("engine.oil_filter_removed") && !on("engine.oil_filter_installed"),
    filterNew: filterNew,
    filterTightened: on("engine.oil_filter_torqued"),
    unionRemoved: on("engine.oil_filter_union_removed") && !on("engine.oil_filter_union_installed"),
    unionTightened: on("engine.oil_filter_union_torqued"),
    gasketNew: on("engine.oil_drain_plug_gasket_installed"),
    plugInstalled: on("engine.oil_drain_plug_installed") || on("engine.oil_drain_plug_torqued"),
    plugTightened: on("engine.oil_drain_plug_torqued"),
    draining: !oilDrained && action === "drain",
    oilDrained: oilDrained,
    filled: filled,
    filling: action === "fill",
    engineRunning: on("engine.oil_engine_started_for_leaks") && !on("engine.oil_engine_stopped_for_level"),
    trayOut: raised && (oilDrained || action === "drain" || suffix === "install_new_gasket"),
    // Consumibles, residuos y orden del taller (GT-133 visual): solo presentación, derivados de
    // los estados de dominio del núcleo y del paso activo. Si un estado no llega, la bandera queda
    // en false y el visor no inventa la pieza. Al completar (inProgress false) todo queda recogido.
    oilBottle: !filled && (action === "fill" || suffix === "fill_engine_oil"),
    filterBox: on("engine.oil_filter_removed") && !filterNew && !on("engine.oil_filter_installed") && !on("engine.oil_filter_torqued"),
    gasketTray: inProgress && target === "engine.oil_drain_plug_gasket" && action === "install" && !on("engine.oil_drain_plug_gasket_installed"),
    rag: inProgress && ((on("engine.oil_filler_cap_removed") && !capInstalled) || suffix === "clean_filter_seat" || action === "clean"),
  };
}

// Cámara de juego: preset automático del paso (solo presentación).
function juegoCameraForStep(step) {
  if (step === null || step === undefined || app.state === null || app.state.status !== "in_progress") return "general";
  const suffix = stepSuffix(step);
  const preset = JUEGO_CAMARA_POR_PASO[suffix];
  return preset !== undefined ? preset : "general";
}

// Pide un encuadre de juego (se aplica una sola vez en el próximo render: no pelea con la órbita
// ni el zoom manuales de la persona usuaria).
function setJuegoCamera(presetId) {
  if (typeof presetId !== "string") return;
  if (!JUEGO_CAMARAS.some((c) => c.id === presetId)) return;
  app.juego.cameraPreset = presetId;
  app.juego.cameraWant = { preset: presetId, seq: (app.juego.cameraWant.seq ?? 0) + 1 };
}

// Hotspots que importan en el paso activo (el resto se oculta en el modo juego para no amontonar
// marcadores que no aplican): los cuatro apoyos al elevar/bajar; la pieza objetivo en los demás.
function juegoHotspotFilter(step) {
  if (step === null || step === undefined || app.state === null || app.state.status !== "in_progress") return [];
  const hotspots = app.viewer3d !== null && Array.isArray(app.viewer3d.hotspots) ? app.viewer3d.hotspots : [];
  if (step.action_type === "place_tool" || step.action_type === "lower_vehicle") {
    return hotspots.filter((h) => h.support === true).map((h) => h.id);
  }
  const pieces = JUEGO_PIECES_BY_TARGET[step.target];
  if (Array.isArray(pieces)) {
    return hotspots.filter((h) => h.support !== true && pieces.indexOf(h.id) !== -1).map((h) => h.id);
  }
  return [];
}

function syncJuegoViewer() {
  const v3 = app.viewer3d;
  if (v3 === null || v3.viewer === null) return;
  const viewer = v3.viewer;
  // El modo compacto de hotspots se usa siempre que el modo juego esté activo; sin sesión (demo,
  // consulta) se mantiene la selección y el enfoque de siempre.
  if (typeof viewer.setCompactHotspots === "function") viewer.setCompactHotspots(juegoActivo());
  if (!juegoActivo()) {
    if (typeof viewer.setShowcase === "function" && app.juego.showcaseSent === true) {
      viewer.setShowcase(false);
      app.juego.showcaseSent = false;
    }
    if (typeof viewer.setBayState === "function") viewer.setBayState(null);
    if (typeof viewer.setHoodOpen === "function") viewer.setHoodOpen(false);
    if (typeof viewer.setHotspotFilter === "function") viewer.setHotspotFilter(null);
    return;
  }
  if (typeof viewer.setBayState === "function") viewer.setBayState(bayInputFromSession());
  if (typeof viewer.setHoodOpen === "function") viewer.setHoodOpen(juegoHoodOpen());
  const step = activeStepObject();
  const stepKey = activeStepKey();
  // Encuadre automático al cambiar de paso; al elegir herramienta, si tiene zona propia.
  if (app.juego.cameraStepKey !== stepKey) {
    app.juego.cameraStepKey = stepKey;
    app.juego.cameraToolId = app.juego.selectedToolId;
    setJuegoCamera(juegoCameraForStep(step));
  } else if (app.juego.cameraToolId !== app.juego.selectedToolId) {
    app.juego.cameraToolId = app.juego.selectedToolId;
    const byTool = JUEGO_CAMARA_POR_HERRAMIENTA[app.juego.selectedToolId];
    if (byTool !== undefined) setJuegoCamera(byTool);
  }
  const want = app.juego.cameraWant;
  if (app.juego.cameraSent !== want.seq && typeof viewer.focusView === "function") {
    app.juego.cameraSent = want.seq;
    viewer.focusView({ preset: "juego_" + want.preset });
  }
  if (typeof viewer.setHotspotFilter === "function") viewer.setHotspotFilter(juegoHotspotFilter(step));
  if (Array.isArray(v3.hotspots) && v3.hotspots.length > 0 && typeof viewer.setHotspotStates === "function") {
    const derived = hotspotStatesFromSession(v3.hotspots, hotspotStatesFromPack(v3.hotspots));
    const inProgress = step !== null && app.state !== null && app.state.status === "in_progress";
    const target = inProgress ? step.target : null;
    if (inProgress && (step.action_type === "place_tool" || step.action_type === "lower_vehicle")) {
      for (const spot of v3.hotspots) if (spot.support === true) derived.map[spot.id] = "active";
    }
    // La pieza objetivo del paso es el único hotspot «activo» (etiqueta visible y halo); las
    // demás piezas del mismo objetivo (p. ej. cárter y tapón en la junta) quedan disponibles.
    const activePart = target !== null ? JUEGO_ACTIVE_PART_BY_TARGET[target] : undefined;
    if (inProgress && activePart !== undefined) {
      for (const spot of v3.hotspots) {
        if (spot.support === true) continue;
        if (spot.id === activePart) derived.map[spot.id] = "active";
        else if (derived.map[spot.id] === "active") derived.map[spot.id] = "available";
      }
    }
    v3.reasons = derived.reasons;
    viewer.setHotspotStates(derived.map);
  }
  // Modo exhibición al completar (celebración sobria): giro lento de cámara alrededor del coche.
  // Se pide una sola vez; el visor lo detiene al interactuar o con movimiento reducido y la app
  // no lo vuelve a activar mientras siga completada.
  if (typeof viewer.setShowcase === "function") {
    const want = app.state !== null && app.state.status === "completed";
    if (app.juego.showcaseSent !== want) {
      const result = viewer.setShowcase(want);
      // Si el visor no puede activarla todavía (p. ej. aún sin modelo fiel o en 2D), no se da por
      // enviada: el siguiente render lo vuelve a pedir cuando esté listo.
      const accepted = want ? !(result !== null && typeof result === "object" && result.enabled === false) : true;
      app.juego.showcaseSent = accepted ? want : false;
    }
  }
}

function juegoSceneLabel(step) {
  const action = JUEGO_ACTION_LABELS[step.action_type] !== undefined ? JUEGO_ACTION_LABELS[step.action_type] : String(step.action_type);
  const target = JUEGO_TARGET_SHORT[step.target] !== undefined ? JUEGO_TARGET_SHORT[step.target] : String(step.target);
  return action + ": " + target;
}

function appendVerifyPanel(box, step) {
  const conditions = verifyConditions(step);
  for (const condition of conditions) {
    const on = app.juego.verify[condition.key] === true;
    box.appendChild(registerFocusTarget("juego:cond:" + condition.key, h("button", {
      type: "button",
      class: "juego-cond",
      "data-focus-key": "juego:cond:" + condition.key,
      "data-cond": condition.key,
      "aria-pressed": on ? "true" : "false",
      onclick: () => { app.juego.verify[condition.key] = app.juego.verify[condition.key] !== true; app.juego.hint = null; render(); },
    }, h("span", { text: condition.label }))));
  }
  box.appendChild(registerFocusTarget("juego:comprobar", h("button", {
    type: "button",
    id: "juego-btn-comprobar",
    class: "juego-accion",
    "data-focus-key": "juego:comprobar",
    text: "Comprobar",
    onclick: () => {
      const missing = conditions.filter((c) => app.juego.verify[c.key] !== true);
      if (missing.length > 0) {
        setJuegoHint("warn", "Marca todas las condiciones (" + String(conditions.length - missing.length) + "/" + String(conditions.length) + ") para comprobar.");
        render();
        return;
      }
      sendAction(buildActionForStep(step));
    },
  })));
  box.appendChild(h("p", { class: "juego-nota", text: verifyNote(step) }));
}

function appendMotorAction(box, step) {
  const label = step.action_type === "start_engine" ? "Arrancar motor" : "Parar motor";
  box.appendChild(registerFocusTarget("juego:motor", h("button", {
    type: "button",
    id: "juego-btn-motor",
    class: "juego-accion",
    "data-focus-key": "juego:motor",
    text: label,
    onclick: () => { executeStepAction(step); },
  })));
}

// Respaldo cuando la escena no se puede pulsar (modelo técnico, 2D, sin WebGL): misma acción real
// del paso activo, con el mismo requisito de herramienta, en el propio panel de la escena.
function appendSceneFallback(box, step) {
  box.appendChild(registerFocusTarget("juego:accion", h("button", {
    type: "button",
    id: "juego-btn-accion",
    class: "juego-accion",
    "data-focus-key": "juego:accion",
    text: juegoSceneLabel(step),
    onclick: () => { executeStepAction(step); },
  })));
}

// GT-168 · Aviso legal de marcas (docs/07-calidad-seguridad-legal.md §7): uso nominativo de las
// denominaciones del vehículo simulado, sin afiliación ni patrocinio. Vive en «Información y
// avisos»; no es una regla del procedimiento.
const AVISO_MARCAS = "GarageTwin no está afiliado, patrocinado ni respaldado por Toyota, Subaru ni sus marcas asociadas. Las denominaciones Toyota, GT86, Subaru y BRZ se usan de forma nominativa para identificar el vehículo simulado.";

function renderJuegoInfo() {
  const body = byId("juego-info-body");
  if (body === null) return;
  clear(body);
  const cat = app.catalog;
  if (cat === null) {
    body.appendChild(h("p", { text: "Catálogo del pack no disponible." }));
    return;
  }
  const st = app.state;
  const plan = st !== null && st.plan !== undefined ? st.plan : null;
  body.appendChild(h("h3", { text: "Pack y sesión" }));
  const dl = h("dl", { class: "juego-info-datos" });
  const row = (k, v) => { dl.appendChild(h("dt", { text: k })); dl.appendChild(h("dd", { text: String(v) })); };
  row("Pack", cat.pack_id);
  row("Versión", cat.version);
  row("Estado", cat.status);
  row("Esquema", cat.schema_version);
  row("pack_hash", cat.pack_hash);
  if (st !== null) {
    row("Sesión", app.sessionId);
    row("Modo", st.session.mode);
    row("Estado de sesión", sessionStatusLabel(st.status));
    row("Procedimiento", st.session.procedure_id);
  }
  body.appendChild(dl);

  body.appendChild(h("h3", { text: "Aviso persistente del pack" }));
  const notice = plan !== null && plan.persistent_notice ? plan.persistent_notice : cat.persistent_notice;
  if (notice && notice.declared === true && typeof notice.text === "string" && notice.text.trim() !== "") {
    const box = h("div", { class: "juego-aviso" });
    renderNotice(box, notice);
    if (notice.source) box.appendChild(h("p", { class: "hint", text: "(fuente: " + notice.source + ")" }));
    body.appendChild(box);
  } else {
    body.appendChild(h("p", { text: "El pack no declara aviso persistente." }));
  }

  // Con sesión manda el plan (comportamiento de siempre); sin sesión (modo consulta) se usa el
  // catálogo como respaldo para que las aproximaciones sigan visibles (GT-158/P3-04).
  const approx = st !== null ? approximateItems() : catalogApproxItems();
  if (approx.length > 0) {
    body.appendChild(h("h3", { text: "Aproximaciones de identificación (Aprox.)" }));
    body.appendChild(h("p", { text: "Datos de identificación aproximados y no verificados: referencia orientativa para la simulación. No son una instrucción de compra ni de instalación; no usar en el taller real." }));
    body.appendChild(h("ul", { class: "plain" }, approx.map(approxItemNode)));
  }

  // El plan de la sesión es la fuente con sesión; sin sesión (modo consulta) las specs del
  // catálogo son el respaldo, con la misma forma (label, value, unit, status, source_refs).
  const specs = plan !== null && Array.isArray(plan.specs) ? plan.specs : Array.isArray(cat.specs) ? cat.specs : [];
  if (specs.length > 0) {
    body.appendChild(h("h3", { text: "Especificaciones y fuentes" }));
    const ul = h("ul", { class: "plain" });
    for (const spec of specs) {
      const refs = Array.isArray(spec.source_refs) ? spec.source_refs : [];
      const sources = refs.map((id) => sourceById(id)).filter((s) => s !== null);
      ul.appendChild(h("li", null,
        h("div", null, h("strong", { text: spec.label }), document.createTextNode(" · " + String(spec.value) + (spec.unit ? " " + spec.unit : "") + " · "), specBadge(spec)),
        sources.length === 0 ? null : h("div", { class: "hint", text: "Fuente: " + sources.map(sourceText).join(" | ") }),
      ));
    }
    body.appendChild(ul);
  }

  body.appendChild(h("h3", { text: "Modelo 3D y licencias" }));
  body.appendChild(h("p", null,
    "«Toyota GT86 3D Model (Free)» de ",
    h("a", { href: "https://sketchfab.com/mpgs.studio", text: "Mpgs.studio3DModels" }),
    " · licencia ",
    h("a", { href: "https://creativecommons.org/licenses/by/4.0/", text: "CC BY 4.0" }),
    " · ",
    h("a", { href: "https://sketchfab.com/3d-models/toyota-gt86-3d-model-free-ec05296ddf2f4c22a570512245d1fba0", text: "ficha en Sketchfab" }),
    ".",
  ));
  body.appendChild(h("p", { class: "hint", text: "Vano motor, capó practicable, motor y piezas de lubricación: geometría procedural original de GarageTwin, ilustrativa y sin escala; no procede de terceros ni de Toyota." }));
  body.appendChild(h("p", { class: "hint", text: "Escena de taller (nave, elevador, gato, soportes, calzos y carro): geometría propia e ilustrativa, con posiciones aproximadas y sin cotas de taller." }));

  body.appendChild(h("h3", { text: "Controles de cámara" }));
  body.appendChild(h("p", { text: "Arrastra para girar; rueda para acercar; Shift + arrastrar (o botón derecho) para desplazar. Con teclado: flechas para girar, Shift + flechas para desplazar, + y - para zoom, Inicio para la vista general, 1 a 8 para vistas, Esc para quitar la selección. Las piezas y puntos de la escena también se alcanzan con Tab." }));

  body.appendChild(h("h3", { text: "Uso y límites" }));
  body.appendChild(h("p", { text: "Aplicación local de formación y preparación. No sustituye al manual de servicio oficial ni a un profesional cualificado. Los pasos, pares, capacidades y posiciones son una simulación con fines formativos: no son una guía de taller para la unidad real. Sin red, sin telemetría y sin datos personales." }));
  body.appendChild(h("p", { class: "hint", text: "El visor no decide nada del procedimiento: pinta el estado que devuelve el núcleo. Un clic sobre una pieza solo envía la acción del paso activo; la validez la decide el motor." }));

  // GT-168 · No afiliación y uso nominativo de marcas (docs/07-calidad-seguridad-legal.md §7).
  body.appendChild(h("h3", { text: "Marcas y afiliación" }));
  body.appendChild(h("p", { text: AVISO_MARCAS }));
}

function renderJuegoAyuda() {
  const body = byId("juego-ayuda-body");
  if (body === null) return;
  clear(body);
  const f = app.feedback;
  if (f !== null && f !== undefined) {
    body.appendChild(h("h3", { text: "Último resultado del motor" }));
    body.appendChild(feedbackBlock(f));
  }
  const steps = stepsOf();
  // La ayuda (y «Ver fuente») refleja siempre el paso activo del procedimiento.
  const index = activeIndex();
  if (index < 0 || index >= steps.length) {
    body.appendChild(h("p", { text: "No hay ningún paso activo." }));
    return;
  }
  const step = steps[index];
  const rt = app.state !== null && Array.isArray(app.state.steps) ? app.state.steps[index] : null;
  body.appendChild(h("p", { class: "hint", text: "Paso " + String(index + 1) + " de " + String(steps.length) + (rt ? " · " + statusLabel(rt.status) : "") }));
  body.appendChild(h("h4", { text: step.title }));
  body.appendChild(h("p", { text: step.instruction }));
  for (const caution of cautionsForStep(step.id)) {
    body.appendChild(h("div", { class: "caution", role: "note" },
      h("p", { class: "caution-title" }, h("span", { text: caution.title })),
      h("p", { text: caution.text }),
    ));
  }
  const hints = Array.isArray(step.hints) ? step.hints : [];
  if (hints.length > 0) {
    body.appendChild(h("h3", { text: "Pistas" }));
    body.appendChild(h("ul", { class: "plain" }, hints.map((text) => h("li", { text: text }))));
  }
  const conditions = step.action_type === "verify" ? verifyConditions(step) : [];
  if (conditions.length > 0) {
    body.appendChild(h("h3", { text: "Qué se comprueba" }));
    body.appendChild(h("ul", { class: "plain" }, conditions.map((c) => h("li", { text: c.label }))));
  }
  const params = step.parameters ? Object.keys(step.parameters) : [];
  if (params.length > 0) {
    body.appendChild(h("h3", { text: "Datos del paso (del pack)" }));
    const ul = h("ul", { class: "plain" });
    for (const key of params) {
      const declared = step.parameters[key];
      const specId = parseSpecRef(declared);
      const spec = specId === null ? null : specById(specId);
      if (spec === null) {
        ul.appendChild(h("li", { text: key + ": " + String(declared) }));
        continue;
      }
      const refs = Array.isArray(spec.source_refs) ? spec.source_refs : [];
      const sources = refs.map((id) => sourceById(id)).filter((s) => s !== null);
      ul.appendChild(h("li", null,
        h("div", null, h("strong", { text: spec.label }), document.createTextNode(": " + String(spec.value) + (spec.unit ? " " + spec.unit : "") + " "), specBadge(spec)),
        sources.length === 0 ? null : h("div", { class: "hint", text: "Fuente: " + sources.map(sourceText).join(" | ") }),
      ));
    }
    body.appendChild(ul);
  }
  if (app.state !== null && app.state.blocking !== null && app.state.blocking !== undefined) {
    body.appendChild(h("h3", { text: "Bloqueo del núcleo" }));
    body.appendChild(h("p", { text: String(app.state.blocking.code) + ": " + String(app.state.blocking.detail) }));
  }
  body.appendChild(h("p", { class: "hint", text: "La instrucción completa, las pistas y los datos del pack están aquí." }));
}

// Cinturón de herramientas: si no caben todas en el ancho disponible, se desplaza dentro de su
// carril (nunca desborda la barra) y se muestran dos botones accesibles de desplazamiento.
function updateJuegoCinturonScroll() {
  const cint = byId("juego-cinturon");
  const prev = byId("juego-cinturon-prev");
  const next = byId("juego-cinturon-next");
  if (cint === null || prev === null || next === null) return;
  const sw = typeof cint.scrollWidth === "number" ? cint.scrollWidth : 0;
  const cw = typeof cint.clientWidth === "number" ? cint.clientWidth : 0;
  const overflow = cw > 0 && sw > cw + 1;
  prev.hidden = !overflow;
  next.hidden = !overflow;
  if (!overflow) {
    prev.disabled = false;
    next.disabled = false;
    return;
  }
  const left = typeof cint.scrollLeft === "number" ? cint.scrollLeft : 0;
  prev.disabled = left <= 1;
  next.disabled = left + cw >= sw - 1;
}

function scrollJuegoCinturon(dir) {
  const cint = byId("juego-cinturon");
  if (cint === null || typeof cint.scrollBy !== "function") return;
  const cw = typeof cint.clientWidth === "number" && cint.clientWidth > 0 ? cint.clientWidth : 320;
  const reduce = typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches === true;
  cint.scrollBy({ left: dir * Math.max(120, Math.round(cw * 0.7)), behavior: reduce ? "auto" : "smooth" });
  updateJuegoCinturonScroll();
}

function renderJuego() {
  const root = byId("juego");
  if (root === null) return;
  // Vista única: #juego siempre está visible y data-modo es siempre "juego", también en carga,
  // error, modo consulta o sin sesión (estados fail-closed sin controles de sesión).
  if (typeof document !== "undefined" && document.body && typeof document.body.setAttribute === "function") {
    document.body.setAttribute("data-modo", "juego");
  }
  root.hidden = false;
  const st = app.state;
  const on = juegoActivo();
  const estado = st !== null ? String(st.status) : app.mode === "consulta" ? "consulta" : app.catalog !== null ? "sin_sesion" : "cargando";
  root.setAttribute("data-estado", estado);
  // Velo de carga: mientras el modelo fiel (37 MB) no está listo, la escena queda tapada para que
  // el primer fotograma visible sea ya el encuadre de juego (nunca un primer plano del coche).
  const v3 = app.viewer3d;
  const cargando = byId("juego-cargando");
  if (cargando !== null) {
    cargando.hidden = !(v3 !== null && v3.binding !== null && v3.loading === true && v3.model !== "fiel");
  }
  const pack = byId("juego-pack");
  if (pack !== null) pack.textContent = juegoPackName();
  if (!on || st === null) {
    renderJuegoSinSesion();
    renderJuegoControles(st);
    return;
  }
  const steps = stepsOf();
  const active = activeIndex();
  const total = steps.length;

  // Cambio de paso: se reinicia lo que pertenece al paso (condiciones marcadas, capó manual,
  // herramienta elegida → se preselecciona la que el plan declara para el paso, si la hay).
  const key = active >= 0 ? "step:" + steps[active].id : "status:" + String(st.status);
  let avanzado = false;
  if (app.juego.stepKey !== key) {
    const previo = app.juego.stepKey;
    app.juego.stepKey = key;
    app.juego.verify = {};
    app.juego.hoodManual = null;
    const current = active >= 0 ? steps[active] : null;
    app.juego.selectedToolId = current !== null && typeof current.tool === "string" && current.tool.length > 0 ? current.tool : null;
    // Restos del paso anterior: un gesto ilustrativo que pertenecía a otro paso no se arrastra al
    // nuevo (si la acción recién aceptada trae gesto, juegoAfterAction ya lo marcó con este paso).
    if (app.juego.use !== null && app.juego.useKey !== key) {
      app.juego.use = null;
      app.juego.useKey = null;
    }
    // Microanimación de acierto en la tarjeta al avanzar de un paso a otro (solo presentación).
    avanzado = typeof previo === "string" && previo.indexOf("step:") === 0 && key.indexOf("step:") === 0 && st.status === "in_progress";
  }
  // Pista de un paso anterior: se retira al cambiar de paso (la del paso activo se conserva).
  if (app.juego.hint !== null && app.juego.hintKey !== key) {
    app.juego.hint = null;
    app.juego.hintKey = null;
  }
  const step = active >= 0 ? steps[active] : null;

  const p = app.progress || { done: 0, skipped: 0, total_steps: total };
  const resolved = (p.done || 0) + (p.skipped || 0);
  const pill = byId("juego-paso-pill");
  if (pill !== null) {
    // Sesión terminal (GT-158/P3-02): la pill refleja el estado real y no conserva el paso
    // anterior. «Abortada» es coherente con sessionStatusLabel("aborted") y con las pills de
    // estado existentes («Completado», «Bloqueado», «Sin empezar»); el título dice «Sesión abortada».
    pill.textContent = active >= 0
      ? "Paso " + String(active + 1) + "/" + String(total)
      : st.status === "completed" ? "Completado" : st.status === "aborted" ? "Abortada" : st.status === "ready" ? "Sin empezar" : st.status === "blocked" ? "Bloqueado" : "Sesión";
  }
  // Celebración sobria al completar: barra al 100 % y marca de verificación (solo presentación).
  const completado = st.status === "completed";
  const resueltos = completado ? total : resolved;
  const bar = byId("juego-progress");
  if (bar !== null) {
    bar.setAttribute("aria-valuemax", String(total));
    bar.setAttribute("aria-valuenow", String(resueltos));
    bar.setAttribute("aria-valuetext", resueltos + " de " + total + " pasos resueltos" + (completado ? " · completado" : ""));
    bar.setAttribute("data-completo", completado ? "true" : "false");
  }
  const fill = byId("juego-progress-fill");
  if (fill !== null) fill.setAttribute("style", "width:" + String(total > 0 ? Math.round((resueltos / total) * 100) : completado ? 100 : 0) + "%");
  const check = byId("juego-progress-check");
  if (check !== null) check.hidden = !completado;

  const hoodOpen = juegoHoodOpen();
  const capo = byId("juego-btn-capo");
  if (capo !== null) {
    capo.setAttribute("aria-pressed", hoodOpen ? "true" : "false");
    capo.textContent = hoodOpen ? "Cerrar capó" : "Abrir capó";
  }

  let titulo = "";
  let linea = "";
  if (st.status === "ready") {
    titulo = "Listo para empezar";
    linea = "Pulsa «Empezar» para abrir el primer paso.";
  } else if (step !== null) {
    titulo = shortTitle(step);
    linea = shortLine(step);
  } else if (st.status === "completed") {
    titulo = "Trabajo completado";
    linea = "Puedes exportar el informe desde ☰ o abrir una sesión nueva.";
  } else if (st.status === "aborted") {
    titulo = "Sesión abortada";
    linea = "Abre una sesión nueva desde ☰.";
  } else if (st.status === "blocked") {
    titulo = "Trabajo bloqueado";
    linea = plainReason({ message: st.blocking !== null && st.blocking !== undefined ? st.blocking.detail : "" });
  }
  const tituloTop = byId("juego-paso-titulo");
  if (tituloTop !== null) tituloTop.textContent = titulo;
  const tituloEl = byId("juego-titulo");
  if (tituloEl !== null) tituloEl.textContent = titulo;
  const instr = byId("juego-instruccion");
  if (instr !== null) instr.textContent = linea;
  renderJuegoSpec(step, st.status === "in_progress");
  if (avanzado) restartCssClass(byId("juego-panel-paso"), "juego-panel-avance");

  // Llave de contacto en el habitáculo: solo en pasos de arrancar/parar motor y en modo juego.
  // Ejecuta la MISMA acción del paso activo que el botón del HUD (la validez la decide el core);
  // el indicador de motor en marcha sale de los domainStates que devuelve el núcleo.
  const engineStep = step !== null && st.status === "in_progress" && (step.action_type === "start_engine" || step.action_type === "stop_engine");
  const contacto = byId("juego-contacto");
  if (contacto !== null) {
    contacto.hidden = !engineStep;
    if (engineStep) {
      const running = bayInputFromSession().engineRunning;
      const esArranque = step.action_type === "start_engine";
      contacto.setAttribute("data-motor", running ? "running" : "stopped");
      contacto.setAttribute("aria-label", "Llave de contacto: " + (esArranque ? "arrancar motor" : "parar motor") + " · " + (running ? "motor en marcha" : "motor parado"));
      const contactoLbl = byId("juego-contacto-label");
      if (contactoLbl !== null) contactoLbl.textContent = esArranque ? "Girar llave: arrancar" : "Girar llave: parar";
      const contactoMotor = byId("juego-contacto-motor");
      if (contactoMotor !== null) contactoMotor.textContent = running ? "Motor en marcha" : "Motor parado";
    }
  }

  let hint = app.juego.hint;
  if (hint === null && step !== null && st.status === "in_progress" && typeof step.tool === "string" && step.tool.length > 0 && app.juego.selectedToolId !== step.tool) {
    hint = { kind: "info", text: "Elige la herramienta: " + shortToolName(step.tool) + "." };
  }
  const pista = byId("juego-pista");
  if (pista !== null) {
    pista.textContent = hint === null ? "" : hint.text;
    pista.setAttribute("data-kind", hint === null ? "info" : hint.kind);
  }

  const acciones = byId("juego-acciones");
  if (acciones !== null) {
    clear(acciones);
    if (st.status === "ready") {
      acciones.appendChild(registerFocusTarget("juego:empezar", h("button", {
        type: "button",
        id: "juego-btn-empezar",
        class: "juego-accion",
        "data-focus-key": "juego:empezar",
        text: "Empezar",
        onclick: () => { sendAction({ type: "start_session" }); },
      })));
    }
    if (st.status === "blocked" || st.status === "aborted" || st.status === "completed") {
      acciones.appendChild(registerFocusTarget("juego:reiniciar", h("button", {
        type: "button",
        id: "juego-btn-reiniciar",
        class: st.status === "completed" ? "juego-accion-sec" : "juego-accion",
        "data-focus-key": "juego:reiniciar",
        text: "Abrir sesión nueva",
        onclick: () => { newSession(); },
      })));
    }
    if (step !== null && st.status === "in_progress") {
      if (step.action_type === "verify") appendVerifyPanel(acciones, step);
      else if (step.action_type === "start_engine" || step.action_type === "stop_engine") appendMotorAction(acciones, step);
      else if (!juegoEscenaFiel()) appendSceneFallback(acciones, step);
      if (step.optional === true) {
        acciones.appendChild(registerFocusTarget("juego:omitir", h("button", {
          type: "button",
          class: "juego-accion-sec",
          "data-focus-key": "juego:omitir",
          text: "Omitir paso opcional",
          onclick: () => { sendAction({ type: "skip_step" }); },
        })));
      }
    }
  }

  renderJuegoResumen(st);

  const cint = byId("juego-cinturon");
  if (cint !== null) {
    clear(cint);
    const tools = workshopTools();
    const planTools = st.plan && Array.isArray(st.plan.tools) ? st.plan.tools : [];
    const required = step !== null && st.status === "in_progress" && typeof step.tool === "string" && step.tool.length > 0 ? step.tool : null;
    // Lectura ilustrativa de la llave dinamométrica (GT-135): solo en el paso de apriete que la
    // requiere y solo si su spec está verificada; el texto sale del plan de la sesión.
    const torque = step !== null && st.status === "in_progress" ? torqueInfoForStep(step) : null;
    const torqueReading = torque !== null && torque.verified && torque.spec !== null
      ? String(torque.spec.value) + (typeof torque.spec.unit === "string" && torque.spec.unit !== "" ? " " + torque.spec.unit : "")
      : null;
    for (const tool of tools) {
      const planTool = planTools.find((t) => t !== null && t !== undefined && t.id === tool.id) ?? null;
      const selected = app.juego.selectedToolId === tool.id;
      const need = required === tool.id;
      const reading = need && tool.id === "tool.torque_wrench" && torqueReading !== null ? torqueReading : null;
      const name = shortToolName(tool.id);
      cint.appendChild(registerFocusTarget("juego:tool:" + tool.id, h("button", {
        type: "button",
        class: "juego-tool" + (need ? " juego-tool-need" : ""),
        "data-focus-key": "juego:tool:" + tool.id,
        "data-tool-id": tool.id,
        "aria-pressed": selected ? "true" : "false",
        "aria-label": name + (need ? " (herramienta de este paso)" : "") + (selected ? " (seleccionada)" : "") + (reading !== null ? " · par " + reading : ""),
        onclick: () => {
          app.juego.selectedToolId = app.juego.selectedToolId === tool.id ? null : tool.id;
          app.juego.hint = null;
          render();
        },
      }, icon(planTool !== null ? toolIcon(planTool) : "wrench"), h("span", { text: name }), reading === null ? null : h("span", { class: "juego-tool-lectura", text: "par " + reading }))));
    }
    if (tools.length === 0) cint.appendChild(h("span", { class: "juego-nota", text: "Sin herramientas declaradas en el plan." }));
    updateJuegoCinturonScroll();
  }

  renderJuegoControles(st);
}

// Controles persistentes del HUD y paneles: selector de pack del menú ☰, cámara, menú, botones
// de sesión, «Información y avisos» y ayuda. Se pintan también sin sesión jugable para que el
// menú y la información sigan disponibles en modo consulta o tras un error de carga.
function renderJuegoControles(st) {
  // Selector de pack dentro del menú ☰ (única lista de packs visible en la aplicación).
  const gameSelect = byId("juego-pack-select");
  if (gameSelect !== null) {
    const signature = app.packs
      .map((pack) => String(pack.pack_id) + "|" + String(pack.title === undefined ? "" : pack.title) + "|" + String(pack.status === undefined ? "" : pack.status) + "|" + String(pack.compilable))
      .join(";");
    if (gameSelect.getAttribute("data-signature") !== signature || gameSelect.children.length !== app.packs.length) {
      clear(gameSelect);
      for (const pack of app.packs) gameSelect.appendChild(h("option", { value: String(pack.pack_id), text: packLabel(pack) }));
      gameSelect.setAttribute("data-signature", signature);
    }
    if (app.packId !== null && gameSelect.value !== app.packId) gameSelect.value = app.packId;
  }

  // Menú discreto de cámara: solo los presets de juego, con el actual marcado (aria-pressed).
  const camBtn = byId("juego-btn-camara");
  if (camBtn !== null) camBtn.setAttribute("aria-expanded", app.juego.cameraOpen === true ? "true" : "false");
  const camMenu = byId("juego-camara-menu");
  if (camMenu !== null) {
    camMenu.hidden = app.juego.cameraOpen !== true;
    clear(camMenu);
    if (app.juego.cameraOpen === true) {
      for (const cam of JUEGO_CAMARAS) {
        const active = app.juego.cameraPreset === cam.id;
        camMenu.appendChild(registerFocusTarget("juego:camara:" + cam.id, h("button", {
          type: "button",
          class: "juego-menu-item juego-camara-item",
          "data-camara": cam.id,
          "data-focus-key": "juego:camara:" + cam.id,
          "aria-pressed": active ? "true" : "false",
          text: cam.label,
          onclick: () => {
            app.juego.cameraOpen = false;
            setJuegoCamera(cam.id);
            render();
            // El botón pulsado desaparece con el menú: el foco vuelve a «Cámara».
            const btn = byId("juego-btn-camara");
            if (btn !== null && typeof btn.focus === "function") btn.focus();
          },
        })));
      }
    }
  }

  const menu = byId("juego-menu");
  if (menu !== null) {
    menu.hidden = app.juego.menuOpen !== true;
    ajustarMenuJuego();
  }
  const btnMenu = byId("juego-btn-menu");
  if (btnMenu !== null) btnMenu.setAttribute("aria-expanded", app.juego.menuOpen === true ? "true" : "false");
  const btnAyuda = byId("juego-btn-ayuda");
  if (btnAyuda !== null) btnAyuda.setAttribute("aria-expanded", app.juego.helpOpen === true ? "true" : "false");
  setDisabled("juego-btn-replay", !(st !== null));
  setDisabled("juego-btn-export-md", !(st !== null));
  setDisabled("juego-btn-export-json", !(st !== null));
  setDisabled("juego-btn-abortar", st === null || st.status === "completed" || st.status === "aborted");
  setDisabled("juego-btn-nueva", app.catalog === null || app.mode === "consulta" || st === null);
  const info = byId("juego-info");
  if (info !== null) {
    info.hidden = app.juego.infoOpen !== true;
    if (app.juego.infoOpen === true) renderJuegoInfo();
  }
  const ayuda = byId("juego-ayuda");
  if (ayuda !== null) {
    ayuda.hidden = app.juego.helpOpen !== true;
    if (app.juego.helpOpen === true) renderJuegoAyuda();
  }
}

// Estado sin sesión jugable (carga, error de catálogo, modo consulta o pack sin modelo 3D): el
// HUD sigue visible en modo informativo y fail-closed, sin controles de sesión ni de paso.
function renderJuegoSinSesion() {
  const st = app.state;
  const consulta = app.mode === "consulta" && app.draft !== null;
  const sinModelo = st !== null && app.mode === "sesion";
  const pill = byId("juego-paso-pill");
  if (pill !== null) {
    pill.textContent = consulta ? "Modo consulta" : sinModelo ? "Sin modelo 3D" : app.catalog === null ? "Cargando…" : "Sin sesión";
  }
  const bar = byId("juego-progress");
  if (bar !== null) {
    bar.setAttribute("aria-valuemax", "0");
    bar.setAttribute("aria-valuenow", "0");
    bar.setAttribute("aria-valuetext", "Sin sesión disponible");
    bar.setAttribute("data-completo", "false");
  }
  const fill = byId("juego-progress-fill");
  if (fill !== null) fill.setAttribute("style", "width:0%");
  const check = byId("juego-progress-check");
  if (check !== null) check.hidden = true;
  const capo = byId("juego-btn-capo");
  if (capo !== null) {
    capo.setAttribute("aria-pressed", "false");
    capo.textContent = "Abrir capó";
  }
  let titulo = "Cargando vehículo…";
  let linea = "Preparando el catálogo del pack y el modelo.";
  let pista = null;
  if (consulta) {
    const rejection = app.draft.rejection;
    titulo = "Sesión no disponible";
    linea = rejection !== null && rejection !== undefined
      ? String(rejection.detail) + (rejection.how_to_fix ? " Cómo resolverlo: " + String(rejection.how_to_fix) : "")
      : "El pack no permite abrir una sesión ejecutable.";
    pista = { kind: "warn", text: "Modo consulta: no se puede iniciar ni simular la sesión; el contenido se muestra solo en «Información y avisos»." };
  } else if (sinModelo) {
    titulo = "Vista 3D no disponible";
    linea = "Este pack no tiene modelo 3D enlazado en la presentación.";
  } else if (app.catalog === null && app.feedback !== null) {
    titulo = "No se pudo cargar el vehículo";
    linea = app.feedback.message !== undefined ? String(app.feedback.message) : "";
  }
  const tituloTop = byId("juego-paso-titulo");
  if (tituloTop !== null) tituloTop.textContent = titulo;
  const tituloEl = byId("juego-titulo");
  if (tituloEl !== null) tituloEl.textContent = titulo;
  const instr = byId("juego-instruccion");
  if (instr !== null) instr.textContent = linea;
  const spec = byId("juego-spec");
  if (spec !== null) {
    spec.hidden = true;
    spec.setAttribute("data-signature", "oculto");
    clear(spec);
  }
  const acciones = byId("juego-acciones");
  if (acciones !== null) clear(acciones);
  const contacto = byId("juego-contacto");
  if (contacto !== null) contacto.hidden = true;
  const cint = byId("juego-cinturon");
  if (cint !== null) clear(cint);
  const cintPrev = byId("juego-cinturon-prev");
  if (cintPrev !== null) cintPrev.hidden = true;
  const cintNext = byId("juego-cinturon-next");
  if (cintNext !== null) cintNext.hidden = true;
  const pistaEl = byId("juego-pista");
  if (pistaEl !== null) {
    pistaEl.textContent = pista === null ? "" : pista.text;
    pistaEl.setAttribute("data-kind", pista === null ? "info" : pista.kind);
  }
  renderJuegoResumen(null);
}

// ---------------------------------------------------------------- eventos

function onClick(id, fn) {
  const el = byId(id);
  if (el !== null) el.addEventListener("click", fn);
}

// Alternativas discretas del visor 3D: el modelo técnico y el esquema 2D del visor.
// Pasa al modelo técnico propio y refresca el estado visible (GT-156/P3-02): lo usa «Ver modelo
// técnico (respaldo)» del menú ☰. Devuelve false si el visor 3D aún no está montado.
function mostrarModeloTecnico() {
  const v3 = app.viewer3d;
  if (v3 === null || v3.viewer === null) return false;
  v3.viewer.setModel("tecnico");
  v3.model = "tecnico";
  setViewer3dStatus("Modelo técnico (fallback): ilustrativo y sin escala. El modelo fiel sigue disponible.");
  return true;
}
onClick("viewer3d-panel-close", () => {
  const v3 = app.viewer3d;
  if (v3 === null || v3.viewer === null) return;
  v3.viewer.clearHotspot();
});

// --- Modo juego: controles del HUD, menú y paneles -------------------------------------------
// Coloca el menú ☰ justo debajo de la barra superior real, que en ventanas estrechas envuelve a
// 2–3 filas (el CSS no puede saber cuántas filas ocupa según el ancho y el contenido). El tope
// de alto y el scroll interno salen de --juego-menu-top en juego.css. En una sola fila
// (p. ej. 1280×720: barra hasta y≈50 → 58 px) se conserva el valor CSS 3.6rem sin cambios.
function ajustarMenuJuego() {
  const menu = byId("juego-menu");
  if (menu === null || menu === undefined || menu.hidden === true) return;
  if (typeof document === "undefined" || typeof document.querySelector !== "function") return;
  if (menu.style === null || menu.style === undefined) return;
  const barra = document.querySelector(".juego-top");
  if (barra === null || typeof barra.getBoundingClientRect !== "function") return;
  const rect = barra.getBoundingClientRect();
  if (rect === null || rect === undefined || !(rect.bottom > 0)) return;
  const top = Math.round(rect.bottom + 8);
  if (top > 58) menu.style.setProperty("--juego-menu-top", top + "px");
  else menu.style.removeProperty("--juego-menu-top");
}

// Un nodo está dentro de un contenedor si él mismo o alguno de sus ancestros lo es.
function nodoDentro(contenedor, nodo) {
  let actual = nodo === undefined ? null : nodo;
  while (actual !== null && actual !== undefined) {
    if (actual === contenedor) return true;
    actual = actual.parentNode === undefined ? null : actual.parentNode;
  }
  return false;
}

// Cierra el menú ☰ si estaba abierto y repinta (el botón ☰ recupera su aria-expanded="false").
function cerrarMenuJuego(enfocarBoton) {
  if (app.juego.menuOpen !== true) return false;
  app.juego.menuOpen = false;
  render();
  if (enfocarBoton) {
    const btn = byId("juego-btn-menu");
    if (btn !== null && typeof btn.focus === "function") btn.focus();
  }
  return true;
}

function closeJuegoOverlays() {
  app.juego.menuOpen = false;
  app.juego.helpOpen = false;
  app.juego.cameraOpen = false;
  app.juego.helpReturn = null;
  app.juego.focusHelp = false;
}
const juegoPackSelect = byId("juego-pack-select");
if (juegoPackSelect !== null) {
  juegoPackSelect.addEventListener("change", () => {
    if (juegoPackSelect.value !== app.packId) selectPack(juegoPackSelect.value);
  });
}
onClick("juego-btn-capo", () => { toggleJuegoHood(); });
// Llave de contacto del habitáculo: misma acción del paso activo (misma buildActionForStep y
// sendAction); solo actúa en pasos de arrancar/parar motor y en modo juego. La animación de giro
// de la llave es ilustrativa y CSS (se desactiva con prefers-reduced-motion).
onClick("juego-contacto", () => {
  if (!juegoActivo() || app.state === null || app.state.status !== "in_progress") return;
  const step = activeStepObject();
  if (step === null || (step.action_type !== "start_engine" && step.action_type !== "stop_engine")) return;
  restartCssClass(byId("juego-contacto"), "juego-contacto-giro");
  executeStepAction(step);
});
onClick("juego-btn-camara", () => {
  app.juego.cameraOpen = app.juego.cameraOpen !== true;
  app.juego.menuOpen = false;
  app.juego.helpOpen = false;
  render();
  // Al abrir el menú, el foco entra en la vista actual (o en la primera) para usarlo con teclado.
  if (app.juego.cameraOpen === true && typeof document.querySelector === "function") {
    const current = document.querySelector("#juego-camara-menu button[aria-pressed='true']");
    const first = current !== null ? current : document.querySelector("#juego-camara-menu button");
    if (first !== null && typeof first.focus === "function") first.focus();
  }
});
onClick("juego-btn-ayuda", () => {
  const opening = app.juego.helpOpen !== true;
  app.juego.helpOpen = opening;
  app.juego.menuOpen = false;
  app.juego.infoOpen = false;
  if (opening) {
    if (app.state !== null && (app.state.status === "in_progress" || app.state.status === "ready")) app.juego.helpViews = (app.juego.helpViews ?? 0) + 1;
    app.juego.helpReturn = { id: "juego-btn-ayuda" };
    app.juego.focusHelp = true;
  } else {
    app.juego.returnFocus = { id: "juego-btn-ayuda" };
    app.juego.helpReturn = null;
  }
  render();
});
onClick("juego-ayuda-cerrar", () => {
  app.juego.helpOpen = false;
  app.juego.returnFocus = app.juego.helpReturn !== null && app.juego.helpReturn !== undefined ? app.juego.helpReturn : { id: "juego-btn-ayuda" };
  app.juego.helpReturn = null;
  render();
});
onClick("juego-btn-menu", () => { app.juego.menuOpen = app.juego.menuOpen !== true; app.juego.cameraOpen = false; render(); });
onClick("juego-cinturon-prev", () => { scrollJuegoCinturon(-1); });
onClick("juego-cinturon-next", () => { scrollJuegoCinturon(1); });
if (byId("juego-cinturon") !== null) byId("juego-cinturon").addEventListener("scroll", updateJuegoCinturonScroll);
if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
  window.addEventListener("resize", updateJuegoCinturonScroll);
  window.addEventListener("resize", ajustarMenuJuego);
}
// Cierre del menú ☰ con Escape y con clic fuera. Los listeners viven en document y solo actúan
// con el menú abierto; un clic dentro del menú (select de pack, opciones) o en el propio botón ☰
// no lo cierra por esta vía: el botón sigue siendo un interruptor y las opciones hacen su acción.
if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
  document.addEventListener("keydown", (ev) => {
    if (ev === null || ev === undefined || ev.key !== "Escape") return;
    if (app.juego.menuOpen !== true) return;
    if (document.body === null || document.body === undefined || document.body.getAttribute("data-modo") !== "juego") return;
    if (cerrarMenuJuego(true) && typeof ev.preventDefault === "function") ev.preventDefault();
  });
  document.addEventListener("click", (ev) => {
    if (app.juego.menuOpen !== true) return;
    if (document.body === null || document.body === undefined || document.body.getAttribute("data-modo") !== "juego") return;
    const menu = byId("juego-menu");
    const btn = byId("juego-btn-menu");
    const target = ev === null || ev === undefined ? null : ev.target;
    if (menu !== null && nodoDentro(menu, target)) return;
    if (btn !== null && nodoDentro(btn, target)) return;
    cerrarMenuJuego(false);
  });
}
onClick("juego-btn-info", () => { app.juego.infoOpen = true; closeJuegoOverlays(); render(); });
onClick("juego-btn-info-inline", () => { app.juego.infoOpen = true; closeJuegoOverlays(); render(); });
onClick("juego-info-cerrar", () => { app.juego.infoOpen = false; render(); });
onClick("juego-btn-replay", () => { app.juego.menuOpen = false; doReplay(); });
onClick("juego-btn-export-md", () => { app.juego.menuOpen = false; exportReport("markdown"); });
onClick("juego-btn-export-json", () => { app.juego.menuOpen = false; exportReport("json"); });
onClick("juego-btn-nueva", () => { app.juego.menuOpen = false; newSession(); });
onClick("juego-btn-abortar", () => { app.juego.menuOpen = false; sendAction({ type: "abort_session", reason: "abortada desde la UI" }); });
onClick("juego-btn-tecnico", () => {
  mostrarModeloTecnico();
  app.juego.menuOpen = false;
  setJuegoHint("info", "Modelo técnico de respaldo: el panel inferior ofrece la acción del paso.");
  render();
});
onClick("juego-btn-fiel", () => {
  const v3 = app.viewer3d;
  if (v3 !== null && v3.viewer !== null) v3.viewer.setModel("fiel");
  app.juego.menuOpen = false;
  setJuegoHint("info", "Modelo fiel de nuevo: ya puedes pulsar las piezas del coche.");
  render();
});
onClick("juego-btn-2d", () => {
  const v3 = app.viewer3d;
  if (v3 !== null && v3.viewer !== null) v3.viewer.setMode("2d");
  app.juego.menuOpen = false;
  setJuegoHint("info", "Esquema 2D de respaldo: usa el botón de acción del panel inferior.");
  render();
});

boot();
