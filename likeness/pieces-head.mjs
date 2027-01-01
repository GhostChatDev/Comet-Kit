// Hair and beard for figures after a picture, in shares of the head's height (0 the chin, 1 the crown), fitted to the wearer's own face.
import { placer } from "../site/facet/hero-head.js";
import { disc } from "../site/facet/wear.js";
import { unit, sub } from "../site/facet/kit.js";
import { cloth, drape } from "./fit.mjs";

const { hypot, max, min } = Math;
// Half rows from the middle of the front to beside the ear: [x, y, z]. `long` pulls the lower rows down to the tip.
const FULL = [
  [[0, 0.118, 0.4], [0.095, 0.125, 0.385], [0.175, 0.2, 0.33], [0.245, 0.25, 0.22], [0.285, 0.29, 0.1], [0.295, 0.34, 0.03]],
  [[0, -0.01, 0.46], [0.1, 0.0, 0.42], [0.19, 0.04, 0.33], [0.265, 0.07, 0.2], [0.29, 0.1, 0.09], [0.295, 0.2, 0.0]],
  [[0, -0.34, 0.46], [0.075, -0.33, 0.43], [0.14, -0.28, 0.35], [0.175, -0.2, 0.22], [0.18, -0.1, 0.1], [0.22, 0.08, 0.0]],
  [[0, -1, 0.42], [0.012, -0.99, 0.41], [0.02, -0.97, 0.39], [0.022, -0.93, 0.37], [0.03, -0.55, 0.16], [0.13, -0.04, 0.02]],
];
/** Towards the chest the beard goes a little with the chest. */
const own = (H) => (p) => { const k = min(0.45, max(0, (H.at[1] - 0.02 - p[1]) * 4)); return k > 0.02 ? [["head", 1 - k], ["chest", k]] : [["head", 1]]; };

export function beard(c, b, under) {
  const H = b.frame.head, to = placer(H), tip = (b.at(c.to * 1.8) - H.at[1]) / H.high, w = b.headWide, middle = to([0, 0.16, -0.02]), list = [];
  const drop = (y) => (y < -0.05 ? y * -tip * (y < -0.9 ? 1 : 1.05) : y), half = FULL.map((row) => row.map(([x, y, z]) => [x * w, drop(y), z])), rows = half.map((row) => [...row.slice(1).reverse().map(([x, y, z]) => [-x, y, z]), ...row]);
  const rays = rows.map((row) => row.map((q) => { const p = to(q), v = sub(p, middle); return { o: middle, d: unit(v), least: hypot(...v), gap: 0.001 }; }));
  const net = drape(rays, under, ["head"], { thick: 0.009, most: 0.3 });
  list.push({ piece: cloth("beard", net, own(H), { deco: { hair: "down" } }), rows: rays, net, regions: ["head"], region: "head", most: 0.3 });
  under.add("head", [list[0].piece]);
  if (c.moustache) {
    // Two thick wings from under the nose down beside the mouth.
    const wing = [[[-0.004, 0.262], [-0.004, 0.19]], [[0.075, 0.283], [0.08, 0.165]], [[0.15, 0.245], [0.145, 0.095]], [[0.215, 0.15], [0.19, 0.03]], [[0.25, 0.045], [0.235, 0.0]]].map(([a, d]) => [0, 0.5, 1].map((t) => a.map((v, i) => v + (d[i] - v) * t)));
    const o = to([0, 0.16, 0.1]), line = wing.map((row) => row.map(([x, y]) => { const v = sub(to([x * w, y, 0.4]), o); return { o, d: unit(v), least: 0, gap: 0.001 }; })), lies = drape(line, under, ["head"], { thick: 0.009, most: 0.3 });
    list.push({ piece: cloth("moustache", lies, () => [["head", 1]], { deco: { hair: "along" } }), rows: line, net: lies, regions: ["head"], region: "head", both: true, most: 0.3 });
  }
  return list;
}

/** A bare head with one knot of hair high at the back, its tie below it. */
export function topknot(c, b) {
  const H = b.frame.head, s = H.high, to = placer(H), out = [0, 0.78, -0.62], at = to([0, 0.9, -0.4]);
  const knot = disc(at, out, [[0.05 * s, -0.06 * s], [0.085 * s, 0.03 * s], [0.155 * s, 0.1 * s], [0.155 * s, 0.2 * s], [0.07 * s, 0.29 * s]], "hair", "head", { n: 7, up: [0, 0, 1] }), tie = disc(at, out, [[0.088 * s, 0.0], [0.1 * s, 0.02 * s], [0.088 * s, 0.05 * s]], "strapDark", "head", { n: 7, up: [0, 0, 1] });
  return [{ piece: { ...knot, uv: null }, region: "head" }, { piece: { ...tie, uv: null }, region: "head" }];
}
