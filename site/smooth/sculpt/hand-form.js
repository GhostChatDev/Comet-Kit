// The form of a hand: palm, four fingers and a thumb as lofts, with the joints, the muscles and the skin between the fingers.
// Slim, strong, soft or bony comes from the person's own body. Widths as shares of the hand's length: palm 0.46 to 0.55, finger 0.105 to 0.14.
import { loft, add, sub, unit, cross, smin } from "./body-loft.js";

const { abs, max, min } = Math, part = (v) => min(1, max(0, v));

/** How a person's hands are: `bony` shows joints and cords, `full` fills them up, `strong` makes them broad. */
export function handKind(m) {
  const { muscle = 0.3, fat = 0.25 } = m.body, strong = part(muscle * 0.7 + (m.man || 0) * 0.35), full = part((fat - 0.2) * 1.5);
  return { strong, full, bony: part(0.3 + 0.75 * m.old + 0.25 * strong - 0.8 * full) };
}

/** s runs to the thumb (front), n to the back of the hand. */
export function handParts(m) {
  const { joints: j, hand } = m, { bony, full, strong } = handKind(m);
  const d = unit(sub(j.wrist, j.elbow)), n = unit(cross(d, [0, 0, 1])), back = n[0] > 0 ? n : n.map((v) => -v);
  const thumbSide = unit(cross(back, d)), sd = thumbSide[2] > 0 ? thumbSide : thumbSide.map((v) => -v);
  const W = j.wrist, L = hand.long, hw = hand.wide, th = hand.thick;
  const at = (along, side, up) => add(add(add(W, d, along), sd, side), back, up);
  // From the narrow wrist the palm widens to the knuckles; past them it goes on, thinner, as the skin between the fingers.
  const palm = loft([W, at(L * 0.47, 0, 0)], [
    [0, th * 0.96, hw * 0.56, hw * 0.57], [0.25, th * 1.16, hw * 0.68, hw * 0.74], [0.6, th * (1.16 + 0.15 * full), hw * 0.88, hw * 0.9], [0.92, th * 0.95, hw * 0.97, hw * 0.9], [1.1, th * 0.6, hw * 0.88, hw * 0.74],
  ], { forward: sd, side: back, n: 2.5 });
  const lens = [0.485, 0.55, 0.52, 0.415], radius = hw * (0.208 + 0.022 * full + 0.008 * strong);
  // A finger is thickest at its joints and slimmer between them; a soft hand hardly shows it, a bony one clearly.
  const swell = 0.025 + 0.1 * bony, waist = 0.03 + 0.07 * bony - 0.05 * full;
  const rows = (r) => [[-0.35, 0.96, 1], [0, 1.12, 1.04], [0.45, 1 - waist * 0.6, 1.01 - waist], [0.98, 0.96 + swell, 0.97 + swell], [1.28, 0.9 - waist * 0.5, 0.92 - waist], [1.52, 0.84 + swell * 0.7, 0.88 + swell * 0.8], [1.78, 0.78, 0.84], [1.93, 0.66, 0.72], [2.03, 0.42, 0.46]].map(([t, deep, wide]) => [t, r * deep, r * wide, r * wide]);
  const fingers = lens.map((len, k) => {
    const offset = hw * (0.735 - 0.492 * k), splay = (1.5 - k) * 0.075;
    const dir = unit(add(add(d, sd, splay), back, -0.1));
    const root = at(L * (0.455 - 0.014 * abs(k - 1) - (k === 3 ? 0.03 : 0)), offset, 0);
    const k1 = add(root, dir, L * len * 0.47), tip = add(k1, unit(add(dir, back, -0.2)), L * len * 0.5);
    return loft([root, k1, tip], rows(radius * [1, 1.03, 0.99, 0.87][k]), { forward: sd, swell: 0.0004 });
  });
  // The thumb begins low in its own muscle and leaves the palm at its middle.
  const tr = at(L * 0.13, hw * 0.5, -th * 0.45), tdir = unit(add(add(d, sd, 0.78), back, -0.2));
  const t1 = add(tr, tdir, L * 0.31), tt = add(t1, unit(add(add(d, sd, 0.42), back, -0.04)), L * 0.235), R = radius * 1.12;
  const thumb = loft([tr, t1, tt], [[-0.15, R * 1.35, R * 1.45, R * 1.45], [0.35, R * 1.42, R * 1.5, R * 1.5], [0.72, R * 0.98, R * 1.05, R * 1.05], [1, R * (0.94 + swell), R * (0.98 + swell), R * (0.98 + swell)], [1.35, R * 0.88, R * 0.95, R * 0.95], [1.7, R * 0.84, R * 1.02, R * 1.02], [1.9, R * 0.7, R * 0.88, R * 0.88], [2.04, R * 0.42, R * 0.52, R * 0.52]], { forward: sd, swell: 0.0008 });
  // The end of the forearm as far as a sleeve hides it: the hand's own mesh goes on in there.
  const wrist = loft([at(-L * 0.3, 0, 0), W], [[0, th * 1.02, hw * 0.6, hw * 0.61], [1, th * 0.96, hw * 0.56, hw * 0.57]], { forward: sd, side: back, n: 2.3 });
  return { d, back, sd, at, palm, fingers, thumb, wrist };
}

/** The place of a point along and round a finger, and back again: [bone t, to the front, to the side], in shares of its radii. */
export function onFinger(chain, [t, front, side]) {
  const i = min(chain.segs.length - 1, max(0, Math.floor(t))), g = chain.segs[i], [rx, rf, rb] = chain.radii(t);
  return add(add(add(g.a, g.d, (t - i) * g.len), g.f, front * (front > 0 ? rf : rb)), g.s, side * rx);
}

/** The hand's own distance: skin runs softly from the palm into every finger, and two fingers stay apart. */
export function handDistance({ palm, fingers, thumb }) {
  return (x, y, z) => {
    let all = 9;
    for (const f of fingers) all = smin(all, f.distance(x, y, z), 0.0016);
    return smin(smin(palm.distance(x, y, z), all, 0.006), thumb.distance(x, y, z), 0.015);
  };
}
