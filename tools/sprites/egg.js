// The egg in the chef's pan: it leaves the pan when he flips it, hangs in the air and falls back in.
const near = (p) => p.map((v) => Math.round(v * 1e5)).join(), FLIGHT = [0.4, 0.72], HIGH = 0.56;
/** How high the egg is over the pan, in metres. */
export const tossed = (u) => { const q = (u - FLIGHT[0]) / (FLIGHT[1] - FLIGHT[0]); return q > 0 && q < 1 ? HIGH * 4 * q * (1 - q) : 0; };
/** What it returns lifts the egg for one pose: three numbers for every corner, the same at rest, how high. null: there is no egg. */
export function eggOf(person) {
  const yolk = person.pieces.find((p) => p.faces.every((f) => f.c === "yolk")); if (!yolk) return null;
  const middle = [0, 1, 2].map((k) => yolk.points.reduce((s, p) => s + p[k], 0) / yolk.points.length);
  const egg = person.pieces.filter((p) => p.points.every((q) => Math.hypot(...q.map((v, k) => v - middle[k])) < 0.118) && p.faces.every((f) => /yolk|white/.test(f.c)));
  const names = new Set(egg.flatMap((p) => p.points.map(near))); let list;
  return (where, still, high) => {
    list ||= Array.from({ length: still.length / 3 }, (_, i) => i).filter((i) => names.has(near([still[i * 3], still[i * 3 + 1], still[i * 3 + 2]])));
    if (!high) return;
    // In the air it is drawn larger and tilted, or from the side it is only a line.
    const mid = [0, 1, 2].map((k) => list.reduce((s, i) => s + where[i * 3 + k], 0) / list.length), big = 1 + high, a = 1.5 * high, c = Math.cos(a), s = Math.sin(a);
    for (const i of list) {
      let [x, y, z] = mid.map((m, k) => (where[i * 3 + k] - m) * big); [y, z] = [y * c - z * s, y * s + z * c]; [x, y] = [x * c - y * s, x * s + y * c];
      where[i * 3] = mid[0] + x; where[i * 3 + 1] = mid[1] + y + high; where[i * 3 + 2] = mid[2] + z + high * 0.52; // a little away from him, or it flies across his face
    }
  };
}
