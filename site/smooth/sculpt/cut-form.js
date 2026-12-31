// The form of every cut but the first jacket and trousers: cross sections of the torso, sleeve and
// leg for the lofts of body-field.js, and the rows the net needs where a cloth ends.
const mix = (a, b, t) => a + (b - a) * t;

/** The arm without cloth, against its thickness: [t, side, front, back]. */
const ARM = [[0.4, 1.02, 1.06, 1.0], [0.62, 0.98, 1.0, 0.98], [0.82, 0.9, 0.88, 0.94], [1, 0.86, 0.82, 0.92], [1.2, 0.92, 0.9, 0.88], [1.45, 0.82, 0.8, 0.78], [1.7, 0.66, 0.64, 0.62]];
const LEG = [[0.8, 0.7, 0.74, 0.7], [1, 0.64, 0.69, 0.62], [1.12, 0.6, 0.62, 0.62], [1.35, 0.6, 0.55, 0.72], [1.6, 0.5, 0.48, 0.56], [1.8, 0.42, 0.42, 0.45]];
const bare = (table, t) => {
  let i = 1;
  while (i < table.length - 1 && table[i][0] < t) i += 1;
  const [a, b] = [table[i - 1], table[i]], k = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])));
  return [1, 2, 3].map((c) => mix(a[c], b[c], k));
};

/** Rows [height, side, front, back] of the torso from the hem up to the shoulder. `at` holds the jacket's own numbers. */
export function torsoRows(cut, { bell, fb, bb, band, hang, pants, coat }, m) {
  const { w, y, s, man } = m, c = coat * cut.thick, loose = hang * cut.hang, hem = [];
  const lower = [w.hip * 0.99 + pants, w.belly * 0.99 + pants, w.back * 1.08 + pants], row = (h, r) => hem.push([h, ...r]);
  if (cut.hem === "belt") {
    // A belt over the trousers; the cloth above is tucked in and blown out a little.
    const belt = [bell + 0.002 * s, fb * 0.985 + 0.004 * s, bb * 1.03 + 0.004 * s];
    row(y.hem + 0.001, belt); row(y.hem + band, belt.map((v) => v * 0.985)); row(y.hem + band * 1.12, belt.map((v) => v * 0.955)); row(y.hem + band * 1.75, belt.map((v) => v * 0.985 + c * 1.2));
  } else if (cut.hem === "plain") {
    const r = [bell * 1.01 + c, fb * 1.01 + c, bb * 1.05 + c];
    row(y.hem + 0.001, r); row(y.hem + band, r.map((v) => v * 0.997)); row(y.hem + band * 1.75, r.map((v) => v * 0.99));
  } else if (cut.hem === "none") {
    // The skirt of the coat or dress goes on from here: only a smooth form under it.
    const r = [bell + 0.001, lower[1] + 0.003 * s, lower[2] + 0.003 * s];
    row(y.hem + 0.001, r); row(y.hem + band, r.map((v) => v * 0.985)); row(y.hem + band * 1.75, r.map((v) => v * 0.955));
  } else {
    const r = [bell + c * 0.8, fb + c * 0.8, bb * 1.05 + c * 0.8];
    row(y.hem + 0.001, r); row(y.hem + band * 1.25, r.map((v) => v * 0.985)); row(y.hem + band * 1.4, r.map((v) => v * 0.99)); row(y.hem + band * 2, r.map((v, k) => v * [1.01, 1.02, 1.01][k] + c * 0.5));
  }
  // A fitted waist is a narrow one; the chest keeps its measure.
  const fit = Math.max(0, 0.95 - cut.hang), deep = 1 - 0.55 * fit;
  return [
    [y.hem - 0.004, ...lower], ...hem,
    [y.waist, loose + c, mix(fb, w.front, 0.35) * deep + c, bb * 0.95 * deep + c],
    [y.rib, mix(loose, w.chest, 0.6) + c, w.front * 0.97 + c, w.back * (1.02 - 0.3 * fit) + c],
    [y.chest, w.chest * 1.03 + c, w.front * (man ? 1.07 : 1.12) + c, w.back * 1.08 + c],
    [y.armpit, w.chest * 1.06 + c, w.front + c, w.back * 1.06 + c],
    [mix(y.armpit, y.shoulder, 0.6), w.shoulder * 0.9 + c, w.front * 0.8 + c, w.back * 0.9 + c],
    [y.shoulder, w.shoulder * 0.7 + c, w.front * 0.57, w.back * 0.68 + c],
  ];
}

export function sleeveRows(cut, a, coat, m) {
  const c = coat * 1.1 * cut.thick, end = cut.sleeve, { hand, body } = m, puff = cut.cuff ?? 1;
  const cloth = [
    [-0.12, a * 0.72 + c, a * 0.84 + c, a * 0.84 + c], [0.1, a * 1.02 + c, a * 1.04 + c, a * 1.04 + c],
    [0.4, a * (0.98 + 0.12 * body.muscle) + c, a * (1.0 + 0.16 * body.muscle) + c, a * 0.98 + c], [0.82, a * 0.9 + c, a * 0.9 + c, a * 0.93 + c],
    [1, a * 0.9 + c, a * 0.88 + c, a * 0.95 + c], [1.24, a * 0.94 + c, a * 0.92 + c, a * 0.92 + c], [1.52, a * 0.86 + c, a * 0.84 + c, a * 0.83 + c],
  ];
  // A wrist is flat: wide from thumb to little finger, thin from back to palm.
  const wrist = [[1.925, Math.min(a * 0.5, hand.wide * 0.46), Math.min(a * 0.58, hand.wide * 0.62), Math.min(a * 0.58, hand.wide * 0.62)], [2, hand.wide * 0.4, hand.wide * 0.57, hand.wide * 0.57]];
  if (end > 1.6) {
    const low = [0.75, 0.73, 0.73].map((v) => a * v + c * 0.6), cuff = low.map((v) => v + (c * 0.75 + 0.0012 * m.s) * puff);
    return [...cloth, [1.69, ...low], [1.7, ...cuff], [end, ...cuff.map((v) => v * 0.99)], ...wrist];
  }
  // A short sleeve stands off the arm, and the arm goes on without it.
  const skin = (t) => bare(ARM, t).map((v) => v * a), wide = skin(end).map((v) => v * 1.12 + c + 0.005 * m.s);
  return [...cloth.filter((r) => r[0] < end - 0.12), [end - 0.01, ...wide], [end, ...wide.map((v) => v * 0.985)], [end + 0.012, ...skin(end + 0.012)], ...ARM.filter((r) => r[0] > end + 0.05).map((r) => [r[0], ...skin(r[0])]), ...wrist];
}

export function legRows(cut, l, p, boot) {
  const k = cut.wide, end = cut.end ?? 1.872, ease = (t) => 1 + (k - 1) * Math.min(1, Math.max(0, (t + 0.1) / 0.5));
  const cloth = [
    [-0.12, 0.94, 0.9, 1.02], [0.12, 0.98, 0.96, 1.04], [0.42, 0.86, 0.88, 0.9], [0.8, 0.75, 0.77, 0.77], [1, 0.72, 0.75, 0.73], [1.3, 0.69, 0.69, 0.75], [1.6, 0.66, 0.66, 0.71], [1.8, 0.65, 0.67, 0.69], [1.872, 0.66, 0.69, 0.7],
  ].map(([t, ...r]) => (cut.plain && t > 0.9 ? [t, ...bare(LEG, t).map((v) => l * v + 0.002)] : [t, ...r.map((v) => l * v * ease(t) + p)]));
  const shaft = [[1.882, l * 0.42 + boot, l * 0.44 + boot, l * 0.44 + boot], [2.02, l * 0.38 + boot, l * 0.42 + boot, l * 0.43 + boot]];
  if (end > 1.6) return [...cloth, ...shaft];
  const skin = (t) => bare(LEG, t).map((v) => v * l), wide = skin(end).map((v) => v * 1.13 + p + 0.006);
  return [...cloth.filter((r) => r[0] < end - 0.15), [end - 0.012, ...wide], [end, ...wide], [end + 0.012, ...skin(end + 0.012)], ...LEG.filter((r) => r[0] > end + 0.05).map((r) => [r[0], ...skin(r[0])]), ...shaft];
}

/** Rows of the net [t, how evenly spread], with two rows close together where a cloth ends. */
export function netRows(rows, end) {
  if (!end || end > 1.6) return rows;
  const own = rows.filter(([t]) => Math.abs(t - end) > 0.075);
  return [...own, [end - 0.005, 1], [end + 0.014, 1]].map(([t]) => t).sort((a, b) => a - b).map((t) => [t, rows.find((r) => r[0] >= t - 0.02)?.[1] ?? 1]);
}
