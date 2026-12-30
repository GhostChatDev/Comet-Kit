// The colour, soft crease shade and bone weights of each point of a mesh.
import { shapeOf, boxSquared } from "./shapes.js";
import { warmGlow } from "./colour.js";

const { max, min, exp } = Math;
const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const colourOf = (recipe, name) => {
  const hex = Object.hasOwn(recipe.colours || {}, name) ? recipe.colours[name] : name;
  return [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255));
};
const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function paintsOf(recipe, mesh) {
  return (recipe.paint || []).filter((p) => p.mesh === mesh).map((p) => {
    const { distance, box } = shapeOf(p);
    return {
      distance: p.mirror ? (x, y, z) => min(distance(x, y, z), distance(-x, y, z)) : distance,
      colour: colourOf(recipe, p.colour), soft: p.soft ?? 0.02, strength: p.strength ?? 1,
      dent: p.dent || 0, glow: /blush|rosy|cheek|glow/.test(p.colour),
      box: p.mirror ? [min(box[0], -box[3]), box[1], box[2], max(box[3], -box[0]), box[4], box[5]] : box,
    };
  });
}

/** How open the space above a point is: 1 in the open, lower in a crease. */
function openness(scene, x, y, z, n) {
  let hidden = 0, share = 1;
  for (const t of [0.025, 0.06, 0.12, 0.24]) {
    hidden += max(0, t - scene(x + n[0] * t, y + n[1] * t, z + n[2] * t)) * share;
    share *= 0.6;
  }
  return max(0, 1 - 2.4 * hidden);
}

/** `rgb` with one paint over it, `share` 0 to 1. */
export const over = (rgb, p, share) => (p.glow ? warmGlow(rgb, p.colour, share) : rgb.map((c, k) => c + (p.colour[k] - c) * share));
export const shareOf = (p, x, y, z, soft = p.soft) => smooth(soft, -soft, p.distance(x, y, z)) * p.strength;

/** The colour of each part and paint at one point, before any shade or bones. */
export function painter(recipe, field, mesh) {
  const bits = mesh.bits.filter((b) => !b.cut).map((b) => ({ ...b, rgb: colourOf(recipe, b.colour), joint: max(0, field.bones.findIndex((x) => x.name === b.bone)) }));
  const paints = paintsOf(recipe, mesh.name);
  const near = new Float64Array(bits.length);
  return (x, y, z) => {
    let best = 1e9;
    bits.forEach((b, i) => {
      near[i] = boxSquared(b.box, x, y, z) > 0.0625 ? 1e9 : b.distance(x, y, z);
      best = min(best, near[i]);
    });
    if (best === 1e9) bits.forEach((b, i) => { near[i] = b.distance(x, y, z); best = min(best, near[i]); });
    let rgb = [0, 0, 0], sum = 0;
    const pull = new Map();
    bits.forEach((b, i) => {
      const gap = near[i] - best;
      const w = exp(-gap / 0.008);
      sum += w;
      rgb = [rgb[0] + b.rgb[0] * w, rgb[1] + b.rgb[1] * w, rgb[2] + b.rgb[2] * w];
      const reach = max(b.blend, 0.07);
      if (gap < reach) pull.set(b.joint, max(pull.get(b.joint) || 0, (1 - gap / reach) ** 2));
    });
    rgb = rgb.map((c) => c / sum);
    for (const p of paints) {
      const share = shareOf(p, x, y, z);
      if (share > 0) rgb = over(rgb, p, share);
    }
    return { rgb, pull };
  };
}

/**
 * Round a hollow with a rim (a mouth) the shade is evened out over neighbours: worked out point by
 * point there, it comes out in blotches and saw teeth along the lips.
 */
function soften(mesh, positions, indices, open) {
  const hollows = (mesh.bits || []).filter((b) => b.cut && b.rim);
  if (!hollows.length || !indices) return;
  const near = open.map((_, v) => hollows.some((b) => b.distance(positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]) < 0.04));
  for (let round = 0; round < 12; round += 1) {
    const sum = Float64Array.from(open), many = new Int32Array(open.length).fill(1);
    for (let f = 0; f < indices.length; f += 1) {
      const a = indices[f], b = indices[f - (f % 3) + ((f + 1) % 3)];
      sum[a] += open[b];
      many[a] += 1;
    }
    for (let v = 0; v < open.length; v += 1) if (near[v]) open[v] = sum[v] / many[v];
  }
}

/** Darkens the creases of one mesh in place: turned darker and a little warmer, never grey. */
export function shadeMesh(scene, mesh, { positions, normals, indices }, colours) {
  if (mesh.look === "glow" || !mesh.shade) return;
  const open = Float64Array.from({ length: positions.length / 3 }, (_, i) => {
    const v = i * 3;
    return openness(scene, positions[v], positions[v + 1], positions[v + 2], [normals[v], normals[v + 1], normals[v + 2]]);
  });
  soften(mesh, positions, indices, open);
  for (let v = 0; v < positions.length; v += 3) {
    for (let k = 0; k < 3; k += 1) colours[v + k] *= 1 - mesh.shade * (1 - open[v / 3]) * [0.5, 0.66, 0.6][k];
  }
}

export function paintMesh(recipe, field, mesh, { positions, normals, indices }) {
  const count = positions.length / 3;
  const colours = new Float32Array(count * 3), joints = new Uint16Array(count * 4), weights = new Float32Array(count * 4);
  const at = painter(recipe, field, mesh);
  for (let v = 0; v < count; v += 1) {
    const x = positions[v * 3], y = positions[v * 3 + 1], z = positions[v * 3 + 2];
    const { rgb, pull } = at(x, y, z);
    colours.set(rgb, v * 3);
    const top = [...pull].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 4);
    const all = top.reduce((s, [, w]) => s + w, 0);
    top.forEach(([joint, w], i) => { joints[v * 4 + i] = joint; weights[v * 4 + i] = w / all; });
    if (!all) weights[v * 4] = 1;
  }
  shadeMesh(field.scene, mesh, { positions, normals, indices }, colours);
  return { colours, joints, weights };
}
