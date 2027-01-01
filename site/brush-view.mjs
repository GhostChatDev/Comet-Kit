// The paintbrush in the 3D window: which triangle is under the finger, and the paint laid on the parts again after a dab.
import { colourHex } from "./recipe-voxels.js";
import { dab, other, shelfOf } from "./brush-paint.mjs";
import { dotsAt, facesOfPart, lightOf, paintedPart } from "./brush-cut.mjs";
import { hexOf } from "./model-glb.mjs";

/** The colour of each triangle of a part, from the shapes it was made of. */
export function hexes(shapes, palette, base) {
  if (base) return Array.from({ length: base.length / 9 }, (_, t) => hexOf(base.subarray(t * 9, t * 9 + 3)));
  return shapes.flatMap((s) => Array(s.solid.numTri()).fill(colourHex(s.colour, palette).toLowerCase()));
}

/** What the brush needs of a part before any paint: `g` is its geometry in cells. */
export function bareOf(g, shapes, palette) {
  const list = (name) => g.getAttribute(name)?.array.slice(), base = list("base"), hex = hexes(shapes, palette, base), position = list("position");
  const color = list("color") || Float32Array.from({ length: position.length }, (_, i) => lightOf(hex[Math.floor(i / 9)])[i % 3]);
  return { position, normal: list("normal"), color, base, hex };
}

const minus = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export function createBrushView(THREE, { pivot, state, touched }) {
  /** Lay the paint of state.drawn.brush on one mesh, or take the last away. */
  function lay(mesh) {
    const bare = mesh.userData.bare, made = bare && paintedPart(state.drawn, mesh.name, bare);
    if (!bare || (!made && !mesh.userData.painted)) return;
    const { position, normal, color } = made || bare, g = new THREE.BufferGeometry(), unit = state.unit, c = state.centre;
    const placed = position.map((v, i) => v / unit - [c.x, c.y, c.z][i % 3]);
    for (const [name, list] of Object.entries({ position: placed, normal, color })) g.setAttribute(name, new THREE.BufferAttribute(name === "position" ? list : list.slice(), 3));
    g.computeBoundingBox();
    mesh.geometry.dispose();
    mesh.geometry = g;
    for (const line of mesh.children) line.geometry = g;
    if (!mesh.material.vertexColors) { mesh.material.vertexColors = true; mesh.material.needsUpdate = true; }
    mesh.material.color.set("#ffffff");
    mesh.userData.painted = made;
    touched();
  }
  const layAll = (names) => { for (const mesh of pivot.children) if (!names || names.has(mesh.name)) lay(mesh); };

  const facesOf = (mesh) => (mesh.userData.bare.faces ||= facesOfPart(mesh.name, mesh.userData.bare.position, mesh.userData.bare.hex));

  /** What a ray met, for the brush: { name, own (its colour without dots), at, normal (in dots), face }. */
  function under(hit) {
    const { object: mesh, faceIndex } = hit, bare = mesh.userData.bare, drawn = state.drawn;
    if (!bare) return null;
    const from = mesh.userData.painted?.from[faceIndex] ?? faceIndex;
    if (drawn.planes) return { name: mesh.name, own: bare.hex[from], face: facesOf(mesh).of[from], shown: drawn.brush?.planes.get(facesOf(mesh).of[from].key) };
    const list = mesh.geometry.attributes.position.array, toDots = (p) => dotsAt(drawn, [(p[0] + state.centre.x) * state.unit, (p[2] + state.centre.z) * state.unit, (p[1] + state.centre.y) * state.unit]);
    const [a, b, c] = [0, 3, 6].map((k) => toDots(list.subarray(faceIndex * 9 + k, faceIndex * 9 + k + 3)));
    let normal = cross(minus(b, a), minus(c, a));
    const long = Math.hypot(...normal) || 1, out = hit.face.normal, way = normal[0] * out.x + normal[1] * out.z + normal[2] * out.y < 0 ? -1 : 1;
    normal = normal.map((v) => (v / long) * way);
    const p = mesh.worldToLocal(hit.point.clone());
    return { name: mesh.name, own: bare.hex[from], at: toDots([p.x, p.y, p.z]), normal };
  }

  /** One touch of the brush. The names of the parts that changed, or null. */
  function touch(spot, { size, hex, both }) {
    const brush = state.drawn.brush, names = new Set([spot.name, other(spot.name)]);
    if (!state.drawn.planes) return dab(brush, shelfOf(state.drawn), spot.at, spot.normal, size, hex, both) ? names : null;
    const keys = [spot.face.key];
    if (both) {
      const twin = pivot.children.find((m) => m.name === other(spot.name)), { centre, normal } = spot.face;
      const away = (f) => Math.hypot(56 - centre[0] - f.centre[0], centre[1] - f.centre[1], centre[2] - f.centre[2]) + 4 * Math.hypot(-normal[0] - f.normal[0], normal[1] - f.normal[1], normal[2] - f.normal[2]);
      const near = twin?.userData.bare && facesOf(twin).faces.reduce((best, f) => (away(f) < away(best) ? f : best));
      if (near && away(near) < 2) keys.push(near.key);
    }
    let changed = false;
    for (const key of keys) {
      if (hex ? brush.planes.get(key) === hex : !brush.planes.has(key)) continue;
      if (hex) brush.planes.set(key, hex); else brush.planes.delete(key);
      changed = true;
    }
    return changed ? names : null;
  }
  return { layAll, under, touch };
}
