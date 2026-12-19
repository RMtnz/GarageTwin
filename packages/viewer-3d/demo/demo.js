// packages/viewer-3d/demo/demo.js
// Página del modelo fiel del GT86. No contiene reglas de dominio: pinta lo que devuelve el visor
// y reenvía las interacciones a su API. El estado de sesión llega desde fuera (setSessionState).
(function () {
  "use strict";

  var V = window.GTViewer3D;
  var viewerBox = document.getElementById("viewer");
  if (!V) {
    viewerBox.textContent = "No se pudo cargar viewer-3d.bundle.js.";
    return;
  }

  // Todos los elementos se resuelven ANTES de crear el visor: createViewer3D puede invocar los
  // callbacks de forma síncrona durante la construcción.
  var stage = document.getElementById("stage");
  var loading = document.getElementById("loading");
  var loadingText = document.getElementById("loading-text");
  var loadingBar = document.getElementById("loading-bar");
  var panel = document.getElementById("hotspot-panel");
  var panelKind = document.getElementById("panel-kind");
  var panelTitle = document.getElementById("panel-title");
  var panelState = document.getElementById("panel-state");
  var panelNote = document.getElementById("panel-note");
  var panelNode = document.getElementById("panel-node");
  var panelClose = document.getElementById("panel-close");
  var presetList = document.getElementById("preset-list");
  var paintList = document.getElementById("paint-list");
  var modeInfo = document.getElementById("mode-info");
  var progress = document.getElementById("faithful-progress");
  var attribution = document.getElementById("faithful-attribution");
  var sceneList = document.getElementById("scene-list");

  var required = [
    ["viewer", viewerBox], ["stage", stage], ["loading", loading], ["loading-text", loadingText],
    ["loading-bar", loadingBar], ["hotspot-panel", panel], ["panel-kind", panelKind],
    ["panel-title", panelTitle], ["panel-state", panelState], ["panel-note", panelNote],
    ["panel-node", panelNode], ["panel-close", panelClose], ["preset-list", presetList],
    ["paint-list", paintList], ["mode-info", modeInfo], ["faithful-progress", progress],
    ["faithful-attribution", attribution], ["scene-list", sceneList],
  ];
  var missing = required.filter(function (pair) { return pair[1] === null || pair[1] === undefined; })
    .map(function (pair) { return pair[0]; });
  if (missing.length > 0) {
    viewerBox.textContent = "No se pudo iniciar el visor: faltan elementos del DOM (" + missing.join(", ") + ").";
    return;
  }

  // Estado inicial explícito (no se depende solo del atributo hidden del HTML).
  panel.hidden = true;

  var params = new URLSearchParams(window.location.search);
  var fallback = params.get("fallback") === "1";
  var force2d = params.get("modo") === "2d";

  var scene = V.createGt86Scene();
  var hotspots = V.buildHotspots(scene);
  var viewer = null;
  var currentModel = "tecnico";
  var activePreset = null;

  var STATE_TEXT = {
    idle: "Sin estado de sesión",
    available: "Disponible",
    active: "Paso activo",
    done: "Completado",
    blocked: "Bloqueado",
  };

  function button(label, onClick) {
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.addEventListener("click", onClick);
    return b;
  }

  function renderMode(mode, reason) {
    var why = {
      inicial: "Modo 3D.",
      usuario: mode === "2d" ? "Modo 2D elegido por la persona usuaria." : "Modo 3D elegido por la persona usuaria.",
      webgl: "WebGL no está disponible: modo 2D esquemático.",
      rendimiento: "Rendimiento por debajo del umbral: degradación automática a modo 2D.",
      contexto: "Se perdió el contexto WebGL: modo 2D esquemático.",
      modelo_fiel: "Modo 3D con el modelo fiel de terceros (CC BY 4.0).",
    };
    modeInfo.textContent = (why[reason] || "Modo " + mode + ".") + " Ilustrativo, sin escala.";
  }

  function renderModel(model) {
    currentModel = model === "fiel" ? "fiel" : "tecnico";
    stage.setAttribute("data-model", currentModel);
  }

  function renderHotspot(hotspot) {
    if (hotspot === null || hotspot === undefined) {
      panel.hidden = true;
      return;
    }
    panel.hidden = false;
    panelKind.textContent = hotspot.support ? "Punto de apoyo (ilustrativo)" : "Pieza";
    panelTitle.textContent = hotspot.label;
    var state = hotspot.state || "idle";
    panelState.textContent = STATE_TEXT[state] || STATE_TEXT.idle;
    panelState.setAttribute("data-state", state);
    panelNote.textContent = hotspot.note || "";
    panelNode.textContent = hotspot.nodeId ? "Nodo 2D del pack: " + hotspot.nodeId : "Sin nodo 2D asociado.";
  }

  try {
    viewer = V.createViewer3D({
      container: viewerBox,
      scene: scene,
      hotspots: hotspots,
      onModeChange: renderMode,
      onModelChange: renderModel,
      onHotspotChange: renderHotspot,
    });
  } catch (err) {
    viewerBox.textContent = "No se pudo iniciar el visor: " + (err && err.message ? err.message : String(err));
    return;
  }

  // --- Presets de cámara (pocas zonas, claras) ---
  var presets = typeof viewer.getViewPresets === "function" ? viewer.getViewPresets() : [];
  presets.forEach(function (preset) {
    var b = button(preset.label, function () {
      activePreset = preset.id;
      for (var i = 0; i < presetList.children.length; i++) {
        presetList.children[i].setAttribute("aria-pressed", presetList.children[i].getAttribute("data-preset") === preset.id ? "true" : "false");
      }
      viewer.setViewPreset(preset.id);
    });
    b.setAttribute("data-preset", preset.id);
    b.setAttribute("aria-pressed", "false");
    presetList.appendChild(b);
  });

  // --- Color de la carrocería ---
  var paints = V.PAINT_PRESETS || {};
  Object.keys(paints).forEach(function (id) {
    var preset = paints[id];
    var b = button("", function () {
      for (var i = 0; i < paintList.children.length; i++) {
        paintList.children[i].setAttribute("aria-pressed", paintList.children[i].getAttribute("data-paint") === id ? "true" : "false");
      }
      viewer.setPaint(id);
    });
    b.setAttribute("data-paint", id);
    b.setAttribute("aria-label", "Carrocería " + preset.label);
    b.setAttribute("title", preset.label);
    b.setAttribute("aria-pressed", id === V.DEFAULT_PAINT ? "true" : "false");
    b.style.background = "rgb(" + Math.round(preset.color[0] * 255) + ", " + Math.round(preset.color[1] * 255) + ", " + Math.round(preset.color[2] * 255) + ")";
    paintList.appendChild(b);
  });

  // --- Escena: estudio (el de siempre) o taller (nave, elevador, gato, soportes, calzos y carro) ---
  // Solo cambia la presentación: el modelo, los presets y el fallback siguen igual.
  var SCENES = [{ id: "estudio", label: "Estudio" }, { id: "taller", label: "Taller" }];
  var currentScene = "estudio";

  function renderSceneButtons() {
    if (typeof viewer.setSceneMode !== "function") return;
    for (var s = 0; s < SCENES.length; s++) {
      (function (scene) {
        var b = button(scene.label, function () {
          if (viewer.setSceneMode(scene.id).ok !== true) return;
          currentScene = scene.id;
          for (var i = 0; i < sceneList.children.length; i++) {
            sceneList.children[i].setAttribute("aria-pressed", sceneList.children[i].getAttribute("data-scene") === scene.id ? "true" : "false");
          }
        });
        b.setAttribute("data-scene", scene.id);
        b.setAttribute("aria-pressed", scene.id === currentScene ? "true" : "false");
        sceneList.appendChild(b);
      })(SCENES[s]);
    }
  }

  var wantedScene = params.get("escena");
  if (wantedScene === "taller" || wantedScene === "estudio") currentScene = wantedScene;
  if (typeof viewer.setSceneMode === "function") {
    viewer.setSceneMode(currentScene);
    renderSceneButtons();
  }

  panelClose.addEventListener("click", function () { viewer.clearHotspot(); });

  // Enlaces directos del modelo técnico (solo en el fallback): ?zona=…&vista=…&marcador=…
  if (fallback) {
    var zona = params.get("zona");
    if (zona && V.zoneById(scene, zona)) viewer.selectZone(zona);
    var vista = params.get("vista");
    if (vista) viewer.selectView(vista);
    var marcador = params.get("marcador");
    if (marcador && V.markerById(scene, marcador)) viewer.selectMarker(marcador);
  }

  // --- Modelo fiel: se carga solo al abrir ---
  var FAITHFUL_URL = "../assets/models/mpgs/toyota_gt86_3d_model_free.glb";

  function readWithProgress(res) {
    if (!res.body || typeof res.body.getReader !== "function") return res.arrayBuffer();
    var total = Number(res.headers.get("content-length") || 0);
    var reader = res.body.getReader();
    var chunks = [];
    var received = 0;
    function pump() {
      return reader.read().then(function (step) {
        if (step.done) {
          var out = new Uint8Array(received);
          var offset = 0;
          chunks.forEach(function (chunk) { out.set(chunk, offset); offset += chunk.length; });
          return out.buffer;
        }
        chunks.push(step.value);
        received += step.value.length;
        if (total > 0) {
          var pct = Math.round((received / total) * 100);
          loadingBar.value = pct;
          loadingText.textContent = "Cargando el modelo fiel… " + pct + " %";
        }
        return pump();
      });
    }
    return pump();
  }

  function loadFaithful() {
    loading.hidden = false;
    loadingText.textContent = "Cargando el modelo fiel (CC BY 4.0, ~37 MB)…";
    fetch(FAITHFUL_URL)
      .then(function (res) {
        if (!res.ok) throw new Error("el servidor respondió " + res.status);
        return readWithProgress(res);
      })
      .then(function (buffer) {
        loadingText.textContent = "Preparando el modelo…";
        var glb = V.parseGlb(buffer);
        if (!glb.ok) throw new Error(glb.error);
        var model = V.buildGlbModel(glb);
        if (!model.ok) throw new Error(model.error);
        var bounds = V.sceneBounds(scene);
        V.placeGlbModel(model, {
          length: bounds.max[0] - bounds.min[0],
          centerX: (bounds.min[0] + bounds.max[0]) / 2,
          centerZ: 0,
          groundY: 0,
        });
        var result = viewer.setExternalModel(model, { source: FAITHFUL_URL });
        if (!result.ok) throw new Error("el visor no puede dibujarlo (" + result.reason + ")");
        if (viewer.getState().model !== "fiel") viewer.setModel("fiel");
        progress.textContent = "Modelo fiel: " + model.meshes.length + " mallas, " + model.triangleCount + " triángulos." +
          (model.warnings.length > 0 ? " Avisos: " + model.warnings.join(" · ") : "");
      })
      .catch(function (err) {
        var message = err && err.message ? err.message : String(err);
        progress.textContent = "No se pudo cargar el modelo fiel: " + message +
          ". Se muestra el modelo técnico (fallback). Para el modelo fiel hace falta el servidor local (node packages/viewer-3d/tools/serve.ts).";
        renderModel("tecnico");
      })
      .then(function () {
        loading.hidden = true;
      });
  }

  if (fallback) {
    loading.hidden = true;
    progress.textContent = "Fallback: modelo técnico propio (ilustrativo, sin escala). El modelo fiel se carga con el servidor local.";
    renderModel("tecnico");
  } else if (force2d) {
    loading.hidden = true;
    viewer.setMode("2d");
    progress.textContent = "Modo 2D esquemático del modelo técnico.";
  } else {
    loadFaithful();
  }

  // --- Estado de sesión (lo decide fuera; aquí solo se pinta) ---
  window.GTViewer3D_demo = {
    viewer: viewer,
    scene: scene,
    hotspots: hotspots,
    // { active: id, done: [ids], blocked: [ids], available: [ids] }
    setSessionState: function (state) {
      var map = {};
      var s = state || {};
      (s.available || []).forEach(function (id) { map[id] = "available"; });
      (s.done || []).forEach(function (id) { map[id] = "done"; });
      (s.blocked || []).forEach(function (id) { map[id] = "blocked"; });
      if (s.active) map[s.active] = "active";
      viewer.setHotspotStates(map);
      // Escena de taller: el estado llega ya decidido (supported: true/false/null) y el visor solo lo pinta.
      if (typeof viewer.setWorkshopState === "function") {
        viewer.setWorkshopState({
          supported: s.supported,
          activeToolId: s.activeToolId,
          tools: Array.isArray(s.tools) ? s.tools : [],
        });
      }
    },
  };
})();
