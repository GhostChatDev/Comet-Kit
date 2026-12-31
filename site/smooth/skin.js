// From a recipe to meshes: positions, normals, colours, triangles and four bone weights. The
// triangles serve only the form: a fine net of the field, thinned by quadric error. Paint is not
// cut into them; dress.js draws it into pictures.
import { checkRecipe } from "./rules.js";
import { plain } from "./plain.js";
import { soundOrThrow } from "./sound.js";
import { makeField } from "./field.js";
import { surfaceNets } from "./nets.js";
import { settle, slope } from "./tidy.js";
import { net } from "./net.js";
import { simplify } from "./simplify.js";
import { even } from "./even.js";
import { unfold } from "./unfold.js";
import { makeMeter } from "./limits.js";
import { costFaults } from "./cost.js";
import { paintMesh, shadeMesh } from "./paint.js";
import { directMesh } from "./direct.js";
import { rimMeshes } from "./rim.js";
import { expandFace } from "./eyes.js";
import { lidMeshes } from "./lid.js";
import { eyeBall } from "./eye.js";
import { normalsOf } from "./normals.js";
import { boxSquared } from "./shapes.js";

const { sqrt, min } = Math;
// A thing needs cells smaller than itself, or its two sides share a cell.
// A glint of light is so small that its cells are set by its own width, or it shows corners.
const narrow = (bit) => min(...[0, 1, 2].map((i) => bit.box[i + 3] - bit.box[i]));
const biggest = (mesh) => min(mesh.thin * 0.65, mesh.look === "glow" ? 0.3 * min(...mesh.bits.map(narrow)) : 1);

/** For each mesh a cell size for a first, fine net of about `raw` triangles, and its share of them. */
function cellSizes(meshes, raw, faced, meter) {
  const rough = meshes.map((mesh) => {
    const h = min(0.07 / mesh.fine, biggest(mesh));
    return { mesh, area: (surfaceNets(mesh.distance, mesh.box, h, 0, { meter }).indices.length / 3) * h * h };
  });
  const at = (mesh, base) => min(base / mesh.fine, biggest(mesh));
  let low = 0.004, high = 0.09;
  for (let i = 0; i < 30; i += 1) {
    const mid = sqrt(low * high);
    if (rough.reduce((s, { mesh, area }) => s + area / at(mesh, mid) ** 2, 0) > raw) low = mid; else high = mid;
  }
  // A share by area and fineness; a small thing keeps enough to stay round.
  // The mesh with the face in it gets more: it is what is looked at.
  const weight = rough.map(({ mesh, area }) => area * mesh.fine * (faced.has(mesh.name) ? 1.8 : 1));
  const all = weight.reduce((s, w) => s + w, 0);
  return meshes.map((mesh, i) => ({ h: at(mesh, high), share: weight[i] / all }));
}

/** How much a place matters: the head's and the hands' outlines are looked at, the buried is not. */
function care(recipe, meshes, mesh) {
  const bones = recipe.bones || [];
  const spots = bones.filter((b) => /head|ear|hand/.test(b.name)).flatMap((b) => {
    const reach = /hand/.test(b.name) ? 0.16 : /ear/.test(b.name) ? 0.2 : 0.55;
    return (b.mirror ? [1, -1] : [1]).map((side) => [b.at[0] * side, b.at[1] + (b.name === "head" ? 0.35 : 0), b.at[2], reach]);
  });
  // Where skin meets an eye ball and a lid is looked at closest of all.
  const eyes = (recipe.eyes || []).flatMap((e) => (e.mirror ? [1, -1] : [1]).map((side) => [e.at[0] * side, e.at[1], e.at[2], e.r * 1.7]));
  const near = (x, y, z, list) => list.some(([a, b, c, r]) => (x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2 < r * r);
  // The crown, seen against the background from the front: long edges show as corners there.
  const head = bones.find((b) => b.name === "head");
  const crown = (x, y, z) => head && y > head.at[1] + 0.4 && Math.abs(z - head.at[2]) < 0.12;
  const shells = !mesh.swept && meshes.some((other) => other !== mesh && !other.swept);
  const covered = (x, y, z) => {
    const g = slope(mesh.distance, x, y, z, 0.004), long = Math.hypot(...g) || 1;
    const [a, b, c] = [x + (g[0] / long) * 0.075, y + (g[1] / long) * 0.075, z + (g[2] / long) * 0.075];
    return meshes.some((other) => other !== mesh && !other.swept && other.distance(a, b, c) < 0);
  };
  // What is pressed into the mesh (a mouth, a hollow) has fine form too.
  const cuts = mesh.bits.filter((b) => b.cut).map((b) => b.box);
  return (x, y, z) => {
    if (meshes.some((other) => other !== mesh && other.distance(x, y, z) < -0.035)) return 0.4;
    // What faces into another mesh close by (the inside of a helmet, the scalp under it) is not seen.
    if (shells && covered(x, y, z)) return 0.4;
    if (near(x, y, z, eyes)) return 3.4;
    if (cuts.some((b) => boxSquared(b, x, y, z) < 0.0009)) return 2.2;
    if (!near(x, y, z, spots)) return 1;
    return crown(x, y, z) ? 5.5 : 1.5;
  };
}

/** In a tight crease the field's normal can point far from the triangles round it: theirs is used there. */
function agree({ positions, normals }, indices) {
  const flat = normalsOf(positions, indices);
  for (let v = 0; v < normals.length; v += 3) {
    const same = normals[v] * flat[v] + normals[v + 1] * flat[v + 1] + normals[v + 2] * flat[v + 2];
    if (same > 0.9) continue;
    const share = Math.min(1, (0.9 - same) / 0.3);
    const n = [0, 1, 2].map((i) => normals[v + i] * (1 - share) + flat[v + i] * share);
    const long = Math.hypot(...n) || 1;
    for (let i = 0; i < 3; i += 1) normals[v + i] = n[i] / long;
  }
}

/** The fine net thinned to at most `target` triangles, laid on the field again. */
function shaped(mesh, fine, h, target, keep) {
  let made = simplify({ positions: Float32Array.from(fine.positions), indices: Uint32Array.from(fine.indices) }, { triangles: target, keep });
  const indices = Array.from(made.indices);
  const settled = settle(mesh.distance, made.positions, h);
  const smooth = even(mesh.distance, settled, indices, h);
  if (mesh.shell) unfold(mesh.distance, made.positions, smooth, indices);
  agree(smooth, indices);
  return { ...smooth, indices: Uint32Array.from(indices) };
}

/** The meshes of the two (or more) eyes as one, each on its own bone. */
function eyesMesh(balls, bones, side) {
  const positions = [], normals = [], colours = [], uv = [], indices = [], joints = [];
  const across = Math.ceil(Math.sqrt(balls.length));
  for (const [k, ball] of balls.entries()) {
    const made = eyeBall({ ...ball, style: ball.style });
    const first = positions.length / 3;
    const name = ball.bone && side(ball.bone.bone, ball.bone.mirrored);
    const joint = Math.max(0, bones.findIndex((b) => b.name === name));
    positions.push(...made.positions);
    normals.push(...made.normals);
    colours.push(...made.colours);
    uv.push(...made.uv.map((c, i) => (c + (i % 2 ? Math.floor(k / across) : k % across)) / across));
    for (let v = 0; v < made.positions.length / 3; v += 1) joints.push(joint, 0, 0, 0);
    for (const v of made.indices) indices.push(first + v);
  }
  const weights = new Float32Array(joints.length);
  for (let v = 0; v < weights.length; v += 4) weights[v] = 1;
  return {
    name: "eyes", look: "shiny", positions: Float32Array.from(positions), normals: Float32Array.from(normals),
    colours: Float32Array.from(colours), uv: Float32Array.from(uv), indices: Uint32Array.from(indices),
    joints: Uint16Array.from(joints), weights, styles: balls.map((b) => b.style),
  };
}

export function makeMeshes(value, { triangles: asked_for = 20000 } = {}) {
  // More than this is no game character, and takes more than the machine has.
  const triangles = min(asked_for, 60000);
  const faults = checkRecipe(value);
  if (faults.length) throw new Error(faults.join("\n"));
  // Read once: what was checked is what is built.
  const recipe = plain(value);
  const dear = costFaults(recipe, triangles);
  if (dear.length) throw new Error(dear.join("\n"));
  const { recipe: full, balls } = expandFace(recipe);
  const colour = (name) => (Object.hasOwn(full.colours || {}, name) ? full.colours[name] : name);
  const linear = (hex) => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  for (const ball of balls) ball.style = { ...ball.style, iris: linear(colour(ball.style.iris)) };
  const meter = makeMeter();
  const field = makeField(full, meter);
  const all = field.names.map((name) => field.mesh(name));
  const solid = new Map(all.filter((m) => m.swept).map((m) => [m.name, directMesh(full, field, m.name, triangles)]));
  const meshes = all.filter((m) => !m.swept);
  const eyes = balls.length ? eyesMesh(balls, field.bones, field.side) : null;
  const rims = rimMeshes(recipe, full, field);
  const lids = lidMeshes(full, field);
  const room = triangles - [...solid.values(), ...rims, ...lids].reduce((s, m) => s + m.indices.length / 3, 0) - (eyes ? eyes.indices.length / 3 : 0);
  if (room < meshes.length * 80) throw new Error(`This model needs more than ${triangles} triangles: use fewer or smaller parts.`);
  const cells = cellSizes(meshes, min(room, 37000) * 5.4, new Set((recipe.eyes || []).map((e) => e.mesh)), meter);
  const made = meshes.map((mesh, i) => {
    const fine = net(mesh, cells[i].h, meter);
    // Every mesh keeps at least a few hundred; what they borrow comes off all of them alike.
    const least = mesh.look === "glow" ? fine.indices.length / 3 : Math.min(meshes.length < 6 && /metal|shiny/.test(mesh.look) ? 320 : 200, room / meshes.length);
    const target = Math.floor(Math.max(Math.min(least, 400), room * cells[i].share * 0.97));
    return { fine, target };
  });
  const asked = made.reduce((s, m) => s + m.target, 0);
  const out = all.map((mesh) => {
    const kind = { name: mesh.name, look: mesh.look };
    if (mesh.swept) {
      const one = solid.get(mesh.name);
      shadeMesh(field.scene, mesh, one, one.colours);
      return { ...kind, ...one };
    }
    const i = meshes.indexOf(mesh);
    const target = Math.floor(made[i].target * min(1, room / asked));
    const smooth = shaped(mesh, made[i].fine, cells[i].h, target, care(full, meshes, mesh));
    return { ...kind, ...smooth, ...paintMesh(full, field, mesh, smooth) };
  });
  out.push(...rims, ...lids);
  if (eyes) out.push(eyes);
  soundOrThrow(out);
  const total = out.reduce((s, m) => s + m.indices.length / 3, 0);
  if (total > triangles) throw new Error(`This model needs more than ${triangles} triangles: use fewer or smaller parts.`);
  return { meshes: out, bones: field.bones, triangles: total, height: recipe.height };
}
