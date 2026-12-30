// From a recipe to meshes: positions, normals, colours, triangles and four bone weights.
import { checkRecipe } from "./rules.js";
import { makeField } from "./field.js";
import { surfaceNets } from "./nets.js";
import { dropCrumbs, isClosed, settle } from "./tidy.js";
import { thinOut } from "./thin-out.js";
import { even } from "./even.js";
import { painter, paintMesh } from "./paint.js";

const { sqrt, min } = Math;
// A thing needs cells smaller than itself, or its two sides share a cell.
const biggest = (mesh) => mesh.thin * 0.65;

/** A closed net. A rare knot in the grid goes away when the grid is moved a little. */
function net(mesh, h) {
  let made;
  for (const shift of [0, 0.23, 0.41, 0.11, 0.33, 0.47]) {
    made = dropCrumbs(surfaceNets(mesh.distance, mesh.box, h, shift));
    if (isClosed(made)) return made;
  }
  return made;
}

/** Cell sizes for a first, fine net of about `raw` triangles. */
function cellSizes(meshes, raw) {
  // A rough pass tells how much surface each mesh has.
  const rough = meshes.map((mesh) => {
    const h = min(0.07 / mesh.fine, biggest(mesh));
    return { mesh, area: (surfaceNets(mesh.distance, mesh.box, h).indices.length / 3) * h * h };
  });
  const at = (mesh, base) => min(base / mesh.fine, biggest(mesh));
  let low = 0.004, high = 0.09; // No cell is ever bigger than this over its fine.
  for (let i = 0; i < 30; i += 1) {
    const mid = sqrt(low * high);
    if (rough.reduce((s, { mesh, area }) => s + area / at(mesh, mid) ** 2, 0) > raw) low = mid; else high = mid;
  }
  return meshes.map((mesh) => at(mesh, high));
}

/** All the fine nets as one list of points, thinned together, then split again. */
function thinned(recipe, field, meshes, nets, cells, limit) {
  const positions = [], indices = [], colours = [], care = [], owner = [];
  nets.forEach((made, m) => {
    const first = positions.length / 3;
    const colourAt = painter(recipe, field, meshes[m]);
    for (let v = 0; v < made.positions.length; v += 3) {
      const p = made.positions.slice(v, v + 3);
      positions.push(...p);
      colours.push(...colourAt(...p).rgb);
      // What is buried inside another mesh is never seen: it can do with few triangles.
      const buried = meshes.some((other) => other !== meshes[m] && other.distance(...p) < -0.035);
      care.push(buried ? meshes[m].fine * 0.3 : meshes[m].fine);
      owner.push(m);
    }
    for (const v of made.indices) indices.push(first + v);
  });
  const points = Float64Array.from(positions);
  const left = thinOut({ positions: points, indices, colours, care }, limit);
  const out = meshes.map(() => ({ positions: [], indices: [] }));
  const number = new Map();
  for (const f of left) {
    for (let k = 0; k < 3; k += 1) {
      const v = indices[f * 3 + k], into = out[owner[v]];
      if (!number.has(v)) {
        number.set(v, into.positions.length / 3);
        into.positions.push(points[v * 3], points[v * 3 + 1], points[v * 3 + 2]);
      }
      into.indices.push(number.get(v));
    }
  }
  return out.map((made, i) => ({ ...made, h: cells[i] }));
}

export function makeMeshes(recipe, { triangles = 20000 } = {}) {
  const faults = checkRecipe(recipe);
  if (faults.length) throw new Error(faults.join("\n"));
  const field = makeField(recipe);
  const meshes = field.names.map((name) => field.mesh(name));
  const cells = cellSizes(meshes, triangles * 3.2);
  const nets = thinned(recipe, field, meshes, meshes.map((mesh, i) => net(mesh, cells[i])), cells, triangles);
  const total = nets.reduce((s, n) => s + n.indices.length / 3, 0);
  if (total > triangles) throw new Error(`This model needs more than ${triangles} triangles.`);
  const out = meshes.map((mesh, i) => {
    const smooth = even(mesh.distance, settle(mesh.distance, nets[i].positions, nets[i].h), nets[i].indices, nets[i].h);
    return {
      name: mesh.name, look: mesh.look, ...smooth, indices: Uint32Array.from(nets[i].indices),
      ...paintMesh(recipe, field, mesh, smooth),
    };
  }).filter((mesh) => mesh.indices.length);
  return { meshes: out, bones: field.bones, triangles: total, height: recipe.height };
}
