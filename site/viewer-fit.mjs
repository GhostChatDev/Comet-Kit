// Screen maths for the viewer: how far the camera must be, and where each part is drawn.

function corners(mesh) {
  const { min, max } = mesh.geometry.boundingBox, p = mesh.position;
  return [0, 1, 2, 3, 4, 5, 6, 7].map((n) => [(n & 1 ? max : min).x + p.x, (n & 2 ? max : min).y + p.y, (n & 4 ? max : min).z + p.z]);
}

/**
 * For parts that have moved apart: the height to look at, and the distance that keeps every
 * corner on the screen from this direction. `base` = { midY, dist } of the model together.
 */
export function fitApart(meshes, camera, yaw, pitch, base) {
  const all = meshes.flatMap(corners);
  const height = (list) => (Math.min(...list.map((c) => c[1])) + Math.max(...list.map((c) => c[1]))) / 2;
  const together = meshes.flatMap((m) => corners({ geometry: m.geometry, position: { x: 0, y: 0, z: 0 } }));
  const midY = base.midY + height(all) - height(together);
  const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
  const tanV = Math.tan((camera.fov * Math.PI) / 360) * 0.9, tanH = tanV * camera.aspect;
  let dist = base.dist;
  for (const [x, up, z] of all) {
    const y = up - midY;
    const toward = x * sy * cp + y * sp + z * cy * cp;
    const across = x * cy - z * sy;
    const above = y * cp - (x * sy + z * cy) * sp;
    dist = Math.max(dist, toward + Math.abs(across) / tanH, toward + Math.abs(above) / tanV);
  }
  return { midY, dist };
}

/** { part name: { x0, y0, x1, y1 } } in pixels of the canvas as it is shown. */
export function screenBoxes(THREE, meshes, camera, width, height) {
  const out = {};
  for (const mesh of meshes) {
    const at = corners(mesh).map((c) => new THREE.Vector3(...c).project(camera));
    const xs = at.map((v) => ((v.x + 1) / 2) * width), ys = at.map((v) => ((1 - v.y) / 2) * height);
    out[mesh.name] = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  }
  return out;
}
