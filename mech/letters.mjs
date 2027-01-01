// Our own letters for parts: strokes on a grid 4 wide and 6 high, as on an engraved label. Straight edges only, easy to cut and to print.
const S = {
  A: "06 04 20 44 46|03.5 43.5", B: "00 06 36 45 44 33 43 42 41 30 00|03 33", C: "41 30 10 01 05 16 36 45", D: "00 06 26 44 42 20 00", E: "40 00 06 46|03 33", F: "40 00 06|03 33", G: "41 30 10 01 05 16 36 45 43 23",
  H: "00 06|40 46|03 43", I: "10 30|20 26|16 36", J: "40 45 36 16 05", K: "00 06|40 03 46", L: "00 06 46", M: "06 00 23 40 46", N: "06 00 46 40", O: "10 01 05 16 36 45 41 30 10", P: "06 00 30 41 42 33 03",
  Q: "10 01 05 16 36 45 41 30 10|24 46", R: "06 00 30 41 42 33 03|23 46", S: "41 30 10 01 02 13 33 44 45 36 16 05", T: "00 40|20 26", U: "00 05 16 36 45 40", V: "00 26 40", W: "00 16 23 36 40", X: "00 46|40 06", Y: "00 23 40|23 26", Z: "00 40 06 46",
  0: "10 01 05 16 36 45 41 30 10|32 14", 1: "11 20 26|16 36", 2: "01 10 30 41 42 06 46", 3: "01 10 30 41 42 33 44 45 36 16 05|13 33", 4: "36 30 04 44", 5: "40 00 02 32 43 45 36 06", 6: "40 20 03 05 16 36 45 44 33 03", 7: "00 40 16", 8: "13 02 01 10 30 41 42 33 13 04 05 16 36 45 44 33", 9: "06 26 43 41 30 10 01 02 13 43",
  "-": "13 33", "+": "13 33|22 24", ".": "26 26", ",": "26 17", ":": "22 22|25 25", "/": "06 40", "=": "12 32|14 34", "(": "30 21 25 36", ")": "10 21 25 16", "#": "10 16|30 36|02 42|04 44", "%": "06 40|01 01|45 45", "!": "20 24|26 26", "?": "01 10 30 41 42 24|26 26", "&": "46 12 11 20 31 04 05 16 26 44", "'": "20 21", "\"": "10 11|30 31", "_": "06 46", " ": "",
};
const SIGNS = { "\u00d7": "X", "\u00d8": "O", "\u2013": "-", "\u2019": "'" };
export const letterOf = (c) => { const up = SIGNS[c] ?? c.toUpperCase(); return Object.hasOwn(S, up) ? S[up] : null; };

/**
 * The words as outlines: [[outer, hole, ...], ...] in millimetres, `tall` high, the middle of the words at x = y = 0.
 */
export function lettering(M, { text, tall, bold = 1 }) {
  const thick = 0.85 * bold, step = tall / (6 + thick), wide = 4 + thick + 0.9, { CrossSection } = M;
  const dot = ([x, y]) => { const r = thick / 2, k = r * Math.tan(Math.PI / 8); return [[r, k], [k, r], [-k, r], [-r, k], [-r, -k], [-k, -r], [k, -r], [r, -k]].map(([a, b]) => [(x + a) * step, (y + b) * step]); };
  const strokes = [];
  [...text].forEach((c, n) => {
    for (const line of letterOf(c).split("|").filter(Boolean)) {
      const at = line.split(" ").map((q) => { const [, x, y] = /^(\d)(.+)$/.exec(q); return [n * wide + Number(x), 3 - Number(y)]; });
      at.slice(1).forEach((to, i) => { const both = new CrossSection([...dot(at[i])], "Positive"), other = new CrossSection([...dot(to)], "Positive"); strokes.push(CrossSection.hull([both, other])); both.delete(); other.delete(); });
    }
  });
  if (!strokes.length) return [];
  const all = CrossSection.union(strokes), { min, max } = all.bounds(), even = all.translate([-(min[0] + max[0]) / 2, 0]).simplify(1e-4 * tall), parts = even.decompose();
  const out = parts.map((part) => part.toPolygons().map((ring) => ring.map(([x, y]) => [x, y])).sort((a, b) => Math.abs(areaOf(b)) - Math.abs(areaOf(a))));
  [...strokes, all, even, ...parts].forEach((s) => s.delete());
  return out;
}
const areaOf = (ring) => ring.reduce((s, [x, y], i) => { const [u, v] = ring[(i + 1) % ring.length]; return s + (x * v - y * u) / 2; }, 0);
