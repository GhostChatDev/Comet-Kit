// What can be measured in the layers of a background: all there, nothing empty, a whole sky, and edges that join.
export const NAMES = ["sky", "veryfar", "far", "middle", "near", "grass", "front"];

/** For every column (or row) how many per cent of its dots jump to the next one harder than their neighbours do; the last one goes round to the first. */
function jumps({ data, width, height }, upright, step) {
  const [long, wide] = upright ? [height, width] : [width, height], n = Math.floor(long / step), out = new Float32Array(n), skip = Math.max(step, 2), lines = Math.floor(wide / skip), d = new Float32Array(n), v = new Float32Array(n * 4);
  for (let l = 0; l < lines; l += 1) {
    for (let i = 0; i < n; i += 1) { const at = (upright ? i * step * width + l * skip : l * skip * width + i * step) * 4, a = data[at + 3] / 255; v[i * 4] = data[at] * a; v[i * 4 + 1] = data[at + 1] * a; v[i * 4 + 2] = data[at + 2] * a; v[i * 4 + 3] = data[at + 3]; }
    for (let i = 0; i < n; i += 1) { const a = i * 4, b = ((i + 1) % n) * 4; d[i] = Math.max(Math.abs(v[a] - v[b]), Math.abs(v[a + 1] - v[b + 1]), Math.abs(v[a + 2] - v[b + 2]), Math.abs(v[a + 3] - v[b + 3])); }
    for (let i = 0; i < n; i += 1) if (d[i] > Math.max(d[(i + n - 1) % n], d[(i + 1) % n]) * 2 + 24) out[i] += 100 / lines;
  }
  return out;
}
/** The edge is a seam when it jumps harder than 99 of 100 places inside the same picture do. `step`: how wide one dot of pixel art is. */
export function seamIn(picture, { upright = false, step = 1 } = {}) {
  const all = jumps(picture, upright, step), edge = all[all.length - 1], inside = all.slice(0, -1).sort();
  return edge > inside[Math.floor(inside.length * 0.99)] + 0.5;
}
const covered = ({ data }) => { let n = 0; for (let i = 3; i < data.length; i += 16) if (data[i]) n += 1; return (n * 4) / (data.length / 4); };

/** layers: [{ name, scroll, drift?, picture: { data, width, height } }], far to near. */
export function measureLayers(layers, { step = 1 } = {}) {
  const sky = layers.find((l) => l.name === "sky")?.picture, sizes = new Set(layers.map((l) => `${l.picture.width} x ${l.picture.height}`));
  let whole = Boolean(sky), light = 0, n = 0;
  if (sky) for (let i = 3; i < sky.data.length; i += 4) if (sky.data[i] < 255) { whole = false; break; }
  // How bright all of it is together, looked at in every ninth dot.
  if (sky && sizes.size === 1) for (let y = 4; y < sky.height; y += 9) for (let x = 4; x < sky.width; x += 9) { let c = [0, 0, 0]; const at = (y * sky.width + x) * 4; for (const { picture: { data } } of layers) { const a = data[at + 3] / 255; c = c.map((v, k) => v * (1 - a) + data[at + k] * a); } light += 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; n += 1; }
  return { layers: layers.length, "missing layers": NAMES.filter((name) => !layers.some((l) => l.name === name)).length, "empty layers": layers.filter((l) => covered(l.picture) < 0.0004).length,
    "layers with a seam": layers.filter((l) => seamIn(l.picture, { step }) || (l.drift?.[1] && seamIn(l.picture, { step, upright: true }))).length,
    "sky without holes": whole, "near moves faster than far": layers.every((l, i) => !i || l.scroll > layers[i - 1].scroll), "layers of one size": sizes.size === 1, brightness: n ? Math.round((light / n / 255) * 100) : undefined };
}
