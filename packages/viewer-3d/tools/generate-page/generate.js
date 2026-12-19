// packages/viewer-3d/tools/generate-page/generate.js
// Página local «Generar vehículo» (herramienta de desarrollo, GT-153 · F2 de ADR-0015).
//
// Todo ocurre en memoria en este navegador: los JSON locales se leen con input type=file, las
// filas manuales se guardan en arrays en memoria y la propuesta se calcula con la lógica pura
// del bundle del visor (construirPropuestaVehiculo, serializarPropuesta, checklistMarkdown).
// No hay red ni almacenamiento; el render usa solo DOM y textContent (sin insertar HTML crudo).
(function () {
  "use strict";

  var V = window.GTViewer3D;
  var aviso = document.getElementById("aviso-visor");

  var IDS = [
    "aviso-visor", "licencia-visor", "veh-id", "veh-label", "input-vehiculo", "vehiculo-estado",
    "input-manifiesto", "zonas-ayuda", "manifiesto-estado", "foto-id", "foto-archivo", "foto-zona",
    "foto-encuadre", "foto-descripcion", "btn-add-foto", "foto-estado", "tabla-fotos", "cuerpo-fotos",
    "input-fuentes", "fuentes-estado", "fuente-id", "fuente-tipo", "fuente-titulo", "fuente-procedencia",
    "fuente-licencia", "fuente-localizacion", "btn-add-fuente", "fuente-form-estado", "tabla-fuentes",
    "cuerpo-fuentes", "input-medidas", "medidas-estado", "medida-id", "medida-label", "medida-zona",
    "medida-valor", "medida-fuente", "medida-localizacion", "btn-add-medida", "medida-form-estado",
    "tabla-medidas", "cuerpo-medidas", "input-piezas", "piezas-estado", "pieza-id", "pieza-label",
    "pieza-zona", "pieza-estado", "pieza-evidencia-foto", "pieza-evidencia-preset", "pieza-evidencia-nota",
    "btn-add-pieza", "pieza-form-estado", "tabla-piezas", "cuerpo-piezas", "btn-generar", "btn-limpiar",
    "generar-estado", "resultado", "resultado-estado", "propuesta-resumen", "propuesta-avisos",
    "checklist-totales", "checklist-zonas", "propuesta-hashes", "btn-copiar-json", "btn-descargar-json",
    "btn-copiar-md", "btn-descargar-md", "export-estado", "propuesta-json", "checklist-md"
  ];

  if (!V) {
    if (aviso) aviso.textContent = "No se pudo cargar el bundle del visor (viewer-3d.bundle.js).";
    return;
  }
  var faltan = [];
  var E = {};
  for (var i = 0; i < IDS.length; i++) {
    var nodo = document.getElementById(IDS[i]);
    if (nodo === null || nodo === undefined) faltan.push(IDS[i]);
    else E[IDS[i]] = nodo;
  }
  if (faltan.length > 0) {
    if (aviso) aviso.textContent = "No se pudo iniciar la herramienta: faltan elementos del DOM (" + faltan.join(", ") + ").";
    return;
  }

  var ZONAS = Array.isArray(V.VEHICLE_TEMPLATE_ZONES) ? V.VEHICLE_TEMPLATE_ZONES : [];
  var PRESETS = Array.isArray(V.VEHICLE_TEMPLATE_PRESETS) ? V.VEHICLE_TEMPLATE_PRESETS : [];
  var ESTADOS = Array.isArray(V.ESTADOS_PIEZA) ? V.ESTADOS_PIEZA : ["presente", "ausente", "aproximada"];
  var TIPOS = Array.isArray(V.FUENTE_TIPOS) ? V.FUENTE_TIPOS : ["oficial", "abierta", "usuario"];

  function estadoInicial() {
    return { manifiesto: { fotos: [], zonas_esperadas: [] }, fuentes: [], medidas: [], piezas: [], resultado: null };
  }
  var ESTADO = estadoInicial();

  // --- Utilidades DOM ---------------------------------------------------------------------
  function ponerEstado(el, mensaje, tipo) {
    el.textContent = mensaje;
    if (tipo === "ok" || tipo === "error") el.setAttribute("data-tipo", tipo);
    else el.removeAttribute("data-tipo");
  }
  function limpiarNodo(el) {
    while (el.firstChild) el.removeChild(el.firstChild);
  }
  function crear(tag, clase, texto) {
    var nodo = document.createElement(tag);
    if (clase) nodo.className = clase;
    if (texto !== undefined && texto !== null) nodo.textContent = String(texto);
    return nodo;
  }
  function agregarCelda(fila, contenido) {
    var td = document.createElement("td");
    if (contenido !== null && typeof contenido === "object" && typeof contenido.nodeType === "number") td.appendChild(contenido);
    else td.textContent = contenido === null || contenido === undefined || contenido === "" ? "—" : String(contenido);
    fila.appendChild(td);
  }
  function botonQuitar(etiqueta, accion) {
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = "Quitar";
    b.setAttribute("aria-label", "Quitar " + etiqueta);
    b.addEventListener("click", accion);
    return b;
  }
  function opcionesZona() {
    var lista = [];
    for (var j = 0; j < ZONAS.length; j++) lista.push({ value: ZONAS[j].id, text: ZONAS[j].label + " (" + ZONAS[j].id + ")" });
    return lista;
  }
  function repoblar(select, opciones, etiquetaVacia) {
    var actual = select.value;
    limpiarNodo(select);
    if (etiquetaVacia !== null && etiquetaVacia !== undefined) {
      var vacia = document.createElement("option");
      vacia.value = "";
      vacia.textContent = etiquetaVacia;
      select.appendChild(vacia);
    }
    for (var j = 0; j < opciones.length; j++) {
      var o = document.createElement("option");
      o.value = opciones[j].value;
      o.textContent = opciones[j].text;
      select.appendChild(o);
    }
    var existe = false;
    for (var k = 0; k < select.options.length; k++) {
      if (select.options[k].value === actual) { existe = true; break; }
    }
    if (existe) select.value = actual;
    else if (etiquetaVacia !== null && etiquetaVacia !== undefined) select.value = "";
    else select.value = opciones.length > 0 ? opciones[0].value : "";
  }

  // --- Selectores dependientes ------------------------------------------------------------
  function refrescarSelectores() {
    var zonas = opcionesZona();
    repoblar(E["foto-zona"], zonas, "— Elige zona —");
    repoblar(E["medida-zona"], zonas, "— Elige zona —");
    repoblar(E["pieza-zona"], zonas, "— Elige zona —");
    repoblar(E["fuente-tipo"], TIPOS.map(function (t) { return { value: t, text: t }; }), null);
    repoblar(E["pieza-estado"], ESTADOS.map(function (e) { return { value: e, text: e }; }), null);
    var fuentes = [];
    for (var j = 0; j < ESTADO.fuentes.length; j++) {
      var f = ESTADO.fuentes[j];
      if (f && typeof f.id === "string" && f.id.length > 0) fuentes.push({ value: f.id, text: f.id + " · " + String(f.tipo || "") });
    }
    repoblar(E["medida-fuente"], fuentes, fuentes.length > 0 ? "— Elige fuente —" : "— Sin fuentes cargadas —");
    var fotos = [];
    var listaFotos = ESTADO.manifiesto && Array.isArray(ESTADO.manifiesto.fotos) ? ESTADO.manifiesto.fotos : [];
    for (var k = 0; k < listaFotos.length; k++) {
      var foto = listaFotos[k];
      if (!foto || typeof foto !== "object") continue;
      var ref = typeof foto.id === "string" && foto.id.length > 0 ? foto.id : foto.archivo;
      if (typeof ref === "string" && ref.length > 0) fotos.push({ value: ref, text: ref + " · " + String(foto.zona || "") });
    }
    repoblar(E["pieza-evidencia-foto"], fotos, fotos.length > 0 ? "— sin foto —" : "— sin fotos en el manifiesto —");
    var presets = [];
    for (var p = 0; p < PRESETS.length; p++) presets.push({ value: PRESETS[p].id, text: PRESETS[p].label + " (" + PRESETS[p].id + ")" });
    repoblar(E["pieza-evidencia-preset"], presets, "— sin preset —");
  }

  // --- Tablas de entradas en memoria -------------------------------------------------------
  function evidenciaResumen(ev) {
    if (!ev || typeof ev !== "object") return "—";
    var partes = [];
    if (ev.foto) partes.push("foto: " + String(ev.foto));
    if (ev.preset) partes.push("preset: " + String(ev.preset));
    if (ev.nota) partes.push(String(ev.nota));
    return partes.length > 0 ? partes.join(" · ") : "—";
  }

  function renderFotos() {
    var cuerpo = E["cuerpo-fotos"];
    limpiarNodo(cuerpo);
    var fotos = ESTADO.manifiesto && Array.isArray(ESTADO.manifiesto.fotos) ? ESTADO.manifiesto.fotos : [];
    if (fotos.length === 0) {
      var tr0 = document.createElement("tr");
      var td0 = document.createElement("td");
      td0.colSpan = 5;
      td0.textContent = "Sin fotos todavía.";
      tr0.appendChild(td0);
      cuerpo.appendChild(tr0);
    } else {
      for (var j = 0; j < fotos.length; j++) {
        (function (indice, foto) {
          var tr = document.createElement("tr");
          var referencia = foto && typeof foto.id === "string" && foto.id.length > 0 ? foto.id : (foto ? foto.archivo : "");
          agregarCelda(tr, foto ? referencia : "—");
          agregarCelda(tr, foto ? foto.archivo : "—");
          agregarCelda(tr, foto ? foto.zona : "—");
          agregarCelda(tr, foto && foto.encuadre ? foto.encuadre : "—");
          var td = document.createElement("td");
          td.appendChild(botonQuitar("foto " + String(referencia), function () {
            ESTADO.manifiesto.fotos.splice(indice, 1);
            renderTodo("Foto quitada del manifiesto en memoria.");
          }));
          tr.appendChild(td);
          cuerpo.appendChild(tr);
        })(j, fotos[j]);
      }
    }
    var total = fotos.length;
    ponerEstado(E["manifiesto-estado"], total === 0 ? "Sin manifiesto cargado: 0 fotos." : "Manifiesto en memoria: " + total + " foto(s).", total > 0 ? "ok" : null);
  }

  function renderFuentes() {
    var cuerpo = E["cuerpo-fuentes"];
    limpiarNodo(cuerpo);
    if (ESTADO.fuentes.length === 0) {
      var tr0 = document.createElement("tr");
      var td0 = document.createElement("td");
      td0.colSpan = 5;
      td0.textContent = "Sin fuentes todavía.";
      tr0.appendChild(td0);
      cuerpo.appendChild(tr0);
    } else {
      for (var j = 0; j < ESTADO.fuentes.length; j++) {
        (function (indice, fuente) {
          var tr = document.createElement("tr");
          agregarCelda(tr, fuente && fuente.id ? fuente.id : "—");
          agregarCelda(tr, fuente && fuente.tipo ? fuente.tipo : "—");
          agregarCelda(tr, fuente && fuente.titulo ? fuente.titulo : "—");
          agregarCelda(tr, fuente && fuente.localizacion ? fuente.localizacion : "—");
          var td = document.createElement("td");
          td.appendChild(botonQuitar("fuente " + String(fuente && fuente.id ? fuente.id : indice), function () {
            ESTADO.fuentes.splice(indice, 1);
            renderTodo("Fuente quitada en memoria.");
          }));
          tr.appendChild(td);
          cuerpo.appendChild(tr);
        })(j, ESTADO.fuentes[j]);
      }
    }
    var total = ESTADO.fuentes.length;
    ponerEstado(E["fuentes-estado"], total === 0 ? "Sin fuentes cargadas: 0." : "Fuentes en memoria: " + total + ".", total > 0 ? "ok" : null);
  }

  function renderMedidas() {
    var cuerpo = E["cuerpo-medidas"];
    limpiarNodo(cuerpo);
    if (ESTADO.medidas.length === 0) {
      var tr0 = document.createElement("tr");
      var td0 = document.createElement("td");
      td0.colSpan = 7;
      td0.textContent = "Sin medidas todavía.";
      tr0.appendChild(td0);
      cuerpo.appendChild(tr0);
    } else {
      for (var j = 0; j < ESTADO.medidas.length; j++) {
        (function (indice, medida) {
          var tr = document.createElement("tr");
          agregarCelda(tr, medida && medida.id ? medida.id : "—");
          agregarCelda(tr, medida && medida.label ? medida.label : "—");
          agregarCelda(tr, medida && medida.zona ? medida.zona : "—");
          agregarCelda(tr, medida && typeof medida.valor_mm === "number" ? String(medida.valor_mm) : "—");
          agregarCelda(tr, medida && medida.fuente ? medida.fuente : "—");
          agregarCelda(tr, medida && medida.localizacion ? medida.localizacion : "—");
          var td = document.createElement("td");
          td.appendChild(botonQuitar("medida " + String(medida && medida.id ? medida.id : indice), function () {
            ESTADO.medidas.splice(indice, 1);
            renderTodo("Medida quitada en memoria.");
          }));
          tr.appendChild(td);
          cuerpo.appendChild(tr);
        })(j, ESTADO.medidas[j]);
      }
    }
    var total = ESTADO.medidas.length;
    ponerEstado(E["medidas-estado"], total === 0 ? "Sin medidas cargadas: 0." : "Medidas en memoria: " + total + ".", total > 0 ? "ok" : null);
  }

  function renderPiezas() {
    var cuerpo = E["cuerpo-piezas"];
    limpiarNodo(cuerpo);
    if (ESTADO.piezas.length === 0) {
      var tr0 = document.createElement("tr");
      var td0 = document.createElement("td");
      td0.colSpan = 6;
      td0.textContent = "Sin piezas todavía.";
      tr0.appendChild(td0);
      cuerpo.appendChild(tr0);
    } else {
      for (var j = 0; j < ESTADO.piezas.length; j++) {
        (function (indice, pieza) {
          var tr = document.createElement("tr");
          agregarCelda(tr, pieza && pieza.id ? pieza.id : "—");
          agregarCelda(tr, pieza && pieza.label ? pieza.label : "—");
          agregarCelda(tr, pieza && pieza.zona ? pieza.zona : "—");
          agregarCelda(tr, crear("span", "insignia-estado estado-" + String(pieza && pieza.estado ? pieza.estado : ""), pieza && pieza.estado ? pieza.estado : "—"));
          agregarCelda(tr, evidenciaResumen(pieza ? pieza.evidencia : null));
          var td = document.createElement("td");
          td.appendChild(botonQuitar("pieza " + String(pieza && pieza.id ? pieza.id : indice), function () {
            ESTADO.piezas.splice(indice, 1);
            renderTodo("Pieza quitada en memoria.");
          }));
          tr.appendChild(td);
          cuerpo.appendChild(tr);
        })(j, ESTADO.piezas[j]);
      }
    }
    var total = ESTADO.piezas.length;
    ponerEstado(E["piezas-estado"], total === 0 ? "Sin piezas cargadas: 0." : "Piezas en memoria: " + total + ".", total > 0 ? "ok" : null);
  }

  function renderTodo(mensaje) {
    refrescarSelectores();
    renderFotos();
    renderFuentes();
    renderMedidas();
    renderPiezas();
    if (mensaje) ponerEstado(E["generar-estado"], mensaje, null);
  }

  // --- Carga de JSON locales ---------------------------------------------------------------
  function leerArchivoJson(input, alCargar, alFallar) {
    var files = input.files;
    if (!files || files.length === 0) return;
    var archivo = files[0];
    input.value = "";
    if (typeof archivo.text !== "function") {
      alFallar("Este navegador no permite leer el archivo local elegido.");
      return;
    }
    archivo.text().then(function (texto) {
      var datos;
      try {
        datos = JSON.parse(texto);
      } catch (error) {
        alFallar("JSON no válido: " + (error && error.message ? error.message : "error de sintaxis"));
        return;
      }
      alCargar(datos, archivo.name);
    }, function () {
      alFallar("No se pudo leer el archivo local.");
    });
  }

  E["input-vehiculo"].addEventListener("change", function () {
    leerArchivoJson(E["input-vehiculo"], function (datos, nombre) {
      if (!datos || typeof datos !== "object" || Array.isArray(datos)) {
        ponerEstado(E["vehiculo-estado"], "El JSON de vehículo debe ser un objeto { id, label }.", "error");
        return;
      }
      if (typeof datos.id === "string") E["veh-id"].value = datos.id;
      if (typeof datos.label === "string") E["veh-label"].value = datos.label;
      ponerEstado(E["vehiculo-estado"], "Vehículo cargado desde «" + nombre + "»: revisa id y nombre.", "ok");
    }, function (motivo) {
      ponerEstado(E["vehiculo-estado"], motivo, "error");
    });
  });

  E["input-manifiesto"].addEventListener("change", function () {
    leerArchivoJson(E["input-manifiesto"], function (datos, nombre) {
      if (!datos || typeof datos !== "object" || Array.isArray(datos) || !Array.isArray(datos.fotos)) {
        ponerEstado(E["manifiesto-estado"], "El manifiesto debe ser un objeto JSON con «fotos» (array).", "error");
        return;
      }
      ESTADO.manifiesto = datos;
      renderTodo("Manifiesto cargado desde «" + nombre + "» en memoria.");
      ponerEstado(E["manifiesto-estado"], "Manifiesto en memoria: " + datos.fotos.length + " foto(s).", "ok");
    }, function (motivo) {
      ponerEstado(E["manifiesto-estado"], motivo, "error");
    });
  });

  E["input-fuentes"].addEventListener("change", function () {
    leerArchivoJson(E["input-fuentes"], function (datos, nombre) {
      if (!Array.isArray(datos)) {
        ponerEstado(E["fuentes-estado"], "El JSON de fuentes debe ser un array.", "error");
        return;
      }
      ESTADO.fuentes = datos;
      renderTodo("Fuentes cargadas desde «" + nombre + "» en memoria.");
      ponerEstado(E["fuentes-estado"], "Fuentes en memoria: " + datos.length + ".", "ok");
    }, function (motivo) {
      ponerEstado(E["fuentes-estado"], motivo, "error");
    });
  });

  E["input-medidas"].addEventListener("change", function () {
    leerArchivoJson(E["input-medidas"], function (datos, nombre) {
      if (!Array.isArray(datos)) {
        ponerEstado(E["medidas-estado"], "El JSON de medidas debe ser un array.", "error");
        return;
      }
      ESTADO.medidas = datos;
      renderTodo("Medidas cargadas desde «" + nombre + "» en memoria.");
      ponerEstado(E["medidas-estado"], "Medidas en memoria: " + datos.length + ".", "ok");
    }, function (motivo) {
      ponerEstado(E["medidas-estado"], motivo, "error");
    });
  });

  E["input-piezas"].addEventListener("change", function () {
    leerArchivoJson(E["input-piezas"], function (datos, nombre) {
      if (!Array.isArray(datos)) {
        ponerEstado(E["piezas-estado"], "El JSON de piezas debe ser un array.", "error");
        return;
      }
      ESTADO.piezas = datos;
      renderTodo("Piezas cargadas desde «" + nombre + "» en memoria.");
      ponerEstado(E["piezas-estado"], "Piezas en memoria: " + datos.length + ".", "ok");
    }, function (motivo) {
      ponerEstado(E["piezas-estado"], motivo, "error");
    });
  });

  // --- Filas manuales ----------------------------------------------------------------------
  E["btn-add-foto"].addEventListener("click", function () {
    var archivo = E["foto-archivo"].value.trim();
    var zona = E["foto-zona"].value;
    if (archivo === "") { ponerEstado(E["foto-estado"], "Indica el nombre de archivo (sin rutas).", "error"); return; }
    if (zona === "") { ponerEstado(E["foto-estado"], "Elige una zona declarada.", "error"); return; }
    if (!ESTADO.manifiesto || !Array.isArray(ESTADO.manifiesto.fotos)) ESTADO.manifiesto = { fotos: [], zonas_esperadas: [] };
    var foto = { archivo: archivo, zona: zona };
    var id = E["foto-id"].value.trim();
    if (id !== "") foto.id = id;
    var encuadre = E["foto-encuadre"].value.trim();
    if (encuadre !== "") foto.encuadre = encuadre;
    var descripcion = E["foto-descripcion"].value.trim();
    if (descripcion !== "") foto.descripcion = descripcion;
    ESTADO.manifiesto.fotos.push(foto);
    E["foto-id"].value = ""; E["foto-archivo"].value = ""; E["foto-encuadre"].value = ""; E["foto-descripcion"].value = "";
    renderTodo();
    ponerEstado(E["foto-estado"], "Foto añadida al manifiesto en memoria (solo metadatos).", "ok");
  });

  E["btn-add-fuente"].addEventListener("click", function () {
    var id = E["fuente-id"].value.trim();
    var titulo = E["fuente-titulo"].value.trim();
    var procedencia = E["fuente-procedencia"].value.trim();
    var licencia = E["fuente-licencia"].value.trim();
    var localizacion = E["fuente-localizacion"].value.trim();
    if (id === "" || titulo === "" || procedencia === "" || licencia === "" || localizacion === "") {
      ponerEstado(E["fuente-form-estado"], "Completa id, título, procedencia, licencia y localización.", "error");
      return;
    }
    ESTADO.fuentes.push({ id: id, tipo: E["fuente-tipo"].value, titulo: titulo, procedencia: procedencia, licencia: licencia, uso: "interno", localizacion: localizacion });
    E["fuente-id"].value = ""; E["fuente-titulo"].value = ""; E["fuente-procedencia"].value = ""; E["fuente-licencia"].value = ""; E["fuente-localizacion"].value = "";
    renderTodo();
    ponerEstado(E["fuente-form-estado"], "Fuente añadida en memoria.", "ok");
  });

  E["btn-add-medida"].addEventListener("click", function () {
    var id = E["medida-id"].value.trim();
    var etiqueta = E["medida-label"].value.trim();
    var zona = E["medida-zona"].value;
    var valor = Number(String(E["medida-valor"].value).trim());
    var fuente = E["medida-fuente"].value;
    var localizacion = E["medida-localizacion"].value.trim();
    if (id === "" || etiqueta === "" || zona === "" || fuente === "" || localizacion === "") {
      ponerEstado(E["medida-form-estado"], "Completa id, etiqueta, zona, fuente y localización.", "error");
      return;
    }
    if (String(E["medida-valor"].value).trim() === "" || !Number.isFinite(valor) || valor <= 0) {
      ponerEstado(E["medida-form-estado"], "El valor en mm debe ser un número mayor que 0.", "error");
      return;
    }
    ESTADO.medidas.push({ id: id, label: etiqueta, zona: zona, valor_mm: valor, fuente: fuente, localizacion: localizacion });
    E["medida-id"].value = ""; E["medida-label"].value = ""; E["medida-localizacion"].value = ""; E["medida-valor"].value = "";
    renderTodo();
    ponerEstado(E["medida-form-estado"], "Medida añadida en memoria.", "ok");
  });

  E["btn-add-pieza"].addEventListener("click", function () {
    var id = E["pieza-id"].value.trim();
    var etiqueta = E["pieza-label"].value.trim();
    var zona = E["pieza-zona"].value;
    if (id === "" || etiqueta === "" || zona === "") {
      ponerEstado(E["pieza-form-estado"], "Completa id, etiqueta y zona.", "error");
      return;
    }
    var pieza = { id: id, label: etiqueta, zona: zona, estado: E["pieza-estado"].value };
    var evidencia = {};
    var foto = E["pieza-evidencia-foto"].value;
    var preset = E["pieza-evidencia-preset"].value;
    var nota = E["pieza-evidencia-nota"].value.trim();
    if (foto !== "") evidencia.foto = foto;
    if (preset !== "") evidencia.preset = preset;
    if (nota !== "") evidencia.nota = nota;
    if (evidencia.foto !== undefined || evidencia.preset !== undefined || evidencia.nota !== undefined) pieza.evidencia = evidencia;
    ESTADO.piezas.push(pieza);
    E["pieza-id"].value = ""; E["pieza-label"].value = ""; E["pieza-evidencia-nota"].value = "";
    renderTodo();
    ponerEstado(E["pieza-form-estado"], "Pieza añadida en memoria.", "ok");
  });

  // --- Generación y resultado --------------------------------------------------------------
  function mensajeError(reason) {
    var r = String(reason);
    if (r.indexOf("campo_obligatorio:") === 0) return "falta un campo obligatorio (" + r.slice("campo_obligatorio:".length) + ")";
    if (r.indexOf("campo_desconocido:") === 0) return "campo no permitido (" + r.slice("campo_desconocido:".length) + ")";
    if (r.indexOf("dato_personal_prohibido:") === 0) return "dato personal prohibido (" + r.slice("dato_personal_prohibido:".length) + ")";
    if (r.indexOf("ruta_privada_prohibida:") === 0) return "ruta privada o absoluta prohibida (" + r.slice("ruta_privada_prohibida:".length) + ")";
    if (r.indexOf("zona_no_declarada:") === 0) return "zona no declarada en la plantilla (" + r.slice("zona_no_declarada:".length) + "); zonas admitidas: " + ZONAS.map(function (z) { return z.id; }).join(", ");
    if (r.indexOf("valor_mm_invalido:") === 0) return "valor en mm inválido (" + r.slice("valor_mm_invalido:".length) + "); debe ser un número mayor que 0";
    if (r.indexOf("fuente_desconocida:") === 0) return "la fuente referenciada no existe (" + r.slice("fuente_desconocida:".length) + ")";
    if (r.indexOf("estado_invalido:") === 0) return "estado de pieza inválido (" + r.slice("estado_invalido:".length) + "); usa presente, ausente o aproximada";
    if (r.indexOf("evidencia_foto_desconocida:") === 0) return "la foto de la evidencia no está en el manifiesto (" + r.slice("evidencia_foto_desconocida:".length) + ")";
    if (r.indexOf("preset_desconocido:") === 0) return "preset desconocido (" + r.slice("preset_desconocido:".length) + ")";
    if (r.indexOf("etiqueta_prohibida:") === 0) return "texto no permitido: no se admite «verificado» ni «fiel» en la presentación (" + r.slice("etiqueta_prohibida:".length) + ")";
    if (r.indexOf("termino_dominio_prohibido:") === 0) return "texto con vocabulario de dominio prohibido (" + r.slice("termino_dominio_prohibido:".length) + ")";
    if (r.indexOf("manifiesto_invalido:") === 0) return "manifiesto no válido (" + r.slice("manifiesto_invalido:".length) + ")";
    if (r.indexOf("escena_invalida:") === 0) return "la escena propuesta no pasa la validación de presentación (" + r.slice("escena_invalida:".length) + ")";
    if (r === "entradas_no_objeto") return "las entradas no son un objeto válido";
    if (r === "vehiculo_id_invalido") return "el id del vehículo debe ser un slug (minúsculas, números y guiones)";
    if (r === "vehiculo_label_invalido") return "el nombre visible del vehículo es obligatorio";
    if (r.indexOf("vehiculo_") === 0) return "el vehículo no es válido (" + r + ")";
    if (r.indexOf("fuente_") === 0 || r.indexOf("id_duplicado:") === 0) return "revisa las fuentes o ids duplicados (" + r + ")";
    if (r.indexOf("pieza_") === 0 || r.indexOf("medida_") === 0 || r.indexOf("evidencia_") === 0) return "revisa la pieza o medida indicada (" + r + ")";
    if (r === "plantilla_invalida" || r.indexOf("plantilla_desconocida:") === 0) return "plantilla no reconocida (" + r + ")";
    return r;
  }

  function bloquearExportacion(deshabilitar) {
    E["btn-copiar-json"].disabled = deshabilitar;
    E["btn-descargar-json"].disabled = deshabilitar;
    E["btn-copiar-md"].disabled = deshabilitar;
    E["btn-descargar-md"].disabled = deshabilitar;
  }

  function limpiarResultado() {
    limpiarNodo(E["propuesta-resumen"]);
    var p = crear("p", "vacio", "Aquí aparecerán la etiqueta, el estado de revisión, el vehículo, la plantilla y los totales cuando generes una propuesta.");
    E["propuesta-resumen"].appendChild(p);
    limpiarNodo(E["propuesta-avisos"]);
    E["propuesta-avisos"].appendChild(crear("li", "vacio", "Sin avisos todavía."));
    ponerEstado(E["checklist-totales"], "Sin datos todavía.", null);
    limpiarNodo(E["checklist-zonas"]);
    E["checklist-zonas"].appendChild(crear("p", "vacio", "Sin checklist todavía."));
    E["propuesta-hashes"].textContent = "Sin huellas todavía.";
    E["propuesta-json"].value = "";
    E["checklist-md"].value = "";
    E["export-estado"].textContent = "";
  }

  function pintarResultado(res) {
    var propuesta = res.propuesta;
    var revision = propuesta.revision;
    var fidelidad = propuesta.fidelidad;
    // Resumen
    limpiarNodo(E["propuesta-resumen"]);
    var lista = crear("ul", "resumen-lista");
    function item(etiqueta, valor) {
      var li = document.createElement("li");
      li.appendChild(crear("strong", null, etiqueta + ": "));
      li.appendChild(document.createTextNode(String(valor)));
      lista.appendChild(li);
    }
    item("Etiqueta", propuesta.etiqueta);
    item("Estado de revisión", revision.estado + " · requiere revisión humana: " + String(revision.requiere_revision_humana) + " · revisado_por: " + String(revision.revisado_por) + " · decisión: " + String(revision.decision));
    item("Vehículo", propuesta.vehiculo.id + " — " + propuesta.vehiculo.label);
    item("Plantilla", propuesta.plantilla.id + " v" + propuesta.plantilla.version);
    item("Totales", "presente " + fidelidad.totales.presente + " · ausente " + fidelidad.totales.ausente + " · aproximada " + fidelidad.totales.aproximada);
    var conFoto = fidelidad.cobertura_fotos.zonas_con_foto.length > 0 ? fidelidad.cobertura_fotos.zonas_con_foto.join(", ") : "ninguna";
    var sinFoto = fidelidad.cobertura_fotos.zonas_sin_foto.length > 0 ? fidelidad.cobertura_fotos.zonas_sin_foto.join(", ") : "ninguna";
    item("Cobertura de fotos", "con foto: " + conFoto + " · sin foto: " + sinFoto + " (no bloquea)");
    E["propuesta-resumen"].appendChild(lista);
    // Avisos
    limpiarNodo(E["propuesta-avisos"]);
    if (Array.isArray(revision.avisos) && revision.avisos.length > 0) {
      for (var a = 0; a < revision.avisos.length; a++) E["propuesta-avisos"].appendChild(crear("li", null, revision.avisos[a]));
    } else {
      E["propuesta-avisos"].appendChild(crear("li", "vacio", "Sin avisos."));
    }
    // Checklist
    ponerEstado(E["checklist-totales"], "Totales: presente " + fidelidad.totales.presente + " · ausente " + fidelidad.totales.ausente + " · aproximada " + fidelidad.totales.aproximada + ".", null);
    limpiarNodo(E["checklist-zonas"]);
    for (var z = 0; z < fidelidad.zonas.length; z++) {
      var zona = fidelidad.zonas[z];
      var bloque = crear("section", "zona-bloque");
      bloque.appendChild(crear("h4", null, zona.label + " (" + zona.zona + ")"));
      bloque.appendChild(crear("p", null, "Totales de la zona: presente " + zona.totales.presente + " · ausente " + zona.totales.ausente + " · aproximada " + zona.totales.aproximada));
      var fotosTexto = zona.cobertura_fotos.fotos.length > 0 ? zona.cobertura_fotos.fotos.join(", ") : "—";
      bloque.appendChild(crear("p", null, zona.cobertura_fotos.con_foto ? "Fotos: con foto — " + fotosTexto : "Fotos: sin foto en esta zona (la ausencia de fotos no bloquea la propuesta)"));
      var tabla = crear("table", "tabla");
      var caption = crear("caption", null, "Checklist de fidelidad de la zona " + zona.zona);
      tabla.appendChild(caption);
      var thead = document.createElement("thead");
      var trh = document.createElement("tr");
      var cabeceras = ["Pieza", "Id", "Estado", "Evidencia (foto · preset · nota)"];
      for (var c = 0; c < cabeceras.length; c++) {
        var th = document.createElement("th");
        th.setAttribute("scope", "col");
        th.textContent = cabeceras[c];
        trh.appendChild(th);
      }
      thead.appendChild(trh);
      tabla.appendChild(thead);
      var tbody = document.createElement("tbody");
      if (zona.piezas.length === 0) {
        var trv = document.createElement("tr");
        var tdv = document.createElement("td");
        tdv.colSpan = 4;
        tdv.textContent = "Sin piezas candidatas en esta zona.";
        trv.appendChild(tdv);
        tbody.appendChild(trv);
      } else {
        for (var p = 0; p < zona.piezas.length; p++) {
          var pieza = zona.piezas[p];
          var tr = document.createElement("tr");
          agregarCelda(tr, pieza.label);
          agregarCelda(tr, pieza.id);
          agregarCelda(tr, crear("span", "insignia-estado estado-" + pieza.estado, pieza.estado));
          agregarCelda(tr, evidenciaResumen(pieza.evidencia));
          tbody.appendChild(tr);
        }
      }
      tabla.appendChild(tbody);
      bloque.appendChild(tabla);
      E["checklist-zonas"].appendChild(bloque);
    }
    // Huellas
    E["propuesta-hashes"].textContent = "Entradas: " + propuesta.hashes.entradas + "\nEscena: " + propuesta.hashes.escena + "\nPropuesta: " + propuesta.hashes.propuesta;
    // Exportación
    var serializada = V.serializarPropuesta(propuesta);
    E["propuesta-json"].value = serializada.ok ? serializada.json : "";
    E["checklist-md"].value = res.checklistMarkdown || "";
  }

  function generarPropuesta() {
    var entradas = {
      vehiculo: { id: E["veh-id"].value.trim(), label: E["veh-label"].value.trim() },
      manifiesto: ESTADO.manifiesto,
      fuentes: ESTADO.fuentes,
      medidas: ESTADO.medidas,
      piezas: ESTADO.piezas
    };
    var res = V.construirPropuestaVehiculo(entradas);
    if (!res || res.ok !== true) {
      ESTADO.resultado = null;
      var motivo = res && res.reason ? String(res.reason) : "error_desconocido";
      limpiarResultado();
      bloquearExportacion(true);
      ponerEstado(E["resultado-estado"], "Propuesta rechazada: " + mensajeError(motivo) + " [" + motivo + "]. No se ha rellenado nada por aproximación.", "error");
      ponerEstado(E["generar-estado"], "Propuesta rechazada: revisa el motivo mostrado en el resultado.", "error");
      return;
    }
    ESTADO.resultado = res;
    pintarResultado(res);
    bloquearExportacion(false);
    ponerEstado(E["resultado-estado"], "Propuesta generada correctamente: estado «propuesta», requiere revisión humana. Etiqueta: " + res.propuesta.etiqueta + ".", "ok");
    ponerEstado(E["generar-estado"], "Propuesta generada. Revisa el checklist de fidelidad antes de exportar.", "ok");
    if (typeof E["resultado"].focus === "function") E["resultado"].focus();
  }

  function limpiarTodo() {
    ESTADO = estadoInicial();
    E["veh-id"].value = "";
    E["veh-label"].value = "";
    E["vehiculo-estado"].textContent = "Sin JSON de vehículo cargado.";
    E["vehiculo-estado"].removeAttribute("data-tipo");
    E["foto-estado"].textContent = "";
    E["fuente-form-estado"].textContent = "";
    E["medida-form-estado"].textContent = "";
    E["pieza-form-estado"].textContent = "";
    limpiarResultado();
    bloquearExportacion(true);
    renderTodo("Sin propuesta todavía. Carga o añade entradas y pulsa «Generar propuesta».");
    ponerEstado(E["resultado-estado"], "Sin propuesta todavía.", null);
  }

  // --- Exportación (descarga o copia del navegador) ----------------------------------------
  function textoJson() {
    if (!ESTADO.resultado) return null;
    var s = V.serializarPropuesta(ESTADO.resultado.propuesta);
    return s.ok ? s.json : null;
  }
  function textoMarkdown() {
    if (!ESTADO.resultado) return null;
    return typeof ESTADO.resultado.checklistMarkdown === "string" ? ESTADO.resultado.checklistMarkdown : null;
  }
  function descargarArchivo(nombre, texto, tipoMime) {
    try {
      var blob = new Blob([texto], { type: tipoMime });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = nombre;
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      return true;
    } catch (error) {
      ponerEstado(E["export-estado"], "No se pudo descargar: usa el bloque de texto y copia manualmente.", "error");
      return false;
    }
  }
  function copiarTexto(texto, area, mensajeOk) {
    function alternativa() {
      try { area.focus(); area.select(); } catch (error) { /* sin selección */ }
      ponerEstado(E["export-estado"], "No se pudo copiar automáticamente: el texto está en el bloque de solo lectura, selecciónalo y cópialo (Ctrl+C).", "error");
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(texto).then(function () {
        ponerEstado(E["export-estado"], mensajeOk, "ok");
      }, alternativa);
    } else {
      alternativa();
    }
  }

  E["btn-generar"].addEventListener("click", generarPropuesta);
  E["btn-limpiar"].addEventListener("click", limpiarTodo);
  E["btn-copiar-json"].addEventListener("click", function () {
    var texto = textoJson();
    if (texto === null) { ponerEstado(E["export-estado"], "Genera una propuesta antes de copiar.", "error"); return; }
    copiarTexto(texto, E["propuesta-json"], "Propuesta JSON copiada al portapapeles. No la guardes en el repositorio.");
  });
  E["btn-descargar-json"].addEventListener("click", function () {
    var texto = textoJson();
    if (texto === null) { ponerEstado(E["export-estado"], "Genera una propuesta antes de descargar.", "error"); return; }
    if (descargarArchivo("propuesta-vehiculo.json", texto, "application/json")) ponerEstado(E["export-estado"], "Descarga iniciada: propuesta-vehiculo.json (propuesta en estado propuesta; no es un pack).", "ok");
  });
  E["btn-copiar-md"].addEventListener("click", function () {
    var texto = textoMarkdown();
    if (texto === null) { ponerEstado(E["export-estado"], "Genera una propuesta antes de copiar.", "error"); return; }
    copiarTexto(texto, E["checklist-md"], "Checklist Markdown copiado al portapapeles.");
  });
  E["btn-descargar-md"].addEventListener("click", function () {
    var texto = textoMarkdown();
    if (texto === null) { ponerEstado(E["export-estado"], "Genera una propuesta antes de descargar.", "error"); return; }
    if (descargarArchivo("checklist-fidelidad.md", texto, "text/markdown")) ponerEstado(E["export-estado"], "Descarga iniciada: checklist-fidelidad.md.", "ok");
  });

  // --- Arranque ----------------------------------------------------------------------------
  aviso.textContent = "Visor cargado: la propuesta se calcula en este navegador con la lógica pura del visor (sin red).";
  E["licencia-visor"].textContent = "Geometría genérica de presentación propia de GarageTwin (plantilla neutral); uso interno; sin licencia pública elegida. Etiqueta de la propuesta: " + String(V.VEHICLE_PROPOSAL_LABEL || "generado asistido — ilustrativo") + ".";
  E["zonas-ayuda"].textContent = ZONAS.map(function (z) { return z.id + " (" + z.label + ")"; }).join(", ");
  bloquearExportacion(true);
  renderTodo();
})();
