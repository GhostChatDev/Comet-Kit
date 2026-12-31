// A sheet of real hair strands from Blender (tools/blender/hair_strands.py). It repeats both ways.
import sheet from "./folds/strands.json" with { type: "json" };

const { along: W, across: H } = sheet, { floor, round } = Math;
let levels = null;
/** Tone and height at half the lines each time, for pictures too small to show every hair. */
function build() {
  const text = atob(sheet.data), first = new Float32Array(W * H * 2);
  for (let i = 0; i < W * H; i += 1) { const v = text.charCodeAt(i); first[i * 2] = (v >> 4) / 15; first[i * 2 + 1] = (v & 15) / 15; }
  levels = [first];
  for (let h = H / 2; h >= 32; h /= 2) { const from = levels[levels.length - 1], to = new Float32Array(W * h * 2); for (let j = 0; j < h; j += 1) for (let i = 0; i < W * 2; i += 1) to[j * W * 2 + i] = (from[j * 2 * W * 2 + i] + from[(j * 2 + 1) * W * 2 + i]) / 2; levels.push(to); }
}

/** [tone, height] of the strands at x along and y across, 1 being the whole sheet; `lines` of it to a dot of the picture. */
export function strandAt(x, y, lines = 1) {
  if (!levels) build();
  const level = Math.min(levels.length - 1, Math.max(0, round(Math.log2(Math.max(1, lines))))), h = H >> level, data = levels[level];
  const X = (x - floor(x)) * W, Y = (y - floor(y)) * h, i = floor(X), j = floor(Y), a = X - i, b = Y - j, at = (p, q, k) => data[((q % h) * W + (p % W)) * 2 + k];
  return [0, 1].map((k) => (at(i, j, k) * (1 - a) + at(i + 1, j, k) * a) * (1 - b) + (at(i, j + 1, k) * (1 - a) + at(i + 1, j + 1, k) * a) * b);
}
