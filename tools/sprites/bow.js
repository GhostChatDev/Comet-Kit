// A bow that is drawn: the string bends at the fingers, an arrow lies on it until he lets go.
const less = (a, b) => a.map((v, i) => v - b[i]), more = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], middle = (list) => [0, 1, 2].map((k) => list.reduce((s, p) => s + p[k], 0) / list.length);
const LONG = 0.76;
/** When in the move the fingers hold the string. */
export const HELD = [0.2, 0.65];
/** How far ahead of the bow the arrow is once it is let go, in metres; null: there is none. It is gone before the next picture. */
export const flown = (u) => (u >= HELD[1] && u < 0.69 ? 0.1 + 18 * (u - HELD[1]) : null);
// The arrow along z: [how far from the nock, how thick, colour of the part that ends here].
const SHAFT = [[0, 0.016], [0.13, 0.016, "red"], [0.131, 0.006, "cord"], [LONG - 0.07, 0.006, "cord"], [LONG - 0.069, 0.016, "dark"], [LONG, 0.001, "dark"]];

/** Cuts the string in the middle and adds an arrow. What it returns bends both for one pose; null: nobody holds a bow in the left hand. */
export function bowOf(person) {
  const held = person.pieces.filter((p) => p.bones.flat().every(([b]) => b === "hand_l")), ofCord = (p) => p.faces.every((f) => f.c === "cord");
  const string = held.find((p) => p.points.length === 6 && ofCord(p)), grip = held.find((p) => p.faces.every((f) => f.c === "dark"));
  if (!string || !grip) return null;
  const ends = [string.points.slice(0, 3), string.points.slice(3)], waist = ends[0].map((p, i) => p.map((v, k) => (v + ends[1][i][k]) / 2)), tie = [["hand_l", 1]];
  string.points = [...ends[0], ...waist, ...ends[1]]; string.bones = string.points.map(() => tie);
  string.faces = [0, 3].flatMap((a) => [0, 1, 2].map((i) => ({ c: "cord", v: [a + i, a + i + 3, a + (i + 1) % 3 + 3, a + (i + 1) % 3] }))).concat({ c: "cord", v: [0, 1, 2] }, { c: "cord", v: [8, 7, 6] });
  const from = middle(grip.points), ring = [[1, 0], [-0.5, 0.87], [-0.5, -0.87]], rest = SHAFT.flatMap(([z, r]) => ring.map(([x, y]) => [x * r, y * r, z]));
  const arrow = { points: rest.map((p) => more(from, p)), bones: rest.map(() => tie), faces: SHAFT.slice(1).flatMap(([, , c], n) => [0, 1, 2].map((i) => ({ c, v: [n * 3 + i, n * 3 + (i + 1) % 3, n * 3 + (i + 1) % 3 + 3, n * 3 + i + 3] }))) };
  person.pieces.push(arrow);
  const name = (p) => p.map((v) => Math.round(v * 1e5)).join(), what = new Map();
  grip.points.forEach((p) => what.set(name(p), ["grip"])); ends.flat().forEach((p) => what.set(name(p), ["end"])); waist.forEach((p) => what.set(name(p), ["waist"])); arrow.points.forEach((p, i) => what.set(name(p), ["arrow", rest[i]]));
  let list;
  /** `where`: three numbers for every corner, `still`: the same at rest; `fingers`: where they are when they hold the string, or null. */
  return (where, still, fingers, gone = null) => {
    const get = (a, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]], set = (i, p) => p.forEach((v, k) => { where[i * 3 + k] = v; });
    list ||= Array.from({ length: still.length / 3 }, (_, i) => [i, ...(what.get(name(get(still, i))) || [])]).filter((c) => c[1]);
    const all = (kind) => list.filter((c) => c[1] === kind), mean = (kind) => middle(all(kind).map(([i]) => get(where, i)));
    const at = mean("grip"), calm = mean("waist");
    if (!fingers && gone === null) { for (const [i] of all("arrow")) set(i, at); return; } // no arrow: all its corners in one point
    if (fingers) for (const [i] of all("waist")) set(i, more(get(where, i), less(fingers, calm)));
    const to = less(at, fingers || calm), way = unit(fingers ? to : [to[0], 0, to[2]]), nock = fingers || more(at, way, gone), side = unit(cross(way, [0, 1, 0])), up = cross(side, way);
    for (const [i, , [x, y, z]] of all("arrow")) set(i, more(more(more(nock, side, x), up, y), way, z));
  };
}
