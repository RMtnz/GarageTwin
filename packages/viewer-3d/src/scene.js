// packages/viewer-3d/src/scene.js
// Consultas y selección de la escena (lógica pura, sin DOM ni WebGL).
// El visor solo presenta: aquí no se valida ninguna acción ni se decide nada de dominio.

import { createCamera } from "./math3d.js";
import { aabbUnion, aabbOffset } from "./geometry.js";

export function zoneById(scene, zoneId) {
  return scene.zones.find((z) => z.id === zoneId) ?? null;
}

export function partById(scene, partId) {
  return scene.parts.find((p) => p.id === partId) ?? null;
}

export function markerById(scene, markerId) {
  return scene.markers.find((m) => m.id === markerId) ?? null;
}

export function markersOfZone(scene, zoneId) {
  return scene.markers.filter((m) => m.zone === zoneId);
}

export function partsOfZone(scene, zoneId) {
  return scene.parts.filter((p) => p.zone === zoneId);
}

export function isPartVisible(part, pose) {
  return part.pose === null || part.pose === undefined || part.pose === pose;
}

export function sceneBounds(scene) {
  let box = null;
  for (const part of scene.parts) {
    if (part.pose) continue;
    box = box === null ? part.geometry.aabb : aabbUnion(box, part.geometry.aabb);
  }
  return box;
}

export function zoneBounds(scene, zoneId) {
  let box = null;
  for (const part of partsOfZone(scene, zoneId)) {
    if (part.pose) continue;
    box = box === null ? part.geometry.aabb : aabbUnion(box, part.geometry.aabb);
  }
  return box;
}

// --- Selección (inmutable) ---------------------------------------------------

export function createSelection(scene, zoneId = null, viewId = null) {
  const zone = zoneById(scene, zoneId ?? scene.initialZoneId ?? scene.zones[0].id);
  if (zone === null) throw new Error("zona inicial desconocida: " + String(zoneId));
  const view = zone.views.find((v) => v.id === viewId) ?? zone.views[0];
  return { zoneId: zone.id, viewId: view.id, markerId: null };
}

export function selectZone(scene, selection, zoneId) {
  const zone = zoneById(scene, zoneId);
  if (zone === null) return selection;
  return { zoneId: zone.id, viewId: zone.views[0].id, markerId: null };
}

export function selectView(scene, selection, viewId) {
  const zone = zoneById(scene, selection.zoneId);
  if (zone === null || !zone.views.some((v) => v.id === viewId)) return selection;
  return { zoneId: zone.id, viewId, markerId: null };
}

export function selectMarker(scene, selection, markerId) {
  const marker = markerById(scene, markerId);
  if (marker === null) return selection;
  return { zoneId: marker.zone, viewId: marker.view, markerId: marker.id };
}

export function clearMarker(selection) {
  return { zoneId: selection.zoneId, viewId: selection.viewId, markerId: null };
}

export function resolveView(scene, selection) {
  const zone = zoneById(scene, selection.zoneId);
  if (zone === null) return null;
  return zone.views.find((v) => v.id === selection.viewId) ?? zone.views[0];
}

// --- Pose, transparencia y cámaras -------------------------------------------

export function resolvePose(scene, selection) {
  const zone = zoneById(scene, selection.zoneId);
  return zone === null ? "suelo" : zone.pose;
}

export function poseOffset(scene, pose) {
  return (scene.poses[pose] ?? [0, 0, 0]).slice();
}

// Piezas que se atenúan para ver el interior de la zona activa (el "detalle bajo demanda" de esta fase).
export function resolveGhostParts(scene, selection) {
  const zone = zoneById(scene, selection.zoneId);
  const view = resolveView(scene, selection);
  const ids = [];
  for (const id of zone === null ? [] : zone.ghost) ids.push(id);
  for (const id of view === null ? [] : view.ghost ?? []) if (!ids.includes(id)) ids.push(id);
  return ids;
}

export function markerWorldPosition(scene, marker) {
  const zone = zoneById(scene, marker.zone);
  const offset = poseOffset(scene, zone === null ? "suelo" : zone.pose);
  return [marker.position[0] + offset[0], marker.position[1] + offset[1], marker.position[2] + offset[2]];
}

export function partWorldAabb(part, offset) {
  return aabbOffset(part.geometry.aabb, offset);
}

function cameraFromPreset(preset, offset) {
  return createCamera({
    target: [preset.target[0] + offset[0], preset.target[1] + offset[1], preset.target[2] + offset[2]],
    yaw: preset.yaw,
    pitch: preset.pitch,
    distance: preset.distance,
  });
}

export function cameraForSelection(scene, selection) {
  const view = resolveView(scene, selection);
  if (view === null) return createCamera(scene.defaultCamera);
  return cameraFromPreset(view.camera, poseOffset(scene, resolvePose(scene, selection)));
}

export function cameraForMarker(scene, marker) {
  const zone = zoneById(scene, marker.zone);
  if (zone === null) return createCamera(scene.defaultCamera);
  const view = zone.views.find((v) => v.id === marker.view) ?? zone.views[0];
  const offset = poseOffset(scene, zone.pose);
  const cam = cameraFromPreset(view.camera, offset);
  const p = markerWorldPosition(scene, marker);
  return { ...cam, target: p, distance: Math.min(cam.distance, marker.focusDistance ?? 2.0) };
}

export function cameraForScene(scene) {
  return createCamera(scene.defaultCamera);
}

// Texto para la región viva y para el panel de detalle.
export function describeSelection(scene, selection) {
  const zone = zoneById(scene, selection.zoneId);
  if (zone === null) return "";
  const view = resolveView(scene, selection);
  const parts = ["Zona: " + zone.label];
  if (zone.views.length > 1 && view !== null) parts.push("Vista: " + view.label);
  if (zone.pose === "elevado") parts.push("Vehículo elevado sobre soportes (ilustrativo)");
  if (selection.markerId !== null) {
    const marker = markerById(scene, selection.markerId);
    if (marker !== null) parts.push("Marcador: " + marker.label + " (posición ilustrativa)");
  }
  return parts.join(". ") + ".";
}
