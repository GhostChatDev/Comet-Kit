// The free bob hangs over one eye. Its long front lock is combed round the head, out to beside the
// eye: every corner keeps its height and its share of the way round, so the strands stay strands.
import { meets } from "./newbody_neck.mjs";

const { max, min, sin, cos, atan2, hypot, PI } = Math;
const MIDDLE = 0.03, WIDE = 0.088, DEEP = 0.118, BACK = 115 * (PI / 180); // the head's middle, its half width and depth, where the combing ends
const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const round = (a) => 1 / hypot(sin(a) / WIDE, cos(a) / DEEP); // how far out the hair lies at this angle

/** `eye`: where the eye is; `head`: the skin it must stay off. The lock hangs on the side where x is below zero. */
export function comb(part, eye, head) {
  const P = part.pos, count = P.length / 3, up = (i) => P[i * 3 + 1] - eye[1];
  const turn = (i) => atan2(-P[i * 3], P[i * 3 + 2] - MIDDLE); // 0 in front, a quarter turn at the ear
  const lock = (i) => P[i * 3] < 0.03 && P[i * 3 + 2] > MIDDLE - 0.05 && up(i) < 0.085;
  // Where the lock's edge is at each height (steps of 4 mm), and evened out.
  const LOW = -0.11, STEP = 0.004, rows = 54;
  let edge = Array.from({ length: rows }, (_, k) => {
    let least = BACK;
    for (let i = 0; i < count; i += 1) if (lock(i) && Math.abs(up(i) - LOW - k * STEP) < 0.014) least = min(least, turn(i));
    return least;
  });
  for (let n = 0; n < 14; n += 1) edge = edge.map((v, k) => (edge[max(0, k - 1)] + 2 * v + edge[min(rows - 1, k + 1)]) / 4);
  for (let i = 0; i < count; i += 1) {
    if (!lock(i)) continue;
    const a = turn(i), h = up(i), k = max(0, min(rows - 1.001, (h - LOW) / STEP)), from = edge[Math.floor(k)] + (edge[Math.floor(k) + 1] - edge[Math.floor(k)]) * (k % 1);
    // Beside the eye from the brow down; above it the lock sweeps up to the parting.
    const to = max(from, (47 - 67 * smooth(0.004, 0.078, h)) * (PI / 180));
    if (a >= BACK || a < from - 0.2) continue;
    const next = to + ((max(a, from) - from) / (BACK - from)) * (BACK - to), far = hypot(P[i * 3], P[i * 3 + 2] - MIDDLE) * (round(next) / round(a));
    P[i * 3] = -sin(next) * far;
    P[i * 3 + 2] = MIDDLE + cos(next) * far;
  }
  // The combed lock lies flatter: wherever it came too near the forehead it is lifted off again, the
  // under layers less than the upper ones.
  const inside = [0, eye[1] + 0.02, MIDDLE];
  for (let i = 0; i < count; i += 1) {
    if (P[i * 3] > 0.03 || P[i * 3 + 2] < MIDDLE || up(i) < 0.03) continue;
    const d = inside.map((v, c) => P[i * 3 + c] - v), far = hypot(...d), skin = meets([head], inside, d.map((v) => v / far))?.[1];
    if (!skin) continue;
    const off = far - skin, least = 0.007 + 0.3 * max(0, min(0.02, off + 0.01));
    if (off < least) for (let c = 0; c < 3; c += 1) P[i * 3 + c] = inside[c] + (d[c] / far) * (skin + least);
  }
}
