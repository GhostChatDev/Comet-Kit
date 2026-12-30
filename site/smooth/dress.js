// The second stage: paint, shade and fine detail drawn into pictures, texel by texel, from the
// point in space each texel covers. The triangles are not changed.
import { bake } from "./pictures.js";
import { makeField } from "./field.js";
import { expandEyes } from "./eyes.js";
import { eyePicture } from "./eye.js";
import { colourOf, paintsOf, shadeMesh, over, shareOf } from "./paint.js";
import { boxSquared } from "./shapes.js";

const { max, min, exp, hypot } = Math;
const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** A groove where a paint with "dent" lies: its slope, for the normal picture. */
function groove(paints) {
  const deep = paints.filter((p) => p.dent);
  if (!deep.length) return null;
  const height = (p, x, y, z) => -p.dent * smooth(0.016, -0.006, p.distance(x, y, z));
  const e = 0.004;
  return {
    size: 0.05,
    sample([x, y, z], n, out) {
      out[0] = out[1] = out[2] = out[3] = 0;
      out[4] = 1;
      for (const p of deep) {
        if (boxSquared(p.box, x, y, z) > 0.0016) continue;
        out[0] += height(p, x, y, z);
        out[1] += (height(p, x + e, y, z) - height(p, x - e, y, z)) / (2 * e);
        out[2] += (height(p, x, y + e, z) - height(p, x, y - e, z)) / (2 * e);
        out[3] += (height(p, x, y, z + e) - height(p, x, y, z - e)) / (2 * e);
      }
      return out;
    },
  };
}

/** For one triangle, a function that writes the colour of the parts and paint at a point of it. */
function tinter(recipe, mesh, paints) {
  const bits = mesh.bits.filter((b) => !b.cut).map((b) => ({ ...b, rgb: colourOf(recipe, b.colour) }));
  return (corners, texel) => {
    const reach = max(...corners.map((a, i) => hypot(...a.map((v, k) => v - corners[(i + 1) % 3][k]))));
    const near = corners.map((c) => bits.map((b) => (boxSquared(b.box, ...c) > (reach + 0.1) ** 2 ? 1e9 : b.distance(...c))));
    const low = near.map((list) => min(...list));
    let some = bits.filter((b, i) => near.some((list, c) => list[i] < low[c] + reach + 0.02));
    if (!some.length) some = bits;
    const flat = some.every((b) => b.rgb.every((v, k) => v === some[0].rgb[k])) ? some[0].rgb : null;
    const touching = paints.filter((p) => min(...corners.map((c) => (boxSquared(p.box, ...c) > (reach + p.soft) ** 2 ? 1e9 : p.distance(...c)))) < p.soft + reach);
    const dist = new Array(some.length);
    return (x, y, z, rgb) => {
      let base = flat;
      if (!base) {
        let best = 1e9;
        for (let i = 0; i < some.length; i += 1) { dist[i] = some[i].distance(x, y, z); best = min(best, dist[i]); }
        base = [0, 0, 0];
        let sum = 0;
        for (let i = 0; i < some.length; i += 1) {
          const w = exp((best - dist[i]) / 0.008);
          sum += w;
          for (let k = 0; k < 3; k += 1) base[k] += some[i].rgb[k] * w;
        }
        for (let k = 0; k < 3; k += 1) base[k] /= sum;
      }
      for (const p of touching) {
        const share = shareOf(p, x, y, z, max(p.soft, texel * 0.7));
        if (share > 0) base = over(base, p, share);
      }
      rgb[0] = base[0]; rgb[1] = base[1]; rgb[2] = base[2];
    };
  };
}

/** The meshes of `made` (from makeMeshes) with their pictures: { meshes, normal, colour, size }. */
export function addPictures(recipe, made, { size = 1024 } = {}) {
  const { recipe: full } = expandEyes(recipe);
  const field = makeField(full);
  const dress = {};
  for (const mesh of made.meshes) {
    if (mesh.name === "eyes" || mesh.look === "glow") continue;
    const paints = paintsOf(full, mesh.name), set = full.meshes?.[mesh.name] || {};
    if (!paints.length && !set.pattern) continue;
    const source = field.mesh(mesh.name);
    const shade = new Float32Array(mesh.positions.length).fill(1);
    shadeMesh(field.scene, source, mesh, shade);
    const layers = [groove(paints), set.pattern].filter(Boolean);
    dress[mesh.name] = { layers, shade, tint: tinter(full, source, paints) };
  }
  // The head is looked at closest: it gets more texels.
  const head = (full.bones || []).find((b) => b.name === "head");
  const density = head && ((x, y, z) => (y > head.at[1] && z > head.at[2] ? 1.7 : y > head.at[1] ? 1.1 : 0.85));
  const out = bake(made.meshes, dress, { size, density });
  const meshes = out.meshes.map((m) => (m.name === "eyes"
    ? { ...m, picture: { rgb: eyePicture(m.style, 256), size: 256 }, material: { textured: false, roughness: 0.18, metallic: 0 } } : m));
  return { ...out, meshes };
}
