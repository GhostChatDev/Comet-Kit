// A finished GLB with some moves played faster or slower, and the whole figure larger or smaller. Points, bones and pictures stay the bytes they were.
import { readMoving } from "./moving-file.js";

const pad = (n) => (4 - (n % 4)) % 4;
/** pace: { move: how many times as fast }; size: how many times as large. */
export function tuned(glb, { pace = {}, size = 1 }) {
  const wanted = Object.entries(pace).filter(([, k]) => k !== 1);
  if (!wanted.length && size === 1) return glb;
  const { json, read } = readMoving(glb), long = new DataView(glb.buffer, glb.byteOffset).getUint32(12, true), old = json.buffers[0].byteLength, more = [];
  let end = old + pad(old);
  for (const [name, k] of wanted) for (const one of json.animations.filter((a) => a.name.replace(/-loop$/, "") === name)) {
    const made = new Map();
    for (const sampler of one.samplers) {
      // Two moves may share one clock, so a changed clock is always a new one at the end of the file.
      if (!made.has(sampler.input)) {
        const clock = Float32Array.from(read(sampler.input), (t) => t / k);
        json.bufferViews.push({ buffer: 0, byteOffset: end, byteLength: clock.byteLength }); more.push([end, new Uint8Array(clock.buffer)]); end += clock.byteLength;
        made.set(sampler.input, json.accessors.push({ bufferView: json.bufferViews.length - 1, componentType: 5126, type: "SCALAR", count: clock.length, min: [clock[0]], max: [clock.at(-1)] }) - 1);
      }
      sampler.input = made.get(sampler.input);
    }
  }
  if (size !== 1) { const { nodes } = json.scenes[json.scene ?? 0], own = nodes.length === 1 ? json.nodes[nodes[0]] : null; if (own?.children && !own.scale && own.mesh === undefined) own.scale = [size, size, size]; else json.scenes[json.scene ?? 0].nodes = [json.nodes.push({ name: "size", scale: [size, size, size], children: nodes }) - 1]; }
  json.buffers[0].byteLength = end;
  const text = new TextEncoder().encode(JSON.stringify(json)), head = text.length + pad(text.length), out = new Uint8Array(28 + head + end), at = new DataView(out.buffer);
  [0x46546c67, 2, out.length, head, 0x4e4f534a].forEach((v, i) => at.setUint32(i * 4, v, true));
  out.fill(32, 20, 20 + head); out.set(text, 20); at.setUint32(20 + head, end, true); at.setUint32(24 + head, 0x004e4942, true);
  out.set(glb.subarray(28 + long, 28 + long + old), 28 + head);
  for (const [from, bytes] of more) out.set(bytes, 28 + head + from);
  return out;
}
