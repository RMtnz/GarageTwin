// packages/viewer-3d/test/scene.test.ts
// Pruebas de la lógica pura del visor 3D: escena por zonas, marcadores, selección, esquema 2D,
// etiquetas, rendimiento y bindings. Sin DOM ni WebGL.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createGt86Scene, INITIAL_ZONE_ID } from "../src/gt86-model.js";
import {
  cameraForMarker,
  cameraForSelection,
  clearMarker,
  createSelection,
  describeSelection,
  isPartVisible,
  markerById,
  markersOfZone,
  partById,
  partsOfZone,
  poseOffset,
  resolveGhostParts,
  resolvePose,
  resolveView,
  sceneBounds,
  selectMarker,
  selectView,
  selectZone,
  zoneBounds,
  zoneById,
} from "../src/scene.js";
import { cameraFit, cameraViewProj, projectToScreen } from "../src/math3d.js";
import { buildSideSchematic, escapeXml, schematicToSvg } from "../src/schematic2d.js";
import { layoutChips } from "../src/layout.js";
import { DEFAULT_PERF, averageMs, pushSample, shouldDegrade } from "../src/perf.js";
import { indexSceneNodes, isValidGlbPath, resolveModelBinding, resolveVisualBindings } from "../src/bindings.js";

const ZONE_IDS = ["delantera", "trasera", "hueco_motor", "bajos_lubricacion", "ruedas_frenos", "interior"];
const REQUIRED_MARKERS = ["tapa_llenado", "filtro_aceite", "tapon_vaciado", "carter", "union_filtro", "apoyo_del_izq", "apoyo_del_der", "apoyo_tras_izq", "apoyo_tras_der"];

// Unidades y términos que delatarían un dato técnico del pack dentro del visor (no debe haberlos).
const TECHNICAL_PATTERN = /\d+\s*(?:N[·.]?m|kgf|mm|cm|ml|L\b|kg|bar|°)|par de apriete|tolerancia|secuencia oficial/i;

test("la escena declara las seis zonas, es ilustrativa y arranca en lubricación", () => {
  const scene = createGt86Scene();
  assert.deepEqual(scene.zones.map((z) => z.id), ZONE_IDS);
  assert.equal(scene.illustrative, true);
  assert.equal(scene.scale, "sin escala");
  assert.equal(scene.initialZoneId, INITIAL_ZONE_ID);
  assert.equal(INITIAL_ZONE_ID, "bajos_lubricacion");
  const selection = createSelection(scene);
  assert.equal(selection.zoneId, INITIAL_ZONE_ID);
  assert.equal(selection.markerId, null);
  assert.equal(resolvePose(scene, selection), "elevado");
});

test("cada pieza pertenece a una zona existente y tiene geometría válida", () => {
  const scene = createGt86Scene();
  const ids = new Set<string>();
  for (const part of scene.parts) {
    assert.equal(ids.has(part.id), false, "id de pieza duplicado: " + part.id);
    ids.add(part.id);
    assert.ok(zoneById(scene, part.zone) !== null, "zona desconocida en " + part.id);
    const g = part.geometry;
    assert.ok(g.triangleCount > 0, part.id + " sin triángulos");
    assert.equal(g.positions.length, g.triangleCount * 9);
    assert.equal(g.normals.length, g.positions.length);
    for (let i = 0; i < g.positions.length; i++) assert.ok(Number.isFinite(g.positions[i]), part.id + " con posición no finita");
    for (let v = 0; v < g.normals.length; v += 3) {
      const len = Math.hypot(g.normals[v], g.normals[v + 1], g.normals[v + 2]);
      assert.ok(Math.abs(len - 1) < 1e-3, part.id + " con normal no unitaria: " + String(len));
    }
    assert.ok(g.aabb.min[1] >= -1e-6, part.id + " baja del suelo: " + String(g.aabb.min[1]));
    assert.ok(g.aabb.max[1] <= 1.35, part.id + " supera la altura del modelo");
  }
  for (const zone of scene.zones) {
    assert.ok(partsOfZone(scene, zone.id).length > 0, "zona sin piezas: " + zone.id);
    assert.ok(zoneBounds(scene, zone.id) !== null);
  }
  const bounds = sceneBounds(scene);
  assert.ok(bounds !== null && bounds.max[0] > 2 && bounds.min[0] < -2, "el modelo completo debe ocupar toda la longitud");
});

test("los marcadores de lubricación existen, son ilustrativos y no llevan valores técnicos", () => {
  const scene = createGt86Scene();
  assert.deepEqual(scene.markers.map((m) => m.id).slice().sort(), REQUIRED_MARKERS.slice().sort());
  assert.equal(new Set(scene.markers.map((m) => m.id)).size, REQUIRED_MARKERS.length, "sin marcadores duplicados");
  for (const marker of scene.markers) {
    assert.equal(marker.zone, INITIAL_ZONE_ID);
    assert.equal(marker.illustrative, true, marker.id + " debe marcarse como ilustrativo");
    assert.ok(partById(scene, marker.partId) !== null, marker.id + " sin pieza anfitriona");
    assert.equal(/[0-9]/.test(marker.label), false, "etiqueta con números: " + marker.label);
    assert.equal(TECHNICAL_PATTERN.test(marker.label), false);
    assert.equal(TECHNICAL_PATTERN.test(marker.note), false);
    assert.equal(marker.position.length, 3);
    const view = zoneById(scene, marker.zone)?.views.find((v) => v.id === marker.view);
    assert.ok(view !== undefined, marker.id + " apunta a una vista que no existe");
  }
  const supports = scene.markers.filter((m) => m.id.startsWith("apoyo_"));
  assert.equal(supports.length, 4, "cuatro puntos de apoyo ilustrativos");
});

test("los textos de la escena no contienen datos técnicos ni reglas", () => {
  const scene = createGt86Scene();
  const texts: string[] = [scene.vehicle, scene.notice, scene.license, scene.scale];
  for (const zone of scene.zones) texts.push(zone.label, zone.description);
  for (const part of scene.parts) texts.push(part.label);
  for (const text of texts) {
    assert.equal(TECHNICAL_PATTERN.test(text), false, "texto con dato técnico: " + text);
  }
});

test("la selección es inmutable y no cambia con identificadores desconocidos", () => {
  const scene = createGt86Scene();
  const initial = createSelection(scene);
  const snapshot = JSON.stringify(initial);
  const other = selectZone(scene, initial, "interior");
  assert.notEqual(other, initial);
  assert.equal(JSON.stringify(initial), snapshot, "selectZone no debe mutar la selección original");
  assert.equal(other.zoneId, "interior");
  assert.equal(other.markerId, null);
  assert.equal(selectZone(scene, initial, "zona_inexistente"), initial);
  assert.equal(selectView(scene, initial, "vista_inexistente"), initial);
  assert.equal(selectMarker(scene, initial, "marcador_inexistente"), initial);
  assert.equal(selectView(scene, initial, "arriba").viewId, "arriba");
  assert.equal(selectView(scene, other, "arriba"), other, "la vista de otra zona no se aplica");
});

test("la zona de lubricación eleva el vehículo, cambia de vista y atenúa el capó", () => {
  const scene = createGt86Scene();
  const below = createSelection(scene);
  assert.equal(resolveView(scene, below)?.id, "abajo");
  assert.deepEqual(resolveGhostParts(scene, below), []);
  const above = selectView(scene, below, "arriba");
  assert.deepEqual(resolveGhostParts(scene, above), ["capo"]);
  assert.deepEqual(poseOffset(scene, resolvePose(scene, above)), [0, 0.45, 0]);
  const engine = selectZone(scene, below, "hueco_motor");
  assert.deepEqual(resolveGhostParts(scene, engine), ["capo"]);
  assert.equal(resolvePose(scene, engine), "suelo");
  const wheels = selectZone(scene, below, "ruedas_frenos");
  assert.equal(resolveGhostParts(scene, wheels).length, 4, "se atenúan los cuatro neumáticos");
  const interior = selectZone(scene, below, "interior");
  assert.ok(resolveGhostParts(scene, interior).includes("techo"));
  assert.ok(resolveGhostParts(scene, interior).includes("puertas"));
});

test("los soportes de gato solo existen con el vehículo elevado", () => {
  const scene = createGt86Scene();
  const stands = scene.parts.filter((p) => p.pose === "elevado");
  assert.equal(stands.length, 4);
  for (const stand of stands) {
    assert.equal(isPartVisible(stand, "elevado"), true);
    assert.equal(isPartVisible(stand, "suelo"), false);
  }
});

test("seleccionar un marcador cambia a su vista y la cámara lo enfoca", () => {
  const scene = createGt86Scene();
  const selection = selectMarker(scene, createSelection(scene), "tapa_llenado");
  assert.equal(selection.zoneId, INITIAL_ZONE_ID);
  assert.equal(selection.viewId, "arriba");
  assert.equal(selection.markerId, "tapa_llenado");
  const marker = markerById(scene, "tapa_llenado");
  assert.ok(marker !== null);
  const camera = cameraForMarker(scene, marker);
  assert.deepEqual(camera.target, [marker.position[0], marker.position[1] + 0.45, marker.position[2]]);
  assert.ok(camera.distance <= marker.focusDistance);
  const cleared = clearMarker(selection);
  assert.equal(cleared.markerId, null);
  assert.equal(cleared.viewId, "arriba");
  assert.match(describeSelection(scene, selection), /Tapa de llenado/);
  assert.match(describeSelection(scene, selection), /ilustrativ/i);
});

test("con la cámara de cada zona, sus marcadores quedan dentro de la pantalla", () => {
  const scene = createGt86Scene();
  const viewports = [{ width: 1280, height: 720 }, { width: 800, height: 800 }, { width: 420, height: 640 }];
  for (const viewport of viewports) {
    const aspect = viewport.width / viewport.height;
    for (const zone of scene.zones) {
      for (const view of zone.views) {
        const selection = { zoneId: zone.id, viewId: view.id, markerId: null };
        const camera = cameraFit(cameraForSelection(scene, selection), aspect);
        const vp = cameraViewProj(camera, aspect);
        for (const marker of markersOfZone(scene, zone.id)) {
          if (zone.views.length > 1 && marker.view !== view.id) continue; // en 3D cada vista muestra solo sus marcadores
          const world = [marker.position[0], marker.position[1] + poseOffset(scene, zone.pose)[1], marker.position[2]];
          const s = projectToScreen(vp, world, viewport);
          assert.ok(s.visible, zone.id + "/" + view.id + ": " + marker.id + " detrás de la cámara");
          assert.ok(
            s.x >= 0 && s.x <= viewport.width && s.y >= 0 && s.y <= viewport.height,
            zone.id + "/" + view.id + " en " + viewport.width + "x" + viewport.height + ": " + marker.id + " fuera de pantalla (" + s.x.toFixed(1) + ", " + s.y.toFixed(1) + ")",
          );
        }
      }
    }
  }
});

test("al enfocar un marcador, este queda en el centro de la pantalla", () => {
  const scene = createGt86Scene();
  const viewport = { width: 1280, height: 720 };
  const aspect = viewport.width / viewport.height;
  for (const marker of scene.markers) {
    const camera = cameraFit(cameraForMarker(scene, marker), aspect);
    const vp = cameraViewProj(camera, aspect);
    const world = [marker.position[0], marker.position[1] + 0.45, marker.position[2]];
    const s = projectToScreen(vp, world, viewport);
    assert.ok(Math.abs(s.x - viewport.width / 2) < 1, marker.id + " no centrado en X");
    assert.ok(Math.abs(s.y - viewport.height / 2) < 1, marker.id + " no centrado en Y");
  }
});

test("el esquema 2D cubre todas las zonas y marcadores y genera un SVG válido", () => {
  const scene = createGt86Scene();
  const schematic = buildSideSchematic(scene);
  assert.equal(schematic.zones.length, scene.zones.length);
  assert.equal(schematic.markers.length, scene.markers.length);
  assert.equal(schematic.rects.length, scene.parts.filter((p) => p.pose === null).length);
  for (const r of schematic.rects) {
    assert.ok(r.w > 0 && r.h > 0 && r.x >= 0 && r.y >= 0, "rectángulo degenerado: " + r.partId);
    assert.ok(r.x + r.w <= schematic.width + 1e-6 && r.y + r.h <= schematic.height + 1e-6, "rectángulo fuera del esquema: " + r.partId);
  }
  const svg = schematicToSvg(schematic, { activeZoneId: INITIAL_ZONE_ID });
  assert.ok(svg.startsWith("<svg "));
  assert.ok(svg.endsWith("</svg>"));
  assert.ok(svg.includes("<title "));
  assert.ok(svg.includes("<desc "));
  for (const zone of scene.zones) assert.ok(svg.includes('data-zone="' + zone.id + '"'), "falta la zona " + zone.id);
  for (const marker of scene.markers) assert.ok(svg.includes('data-marker="' + marker.id + '"'));
  for (const m of schematic.markers) {
    assert.ok(m.x >= 0 && m.x <= schematic.width && m.y >= 0 && m.y <= schematic.height, "marcador fuera del esquema: " + m.markerId);
  }
  assert.equal(escapeXml('<a & "b">'), "&lt;a &amp; &quot;b&quot;&gt;");
  assert.equal(buildSideSchematic(scene).width, schematic.width, "el esquema es determinista");
});

test("las etiquetas de marcadores cercanos no se solapan y quedan dentro del visor", () => {
  const viewport = { width: 640, height: 360 };
  const items = [
    { id: "union_filtro", x: 300, y: 180 },
    { id: "filtro_aceite", x: 306, y: 184 },
    { id: "tapa_llenado", x: 250, y: 120 },
    { id: "apoyo_del_izq", x: 620, y: 350 },
  ];
  const placed = layoutChips(items, viewport, { chipWidth: 170, chipHeight: 24 });
  assert.equal(placed.length, items.length);
  for (let i = 0; i < placed.length; i++) {
    const a = placed[i];
    assert.ok(a.chipX >= 4 && a.chipX + a.chipW <= viewport.width - 4 + 1e-9, a.id + " fuera en X");
    assert.ok(a.chipY >= 4 && a.chipY + a.chipH <= viewport.height - 4 + 1e-9, a.id + " fuera en Y");
    for (let j = i + 1; j < placed.length; j++) {
      const b = placed[j];
      const overlap = a.chipX < b.chipX + b.chipW && b.chipX < a.chipX + a.chipW && a.chipY < b.chipY + b.chipH && b.chipY < a.chipY + a.chipH;
      assert.equal(overlap, false, a.id + " y " + b.id + " se solapan");
    }
  }
});

test("la degradación por rendimiento solo se activa con muestras suficientes", () => {
  let samples: number[] = [];
  for (let i = 0; i < DEFAULT_PERF.minSamples - 1; i++) samples = pushSample(samples, 200);
  assert.equal(shouldDegrade(samples), false, "con pocas muestras no se degrada");
  samples = pushSample(samples, 200);
  assert.equal(shouldDegrade(samples), true);
  assert.ok(averageMs(samples) > DEFAULT_PERF.thresholdMs);
  let fast: number[] = [];
  for (let i = 0; i < DEFAULT_PERF.minSamples * 2; i++) fast = pushSample(fast, 16);
  assert.equal(fast.length, DEFAULT_PERF.windowSize, "la ventana se recorta");
  assert.equal(shouldDegrade(fast), false);
  assert.equal(shouldDegrade([]), false);
  assert.equal(averageMs([]), 0);
  assert.equal(pushSample(fast, Number.NaN), fast, "una muestra inválida se ignora");
});

test("bindings: sin asset verificable se cae a 2D, nunca lanza y no muta la entrada", () => {
  const scene = createGt86Scene();
  assert.deepEqual(scene.assets, [], "la escena procedural no declara ningún GLB");
  const valid = { asset: "assets/ejemplo.glb", node_id: "tapon_vaciado", clip: "remove", illustrative: true };
  const before = JSON.stringify(valid);

  const unverifiable = resolveModelBinding(scene, valid);
  assert.equal(unverifiable.ok, false);
  assert.equal(unverifiable.code, "E-VISUAL-3D");
  assert.equal(unverifiable.reason, "asset_no_verificable");
  assert.equal(unverifiable.fallback, "2d");
  assert.equal(JSON.stringify(valid), before, "el binding de entrada no se modifica");

  assert.equal(resolveModelBinding(scene, { asset: "assets/ejemplo.glb", node_id: "NODO_INEXISTENTE" }).reason, "nodo_inexistente");
  assert.equal(resolveModelBinding(scene, { asset: "assets/../fuera.glb", node_id: "tapon_vaciado" }).reason, "asset_invalido");
  assert.equal(resolveModelBinding(scene, { asset: "assets//x.glb", node_id: "tapon_vaciado" }).reason, "asset_invalido");
  assert.equal(resolveModelBinding(scene, null).reason, "binding_ausente");
  assert.equal(resolveModelBinding(scene, { asset: 42, node_id: "tapon_vaciado" }).reason, "asset_invalido");

  const withAsset = { ...scene, assets: ["assets/ejemplo.glb"] };
  const resolved = resolveModelBinding(withAsset, valid);
  assert.equal(resolved.ok, true);
  assert.equal(resolved.kind, "marker");
  assert.equal(resolved.zoneId, INITIAL_ZONE_ID);
  assert.equal(resolved.clip, "remove");
  assert.equal(resolved.illustrative, true);

  const only2d = resolveVisualBindings(scene, { schematic_2d: { asset: "assets/ejemplo.svg", node_id: "ejemplo" } });
  assert.equal(only2d.model3d, null);
  assert.deepEqual(only2d.warnings, []);
  assert.equal(only2d.schematic2d?.nodeId, "ejemplo");

  const with3d = resolveVisualBindings(scene, { schematic_2d: { asset: "assets/ejemplo.svg", node_id: "ejemplo" }, model_3d: valid });
  assert.equal(with3d.model3d?.ok, false);
  assert.deepEqual(with3d.warnings, [{ code: "E-VISUAL-3D", reason: "asset_no_verificable" }]);

  const nothing = resolveVisualBindings(scene, null);
  assert.deepEqual(nothing.warnings, [{ code: "E-VISUAL-2D", reason: "sin_visual_bindings" }]);

  const index = indexSceneNodes(scene);
  assert.equal(index.get("interior")?.kind, "zone");
  assert.equal(index.get("capo")?.kind, "part");
  assert.equal(index.get("tapon_vaciado")?.kind, "marker");
  assert.equal(isValidGlbPath("assets/sub/gt86-lubrication.glb"), true);
  assert.equal(isValidGlbPath("assets/a/../../x.glb"), false);
  assert.equal(isValidGlbPath("assets/x.svg"), false);
});
