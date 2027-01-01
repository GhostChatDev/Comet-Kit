// The clothes of a painted person. Every one is cut from the edge of the body (bones.js), so it fits any build.
import { shape, ribbon, paint, fold, ink, lerp } from "./brush.js";
import { draw } from "./strokes.js";
import { spine, edge, edgeAt, GROUND } from "./bones.js";

// A strip of cloth round the trunk between two heights, `g0`, `g1` outside of it.
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));
const strip = (J, t0, t1, g0 = 0, g1 = g0, n = 4) => {
  const at = steps(t0, t1, n), c = (p, i) => (i === 0 || i === n ? [...p, "c"] : p), g = (t) => lerp(g0, g1, (t - t0) / (t1 - t0));
  const left = at.map((t, i) => c(edge(J, t, -1, g(t)), i)), right = at.map((t, i) => c(edge(J, t, 1, g(t)), i)).reverse();
  const m0 = spine(J, t0), m1 = spine(J, t1); return [...left, [m1[0], m1[1] + 10], ...right, [m0[0], m0[1] + 10]];
};

export function body(ctx, b) {
  const { r, J, pal } = b;
  const { C, P } = pal, [x, y] = J.neck, n = 40 * lerp(1, .74, J.young) * lerp(1, J.arm, .5), lift = J.chin[1] - 40;
  draw(ctx, b, ({ neck: [x, y], chin: [, q], old }) => shape([[x - n + 4 + 14 * old, q - 40, "c"], [x + n + 4 + 14 * old, q - 40, "c"], [x + n + 8, y + 40, "c"], [x - n - 6, y + 40, "c"]]), P("skin", { sh: [20, 8], lt: 0, rim: 0, ink: 3, more: (c) => { c.fillStyle = "rgba(110,40,110,.5)"; c.fillRect(x - 120, lift - 10, 260, 62); } }));
  const s = steps(.12, 1.1, 6), wrap = r.top.with.includes("wrap"), low = wrap ? 70 : 34, k = lerp(1, .7, J.young);
  draw(ctx, b, (J) => { const [x, y] = J.neck; return shape([[x - n - 2, y + 4, "c"], ...s.map((t) => edge(J, t, -1)), [...edge(J, 1.14, -1), "c"], [...edge(J, 1.14, 1), "c"], ...[...s].reverse().map((t) => edge(J, t, 1)), [x + n + 2, y + 4, "c"], [x + 4, y + low * k, "c"]]); }, P("top", { dir: 1.5, len: 40, wid: 7, sh: [26, -8], ink: 4.6, more: (c) => {
    const e = (t, a) => { const m = spine(J, t); return [m[0] + a * edgeAt(J, t), m[1]]; };
    if (wrap) return;
    fold(c, [[x + 4, y + low * k], e(.3, .04), e(.6, .02)], 4, C.top[1], .8); for (const t of [.3, .46]) { c.fillStyle = C.top[1]; c.beginPath(); c.arc(e(t, .05)[0], e(t, 0)[1], 4.6 * k, 0, 7); c.fill(); }
    fold(c, [e(.14, -.7), e(.4, -.6), e(.66, -.72)], 7, C.top[1], .55); fold(c, [e(.14, .7), e(.4, .62), e(.7, .7)], 6, C.top[1], .5);
  } }));
  if (!wrap) for (const d of [-1, 1]) draw(ctx, b, ({ neck: [x, y] }) => shape([[x + 4, y + low * k, "c"], [x + d * (n - 6), y - 14, "c"], [x + d * (n + 16), y + 6], [x + d * (n - 2) * .72, y + (low + 16) * k, "c"]]), P("top", { sh: [6, -6], ink: 3.8 }));
}

export function clothes(ctx, b) {
  const { r, J, pal } = b;
  const { C, P } = pal, k = lerp(1, .72, J.young), e = (t, a) => { const m = spine(J, t); return [m[0] + a * edgeAt(J, t), m[1]]; };
  if (r.top.with.includes("wrap")) {
    // two fronts over each other, their edges in the colour of the belt, and a short skirt below
    draw(ctx, b, (J) => shape(strip(J, .9, 1.42, 4, 20)), P("top", { dir: 1.5, sh: [22, -10], ink: 4.6, more: (c) => { for (const a of [-.5, .1, .55]) fold(c, [e(.98, a), e(1.2, a * 1.1), e(1.4, a * 1.25)], 7, C.top[1], .75); ink(c, [e(.8, .3), e(1.1, .1), e(1.42, -.14)], 7, C.belt[0]); } }));
    for (const [dx, q, m] of [[40, -.62, 1], [-38, .5, -1]]) draw(ctx, b, (J) => { const a = [J.neck[0] + dx, J.neck[1] + 6], s = spine(J, .84), z = [s[0] + q * edgeAt(J, .84), s[1]]; return ribbon([a, [(a[0] + z[0]) / 2 + m * 8, (a[1] + z[1]) / 2], z], () => 11); }, P("belt", { dir: 1.2, sh: [4, -5], ink: 3.6 }));
  }
  if (r.legs.style === "skirt") {
    const at = (J) => { const c = J.cloth || { x: 0, spread: 0 }; return { m: spine(J, .86), w: edgeAt(J, .86) + 4, h: J.w[3] * 1.42 + c.spread * .55, y: GROUND - 34, x: J.hip[0] + c.x }; }, { m, w, h, y, x } = at(J);
    draw(ctx, b, (J) => { const { m, w, h, y, x } = at(J); return shape([[m[0] - w, m[1], "c"], [x - h * .92, lerp(m[1], y, .4)], [x - h * 1.08, y - 20], [x - h * 1.1, y + 4, "c"], [x - h * .5, y + 16], [x, y + 8], [x + h * .55, y + 17], [x + h * 1.1, y, "c"], [x + h * 1.02, y - 40], [x + h * .86, lerp(m[1], y, .4)], [m[0] + w * .95, m[1], "c"], [m[0], m[1] + 12]]); }, P("legs", { dir: 1.55, len: 46, wid: 7, sh: [30, -14], ink: 5, more: (c) => {
      for (const a of [-.72, -.4, -.1, .24, .56, .84]) fold(c, [[m[0] + w * a * .8, m[1] + 24], [x + h * a * .9, lerp(m[1], y, .55)], [x + h * a * 1.06, y + 4]], 8, C.legs[1], .7);
      ink(c, [[x - h * 1.14, y - 16], [x - h * .5, y - 4], [x, y - 12], [x + h * .55, y - 3], [x + h * 1.14, y - 20]], 6, C.legs[2], { taper: .1 });
    } }));
  }
  if (r.belt.on) {
    const sash = r.belt.style === "sash", t = sash ? .74 : .9, d = sash ? .2 : .13;
    draw(ctx, b, (J) => shape(strip(J, t, t + d, 5, 5, 2)), P("belt", { dir: .05, len: 36, sh: [14, -10], ink: 4.4, more: (c) => { if (sash) for (const q of [.3, .7]) fold(c, [e(t + d * q, -1.1), [e(t + d * q, 0)[0], e(t + d * q, 0)[1] + 9], e(t + d * q, 1.1)], 4, C.belt[1], .8); } }));
    const knot = (J) => { const m = spine(J, t + d / 2); return [m[0] + (sash ? .3 : .02) * edgeAt(J, t + d / 2), m[1]]; }, [x, y] = knot(J);
    if (sash) { for (const [a, z] of [[14, 118], [-10, 92]]) draw(ctx, b, (J) => { const [x, y] = knot(J), c = (J.cloth?.x || 0) * 1.6; return ribbon([[x, y + 8], [x + a + c * .5, y + z * .55], [x + a * .4 + c, y + z]], (q) => 8 + 8 * q); }, P("belt", { dir: 1.5, sh: [5, -5], ink: 3.8 })); draw(ctx, b, (J) => { const [x, y] = knot(J); return shape([[x - 20, y - 4], [x, y - 16], [x + 20, y - 2], [x + 14, y + 18], [x - 14, y + 18]]); }, P("belt", { sh: [7, -7], ink: 4 })); }
    else if (!r.apron.on) draw(ctx, b, (J) => { const [x, y] = knot(J); return shape([[x - 22 * k, y - 18 * k, "c"], [x + 22 * k, y - 18 * k, "c"], [x + 22 * k, y + 24 * k, "c"], [x - 22 * k, y + 24 * k, "c"]]); }, P("gold", { sh: [6, -6], ink: 3.4, more: (c) => { c.fillStyle = C.belt[1]; c.fillRect(x - 11 * k, y - 7 * k, 22 * k, 20 * k); } }));
  }
  if (r.apron.on) apron(ctx, b);
}

function apron(ctx, b) {
  const { r, J, pal } = b, { C, P } = pal, low = lerp(b.J0.hip[1], GROUND, .42) - b.J0.hip[1];
  const at = (J) => ({ e: (t, a) => { const m = spine(J, t); return [m[0] + a * edgeAt(J, t), m[1]]; }, x: J.neck[0], y: J.neck[1], low: J.hip[1] + low, w: edgeAt(J, 1), hx: J.hip[0] + 8, cx: J.hip[0] + 8 + (J.cloth?.x || 0) * 1.4 }), { e, hx, cx, w } = at(J), foot = J.hip[1] + low;
  for (const d of [-1, 1]) draw(ctx, b, (J) => { const { e, x, y } = at(J); return ribbon([[x + d * 34, y + 4], [x + 6 + d * 46, lerp(y, e(.3, 0)[1], .5)], e(.32, d * .5 + .06)], () => 8); }, P("apron", { sh: [4, -4], ink: 3.6 }));
  draw(ctx, b, (J) => { const { e, low, w, cx } = at(J); return shape([[...e(.28, -.5), "c"], [e(.28, .06)[0], e(.28, 0)[1] + 8], [...e(.28, .6), "c"], e(.5, .68), [...e(.7, .9)], e(1, .92), [cx + w * .96, low - 30], [cx + w * .8, low, "c"], [cx, low + 18], [cx - w * .92, low + 2, "c"], [cx - w * 1.02, low - 30], e(1, -.86), e(.7, -.84), e(.5, -.6)]); }, P("apron", { dir: 1.5, len: 44, wid: 7, sh: [30, -12], ink: 5, more: (c) => {
    const [a, z] = [e(.74, -1), e(.74, 1.05)]; ink(c, [a, [(a[0] + z[0]) / 2, a[1] + 14], z], 9, C.apron[1], { taper: .2, a: .85 });
    for (const q of [-.66, -.3, .34, .7]) fold(c, [e(.8, q), [(hx + cx) / 2 + w * q * .9, lerp(J.hip[1], foot, .5)], [cx + w * q, foot]], 7, C.apron[1], .55);
    ink(c, [[cx - w * 1.1, foot - 14], [cx, foot + 3], [cx + w * 1.0, foot - 16]], 4, C.apron[1], { taper: .1, a: .7 });
  } }));
  const pocket = (J) => at(J).e(.98, .06), [px, py] = pocket(J);
  if (r.apron.with.includes("patch")) draw(ctx, b, (J) => { const [px, py] = pocket(J); return shape([[px + 12, py + 12, "c"], [px + 66, py + 6, "c"], [px + 70, py + 54, "c"], [px + 18, py + 60, "c"]]); }, P("belt", { sh: [8, -8], ink: 3.6, more: (c) => ink(c, [[px + 18, py + 22], [px + 42, py + 21], [px + 66, py + 16]], 2.6, C.apron[0]) }));
  else draw(ctx, b, (J) => { const [px, py] = pocket(J); return shape([[px - 50, py + 2, "c"], [px + 46, py + 2, "c"], [px + 42, py + 52], [px, py + 66], [px - 46, py + 52]]); }, P("apron", { sh: [14, -10], ink: 3.8, more: (c) => ink(c, [[px - 50, py + 13], [px, py + 15], [px + 46, py + 13]], 3.4, C.apron[1]) }));
}

// a strip in the wind: a wave runs along it, larger toward its end. Standing without a clip it is still.
export const flutter = (J, p, size = 1) => (J.wind === undefined ? p : p.map(([x, y], i) => [x, y + size * (J.gust || 1) * 9 * i * Math.sin(2 * Math.PI * J.wind - i * 1.3)]));
// what the wind takes: the long tails of a scarf, behind everything
export function tails(ctx, b) {
  const { r, J, pal } = b; if (r.scarf.style !== "tails") return;
  const long = ({ neck: [x, y], gust = 1 }, low = (gust - 1) * 36) => [[[x - 20, y + 10], [x - 130, y - 6], [x - 210, y + 50], [x - 300, y + 24], [x - 372, y + 62]], [[x - 20, y + 22], [x - 110, y + 50 + low], [x - 178, y + 128 + low], [x - 258, y + 124 + low], [x - 320, y + 170 + low]]];
  [25, 21].forEach((w, i) => { const p = flutter(J, long(J)[i]);
    draw(ctx, b, (J) => ribbon(flutter(J, long(J)[i]), (t) => w * (.55 + .5 * Math.sin(Math.min(1, t * 1.6) * 1.57)) * (1 + .16 * Math.sin(t * 11 + w)) * Math.sqrt(Math.min(1, .12 + (1 - t) / .14))), pal.P("scarf", { dir: 2.9, len: 34, wid: 5, sh: [10, -10], ink: 4.4, more: (c) => { for (const k of [-.35, .3]) fold(c, p.map(([a, q]) => [a, q + k * w]), 5, pal.C.scarf[k > 0 ? 1 : 2], .6); } })); });
}

// over the shoulders, so that no joint shows: a scarf round the neck or a shawl
export function shoulders(ctx, b) {
  const { r, J, J0, pal } = b; if (!r.scarf.on) return;
  ctx.translate(J.neck[0] - J0.neck[0], J.neck[1] - J0.neck[1]);          // it goes along with the neck in one piece
  const { C, P } = pal, [x, y] = J0.neck, s = J.w[0], k = lerp(1, .74, J.young);
  if (r.scarf.style === "shawl") {
    paint(ctx, shape([[x - 40, y - 8, "c"], [x - s * 1.0, y + 16], [x - s * 1.5, y + 96], [x - s * 1.36, y + 146, "c"], [x - s * .6, y + 140], [x - 6, y + 206, "c"], [x + s * .62, y + 134], [x + s * 1.34, y + 140, "c"], [x + s * 1.46, y + 92], [x + s * 1.0, y + 14], [x + 46, y - 8, "c"], [x + 4, y + 40]]), P("scarf", { dir: 1.5, len: 34, wid: 6, sh: [20, -18], ink: 5, more: (c) => {
      ink(c, [[x - s * 1.4, y + 126], [x - s * .6, y + 122], [x - 4, y + 184], [x + s * .62, y + 116], [x + s * 1.42, y + 122]], 6, C.scarf[2], { taper: .1 });
      for (const [a, b] of [[-.8, -1.05], [-.45, -.5], [.5, .55], [.85, 1.05]]) fold(c, [[x + s * a * .6, y + 20], [x + s * a, y + 66], [x + s * b, y + 112]], 7, C.scarf[1], .6);
    } }));
    paint(ctx, shape([[x - 14, y + 46], [x + 4, y + 32], [x + 24, y + 46], [x + 20, y + 68], [x + 2, y + 76], [x - 13, y + 66]]), P("gold", { sh: [5, -5], ink: 3.6 }));
    return;
  }
  const p = (a, b, c) => (c ? [x + a * k, y + b * k, c] : [x + a * k, y + b * k]);
  if (r.scarf.style === "neck") paint(ctx, ribbon([p(24, 44), p(44, 96), p(36, 142)], (t) => (15 + 9 * t) * k), P("scarf", { dir: 1.5, sh: [8, -8], ink: 4.2, more: (c) => { for (const q of [112, 126]) ink(c, [p(0, q), p(38, q + 5), p(80, q - 2)], 5 * k, C.scarf[2], { taper: .1 }); } }));
  paint(ctx, shape([p(-74, 14), p(-54, -18), p(0, -8), p(56, -20), p(78, 8), p(70, 42), p(8, 60), p(-62, 46)]), P("scarf", { dir: .1, len: 30, wid: 5, sh: [12, -20], ink: 4.6, more: (c) => { fold(c, [p(-66, 10), p(0, 22), p(70, 4)], 5, C.scarf[1], .8); fold(c, [p(-54, 34), p(6, 42), p(62, 28)], 5, C.scarf[1], .7); } }));
}
