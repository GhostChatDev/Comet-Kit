// From a dressed figure to one net with a flat picture: he stands as his form says, every piece gets its place for the brush.
import { bonesOf } from "../site/facet/hero.js";
import { stand } from "../site/smooth/sculpt/person-moves.js";
import { quat } from "../site/facet/medieval-kit.js";
import { planes } from "../site/facet/glow.js";
import { dot, sub, unit } from "../site/facet/kit.js";

const { max, min, ceil, atan2, PI, hypot, sqrt } = Math;
const spin = ([x, y, z, w], v) => { const t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };

/** The pieces as he stands: arms `arms` degrees off his sides, fingers a little bent. Only for looking: the file keeps the rest pose. */
export function posed({ pieces, body: { frame } }, { arms = 16, turn = 0, curl = [4, 48] } = {}) {
  const bones = bonesOf(frame), J = frame.joints, rest = (atan2(J.wrist[0] - J.shoulder[0], J.shoulder[1] - J.wrist[1]) * 180) / PI, pose = {};
  for (const [side, s] of [["l", 1], ["r", -1]]) {
    pose[`upperarm_${side}`] = quat(0, 0, -s * (rest - arms)); pose[`forearm_${side}`] = quat(-9, 0, 0);
    // The hand turns about the arm's own line: 0 the thumb to the front, 90 the back of the hand.
    const d = unit(sub(J.wrist, J.elbow)), h = (s * turn * PI) / 360; pose[`hand_${side}`] = [d[0] * s * Math.sin(h), d[1] * Math.sin(h), d[2] * Math.sin(h), Math.cos(h)];
    for (const f of ["index", "middle", "ring", "little"]) { pose[`${f}_${side}`] = quat(0, 0, -s * curl[0]); pose[`${f}2_${side}`] = quat(0, 0, -s * curl[1]); }
  }
  const world = stand(bones, pose), at = new Map(bones.map((b) => [b.name, b.at]));
  return pieces.map((p) => ({ ...p, points: p.points.map((q, i) => { const out = [0, 0, 0], own = p.bones[i], all = own.reduce((s, [, v]) => s + v, 0); for (const [b, v] of own) { const w = world.get(b), r = spin(w.q, sub(q, at.get(b))); for (let k = 0; k < 3; k += 1) out[k] += ((r[k] + w.at[k]) * v) / all; } return out; }) }));
}

/** The skull gets one chart that goes round the head: s round it (0.5 the middle of the face), t from above the crown (0) to below the chin (1). */
export const HEAD = { top: 1.16, low: -0.14 };
export function headChart(piece, { at, high }, wide = 1) {
  const points = [], bones = [], uv = [], faces = piece.faces.map((f) => {
    const own = f.v.map((i) => { const [x, y, z] = sub(piece.points[i], at).map((v) => v / high); return [atan2(x / wide, z + 0.02), y, hypot(x, z)]; }), mean = own.reduce((s, q) => s + (q[2] > 0.03 ? q[0] : 0), 0), back = own.some((q) => q[0] > 2) && own.some((q) => q[0] < -2);
    return { ...f, chart: "head/out", v: f.v.map((i, k) => { let a = own[k][2] < 0.03 ? mean / f.v.length : own[k][0]; if (back && a < 0) a += 2 * PI; points.push(piece.points[i]); bones.push(piece.bones[i]); uv.push([min(1, 0.5 + a / (2 * PI)), (HEAD.top - own[k][1]) / (HEAD.top - HEAD.low)]); return points.length - 1; }) };
  });
  return { ...piece, name: "head", points, bones, uv, faces, charts: { "head/out": { w: 2 * PI * 0.34 * high, h: (HEAD.top - HEAD.low) * high, colour: "head", cols: 14, rows: [0, 1], face: true, dense: 2.1 } } };
}

const STILL = /^(iris|pupil|lash|light|brow|eyeWhite)$/; // eyes and brows keep one tone, however the light falls
const PLAIN = 0.05; // metres of a small chart that holds one colour in four tones
/** { triangles: [{ p, n, uv, part, bones }], charts: { id: { x, y, W, H, ... } }, size }. size: dots of the picture's side. */
export function layOut(figure, { size = 1536, pose = figure.pose } = {}) {
  const skull = figure.body.head[0], from = pose ? posed(figure, pose) : figure.pieces, pieces = from.map((p, i) => (figure.pieces[i] === skull ? headed(p, figure, i) : p)), charts = {};
  for (const p of pieces) for (const [id, c] of Object.entries(p.charts || {})) charts[id] ||= { ...c };
  const list = planes(pieces);
  for (const t of list) if (!t.chart) charts[`plain/${t.colour}`] ||= { w: PLAIN, h: PLAIN, colour: t.colour, plain: true };
  // Rows of charts, the highest first; the scale is the largest that fits.
  const all = Object.values(charts).sort((a, b) => b.h * (b.dense || 1) - a.h * (a.dense || 1)), gap = 3, fits = (k) => { let x = 0, y = 0, row = 0; for (const c of all) { const d = k * (c.inner ? 0.3 : c.dense || 1); c.W = max(8, ceil(c.w * d)); c.H = max(8, ceil(c.h * d)); if (x + c.W + gap * 2 > size) { x = 0; y += row; row = 0; } c.x = x + gap; c.y = y + gap; x += c.W + gap * 2; row = max(row, c.H + gap * 2); if (c.W + gap * 2 > size) return false; } return y + row <= size; };
  let low = 50, high = 3000; while (high - low > 2) { const k = (low + high) / 2; if (fits(k)) low = k; else high = k; } fits(low);
  const light = unit([-0.3, 0.75, 0.6]), triangles = list.map((t) => {
    const c = charts[t.chart || `plain/${t.colour}`];
    let uv = t.uv;
    if (!uv) { const q = dot(t.n, light), tile = STILL.test(t.colour) ? 1 : q > 0.55 ? 0 : q > 0.1 ? 1 : q > -0.35 ? 2 : 3, x = (tile % 2) * 0.5, y = (tile >> 1) * 0.5; uv = [[x + 0.1, y + 0.1], [x + 0.4, y + 0.1], [x + 0.25, y + 0.4]]; }
    return { p: t.p, n: t.n, bones: t.bones, still: STILL.test(t.colour), plain: t.uv ? null : c, part: partOf(pieces[t.piece], t), uv: uv.map(([s, v]) => [(c.x + 0.5 + s * (c.W - 1)) / size, (c.y + 0.5 + v * (c.H - 1)) / size]) };
  });
  return { triangles, charts, size, dotsPerMetre: low };
}
const headed = (p, figure) => headChart(p, figure.body.frame.head, figure.body.headWide);

/** The part a triangle belongs to, as the comparison names it. */
const PARTS = { seat: "trousers", bodice: "coat", skirt: "coat skirt", sleeve: "sleeves", cap: "caps", lapel: "collar", collar: "collar", frontcloth: "front cloth", tail1: "tails", tail2: "tails", pack: "backpack", strap: "straps", shaft: "boots", shoe: "boots", legwraps: "leg wraps", armwraps: "arm wraps", moustache: "beard" };
export const partOf = (piece, t) => (piece.name ? PARTS[piece.name] || piece.name : /^buckle/.test(t.colour) ? "buckle" : t.colour === "hair" ? "hair" : /^(strap|pack)/.test(t.colour) ? "backpack" : t.colour === "beltLight" ? "tails" : t.colour === "gloves" ? "gloves" : t.bones.some((own) => own.some(([b]) => /^(head|neck)$/.test(b))) ? "head" : t.bones.some((own) => own.some(([b]) => /hand|index|middle|ring|little|thumb/.test(b))) ? "hands" : "body");
export { sqrt };
