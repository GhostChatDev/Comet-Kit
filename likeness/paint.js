// The brush on the pieces: our ink-and-paint brush (painted/people/brush.js) lays every chart of the figure.
// Always in this order: large calm areas, then the planes' own tones, then folds, last the fine lines.
import { G, LAYER, R, cl, css, cv, fold, ink, mix, paint, seed } from "../painted/people/brush.js";
import { paintFace } from "./paint-face.js";
import { paintPlanes } from "./paint-planes.js";

const hex = (c) => `#${c.map((v) => Math.round(cl(v, 0, 255)).toString(16).padStart(2, "0")).join("")}`;
const numberOf = (text) => { let h = 2166136261; for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h | 0; };
export const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

/** 1. A calm area: one colour with broad soft strokes, no outline and no cast light. */
export function calm(c, form, [base, dark, light], { dir = 1.5, len = 34, wid = 12, much = 0.4 } = {}) {
  paint(c, form, { base: hex(base), dark: hex(mix(base, dark, much)), light: hex(mix(base, light, much)), dir, len, wid, den: 0.9, sh: 0, lt: 0, rim: 0, ink: 0 });
}
/** 2. The planes: each strip of the piece has its own tone, and bands across it, as cloth of flat planes shows them. */
function tones(c, { W, H, cols, rows, checks }, [, dark, light]) {
  const down = checks ? Math.max(3, Math.round(H / (W / cols) / 1.1)) : rows.length - 1, edge = (i) => (checks ? i / down : rows[i]), strip = Array.from({ length: cols }, () => R() * 2 - 1), band = Array.from({ length: down }, () => R() * 2 - 1);
  for (let x = 0; x < cols; x += 1) for (let y = 0; y < down; y += 1) {
    const v = strip[x] * 0.62 + band[y] * (checks ? 0.4 : 0.2) + G() * 0.12, a = Math.min(0.6, Math.abs(v) * (checks ? 0.66 : 0.45)), j = () => G() * 0.8;
    c.fillStyle = css(v > 0 ? light : mix(dark, light, 0.12), a);
    const [l, r, t, b] = [(x / cols) * W, ((x + 1) / cols) * W, edge(y) * H, edge(y + 1) * H]; c.beginPath(); c.moveTo(l + j(), t + j()); c.lineTo(r + j(), t + j()); c.lineTo(r + j(), b + j()); c.lineTo(l + j(), b + j()); c.fill();
  }
}
const shadow = (c, W, y0, y1, colour, a) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, css(colour, a)); g.addColorStop(1, css(colour, 0)); c.fillStyle = g; c.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0)); };
/** 3. Folds: long strokes that are thin at both ends, drawn from where the cloth is held. */
const FOLDS = {
  fall(c, { W, H, cols }, deep) { shadow(c, W, 0, H * 0.16, deep, 0.6); for (let i = 1; i < cols; i += 1) if (R() > 0.35) { const x = (i / cols) * W + G() * 3, long = H * (0.35 + R() * 0.55); fold(c, [[x, H * 0.05], [x + G() * 4, long * 0.5], [x + G() * 7, long]], W * 0.006, hex(deep), 0.5); } },
  wrap(c, { W, H }, deep) { shadow(c, W, H, H * 0.82, deep, 0.5); for (const [a, b, d, e] of [[0.1, 0.35, 0.03, 0.8], [0.17, 0.3, 0.1, 0.82], [0.9, 0.35, 0.95, 0.8], [0.84, 0.3, 0.9, 0.8], [0.42, 0.3, 0.45, 0.8], [0.58, 0.3, 0.55, 0.8]]) fold(c, [[a * W, b * H], [(a + d) / 2 * W + G() * 5, (b + e) / 2 * H], [d * W, e * H]], W * 0.008, hex(deep), 0.45); },
  elbow(c, { W, H }, deep) { for (const [a, b, d, e] of [[0.2, 0.34, 0.45, 0.46], [0.7, 0.3, 0.9, 0.45], [0.3, 0.7, 0.55, 0.62], [0.75, 0.74, 0.95, 0.6]]) fold(c, [[a * W, b * H], [(a + d) / 2 * W, (b + e) / 2 * H + 4], [d * W, e * H]], W * 0.012, hex(deep), 0.5); },
  gather(c, { W, H, cols }, deep) { c.fillStyle = css(deep, 0.9); c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); for (let i = cols; i >= 0; i -= 1) c.lineTo((i / cols) * W, H * (i % 2 ? 0.7 : 0.745)); c.fill(); shadow(c, W, H, H * 0.9, deep, 0.75); for (let i = 0; i < cols; i += 1) { const x = ((i + 0.5) / cols) * W + G() * 3; fold(c, [[x, H * 0.93], [x + G() * 5, H * 0.8], [x + G() * 8, H * (0.62 + R() * 0.1)]], W * 0.01, hex(deep), 0.55); } },
};
/** 4. Fine lines: hems with a row of stitches, edges, turns of cloth, strands. */
const LINES = {
  hem(c, { W, H }, deep) { const y = H * 0.945; ink(c, [[0, y], [W / 2, y + 1], [W, y]], 2.2, hex(deep), { a: 0.75, taper: 0.1 }); for (let x = 3; x < W; x += 9) ink(c, [[x, y - 5], [x + 4.5, y - 5]], 1.3, hex(deep), { a: 0.6 }); },
  edge(c, { W, H }, deep) { for (const x of [W * 0.09, W * 0.91]) ink(c, [[x, 0], [x + 0.6, H / 2], [x, H]], 1.8, hex(deep), { a: 0.7, taper: 0.1 }); },
  border(c, { W, H, border }) { c.fillStyle = css(border, 0.95); c.fillRect(W * 0.935, 0, W * 0.065, H); c.fillRect(0, H * 0.95, W, H * 0.05); c.fillRect(0, 0, W * 0.02, H); },
  turns(c, { W, H, turns }, deep, light) { for (let i = 0; i < turns; i += 1) { const step = H / turns, y = (i - 0.3) * step, band = (from, to, colour, a) => { c.fillStyle = css(colour, a); c.beginPath(); c.moveTo(0, y + from * step); c.lineTo(W, y + (from + 1) * step); c.lineTo(W, y + (to + 1) * step); c.lineTo(0, y + to * step); c.fill(); }; /* one long strip that winds down */ band(0.1, 0.5, light, 0.45); band(0.72, 1, deep, 0.42); ink(c, [[0, y + step], [W / 2, y + 1.5 * step], [W, y + 2 * step]], 2.2, hex(deep), { a: 0.9, taper: 0.06 }); } shadow(c, W, 0, H * 0.18, deep, 0.9); },
  wound(c, { W, H, turns }, deep, light) { for (let i = 0; i < turns; i += 1) { const y = (i / turns) * H, h = H / turns; c.fillStyle = css(light, i === turns - 1 ? 0.75 : 0.28); c.fillRect(0, y + h * 0.16, W, h * (i === turns - 1 ? 0.5 : 0.2)); shadow(c, W, y + h, y + h * 0.6, deep, 0.9); ink(c, [[0, y + 1], [W / 2, y + 2], [W, y + 1]], 3, hex(deep), { a: 0.95, taper: 0.05 }); } },
  hair(c, { W, H, cols }, deep, light) { c.fillStyle = css(light, 0.3); c.beginPath(); c.moveTo(W * 0.38, 0); c.lineTo(W * 0.62, 0); c.lineTo(W * 0.56, H); c.lineTo(W * 0.44, H); c.fill(); for (let i = 1; i < cols * 2; i += 1) { const x = (i / (cols * 2)) * W; ink(c, [[x, H * 0.04], [x + (W / 2 - x) * 0.12, H * 0.5], [x + (W / 2 - x) * 0.2, H * 0.97]], i % 2 ? 2.2 : 1.4, hex(i % 3 ? deep : light), { a: 0.5 }); } },
  box(c, { W, H }, deep, light) { ink(c, [[0, H * 0.4], [W / 2, H * 0.405], [W, H * 0.4]], 3, hex(deep), { a: 0.9, taper: 0.05 }); shadow(c, W, H, H * 0.6, deep, 0.55); for (const x of [0.02, 0.27, 0.52, 0.77]) ink(c, [[W * x, 2], [W * x + 1, H / 2], [W * x, H - 2]], 2, hex(light), { a: 0.35 }); },
  cuff(c, { W, H }, deep, light) { c.fillStyle = css(light, 0.35); c.fillRect(0, H * 0.06, W, H * 0.16); ink(c, [[0, H * 0.25], [W / 2, H * 0.26], [W, H * 0.25]], 2.4, hex(deep), { a: 0.8, taper: 0.05 }); },
  sole(c, { W, H }, deep, light) { const s = W / 6; c.fillStyle = css(light, 0.4); c.fillRect(0, 0, s, H); c.fillStyle = css(deep, 0.35); c.fillRect(s * 2, 0, s, H); c.fillRect(s * 4, 0, s, H); c.fillStyle = css(deep, 0.8); c.fillRect(s * 2.75, 0, s * 1.5, H); },
};

/** The whole picture of a figure. layout: layOut() of atlas.mjs, colours: { name: [base, dark, light] }. */
export function paintAll({ charts, size }, colours, { name = "figure", form } = {}) {
  const canvas = cv(size, size), c = canvas.getContext("2d"); LAYER.S = 1; LAYER.touch = null;
  for (const [id, chart] of Object.entries(charts)) {
    const { x, y, W, H } = chart, tone = colours[chart.colour] || [[200, 0, 200], [120, 0, 120], [255, 80, 255]], [base, dark, light] = tone, deep = mix(dark, [20, 10, 14], 0.25);
    seed(numberOf(`${name}/${id}`)); c.save(); c.beginPath(); c.rect(x - 3, y - 3, W + 6, H + 6); c.clip(); c.translate(x, y);
    // The colour runs on beyond the edge, so nothing else shows there from afar.
    calm(c, rect(-3, -3, W + 6, H + 6), tone, { len: chart.plain ? 9 : 34, wid: chart.plain ? 4 : 12 });
    if (chart.plain) [light, base, mix(base, dark, 0.55), dark].forEach((t, i) => { c.fillStyle = css(t, 0.86); c.fillRect((i % 2) * (W / 2), (i >> 1) * (H / 2), W / 2, H / 2); });
    else if (chart.face) paintFace(c, chart, colours, form);
    else if (!chart.inner) {
      if (chart.planes) paintPlanes(c, chart, tone); else tones(c, chart, tone);
      if (chart.folds) FOLDS[chart.folds](c, chart, deep);
      for (const [line, draw] of Object.entries(LINES)) if (chart[line]) draw(c, chart, deep, light);
    }
    c.restore();
  }
  return canvas;
}
