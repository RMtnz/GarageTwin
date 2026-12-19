// packages/viewer-3d/tools/compare-page/compare.js
// Página local de comparación foto↔render (herramienta de desarrollo, GT-152 · F1 parte 2).
//
// SOLO PRESENTACIÓN: la foto se elige en el equipo y vive en memoria (object URL local); no se
// sube, no se copia al proyecto y no se guarda en disco. La lógica pura (validación de la ficha,
// manifiesto, cobertura, cámara, evaluación de puntos y exportación canónica) está en el bundle
// del visor (src/compare-session.js y src/compare-points.js); aquí solo se pinta y se delega.
(function () {
  "use strict";

  var V = window.GTViewer3D;
  var aviso = document.getElementById("aviso-visor");

  var IDS = [
    "aviso-visor", "licencia-visor", "estado-render", "zona-render", "marco-render", "canvas-render",
    "foto-overlay", "cortinilla-linea", "vector-error", "marcadores-render", "marcadores-foto-overlay",
    "render-estado", "zona-foto", "marco-foto", "foto-lado", "foto-estado", "marcadores-foto-lado",
    "badge-encaje", "canvas-gl", "input-foto", "foto-info", "quitar-foto", "input-json", "json-estado",
    "foto-ref", "cobertura-estado", "select-foto", "archivo-esperado", "tabla-cobertura",
    "cuerpo-cobertura", "select-preset", "cam-yaw", "cam-pitch", "cam-dist", "cam-fov", "cam-tx",
    "cam-ty", "cam-tz", "cam-shiftx", "cam-shifty", "input-aspect", "btn-aspect-foto", "aspecto-info",
    "select-encaje", "controles-superposicion", "select-modo-superposicion", "rango-opacidad",
    "valor-opacidad", "rango-cortinilla", "valor-cortinilla", "nota-comparacion", "form-punto", "p-id",
    "p-label", "p-render-u", "p-render-v", "p-foto-u", "p-foto-v", "btn-capturar-render",
    "btn-capturar-foto", "btn-guardar-punto", "btn-limpiar-punto", "captura-estado", "estado-puntos",
    "resultado-resumen", "tabla-puntos", "cuerpo-puntos", "btn-copiar", "btn-descargar", "export-estado",
    "json-salida"
  ];

  function porId(id) {
    return document.getElementById(id);
  }

  if (!V) {
    if (aviso) aviso.textContent = "No se pudo cargar el bundle del visor (viewer-3d.bundle.js).";
    return;
  }
  var faltan = [];
  var E = {};
  for (var i = 0; i < IDS.length; i++) {
    var nodo = porId(IDS[i]);
    if (nodo === null || nodo === undefined) faltan.push(IDS[i]);
    else E[IDS[i]] = nodo;
  }
  if (faltan.length > 0) {
    if (aviso) aviso.textContent = "No se pudo iniciar la herramienta: faltan elementos del DOM (" + faltan.join(", ") + ").";
    return;
  }

  var GT86 = V.GT86_BAY_SCENE || {};
  var PRESETS = Array.isArray(GT86.presets) ? GT86.presets : [];
  var IDS_PRESETS = PRESETS.map(function (p) { return p.id; });
  var ESTUDIO = { top: [0.17, 0.2, 0.25], bottom: [0.05, 0.06, 0.08], glow: [0.1, 0.11, 0.13], floor: [0.09, 0.1, 0.12], shadow: [0.02, 0.02, 0.03], footprint: [0, 0, 1, 1], ground: false };

  var ESTADO = {
    manifiesto: null,
    comparacion: null,
    fotoUrl: null,
    fotoNombre: null,
    fotoDims: null,
    aspectAuto: true,
    puntos: [],
    editandoId: null,
    captura: null,
    vista: "superposicion",
    modoSuperposicion: "opacidad"
  };

  // --- Utilidades -------------------------------------------------------------------------
  function esNumeroValido(v) {
    return typeof v === "number" && Number.isFinite(v);
  }
  function fmt4(v) {
    return esNumeroValido(v) ? (Math.round(v * 10000) / 10000).toFixed(4) : "—";
  }
  function fmtNum(v) {
    return esNumeroValido(v) ? String(Math.round(v * 10000) / 10000) : "";
  }
  function leerNumero(input) {
    var raw = String(input.value).trim();
    if (raw === "") return NaN;
    return Number(raw);
  }
  function limitar01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }
  function ponerEstado(el, mensaje, tipo) {
    el.textContent = mensaje;
    if (tipo === "ok" || tipo === "error") el.setAttribute("data-tipo", tipo);
    else el.removeAttribute("data-tipo");
  }
  function limpiarNodo(el) {
    while (el.firstChild) el.removeChild(el.firstChild);
  }
  function recortar(texto, max) {
    var t = String(texto);
    return t.length > max ? t.slice(0, max - 1) + "…" : t;
  }
  function mensajeError(reason) {
    var r = String(reason);
    if (r.indexOf("campo_obligatorio:") === 0) return "falta un campo obligatorio (" + r.slice("campo_obligatorio:".length) + ")";
    if (r.indexOf("campo_desconocido:") === 0) return "campo no permitido en la ficha (" + r.slice("campo_desconocido:".length) + ")";
    if (r.indexOf("foto_desconocida:") === 0) return "la foto «" + r.slice("foto_desconocida:".length) + "» no está en el manifiesto cargado";
    if (r.indexOf("preset_desconocido:") === 0) return "preset desconocido (" + r.slice("preset_desconocido:".length) + ")";
    if (r.indexOf("aspecto_invalido") === 0) return "el aspecto debe estar entre 0.1 y 20";
    if (r.indexOf("encaje_invalido") === 0) return "el encaje debe ser «encaje» o «recorte»";
    if (r.indexOf("camara_invalida") === 0) return "la cámara de comparación no es válida (revisa giro, inclinación, distancia, objetivo y apertura)";
    if (r.indexOf("camara_no_permitida") === 0) return "un preset con nombre no admite cámara propia; elige «Comparación (cámara propia)»";
    if (r.indexOf("puntos_invalidos") === 0 || r.indexOf("punto_") === 0 || r.indexOf("id_duplicado") === 0) return "los puntos de control no son válidos";
    if (r.indexOf("clave_dominio_prohibida:") === 0) return "la ficha contiene una clave que no es de presentación (" + r.slice("clave_dominio_prohibida:".length) + ")";
    if (r.indexOf("foto_duplicada:") === 0) return "registro duplicado para la foto " + r.slice("foto_duplicada:".length);
    return r;
  }

  // --- Construcción del vano y del renderizador -------------------------------------------
  function calcularBounds(parts) {
    var min = [Infinity, Infinity, Infinity];
    var max = [-Infinity, -Infinity, -Infinity];
    var hay = false;
    for (var i = 0; i < parts.length; i++) {
      var g = parts[i] && parts[i].geometry;
      if (!g) continue;
      if (g.aabb && g.aabb.min && g.aabb.max && g.aabb.min.length === 3 && g.aabb.max.length === 3) {
        for (var k = 0; k < 3; k++) {
          if (g.aabb.min[k] < min[k]) min[k] = g.aabb.min[k];
          if (g.aabb.max[k] > max[k]) max[k] = g.aabb.max[k];
        }
        hay = true;
      } else if (g.positions && g.positions.length >= 3) {
        for (var p = 0; p + 2 < g.positions.length; p += 3) {
          for (var c = 0; c < 3; c++) {
            var v = g.positions[p + c];
            if (v < min[c]) min[c] = v;
            if (v > max[c]) max[c] = v;
          }
        }
        hay = true;
      }
    }
    if (!hay) return null;
    for (var j = 0; j < 3; j++) {
      if (!esNumeroValido(min[j]) || !esNumeroValido(max[j])) return null;
    }
    return { min: min, max: max };
  }

  var vanoParts = [];
  try {
    var vano = V.buildBay({ known: true });
    if (vano && Array.isArray(vano.parts)) vanoParts = vano.parts;
  } catch (err) {
    vanoParts = [];
  }
  var boundsVano = calcularBounds(vanoParts);

  var renderer = null;
  try {
    renderer = V.createWebglRenderer(E["canvas-gl"], { parts: [] });
    if (renderer && renderer.ok === true && vanoParts.length > 0 && typeof renderer.setEnvironment === "function") {
      renderer.setEnvironment(vanoParts);
    }
  } catch (err) {
    renderer = null;
  }
  var ctx2d = E["canvas-render"].getContext ? E["canvas-render"].getContext("2d") : null;

  // --- Estado visual de encuadre ----------------------------------------------------------
  function buscarPreset(id) {
    for (var j = 0; j < PRESETS.length; j++) {
      if (PRESETS[j] && PRESETS[j].id === id) return PRESETS[j];
    }
    return null;
  }
  function aspectActual() {
    var a = leerNumero(E["input-aspect"]);
    return esNumeroValido(a) && a > 0 ? a : null;
  }
  function encajeActual() {
    return E["select-encaje"].value === "recorte" ? "recorte" : "encaje";
  }
  function rellenarCamposDesdePreset(presetId) {
    var res = V.resolverCamaraComparacion({ preset: presetId }, { presets: PRESETS, bounds: boundsVano });
    if (!res.ok) return;
    var preset = buscarPreset(presetId);
    var conDistancia = preset !== null && preset.distance !== null && esNumeroValido(preset.distance);
    var cam = res.camara;
    var target = conDistancia ? preset.target : cam.target;
    var yaw = conDistancia ? preset.yaw : cam.yaw;
    var pitch = conDistancia ? preset.pitch : cam.pitch;
    var distance = conDistancia ? preset.distance : cam.distance;
    var fov = conDistancia ? V.DEFAULT_FOV_Y : cam.fovY;
    E["cam-yaw"].value = fmtNum(yaw / V.DEG);
    E["cam-pitch"].value = fmtNum(pitch / V.DEG);
    E["cam-dist"].value = fmtNum(distance);
    E["cam-fov"].value = fmtNum(fov / V.DEG);
    E["cam-tx"].value = fmtNum(target[0]);
    E["cam-ty"].value = fmtNum(target[1]);
    E["cam-tz"].value = fmtNum(target[2]);
    E["cam-shiftx"].value = conDistancia && esNumeroValido(preset.shiftX) ? fmtNum(preset.shiftX) : "0";
    E["cam-shifty"].value = conDistancia && esNumeroValido(preset.shiftY) ? fmtNum(preset.shiftY) : "0";
  }
  function rellenarCamposDesdeCamara(c) {
    E["cam-yaw"].value = fmtNum(c.yawDeg);
    E["cam-pitch"].value = fmtNum(c.pitchDeg);
    E["cam-dist"].value = fmtNum(c.distance);
    E["cam-fov"].value = fmtNum(c.fovYDeg !== undefined ? c.fovYDeg : V.DEFAULT_FOV_Y / V.DEG);
    E["cam-tx"].value = fmtNum(c.target[0]);
    E["cam-ty"].value = fmtNum(c.target[1]);
    E["cam-tz"].value = fmtNum(c.target[2]);
    E["cam-shiftx"].value = fmtNum(c.shiftX !== undefined ? c.shiftX : 0);
    E["cam-shifty"].value = fmtNum(c.shiftY !== undefined ? c.shiftY : 0);
  }
  function recogerEncuadre() {
    var preset = E["select-preset"].value;
    var enc = { preset: preset, aspect: leerNumero(E["input-aspect"]), encaje: encajeActual() };
    if (preset === V.PRESET_COMPARACION) {
      var camara = {
        target: [leerNumero(E["cam-tx"]), leerNumero(E["cam-ty"]), leerNumero(E["cam-tz"])],
        yawDeg: leerNumero(E["cam-yaw"]),
        pitchDeg: leerNumero(E["cam-pitch"]),
        distance: leerNumero(E["cam-dist"])
      };
      var fov = leerNumero(E["cam-fov"]);
      if (esNumeroValido(fov)) camara.fovYDeg = fov;
      var sx = leerNumero(E["cam-shiftx"]);
      if (esNumeroValido(sx)) camara.shiftX = sx;
      var sy = leerNumero(E["cam-shifty"]);
      if (esNumeroValido(sy)) camara.shiftY = sy;
      enc.camara = camara;
    }
    return enc;
  }
  function etiquetaEncuadre(enc) {
    if (enc.preset === V.PRESET_COMPARACION) return "Comparación (cámara propia)";
    var p = buscarPreset(enc.preset);
    return p ? p.label + " (" + p.id + ")" : enc.preset;
  }

  // --- Layout del marco: mismo aspecto para render y foto; encaje o recorte explícitos ------
  function aplicarMarco(marco, zona, aspect, encaje) {
    var W = zona.clientWidth;
    var H = zona.clientHeight;
    if (!(W > 0 && H > 0)) return;
    var area = W / H;
    var w;
    var h;
    if (encaje === "recorte") {
      if (area > aspect) { w = W; h = W / aspect; } else { h = H; w = H * aspect; }
    } else {
      if (area > aspect) { h = H; w = H * aspect; } else { w = W; h = W / aspect; }
    }
    marco.style.width = w.toFixed(1) + "px";
    marco.style.height = h.toFixed(1) + "px";
    marco.style.left = ((W - w) / 2).toFixed(1) + "px";
    marco.style.top = ((H - h) / 2).toFixed(1) + "px";
  }

  function recalcularLayout() {
    var aspect = aspectActual();
    if (aspect === null) return;
    var encaje = encajeActual();
    aplicarMarco(E["marco-render"], E["zona-render"], aspect, encaje);
    if (ESTADO.vista === "lado-a-lado") aplicarMarco(E["marco-foto"], E["zona-foto"], aspect, encaje);
  }

  // Rectángulo donde se dibuja la foto dentro del marco (object-fit contain/cover).
  function rectFotoEnMarco(marco) {
    var dims = ESTADO.fotoDims;
    if (!dims) return null;
    var wf = marco.clientWidth;
    var hf = marco.clientHeight;
    if (!(wf > 0 && hf > 0)) return null;
    var sx = wf / dims.width;
    var sy = hf / dims.height;
    var s = encajeActual() === "encaje" ? Math.min(sx, sy) : Math.max(sx, sy);
    var dw = dims.width * s;
    var dh = dims.height * s;
    return { dx: (wf - dw) / 2, dy: (hf - dh) / 2, dw: dw, dh: dh, wf: wf, hf: hf };
  }
  function posFotoEnMarcoPct(marco, u, v) {
    var r = rectFotoEnMarco(marco);
    if (r === null) return { x: u * 100, y: v * 100 };
    return { x: ((r.dx + u * r.dw) / r.wf) * 100, y: ((r.dy + v * r.dh) / r.hf) * 100 };
  }

  // --- Pintura del render -----------------------------------------------------------------
  function mostrarEstadoRender(mensaje) {
    E["render-estado"].hidden = false;
    E["render-estado"].textContent = mensaje;
    E["estado-render"].textContent = mensaje;
  }

  function dibujarRender() {
    var enc = recogerEncuadre();
    var aspect = enc.aspect;
    if (!(esNumeroValido(aspect) && aspect > 0)) {
      mostrarEstadoRender("Aspecto inválido: escribe un número mayor que 0 (entre 0.1 y 20).");
      return;
    }
    if (vanoParts.length === 0) {
      mostrarEstadoRender("No se pudo construir el vano de presentación (buildBay no devolvió piezas).");
      return;
    }
    if (renderer === null || renderer.ok !== true) {
      mostrarEstadoRender("WebGL no disponible en este navegador: no se puede dibujar el render del vano. La foto, el manifiesto y los puntos siguen disponibles.");
      return;
    }
    if (ctx2d === null) {
      mostrarEstadoRender("No se pudo preparar el lienzo 2D para copiar el render.");
      return;
    }
    var res = V.resolverCamaraComparacion(enc, { presets: PRESETS, bounds: boundsVano });
    if (!res.ok) {
      mostrarEstadoRender("No se puede encuadrar el render: " + mensajeError(res.reason) + ".");
      return;
    }
    var cam = V.cameraFit(res.camara, aspect);
    var viewProj = V.cameraViewProj(cam, aspect);
    var eye = V.cameraEye(cam);
    var h = 540;
    var w = Math.round(h * aspect);
    if (w > 1800) { w = 1800; h = Math.max(1, Math.round(w / aspect)); }
    if (w < 1) w = 1;
    if (h < 1) h = 1;
    renderer.resize(w, h, 1);
    var dibujado = false;
    try {
      dibujado = renderer.draw({
        viewProj: viewProj,
        eye: eye,
        offset: [0, 0, 0],
        carOffset: [0, 0, 0],
        items: [],
        external: false,
        grid: false,
        box: null,
        studio: ESTUDIO,
        env: true,
        envParts: vanoParts,
        bayLight: true,
        pixelAngle: (2 * Math.tan(cam.fovY / 2)) / h
      });
    } catch (err) {
      dibujado = false;
    }
    if (dibujado === false) {
      mostrarEstadoRender("No se pudo dibujar el render (contexto WebGL perdido o no disponible).");
      return;
    }
    if (E["canvas-render"].width !== w) E["canvas-render"].width = w;
    if (E["canvas-render"].height !== h) E["canvas-render"].height = h;
    ctx2d.clearRect(0, 0, w, h);
    ctx2d.drawImage(E["canvas-gl"], 0, 0, w, h);
    E["render-estado"].hidden = true;
    E["render-estado"].textContent = "";
    var stats = renderer.stats ? renderer.stats() : { triangles: 0 };
    E["estado-render"].textContent = "Render ilustrativo del vano (" + vanoParts.length + " piezas, " + Math.round(stats.triangles) + " triángulos dibujados) · " + etiquetaEncuadre(enc) + " · aspecto " + fmt4(aspect) + " · " + (enc.encaje === "recorte" ? "recorte" : "encaje") + ".";
  }

  // --- Foto en pantalla -------------------------------------------------------------------
  function actualizarInfoAspecto() {
    var info = E["aspecto-info"];
    var aspect = aspectActual();
    if (aspect === null) {
      info.textContent = "Aspecto inválido: usa un número mayor que 0 (entre 0.1 y 20).";
      return;
    }
    if (ESTADO.fotoDims) {
      var natural = ESTADO.fotoDims.width / ESTADO.fotoDims.height;
      var texto = "Foto " + ESTADO.fotoDims.width + "×" + ESTADO.fotoDims.height + " (aspecto natural " + fmt4(natural) + "). ";
      if (ESTADO.aspectAuto || Math.abs(natural - aspect) <= 0.001) texto += "El marco usa el aspecto de la foto.";
      else texto += "El marco usa aspecto " + fmt4(aspect) + " (distinto del natural): la foto se muestra con el encaje elegido (" + encajeActual() + ").";
      info.textContent = texto;
    } else {
      info.textContent = "Sin foto: el render se pinta con el aspecto del marco. Al cargar una foto se adopta su aspecto salvo que lo fijes a mano o cargues una ficha.";
    }
  }

  function aplicarSuperposicion() {
    var img = E["foto-overlay"];
    var imgLado = E["foto-lado"];
    var linea = E["cortinilla-linea"];
    var tieneFoto = ESTADO.fotoUrl !== null;
    img.hidden = !tieneFoto;
    imgLado.hidden = !tieneFoto;
    if (!tieneFoto) {
      linea.hidden = true;
      return;
    }
    var fit = encajeActual() === "recorte" ? "cover" : "contain";
    img.style.objectFit = fit;
    imgLado.style.objectFit = fit;
    if (ESTADO.modoSuperposicion === "cortinilla") {
      var p = Number(E["rango-cortinilla"].value);
      if (!(p >= 0 && p <= 100)) p = 50;
      img.style.opacity = "1";
      img.style.clipPath = "inset(0 " + (100 - p).toFixed(1) + "% 0 0)";
      linea.hidden = ESTADO.vista !== "superposicion";
      linea.style.left = p.toFixed(1) + "%";
    } else {
      var op = Number(E["rango-opacidad"].value);
      if (!(op >= 0 && op <= 100)) op = 60;
      img.style.clipPath = "none";
      img.style.opacity = String(op / 100);
      linea.hidden = true;
    }
  }

  function actualizarFotoUI() {
    var tieneFoto = ESTADO.fotoUrl !== null;
    if (tieneFoto) {
      E["foto-overlay"].src = ESTADO.fotoUrl;
      E["foto-lado"].src = ESTADO.fotoUrl;
      E["foto-estado"].hidden = true;
      E["quitar-foto"].disabled = false;
      E["foto-info"].textContent = "Foto: " + (ESTADO.fotoNombre || "(sin nombre)") + (ESTADO.fotoDims ? " · " + ESTADO.fotoDims.width + "×" + ESTADO.fotoDims.height : " · cargando…") + " · solo en memoria (object URL local)";
    } else {
      E["foto-overlay"].removeAttribute("src");
      E["foto-lado"].removeAttribute("src");
      E["foto-estado"].hidden = false;
      E["foto-estado"].textContent = "Sin foto cargada: elige una imagen de tu equipo; no se sube ni se copia.";
      E["quitar-foto"].disabled = true;
      E["foto-info"].textContent = "Sin foto cargada.";
    }
    aplicarSuperposicion();
    actualizarInfoAspecto();
  }

  // --- Marcadores de puntos de control ----------------------------------------------------
  function crearMarcador(clase, id, label, renderU, renderV, esFoto, xPct, yPct) {
    var m = document.createElement("span");
    m.className = "marcador " + clase;
    var corto = id.length > 10 ? id.slice(0, 10) + "…" : id;
    m.textContent = (esFoto ? "F " : "R ") + corto;
    m.style.left = xPct.toFixed(3) + "%";
    m.style.top = yPct.toFixed(3) + "%";
    m.title = (esFoto ? "Foto" : "Render") + " · " + id + " (" + label + ") · " + (esFoto ? "u=" + renderU + ", v=" + renderV : "u=" + renderU + ", v=" + renderV);
    return m;
  }

  function actualizarMarcadores() {
    var capaR = E["marcadores-render"];
    var capaFO = E["marcadores-foto-overlay"];
    var capaL = E["marcadores-foto-lado"];
    limpiarNodo(capaR);
    limpiarNodo(capaFO);
    limpiarNodo(capaL);
    limpiarNodo(E["vector-error"]);
    var tieneFoto = ESTADO.fotoUrl !== null && ESTADO.fotoDims !== null;
    var marcoR = E["marco-render"];
    var marcoL = E["marco-foto"];
    for (var j = 0; j < ESTADO.puntos.length; j++) {
      var p = ESTADO.puntos[j];
      capaR.appendChild(crearMarcador("marcador-render", p.id, p.label, fmt4(p.render[0]), fmt4(p.render[1]), false, p.render[0] * 100, p.render[1] * 100));
      if (!tieneFoto) continue;
      var pos = posFotoEnMarcoPct(marcoR, p.photo[0], p.photo[1]);
      capaFO.appendChild(crearMarcador("marcador-foto", p.id, p.label, fmt4(p.photo[0]), fmt4(p.photo[1]), true, pos.x, pos.y));
      if (ESTADO.vista === "lado-a-lado") {
        var posL = posFotoEnMarcoPct(marcoL, p.photo[0], p.photo[1]);
        capaL.appendChild(crearMarcador("marcador-foto", p.id, p.label, fmt4(p.photo[0]), fmt4(p.photo[1]), true, posL.x, posL.y));
      }
      var line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", (p.render[0] * 100).toFixed(3));
      line.setAttribute("y1", (p.render[1] * 100).toFixed(3));
      line.setAttribute("x2", pos.x.toFixed(3));
      line.setAttribute("y2", pos.y.toFixed(3));
      line.setAttribute("stroke", "#ffb224");
      line.setAttribute("stroke-width", "0.6");
      line.setAttribute("stroke-dasharray", "2 1.5");
      line.setAttribute("vector-effect", "non-scaling-stroke");
      E["vector-error"].appendChild(line);
    }
  }

  // --- Tabla y resultado de evaluación ----------------------------------------------------
  function actualizarTablaPuntos() {
    var cuerpo = E["cuerpo-puntos"];
    limpiarNodo(cuerpo);
    var evaluacion = V.evaluarComparacion(ESTADO.puntos);
    var errores = {};
    if (evaluacion.ok) {
      for (var k = 0; k < evaluacion.points.length; k++) errores[evaluacion.points[k].id] = evaluacion.points[k].error;
    }
    if (ESTADO.puntos.length === 0) {
      var tr0 = document.createElement("tr");
      var td0 = document.createElement("td");
      td0.colSpan = 6;
      td0.textContent = "Sin puntos todavía.";
      tr0.appendChild(td0);
      cuerpo.appendChild(tr0);
      E["resultado-resumen"].textContent = "Sin puntos de control todavía. " + V.COMPARISON_NOTE;
      return;
    }
    for (var j = 0; j < ESTADO.puntos.length; j++) {
      var p = ESTADO.puntos[j];
      var tr = document.createElement("tr");
      var celdas = [
        p.id,
        p.label,
        fmt4(p.render[0]) + ", " + fmt4(p.render[1]),
        fmt4(p.photo[0]) + ", " + fmt4(p.photo[1]),
        evaluacion.ok ? fmt4(errores[p.id]) : "—"
      ];
      for (var c = 0; c < celdas.length; c++) {
        var td = document.createElement("td");
        td.textContent = celdas[c];
        tr.appendChild(td);
      }
      var tdAcc = document.createElement("td");
      var bEd = document.createElement("button");
      bEd.type = "button";
      bEd.textContent = "Editar";
      bEd.setAttribute("aria-label", "Editar punto " + p.id);
      bEd.addEventListener("click", function () { cargarPuntoEnFormulario(this.__punto); }.bind({ __punto: p }));
      var bEl = document.createElement("button");
      bEl.type = "button";
      bEl.textContent = "Eliminar";
      bEl.setAttribute("aria-label", "Eliminar punto " + p.id);
      bEl.addEventListener("click", function () { eliminarPunto(this.__punto.id); }.bind({ __punto: p }));
      tdAcc.appendChild(bEd);
      tdAcc.appendChild(bEl);
      tr.appendChild(tdAcc);
      cuerpo.appendChild(tr);
    }
    if (evaluacion.ok) {
      E["resultado-resumen"].textContent = evaluacion.count + " punto(s) · error medio " + fmt4(evaluacion.meanError) + " · error máximo " + fmt4(evaluacion.maxError) + " · peor id: " + (evaluacion.worstId === null ? "—" : evaluacion.worstId) + " (unidades normalizadas [0,1]²; informativo).";
    } else {
      E["resultado-resumen"].textContent = "No se pueden evaluar los puntos: " + evaluacion.reason;
    }
  }

  function actualizarPuntosUI() {
    actualizarTablaPuntos();
    actualizarMarcadores();
  }

  // --- Formulario de puntos ---------------------------------------------------------------
  function puntoValido(v) {
    return Array.isArray(v) && v.length === 2 && esNumeroValido(v[0]) && esNumeroValido(v[1]) && v[0] >= 0 && v[0] <= 1 && v[1] >= 0 && v[1] <= 1;
  }
  function limpiarFormularioPunto() {
    E["p-id"].value = "";
    E["p-label"].value = "";
    E["p-render-u"].value = "";
    E["p-render-v"].value = "";
    E["p-foto-u"].value = "";
    E["p-foto-v"].value = "";
    ESTADO.editandoId = null;
  }
  function marcarBotonesCaptura(cual) {
    E["btn-capturar-render"].setAttribute("aria-pressed", cual === "render" ? "true" : "false");
    E["btn-capturar-foto"].setAttribute("aria-pressed", cual === "foto" ? "true" : "false");
  }
  function armarCaptura(cual) {
    ESTADO.captura = cual;
    marcarBotonesCaptura(cual);
    ponerEstado(E["captura-estado"], cual === "render" ? "Haz clic en el marco del render para fijar (u, v)…" : "Haz clic en el marco de la foto para fijar (u, v)…", "ok");
  }
  function guardarPunto() {
    var id = E["p-id"].value.trim();
    if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,39}$/.test(id)) {
      ponerEstado(E["captura-estado"], "Id inválido: empieza por letra o número y usa solo letras, números, guion, guion bajo o punto (máx. 40).", "error");
      E["p-id"].focus();
      return;
    }
    var label = E["p-label"].value.trim();
    if (label === "") label = id;
    var render = [leerNumero(E["p-render-u"]), leerNumero(E["p-render-v"])];
    var photo = [leerNumero(E["p-foto-u"]), leerNumero(E["p-foto-v"])];
    if (!puntoValido(render) || !puntoValido(photo)) {
      ponerEstado(E["captura-estado"], "Las coordenadas u y v deben ser números entre 0 y 1 en render y en foto.", "error");
      return;
    }
    var punto = { id: id, label: label, render: [redondear4(render[0]), redondear4(render[1])], photo: [redondear4(photo[0]), redondear4(photo[1])] };
    var indice = -1;
    for (var j = 0; j < ESTADO.puntos.length; j++) {
      if (ESTADO.puntos[j].id === id) { indice = j; break; }
    }
    if (indice >= 0) ESTADO.puntos[indice] = punto;
    else ESTADO.puntos.push(punto);
    ESTADO.captura = null;
    marcarBotonesCaptura(null);
    limpiarFormularioPunto();
    ponerEstado(E["estado-puntos"], "Punto " + id + (indice >= 0 ? " actualizado" : " añadido") + " (" + ESTADO.puntos.length + " en total).", "ok");
    ponerEstado(E["captura-estado"], "Punto guardado. Puedes añadir otro o editar desde la tabla.", "ok");
    actualizarPuntosUI();
  }
  function redondear4(v) {
    return Math.round(v * 10000) / 10000;
  }
  function cargarPuntoEnFormulario(p) {
    E["p-id"].value = p.id;
    E["p-label"].value = p.label;
    E["p-render-u"].value = String(p.render[0]);
    E["p-render-v"].value = String(p.render[1]);
    E["p-foto-u"].value = String(p.photo[0]);
    E["p-foto-v"].value = String(p.photo[1]);
    ESTADO.editandoId = p.id;
    ESTADO.captura = null;
    marcarBotonesCaptura(null);
    ponerEstado(E["captura-estado"], "Editando " + p.id + ": cambia lo necesario y pulsa «Guardar punto» (mismo id para sustituirlo).", "ok");
    E["p-id"].focus();
  }
  function eliminarPunto(id) {
    ESTADO.puntos = ESTADO.puntos.filter(function (p) { return p.id !== id; });
    if (ESTADO.editandoId === id) ESTADO.editandoId = null;
    ponerEstado(E["estado-puntos"], "Punto " + id + " eliminado (" + ESTADO.puntos.length + " restantes).", "ok");
    actualizarPuntosUI();
  }

  function coordsRenderDesdeEvento(marco, ev) {
    var rect = marco.getBoundingClientRect();
    if (!(rect.width > 0 && rect.height > 0)) return null;
    return [redondear4(limitar01((ev.clientX - rect.left) / rect.width)), redondear4(limitar01((ev.clientY - rect.top) / rect.height))];
  }
  function coordsFotoDesdeEvento(marco, ev) {
    var r = rectFotoEnMarco(marco);
    if (r === null) return null;
    var rect = marco.getBoundingClientRect();
    var x = ev.clientX - rect.left;
    var y = ev.clientY - rect.top;
    if (x < r.dx - 0.5 || x > r.dx + r.dw + 0.5 || y < r.dy - 0.5 || y > r.dy + r.dh + 0.5) return null;
    return [redondear4(limitar01((x - r.dx) / r.dw)), redondear4(limitar01((y - r.dy) / r.dh))];
  }
  function fijarCaptura(cual, coords) {
    if (coords === null) {
      ponerEstado(E["captura-estado"], "El clic quedó fuera de la imagen: pulsa dentro del marco.", "error");
      return;
    }
    if (cual === "render") {
      E["p-render-u"].value = String(coords[0]);
      E["p-render-v"].value = String(coords[1]);
      ponerEstado(E["captura-estado"], "Render fijado en u=" + coords[0] + ", v=" + coords[1] + ". Captura ahora la foto o guarda el punto.", "ok");
    } else {
      E["p-foto-u"].value = String(coords[0]);
      E["p-foto-v"].value = String(coords[1]);
      ponerEstado(E["captura-estado"], "Foto fijada en u=" + coords[0] + ", v=" + coords[1] + ". Captura el render o guarda el punto.", "ok");
    }
    ESTADO.captura = null;
    marcarBotonesCaptura(null);
  }

  // --- Manifiesto y cobertura -------------------------------------------------------------
  function actualizarArchivoEsperado() {
    var id = E["select-foto"].value || E["foto-ref"].value.trim();
    var foto = id !== "" && ESTADO.manifiesto !== null ? V.buscarFotoManifiesto(ESTADO.manifiesto, id) : null;
    if (foto !== null) {
      E["archivo-esperado"].textContent = "Archivo del manifiesto: " + foto.archivo + " · zona " + foto.zona + (foto.encuadre ? " · encuadre " + foto.encuadre : "") + ". Elígelo en «Foto de referencia» (se lee en memoria; no se copia).";
    } else {
      E["archivo-esperado"].textContent = "Si eliges una foto, carga después su archivo con «Foto de referencia».";
    }
  }

  function actualizarManifiestoUI() {
    var sel = E["select-foto"];
    limpiarNodo(sel);
    var cuerpo = E["cuerpo-cobertura"];
    limpiarNodo(cuerpo);
    var m = ESTADO.manifiesto;
    function opcion(valor, texto) {
      var o = document.createElement("option");
      o.value = valor;
      o.textContent = texto;
      return o;
    }
    function filaCobertura(zona, total, estado, detalle) {
      var tr = document.createElement("tr");
      var t1 = document.createElement("td");
      t1.textContent = zona;
      var t2 = document.createElement("td");
      t2.textContent = String(total) + (detalle ? " (" + detalle + ")" : "");
      var t3 = document.createElement("td");
      t3.textContent = estado;
      tr.appendChild(t1);
      tr.appendChild(t2);
      tr.appendChild(t3);
      return tr;
    }
    if (m === null || m.fotos.length === 0) {
      sel.appendChild(opcion("", m === null ? "— Sin manifiesto cargado —" : "— Manifiesto sin fotos —"));
      var tr0 = document.createElement("tr");
      var td0 = document.createElement("td");
      td0.colSpan = 3;
      td0.textContent = "Sin datos de manifiesto.";
      tr0.appendChild(td0);
      cuerpo.appendChild(tr0);
      E["cobertura-estado"].textContent = m === null ? "Sin manifiesto cargado: manifiesto vacío; nada bloqueado." : "Manifiesto sin fotos: nada bloqueado.";
      actualizarArchivoEsperado();
      return;
    }
    var cobertura = V.coberturaPorZona(m);
    sel.appendChild(opcion("", "— Elige una foto del manifiesto —"));
    var grupos = [];
    var porZona = {};
    for (var j = 0; j < m.fotos.length; j++) {
      var f = m.fotos[j];
      if (!porZona[f.zona]) {
        porZona[f.zona] = [];
        grupos.push(f.zona);
      }
      porZona[f.zona].push(f);
    }
    for (var g = 0; g < grupos.length; g++) {
      var zona = grupos[g];
      var og = document.createElement("optgroup");
      og.label = zona + " (" + porZona[zona].length + ")";
      for (var q = 0; q < porZona[zona].length; q++) {
        var foto = porZona[zona][q];
        var texto = foto.id + (foto.encuadre ? " · " + foto.encuadre : "") + (foto.descripcion ? " — " + recortar(foto.descripcion, 60) : "");
        og.appendChild(opcion(foto.id, texto));
      }
      sel.appendChild(og);
    }
    if (cobertura.ok) {
      for (var z = 0; z < cobertura.zonas.length; z++) {
        var entrada = cobertura.zonas[z];
        cuerpo.appendChild(filaCobertura(entrada.zona, entrada.total, entrada.faltante ? "Falta (sin fotos)" : "Con fotos", entrada.fotos.join(", ")));
      }
      var esperadas = m.zonasEsperadas.length;
      var textoEstado = m.fotos.length + " foto(s) en " + cobertura.presentes.length + " zona(s) con fotos. ";
      if (esperadas > 0) {
        textoEstado += cobertura.faltantes.length > 0 ? "Zonas esperadas sin fotos: " + cobertura.faltantes.join(", ") + ". La ausencia de fotos no bloquea nada." : "Cobertura completa de las zonas esperadas.";
      } else {
        textoEstado += "Sin zonas esperadas declaradas; no se inventan faltantes.";
      }
      E["cobertura-estado"].textContent = textoEstado;
    } else {
      E["cobertura-estado"].textContent = "No se pudo calcular la cobertura: " + cobertura.reason;
    }
    if (E["foto-ref"].value.trim() !== "") {
      var coincide = null;
      for (var k = 0; k < m.fotos.length; k++) {
        if (m.fotos[k].id === E["foto-ref"].value.trim() || m.fotos[k].archivo === E["foto-ref"].value.trim()) coincide = m.fotos[k].id;
      }
      if (coincide !== null) sel.value = coincide;
    }
    actualizarArchivoEsperado();
  }

  // --- Ficha de comparación: aplicar y exportar ------------------------------------------
  function opcionesExportacion() {
    return { presetsPermitidos: IDS_PRESETS, manifiesto: ESTADO.manifiesto };
  }

  function aplicarRegistro(registro) {
    var enc = registro.encuadre;
    var presetId = enc.preset;
    if (presetId === V.PRESET_COMPARACION && enc.camara) {
      E["select-preset"].value = V.PRESET_COMPARACION;
      rellenarCamposDesdeCamara(enc.camara);
    } else {
      var existe = buscarPreset(presetId) !== null;
      E["select-preset"].value = existe ? presetId : V.PRESET_COMPARACION;
      if (existe) rellenarCamposDesdePreset(presetId);
    }
    E["input-aspect"].value = String(enc.aspect);
    E["select-encaje"].value = enc.encaje;
    ESTADO.aspectAuto = false;
    var puntosRegistro = Array.isArray(registro.puntos) ? registro.puntos : [];
    ESTADO.puntos = puntosRegistro.map(function (p) { return { id: p.id, label: p.label, render: [p.render[0], p.render[1]], photo: [p.photo[0], p.photo[1]] }; });
    ESTADO.editandoId = null;
    ESTADO.captura = null;
    marcarBotonesCaptura(null);
    limpiarFormularioPunto();
    ponerEstado(E["estado-puntos"], "Registro cargado para la foto " + registro.foto + " (" + ESTADO.puntos.length + " punto(s)).", "ok");
    actualizarPuntosUI();
    actualizarFotoUI();
    refrescar();
  }

  function construirRegistroActual() {
    var ref = E["foto-ref"].value.trim();
    if (ref === "") return { ok: false, mensaje: "Indica la referencia de la foto (id o archivo del manifiesto) antes de exportar." };
    return {
      ok: true,
      registro: {
        foto: ref,
        encuadre: recogerEncuadre(),
        puntos: ESTADO.puntos.map(function (p) { return { id: p.id, label: p.label, render: [p.render[0], p.render[1]], photo: [p.photo[0], p.photo[1]] }; })
      }
    };
  }

  function prepararExportacion() {
    var actual = construirRegistroActual();
    if (!actual.ok) {
      ponerEstado(E["export-estado"], actual.mensaje, "error");
      return null;
    }
    var res = V.registrarComparacion(ESTADO.comparacion, actual.registro, opcionesExportacion());
    if (!res.ok) {
      ponerEstado(E["export-estado"], "No se puede exportar: " + mensajeError(res.reason) + ".", "error");
      return null;
    }
    var ser = V.serializarComparacion(res.comparacion, opcionesExportacion());
    if (!ser.ok) {
      ponerEstado(E["export-estado"], "No se puede exportar: " + mensajeError(ser.reason) + ".", "error");
      return null;
    }
    ESTADO.comparacion = res.comparacion;
    E["json-salida"].value = ser.json;
    return ser.json;
  }

  // --- Refresco general -------------------------------------------------------------------
  function aplicarVistaUI() {
    var lateral = ESTADO.vista === "lado-a-lado";
    document.body.setAttribute("data-vista", ESTADO.vista);
    E["controles-superposicion"].hidden = lateral;
    E["controles-superposicion"].disabled = lateral;
  }
  function actualizarBadge() {
    var vista = ESTADO.vista === "lado-a-lado"
      ? "lado a lado"
      : "superposición · " + (ESTADO.modoSuperposicion === "cortinilla" ? "cortinilla " + E["rango-cortinilla"].value + " %" : "opacidad " + E["rango-opacidad"].value + " %");
    var encaje = encajeActual() === "recorte" ? "Recorte: bordes recortados" : "Encaje: marco completo";
    var aspect = aspectActual();
    E["badge-encaje"].textContent = "Vista: " + vista + " · " + encaje + " · Aspecto " + (aspect === null ? "—" : fmt4(aspect)) + " · " + etiquetaEncuadre(recogerEncuadre());
  }
  function refrescar() {
    aplicarVistaUI();
    actualizarBadge();
    actualizarInfoAspecto();
    var aspect = aspectActual();
    if (aspect === null) {
      mostrarEstadoRender("Aspecto inválido: escribe un número mayor que 0 (entre 0.1 y 20).");
      return;
    }
    recalcularLayout();
    aplicarSuperposicion();
    dibujarRender();
    actualizarMarcadores();
  }

  // --- Eventos ----------------------------------------------------------------------------
  function leerJsonLocal(file) {
    file.text().then(function (txt) {
      var data;
      try {
        data = JSON.parse(txt);
      } catch (err) {
        ponerEstado(E["json-estado"], "JSON no válido: " + (err && err.message ? err.message : "error de sintaxis") + ". No se ha cargado nada.", "error");
        return;
      }
      var opciones = { presetsPermitidos: IDS_PRESETS };
      if (ESTADO.manifiesto !== null) opciones.manifiesto = ESTADO.manifiesto;
      var res = V.detectarJsonLocal(data, opciones);
      if (!res.ok) {
        ponerEstado(E["json-estado"], "JSON local rechazado (" + mensajeError(res.reason) + "). No se ha cargado nada.", "error");
        return;
      }
      if (res.tipo === "manifiesto") {
        ESTADO.manifiesto = res.manifiesto;
        actualizarManifiestoUI();
        ponerEstado(E["json-estado"], "Manifiesto cargado: " + res.manifiesto.fotos.length + " foto(s)." + (res.manifiesto.zonasEsperadas.length > 0 ? " Zonas esperadas: " + res.manifiesto.zonasEsperadas.join(", ") + "." : ""), "ok");
        refrescar();
      } else {
        ESTADO.comparacion = res.comparacion;
        ponerEstado(E["json-estado"], "Ficha de comparación cargada: " + res.comparacion.fotos.length + " registro(s).", "ok");
        if (res.comparacion.fotos.length > 0) {
          var primero = res.comparacion.fotos[0];
          E["foto-ref"].value = primero.foto;
          aplicarRegistro(primero);
          if (ESTADO.manifiesto !== null) {
            var coincide = V.buscarFotoManifiesto(ESTADO.manifiesto, primero.foto);
            if (coincide !== null) E["select-foto"].value = coincide.id;
            actualizarArchivoEsperado();
          }
        } else {
          refrescar();
        }
      }
    }).catch(function () {
      ponerEstado(E["json-estado"], "No se pudo leer el archivo JSON elegido.", "error");
    });
  }

  E["input-foto"].addEventListener("change", function () {
    var files = E["input-foto"].files;
    var file = files && files.length > 0 ? files[0] : null;
    if (file === null) return;
    if (ESTADO.fotoUrl !== null) URL.revokeObjectURL(ESTADO.fotoUrl);
    ESTADO.fotoUrl = URL.createObjectURL(file);
    ESTADO.fotoNombre = file.name;
    ESTADO.fotoDims = null;
    if (E["foto-ref"].value.trim() === "") E["foto-ref"].value = file.name;
    var img = new Image();
    img.onload = function () {
      ESTADO.fotoDims = { width: img.naturalWidth, height: img.naturalHeight };
      if (ESTADO.aspectAuto) {
        var r = img.naturalWidth / img.naturalHeight;
        if (esNumeroValido(r) && r > 0) E["input-aspect"].value = String(Math.round(r * 1000000) / 1000000);
      }
      actualizarFotoUI();
      refrescar();
      ponerEstado(E["foto-info"], "Foto: " + ESTADO.fotoNombre + " · " + img.naturalWidth + "×" + img.naturalHeight + " · solo en memoria (object URL local)", "ok");
    };
    img.onerror = function () {
      if (ESTADO.fotoUrl !== null) URL.revokeObjectURL(ESTADO.fotoUrl);
      ESTADO.fotoUrl = null;
      ESTADO.fotoNombre = null;
      ESTADO.fotoDims = null;
      actualizarFotoUI();
      refrescar();
      ponerEstado(E["foto-info"], "No se pudo leer la imagen elegida como foto (formato no admitido o archivo ilegible).", "error");
    };
    img.src = ESTADO.fotoUrl;
    E["input-foto"].value = "";
    actualizarArchivoEsperado();
  });

  E["quitar-foto"].addEventListener("click", function () {
    if (ESTADO.fotoUrl !== null) URL.revokeObjectURL(ESTADO.fotoUrl);
    ESTADO.fotoUrl = null;
    ESTADO.fotoNombre = null;
    ESTADO.fotoDims = null;
    actualizarFotoUI();
    refrescar();
    ponerEstado(E["foto-info"], "Foto quitada de la memoria del navegador.", "ok");
  });

  E["input-json"].addEventListener("change", function () {
    var files = E["input-json"].files;
    var file = files && files.length > 0 ? files[0] : null;
    if (file === null) return;
    leerJsonLocal(file);
    E["input-json"].value = "";
  });

  E["foto-ref"].addEventListener("input", actualizarArchivoEsperado);

  E["select-foto"].addEventListener("change", function () {
    var id = E["select-foto"].value;
    if (id === "") {
      actualizarArchivoEsperado();
      return;
    }
    E["foto-ref"].value = id;
    actualizarArchivoEsperado();
    var registro = null;
    if (ESTADO.comparacion !== null) {
      for (var j = 0; j < ESTADO.comparacion.fotos.length; j++) {
        if (ESTADO.comparacion.fotos[j].foto === id) {
          registro = ESTADO.comparacion.fotos[j];
          break;
        }
      }
    }
    if (registro !== null) {
      aplicarRegistro(registro);
    } else {
      ESTADO.puntos = [];
      limpiarFormularioPunto();
      ESTADO.captura = null;
      marcarBotonesCaptura(null);
      ponerEstado(E["estado-puntos"], "Sin registro previo para la foto " + id + ": se parte del encuadre actual.", "ok");
      actualizarPuntosUI();
      refrescar();
    }
  });

  E["select-preset"].addEventListener("change", function () {
    var valor = E["select-preset"].value;
    if (valor !== V.PRESET_COMPARACION) rellenarCamposDesdePreset(valor);
    refrescar();
  });

  var CAMPOS_CAMARA = ["cam-yaw", "cam-pitch", "cam-dist", "cam-fov", "cam-tx", "cam-ty", "cam-tz", "cam-shiftx", "cam-shifty"];
  for (var c = 0; c < CAMPOS_CAMARA.length; c++) {
    E[CAMPOS_CAMARA[c]].addEventListener("input", function () {
      if (E["select-preset"].value !== V.PRESET_COMPARACION) E["select-preset"].value = V.PRESET_COMPARACION;
      refrescar();
    });
  }

  E["input-aspect"].addEventListener("input", function () {
    ESTADO.aspectAuto = false;
    refrescar();
  });
  E["btn-aspect-foto"].addEventListener("click", function () {
    if (!ESTADO.fotoDims) {
      ponerEstado(E["aspecto-info"], "Carga una foto primero para usar su aspecto natural.", "error");
      return;
    }
    var r = ESTADO.fotoDims.width / ESTADO.fotoDims.height;
    E["input-aspect"].value = String(Math.round(r * 1000000) / 1000000);
    ESTADO.aspectAuto = true;
    refrescar();
  });
  E["select-encaje"].addEventListener("change", function () {
    actualizarInfoAspecto();
    refrescar();
  });

  var radiosVista = document.querySelectorAll("input[name=\"vista\"]");
  for (var rv = 0; rv < radiosVista.length; rv++) {
    radiosVista[rv].addEventListener("change", function () {
      if (this.checked) ESTADO.vista = this.value === "lado-a-lado" ? "lado-a-lado" : "superposicion";
      refrescar();
    });
  }

  E["select-modo-superposicion"].addEventListener("change", function () {
    ESTADO.modoSuperposicion = E["select-modo-superposicion"].value === "cortinilla" ? "cortinilla" : "opacidad";
    aplicarSuperposicion();
    actualizarBadge();
  });
  E["rango-opacidad"].addEventListener("input", function () {
    E["valor-opacidad"].textContent = E["rango-opacidad"].value + " %";
    aplicarSuperposicion();
    actualizarBadge();
  });
  E["rango-cortinilla"].addEventListener("input", function () {
    E["valor-cortinilla"].textContent = E["rango-cortinilla"].value + " %";
    aplicarSuperposicion();
    actualizarBadge();
  });

  E["btn-capturar-render"].addEventListener("click", function () { armarCaptura("render"); });
  E["btn-capturar-foto"].addEventListener("click", function () { armarCaptura("foto"); });
  E["btn-limpiar-punto"].addEventListener("click", function () {
    limpiarFormularioPunto();
    ESTADO.captura = null;
    marcarBotonesCaptura(null);
    ponerEstado(E["captura-estado"], "Formulario limpio.", "ok");
  });
  E["form-punto"].addEventListener("submit", function (ev) {
    ev.preventDefault();
    guardarPunto();
  });

  E["marco-render"].addEventListener("click", function (ev) {
    if (ESTADO.captura === null) return;
    if (ESTADO.captura === "render") {
      fijarCaptura("render", coordsRenderDesdeEvento(E["marco-render"], ev));
    } else if (ESTADO.captura === "foto" && ESTADO.vista === "superposicion") {
      fijarCaptura("foto", coordsFotoDesdeEvento(E["marco-render"], ev));
    }
  });
  E["marco-foto"].addEventListener("click", function (ev) {
    if (ESTADO.captura !== "foto") return;
    fijarCaptura("foto", coordsFotoDesdeEvento(E["marco-foto"], ev));
  });

  E["btn-descargar"].addEventListener("click", function () {
    var json = prepararExportacion();
    if (json === null) return;
    try {
      var blob = new Blob([json], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "comparacion.local.json";
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      ponerEstado(E["export-estado"], "Descarga preparada: guarda comparacion.local.json en tu carpeta privada de fotos (nunca en el repositorio). La foto no se incluye en el JSON.", "ok");
    } catch (err) {
      ponerEstado(E["export-estado"], "No se pudo preparar la descarga; usa «Preparar y copiar JSON» y copia el bloque de texto.", "error");
    }
  });
  E["btn-copiar"].addEventListener("click", function () {
    var json = prepararExportacion();
    if (json === null) return;
    function seleccionar() {
      E["json-salida"].focus();
      if (typeof E["json-salida"].select === "function") E["json-salida"].select();
    }
    function copiado() {
      ponerEstado(E["export-estado"], "JSON preparado y copiado al portapapeles. Guárdalo como comparacion.local.json en tu carpeta privada de fotos.", "ok");
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(json).then(copiado, function () {
        seleccionar();
        ponerEstado(E["export-estado"], "No se pudo copiar automáticamente: el JSON está en el bloque de texto, selecciónalo y cópialo (Ctrl+C).", "error");
      });
    } else {
      seleccionar();
      ponerEstado(E["export-estado"], "Sin acceso al portapapeles: el JSON está en el bloque de texto; selecciónalo y cópialo (Ctrl+C).", "ok");
    }
  });

  window.addEventListener("resize", function () {
    recalcularLayout();
    aplicarSuperposicion();
    actualizarMarcadores();
  });

  // --- Arranque ---------------------------------------------------------------------------
  E["aviso-visor"].textContent = GT86.notice || V.BAY_NOTICE || "Escena de presentación ilustrativa.";
  E["licencia-visor"].textContent = "Licencia de la geometría: " + (GT86.license || V.BAY_LICENSE || "geometría procedural propia");
  E["nota-comparacion"].textContent = V.COMPARISON_NOTE;

  var selectPreset = E["select-preset"];
  for (var p = 0; p < PRESETS.length; p++) {
    var opt = document.createElement("option");
    opt.value = PRESETS[p].id;
    opt.textContent = PRESETS[p].label + " (" + PRESETS[p].id + ")";
    selectPreset.appendChild(opt);
  }
  var optComp = document.createElement("option");
  optComp.value = V.PRESET_COMPARACION;
  optComp.textContent = "Comparación (cámara propia)";
  selectPreset.appendChild(optComp);
  var inicial = buscarPreset("juego_motor") !== null ? "juego_motor" : (PRESETS.length > 0 ? PRESETS[0].id : V.PRESET_COMPARACION);
  selectPreset.value = inicial;
  if (inicial !== V.PRESET_COMPARACION) rellenarCamposDesdePreset(inicial);

  actualizarFotoUI();
  actualizarManifiestoUI();
  E["rango-opacidad"].value = "60";
  E["rango-cortinilla"].value = "50";
  E["valor-opacidad"].textContent = "60 %";
  E["valor-cortinilla"].textContent = "50 %";
  ESTADO.modoSuperposicion = "opacidad";
  ESTADO.vista = "superposicion";
  actualizarPuntosUI();
  refrescar();
})();
