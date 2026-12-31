// Folds of real cloth. Blender let each garment fall on a body with hanging arms (tools/blender/cloth_folds.py);
// how far it lies off the plain form was read back into these small tables, as shares of the limb.
import shirt from "./folds/shirt.json" with { type: "json" };
import trousers from "./folds/trousers.json" with { type: "json" };
import coat from "./folds/coat.json" with { type: "json" };
import sweater from "./folds/sweater.json" with { type: "json" };
import jeans from "./folds/jeans.json" with { type: "json" };
import tee from "./folds/tee.json" with { type: "json" };
import skirt from "./folds/skirt.json" with { type: "json" };
import coattail from "./folds/coattail.json" with { type: "json" };
import cape from "./folds/cape.json" with { type: "json" };

const RAW = { shirt, trousers, coat, sweater, jeans, tee, skirt, coattail, cape }, ready = new Map(), { floor, max, min, PI } = Math;

function table({ rows, round, from, to, most, data }) {
  const text = atob(data), size = rows * round, H = new Float32Array(size);
  for (let i = 0; i < size; i += 1) { const v = text.charCodeAt(i); H[i] = ((v > 127 ? v - 256 : v) / 127) * most; }
  // Between the places a soft curve through four of them each way: no facets under the light.
  const curve = (a, b, c, d, k) => b + 0.5 * k * (c - a + k * (2 * a - 5 * b + 4 * c - d + k * (3 * (b - c) + d - a)));
  return (t, th) => {
    const y = min(rows - 1.0001, max(0, ((t - from) / (to - from)) * (rows - 1))), x = ((((th / (2 * PI)) % 1) + 1) % 1) * round, i = floor(y), j = floor(x), v = y - i, u = x - j;
    const row = (r) => { const q = min(rows - 1, max(0, r)) * round; return curve(H[q + ((j + round - 1) % round)], H[q + (j % round)], H[q + ((j + 1) % round)], H[q + ((j + 2) % round)], u); };
    // Beyond the measured part the folds run out.
    const out = max(0, 1 - max(0, from - t, t - to) / (0.06 * (to - from)));
    return out * curve(row(i - 1), row(i), row(i + 1), row(i + 2), v);
  };
}

/** The folds of a garment: { torso, arm, leg }, each (t, th) -> share of the limb; null when it has none. */
export function foldsOf(name) {
  if (!name || !Object.hasOwn(RAW, name)) return null;
  if (!ready.has(name)) ready.set(name, Object.fromEntries(Object.entries(RAW[name]).map(([key, t]) => [key, table(t)])));
  return ready.get(name);
}
