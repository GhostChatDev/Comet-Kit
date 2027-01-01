// Colours of a model as one small picture. Godot (4.7.2) and some other programs ignore colours that sit on the points of a file (COLOR_0) and show it
// white; a picture every program reads. Each colour is a square of 4 x 4 dots, so that an engine that packs pictures in blocks does not mix two.
// things/palette.py does the same for the terminal; tests/create_house.test.mjs holds the two together.
import { pngBytes } from "../png.js";
import { paintsFor } from "./grain.js";
import { readMoving } from "./moving-file.js";

const BLOCK = 4, dot = (v) => Math.round(255 * Math.min(1, Math.max(0, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)));

/** A GLB whose points carry colours, with a picture instead. Pieces that already have a picture, a grain, get one paint for each colour (grain.js). */
export async function withPalette(glb) {
  const file = readMoving(glb), json = structuredClone(file.json), head = new DataView(glb.buffer, glb.byteOffset), long = head.getUint32(12, true), binary = glb.subarray(28 + long, 28 + long + head.getUint32(20 + long, true)), numbers = new Map(), todo = [];
  for (const mesh of json.meshes) for (const part of mesh.primitives) {
    const at = part.attributes.COLOR_0, paint = json.materials?.[part.material]; if (at === undefined) continue;
    if (paint?.name?.startsWith("glow")) { delete part.attributes.COLOR_0; continue; } // one plain colour of its own
    if (paint?.pbrMetallicRoughness?.baseColorTexture) continue;
    const own = file.read(at), wide = json.accessors[at].type === "VEC4" ? 4 : 3, spots = new Uint32Array(own.length / wide);
    for (let i = 0; i < spots.length; i += 1) { const key = (dot(own[i * wide]) << 16) | (dot(own[i * wide + 1]) << 8) | dot(own[i * wide + 2]); if (!numbers.has(key)) numbers.set(key, numbers.size); spots[i] = numbers.get(key); }
    todo.push([part, spots]);
  }
  const chunks = [binary]; let end = binary.length;
  const add = (bytes, more = {}) => { const gap = -end & 3; chunks.push(new Uint8Array(gap), bytes); json.bufferViews.push({ buffer: 0, byteOffset: end + gap, byteLength: bytes.length, ...more }); end += gap + bytes.length; return json.bufferViews.length - 1; };
  paintsFor(json, file, add);
  if (!todo.length) return packed(json, chunks);
  let side = 1; while (side * side < numbers.size) side *= 2;
  const size = side * BLOCK, rgba = new Uint8ClampedArray(size * size * 4).fill(255);
  for (const [key, n] of numbers) for (let y = 0; y < BLOCK; y += 1) for (let x = 0; x < BLOCK; x += 1) rgba.set([key >> 16, (key >> 8) & 255, key & 255, 255], ((Math.floor(n / side) * BLOCK + y) * size + (n % side) * BLOCK + x) * 4);
  const picture = add(new Uint8Array(await pngBytes({ rgba, width: size, height: size }))), push = (list, one) => { (json[list] ??= []).push(one); return json[list].length - 1; };
  const texture = push("textures", { source: push("images", { name: "colours", mimeType: "image/png", bufferView: picture }), sampler: push("samplers", { magFilter: 9728, minFilter: 9728, wrapS: 33071, wrapT: 33071 }) });
  const painted = new Map();
  for (const [part, spots] of todo) {
    const uv = new Float32Array(spots.length * 2); spots.forEach((n, i) => { uv[i * 2] = ((n % side) + 0.5) / side; uv[i * 2 + 1] = (Math.floor(n / side) + 0.5) / side; });
    delete part.attributes.COLOR_0; part.attributes.TEXCOORD_0 = push("accessors", { bufferView: add(new Uint8Array(uv.buffer), { target: 34962 }), componentType: 5126, count: spots.length, type: "VEC2" });
    if (!painted.has(part.material)) { const m = structuredClone(json.materials?.[part.material] ?? { name: "paint" }); m.pbrMetallicRoughness = { metallicFactor: 0, ...m.pbrMetallicRoughness, baseColorTexture: { index: texture } }; painted.set(part.material, push("materials", m)); }
    part.material = painted.get(part.material);
  }
  return packed(json, chunks);
}
/** Writes the file: its book and the pieces of its binary part, one after the other. */
export function packed(json, chunks) {
  const all = chunks.reduce((n, c) => n + c.length, 0), rest = Math.ceil(all / 4) * 4; json.buffers[0].byteLength = all;
  const text = new TextEncoder().encode(JSON.stringify(json)), long = Math.ceil(text.length / 4) * 4, out = new Uint8Array(28 + long + rest), v = new DataView(out.buffer); let at = 28 + long;
  out.fill(32, 20, 20 + long); out.set(text, 20); for (const c of chunks) { out.set(c, at); at += c.length; }
  [[0, 0x46546c67], [4, 2], [8, out.length], [12, long], [16, 0x4e4f534a], [20 + long, rest], [24 + long, 0x004e4942]].forEach(([k, n]) => v.setUint32(k, n, true)); return out;
}
