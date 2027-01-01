// Legs, arms and hands of a painted person, from the joints of bones.js.
import { shape, paint, fold, ink, lerp, trace } from "./brush.js";
import { limb, finger, place, mid, draw, oval } from "./strokes.js";
import { GROUND as G, footAt, footSize } from "./bones.js";

const shade = (c, far) => { if (far) { c.fillStyle = "rgba(40,18,84,.26)"; c.fillRect(-500, -500, 2500, 2500); } };

export function leg(ctx, b, side, far) {
  const { r, J, pal } = b, { C, P } = pal, k = J.leg, f = footSize(r, J), kind = r.shoes.style, short = r.legs.style === "short", l = J[side], n = l.knee, rest = b.J0[side];
  const foot = (J) => { const at = footAt(J[side], f), slim = kind === "wraps" ? .84 : 1; return (x, up, c) => { const p = at(x * slim, up); return c ? [...p, c] : p; }; }, p = foot(J);
  const thigh = (J) => [J[side].hip, J[side].knee, footAt(J[side], f)(0, 60)], end = thigh(J)[2];
  if (short) draw(ctx, b, (J) => limb(...thigh(J), [40 * k, 38 * k, 33 * k, 32 * k, 25 * k]), P("skin", { dir: 1.5, sh: [12, -6], ink: 4, more: (c) => { fold(c, [[n[0] - 14, n[1] + 16], [n[0], n[1] + 21], [n[0] + 14, n[1] + 15]], 3.4, C.skin[1]); shade(c, far); } }));
  if (r.legs.style !== "skirt") {
    const form = (J) => { const [h, n, end] = thigh(J); return short ? limb(h, mid(h, n, .6), mid(n, end, .02), [48 * k, 50 * k, 50 * k, 50 * k, 48 * k], 1) : limb(h, n, end, [48 * k, 47 * k, 42 * k, 36 * k, 30 * k]); };
    draw(ctx, b, form, P("legs", { dir: 1.5, len: 40, wid: 7, sh: [20, -10], ink: 4.6, more: (c) => {
      fold(c, [[n[0] - 26 * k, n[1] - 40], [n[0] - 18 * k, n[1] + 6], [n[0] - 28 * k, n[1] + 40]], 6, C.legs[1], .7); fold(c, [[n[0] + 34 * k, n[1] - 14], [n[0] + 6, n[1] + 8], [n[0] - 24 * k, n[1] + 4]], 6, C.legs[1], .65); shade(c, far);
    } }));
  }
  const top = kind === "boots" ? Math.min(168, (G - rest.knee[1]) / f - 12) : 66;
  if (kind === "wraps") draw(ctx, b, (J) => { const [, n, end] = thigh(J); return limb(mid(n, end, .1), mid(n, end, .6), mid(n, end, 1.14), [37 * k, 38 * k, 36 * k, 32 * k, 28 * k], 1); }, P("belt", { dir: .3, sh: [12, -6], ink: 4, more: (c) => {
    const t = Math.atan2(end[1] - n[1], end[0] - n[0]) - Math.atan2(thigh(b.J0)[2][1] - rest.knee[1], thigh(b.J0)[2][0] - rest.knee[0]), S = Math.sin(t), K = Math.cos(t);
    for (let i = 0; i < 6; i++) { const q = mid(n, end, .14 + i * .16); fold(c, [[-44 * k, -6], [0, 8], [44 * k, -9]].map(([x, y]) => [q[0] + x * K - y * S, q[1] + x * S + y * K]), 4, C.belt[1], .85); } shade(c, far);
  } }));
  draw(ctx, b, (J) => { const p = foot(J); return shape([p(-42, top, "c"), p(43, top, "c"), p(41, 90 < top ? 90 : top - 4), p(44, 58), p(72, 46), p(100, 28), p(104, 11), p(95, 0, "c"), p(62, 0), p(40, 0), p(-46, 0, "c"), p(-52, 32), p(-43, 70 < top ? 80 : top - 8)]); }, P("shoes", { dir: 1.4, len: 30, wid: 6, sh: [18, -10], ink: 4.8, more: (c) => {
    ink(c, [p(-60, 15), p(20, 11), p(112, 17)], 9 * f, C.shoes[1], { taper: .1 }); fold(c, [p(46, 54), p(36, 34), p(42, 16)], 4, C.shoes[1], .8);
    if (kind === "boots") { fold(c, [p(-30, 80), p(6, 68), p(40, 76)], 5, C.shoes[1], .75); fold(c, [p(-34, 98), p(2, 88), p(38, 98)], 4, C.shoes[1], .55); } else ink(c, [p(8, 58), p(30, 40), p(62, 40)], 5, C.shoes[2], { a: .8 });
    shade(c, far);
  } }));
  if (kind === "boots") draw(ctx, b, (J) => { const p = foot(J); return shape([p(-52, top + 6), p(0, top + 14), p(54, top + 6), p(54, top - 24), p(0, top - 34), p(-52, top - 24)]); }, P("shoes", { dir: .1, sh: [14, -10], ink: 4 }));
}

export function arm(ctx, b, side, far) {
  const { r, J, pal } = b, { C, P } = pal, k = J.arm, { shoulder: s, elbow: e, wrist: w } = J[side], how = r.top.style, muscle = r.build.style === "strong" ? 1.14 : 1, bones = (J) => [J[side].shoulder, J[side].elbow, J[side].wrist];
  if (how !== "long") draw(ctx, b, (J) => limb(...bones(J), [(how === "bare" ? 38 : 32) * k, 32 * k * muscle, 25 * k, 27 * k * muscle, 18 * k]), P("skin", { dir: .9, sh: [14, -10], ink: 4.4, more: (c) => {
    if (muscle > 1) { const m = mid(s, e, .62); fold(c, [[m[0] - 24, m[1] + 4], [m[0] + 2, m[1] + 16], [m[0] + 26, m[1] + 4]], 6, C.skin[1], .6); }
  } }));
  if (how === "bare") return;
  const cut = (J) => { const [, e, w] = bones(J); return how === "rolled" ? mid(e, w, .16) : w; }, end = cut(J), form = how === "rolled" ? [36 * k, 40 * k, 36 * k, 37 * k, 37 * k] : [35 * k, 38 * k, 35 * k, 32 * k, 25 * k];
  draw(ctx, b, (J) => limb(J[side].shoulder, J[side].elbow, cut(J), form), P("top", { dir: far ? .7 : 2, len: 34, wid: 6, sh: [18, -14], ink: 4.6, more: (c) => {
    const m = mid(s, e, .6); fold(c, [mid(s, e, .15), [m[0] - 6, m[1] + 8], [e[0], e[1] + 20 * k]], 7, C.top[1], .6); fold(c, [[e[0] - 30 * k, e[1] - 4], [e[0], e[1] - 10], [e[0] + 30 * k, e[1] - 2]], 6, C.top[1], .6);
  } }));
  const d = Math.atan2(w[1] - e[1], w[0] - e[0]), cuff = how === "rolled" ? "top" : r.top.with.includes("wrap") ? "belt" : "top";
  place(ctx, end[0], end[1], d, k, 0, 0, (c) => paint(c, shape(how === "rolled" ? [[-16, -41], [12, -42], [16, 0], [12, 42], [-16, 41], [-20, 0]] : [[-18, -29, "c"], [9, -26, "c"], [9, 26, "c"], [-18, 29, "c"]]), P(cuff, { sh: [6, -8], ink: 4 })));
}

const palm = (ctx, pal, pts) => paint(ctx, shape(pts), pal.P("skin", { sh: [9, -10], lt: [-4, 4], ink: 3.4 }));
const handSize = (J) => lerp(1.04, .8, J.young) * lerp(1, J.arm, .45);

// The near hand: on the hip, making a sign, open and waving, or round the handle of a basket.
export function freeHand(ctx, { r, J, J0, pal }) {
  const { elbow: e, wrist: w } = J.near, k = handSize(J), d = Math.atan2(w[1] - e[1], w[0] - e[0]), f = (c, p, t) => finger(c, pal, p, t), how = J.free || r.other.style;
  if (how === "loose") return place(ctx, w[0], w[1], d - .12, k, 0, 0, (c) => {      // hanging, the fingers half closed; behind them the dark of the palm
    oval(c, 38, 2, 15, 19, pal.C.skin[1]);
    for (const [y, x] of [[-17, 50], [-6, 56], [6, 55], [17, 48]]) f(c, [[26, y * .9], [x - 8, y], [x, y + 9]], 9);
    palm(c, pal, [[-8, -17, "c"], [14, -25], [36, -22], [42, 0], [36, 22], [14, 24], [-8, 17, "c"]]); f(c, [[8, 10], [26, 14], [38, 22]], 9.5);
  });
  if (how === "hip") return place(ctx, w[0], w[1], .1, k, 350, 678, (c) => {
    f(c, [[366, 662], [384, 642], [402, 630]], 11); palm(c, pal, [[340, 662, "c"], [372, 650], [398, 656], [404, 684], [394, 706], [366, 706], [340, 694, "c"]]);
    for (const [y, l] of [[704, 32], [692, 42], [678, 46], [664, 40]]) f(c, [[382, y], [382 + l * .55, y - 2], [382 + l, y + 4]], 9.5);
  });
  if (how === "open") return place(ctx, w[0], w[1], d, k, 0, 0, (c) => {
    if (J !== J0) { oval(c, 34, 27, 13, 12, pal.C.skin[1]); c.fillStyle = pal.C.skin[1]; trace(c, [[40, -22], [68, -28], [84, -13], [84, 6], [68, 22], [40, 20]]); c.fill(); }   // between the fingers
    f(c, [[16, 16], [30, 36], [44, 44]], 9.5); for (const [y, x, t] of [[-22, 72, -30], [-8, 86, -13], [8, 86, 6], [20, 72, 24]]) f(c, [[40, y * .8], [60, (y + t) / 2], [x, t]], 9);
    palm(c, pal, [[-6, -17, "c"], [22, -27], [48, -26], [58, 0], [50, 25], [22, 24], [-6, 17, "c"]]);
  });
  if (how === "sign") return place(ctx, w[0], w[1], -.12, k, 0, 0, (c) => {
    for (const x of [16, 34]) f(c, [[x, -30], [x + 3, -62], [x + 4, -92]], 9);
    palm(c, pal, [[-8, -14, "c"], [6, -40], [36, -44], [54, -26], [52, 8], [28, 20], [-6, 16, "c"]]); for (const y of [-10, 6]) f(c, [[52, y - 4], [36, y - 8], [22, y]], 9);
    f(c, [[4, -14], [20, -28], [38, -28]], 9.5);
  });
  place(ctx, w[0], w[1], 0, k, 0, -8, (c) => palm(c, pal, [[-20, -16, "c"], [0, -22], [22, -14, "c"], [26, 10], [18, 32], [-14, 34], [-26, 12]]));
}
export const freeGrip = (ctx, { r, J, pal }) => { if ((J.free || r.other.style) === "basket") place(ctx, J.near.wrist[0], J.near.wrist[1], 0, handSize(J), 0, -8, (c) => { for (const x of [-17, -4, 9, 21]) finger(c, pal, [[x, 6], [x + 3, 22], [x, 36]], 8); }); };

// The far hand holds the item: the palm behind the shaft, later the fingers over it. The shaft runs up through (736, 556).
const held = (ctx, { J }, angle, draw) => place(ctx, J.grip[0], J.grip[1], angle, handSize(J), 736, 556, draw);
export const holdPalm = (ctx, b, angle) => held(ctx, b, angle, (c) => palm(c, b.pal, [[698, 540, "c"], [722, 522], [752, 520], [768, 540], [762, 574], [736, 588], [702, 578, "c"]]));
export const holdFingers = (ctx, b, angle) => held(ctx, b, angle, (c) => { for (const [y, l] of [[582, 32], [566, 38], [549, 40], [532, 36]]) finger(c, b.pal, [[764, y - 2], [764 - l * .5, y - 5], [764 - l, y + 2]], 9.5); finger(c, b.pal, [[714, 546], [728, 524], [748, 516]], 10); });
