// New colours and a new height for a ready house or thing. Each point of the file says which colour of the recipe it has (_WHAT, written by things/styles.py),
// so a new roof is only the roof; the sums are those of things/styles.py, so it looks as if it had been built that way.
import { readMoving } from "./moving-file.js";
import { packed } from "./palette.js";

const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), gam = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055), rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
/** The binary part of a GLB. */
const binary = (glb) => { const v = new DataView(glb.buffer, glb.byteOffset), at = 28 + v.getUint32(12, true); return glb.subarray(at, at + v.getUint32(at - 8, true)); };
/** The toy look's sweeter colour: fuller and brighter. */
function sweet([r, g, b]) {
  const top = Math.max(r, g, b), d = top - Math.min(r, g, b), h = !d ? 0 : top === r ? ((g - b) / d + 6) % 6 : top === g ? (b - r) / d + 2 : (r - g) / d + 4, s = Math.min(1, (top ? d / top : 0) * 1.12), v = Math.min(1, top * 1.1 + 0.03);
  return [5, 3, 1].map((n) => { const k = (n + h) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); });
}
/** A facet of the low look is a little lighter or darker than its colour: how much, read from the painted one. */
function shadeOf(now, base) { const all = now.map((v, i) => (base[i] > 0.06 && v < 0.998 ? v / base[i] : null)), red = all[0] ?? all[2] ?? 1; return [red, all[1] ?? red, all[2] ?? red]; }

/** wanted: { "roof": "#3f6fa8" }; colours: the recipe's own. Gives the file anew. */
export function retint(glb, look, colours, wanted) {
  const out = new Uint8Array(glb), file = readMoving(out), names = Object.keys(colours), json = structuredClone(file.json), view = new DataView(out.buffer), base = 28 + view.getUint32(12, true);
  for (const mesh of json.meshes) for (const p of mesh.primitives) {
    if (p.attributes._WHAT === undefined) continue;
    const what = file.read(p.attributes._WHAT), a = json.accessors[p.attributes.COLOR_0], own = a && file.read(p.attributes.COLOR_0), wide = a?.type === "VEC4" ? 4 : 3;
    const first = names[Math.round(what[0]) - 1], m = json.materials[p.material];
    if (m.name.startsWith("glow")) { if (wanted[first]) { const c = rgb(wanted[first]).map(lin), lit = { ...m, emissiveFactor: c }; json.materials.push(lit); p.material = json.materials.length - 1; } continue; } // a glow is one plain colour of its material
    if (!a) continue;
    const size = { 5121: 1, 5123: 2, 5126: 4 }[a.componentType], v = json.bufferViews[a.bufferView], step = v.byteStride || wide * size, from = base + (v.byteOffset || 0) + (a.byteOffset || 0), put = { 1: (at, x) => view.setUint8(at, Math.round(x * 255)), 2: (at, x) => view.setUint16(at, Math.round(x * 65535), true), 4: (at, x) => view.setFloat32(at, x, true) }[size];
    for (let i = 0; i < a.count; i += 1) {
      const name = names[Math.round(what[i]) - 1]; if (!wanted[name]) continue;
      const to = look === "toy" ? sweet(rgb(wanted[name])) : rgb(wanted[name]), k = look === "toy" ? [1, 1, 1] : shadeOf([0, 1, 2].map((n) => gam(own[i * wide + n])), rgb(colours[name]));
      for (let n = 0; n < 3; n += 1) put(from + i * step + n * size, lin(Math.min(1, to[n] * k[n])));
    }
  }
  return packed(json, [binary(out)]);
}
/** The same file, `k` times as large, and without the numbers that only retint() reads. */
export function finished(glb, k = 1) {
  const head = new DataView(glb.buffer, glb.byteOffset), long = head.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + long)));
  for (const mesh of json.meshes) for (const p of mesh.primitives) delete p.attributes._WHAT;
  if (Math.abs(k - 1) > 1e-6) { const scene = json.scenes[json.scene ?? 0]; json.nodes.push({ name: "size", scale: [k, k, k], children: scene.nodes }); scene.nodes = [json.nodes.length - 1]; }
  return packed(json, [binary(glb)]);
}
