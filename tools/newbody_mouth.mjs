// The free body's lips only just touch, and its lower lip lies so far back that one looks up under
// the upper one: the mouth seems open. The lower lip is brought up and forward here, and the upper
// one a hair down behind it, before anything is thinned out. Both keep every corner they have.
const { max, min, abs } = Math;
const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const WIDE = 0.05, LOW = 0.035; // the chin's half width, and how far below the mouth it is kept
// Metres: the lower lip's upper edge up and forward, its lower edge up; the upper lip's edge down;
// where they meet, above the mouth's middle.
const UP = 0.0018, OUT = 0.0022, THIN = 0.0015, DOWN = 0.001, MEET = 0.0066;

/** Is corner i on the outside of the lips or the skin round them, down to the chin? `at(i)` is its
 * place, `nor` the directions the skin faces: the inside of the mouth may be thinned out. */
export const lips = (at, nor, mouth) => (i) => {
  const [x, y, z] = at(i), high = y - mouth[1];
  return nor[i * 3 + 2] > -0.1 && z > mouth[2] - 0.045 && high < 0.0185 && abs(x) < (high > -0.009 ? 0.027 : WIDE) && high > -LOW;
};

/** Moves `part.pos` itself. */
export function closeLips(part, at, mouth) {
  const count = part.pos.length / 3, meet = mouth[1] + MEET, near = (i) => { const [x, y, z] = at(i); return abs(x) < 0.0235 && y < meet + 0.002 && y > meet - 0.028 && z > mouth[2] - 0.006; };
  // The lower lip is what hangs together with its own front, below where the lips meet.
  const first = new Map(), same = Array.from({ length: count }, (_, i) => { const key = at(i).map((v) => v.toFixed(5)).join(); if (!first.has(key)) first.set(key, i); return first.get(key); });
  const beside = new Map(), T = part.tris;
  for (let t = 0; t < T.length; t += 3) { const f = [T[t], T[t + 1], T[t + 2]].map((v) => same[v]); if (f.every(near)) for (const v of f) { if (!beside.has(v)) beside.set(v, new Set()); f.forEach((w) => beside.get(v).add(w)); } }
  const from = [...beside.keys()].reduce((a, b) => { const far = (i) => { const [x, y, z] = at(i); return abs(x) + abs(y - meet + 0.007) + (0.15 - z); }; return far(b) < far(a) ? b : a; });
  const lower = new Set([from]);
  for (const v of lower) for (const w of beside.get(v)) lower.add(w);
  for (let i = 0; i < count; i += 1) {
    const [x, y, z] = at(i), side = 1 - smooth(0.0165, 0.0235, abs(x));
    if (lower.has(same[i])) {
      const top = smooth(meet - 0.017, meet - 0.003, y);
      part.pos[i * 3 + 1] += (UP * top + THIN * smooth(meet - 0.026, meet - 0.014, y) * (1 - top)) * side;
      part.pos[i * 3 + 2] += OUT * top * side;
    } else if (y > meet - 0.004 && y < meet + 0.01 && z > mouth[2] - 0.006) part.pos[i * 3 + 1] -= DOWN * (1 - smooth(meet + 0.002, meet + 0.01, y)) * (1 - smooth(0.006, 0.013, abs(x))); // nearer the corners its inner folds would show
  }
  return lower.size;
}
