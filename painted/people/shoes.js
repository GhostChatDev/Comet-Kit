// Shoes and boots of a painted person: the foot stands on its sole, the shaft goes up along the shin and is cut to the leg.
import { shape, fold, ink, trace } from "./brush.js";
import { draw } from "./strokes.js";
import { footAt, footSize } from "./bones.js";

export const shade = (c, far) => { if (far) { c.fillStyle = "rgba(40,18,84,.26)"; c.fillRect(-500, -500, 2500, 2500); } };

export function shoe(ctx, b, side, far) {
  const { r, J, J0, pal: { C, P } } = b, k = J.leg, f = footSize(r, J), kind = r.shoes.style, slim = kind === "wraps" ? .86 : 1, boots = kind === "boots";
  // foot(J): x beside the ankle, `up` above the sole. shaft(J): x beside the shin (plus = toward the toes), h up along it from the ankle.
  const foot = (J) => { const at = footAt(J[side], f); return (x, up, c) => { const p = at(x * slim, up); return c ? [...p, c] : p; }; };
  const shaft = (J) => { const a = footAt(J[side], f)(0, 60), n = J[side].knee, l = Math.hypot(n[0] - a[0], n[1] - a[1]) || 1, d = [(n[0] - a[0]) / l, (n[1] - a[1]) / l]; return (x, h, c) => { const p = [a[0] + d[0] * h - d[1] * x * k, a[1] + d[1] * h + d[0] * x * k]; return c ? [...p, c] : p; }; };
  const a0 = footAt(J0[side], f)(0, 60), shin = Math.hypot(J0[side].knee[0] - a0[0], J0[side].knee[1] - a0[1]), top = boots ? shin * .74 : 8 * f, p = foot(J), q = shaft(J);
  const upper = (J) => { const p = foot(J), q = shaft(J); return shape([
    ...(boots ? [q(-38, top, "c"), q(38, top, "c"), q(38, top * .62), q(33, top * .26)] : [q(-32, top, "c"), q(33, top, "c")]),
    p(58, 50), p(80, 42), p(101, 29), p(105, 9, "c"), p(62, 7, "c"), p(-46, 9, "c"), p(-49, 30), ...(boots ? [q(-32, top * .12), q(-39, top * .6)] : [p(-42, 50), q(-33, top * .3)])]); };
  // where the ankle folds, cloth and leather meet: the dark of the crease lies behind both
  ctx.fillStyle = C.shoes[1]; trace(ctx, [q(30, 12), p(60, 47), p(40, 20), q(-10, 0)]); ctx.fill();
  draw(ctx, b, upper, P("shoes", { dir: 1.4, len: 30, wid: 6, sh: [15, -9], ink: 4.8, more: (c) => {
    fold(c, [p(70, 46), p(78, 30), p(74, 10)], 4.4, C.shoes[1], .8);                                    // the toe cap
    fold(c, [p(-20, 12), p(-16, 28), p(-34, 42)], 4, C.shoes[1], .7);                                   // the heel cap
    ink(c, [p(84, 36), p(94, 30), p(99, 20)], 6, C.shoes[2], { a: .75 });
    if (boots) { fold(c, [q(-26, top * .2), q(4, top * .1), q(32, top * .22)], 5, C.shoes[1], .8); fold(c, [q(-30, top * .36), q(0, top * .27), q(30, top * .38)], 4, C.shoes[1], .55); ink(c, [q(20, top * .42), q(25, top * .6), q(24, top * .78)], 8, C.shoes[2], { a: .5 }); }
    else for (const x of [34, 46]) ink(c, [p(x - 10, 60 - (x - 34) * .4), p(x + 2, 52 - (x - 34) * .4), p(x + 8, 42 - (x - 34) * .3)], 4, C.shoes[2], { a: .8 });
    shade(c, far);
  } }));
  // the sole with its heel; it bends at the ball of the foot, where the corners are
  draw(ctx, b, (J) => { const p = foot(J); return shape([p(-51, 13, "c"), p(62, 12, "c"), p(108, 14, "c"), p(105, 7), p(90, 0, "c"), p(62, 0, "c"), p(-50, 0, "c")]); }, P("shoes", { base: C.shoes[1], light: C.shoes[0], dir: 0, len: 22, wid: 3, sh: 0, lt: 0, rim: 0, ink: 3.4, more: (c) => { ink(c, [p(-12, 14), p(-12, 6), p(-13, -2)], 5, "#160d2a", { taper: .1 }); shade(c, far); } }));
  // the turned-down edge of a boot
  if (boots) draw(ctx, b, (J) => { const q = shaft(J); return shape([q(-41, top + 5), q(0, top + 9), q(41, top + 5), q(42, top - 17), q(0, top - 23), q(-42, top - 17)]); }, P("shoes", { base: C.shoes[2], dark: C.shoes[0], dir: .1, len: 18, sh: [12, -7], ink: 4, more: (c) => shade(c, far) }));
}
