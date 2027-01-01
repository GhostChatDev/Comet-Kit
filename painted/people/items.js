// What a painted person holds. Own units: the fist at 0,0, the shaft runs up (y minus). `down` = how far below the ground is.
import { shape, ribbon, paint, fold, ink } from "./brush.js";
import { GROUND, HIP } from "./bones.js";
import { place, oval } from "./strokes.js";

const shaft = (ctx, P, up, down, w, key = "wood") => paint(ctx, ribbon([[0, down], [2, (down + up) / 2], [0, up]], (t) => w * Math.min(1, .6 + t / .02, .6 + (1 - t) / .02)), P(key, { dir: 1.57, len: 40, sh: [5, -3], lt: [-3, 2], ink: 4.6 }));
// where the hands go (part of the arm's reach: outward, down), which way the elbow bends, the angle of the shaft
export const ITEMS = {
  peel: { far: [.74, .4], bend: 1, angle: 0, draw(ctx, { C, P }, down) {
    shaft(ctx, P, -250, down, 10);
    paint(ctx, shape([[-14, -232, "c"], [14, -232, "c"], [58, -286], [66, -360], [58, -436], [0, -452], [-58, -436], [-66, -360], [-58, -286]]), P("wood", { dir: 1.5, len: 44, sh: [18, -12], ink: 5 }));
    paint(ctx, shape([[-50, -350], [-42, -396], [0, -412], [42, -396], [50, -350], [36, -312], [0, -300], [-36, -312]]), P("bread", { dir: .3, len: 20, sh: [18, -14], ink: 4.4, more: (c) => { for (const x of [-24, 0, 24]) { ink(c, [[x - 12, -330], [x, -356], [x + 10, -384]], 9, C.bread[2]); ink(c, [[x - 15, -330], [x - 4, -356], [x + 6, -384]], 3, C.bread[1], { a: .8 }); } } }));
  } },
  sword: { far: [.68, .52], bend: 1, angle: .5, stance: 1.25, draw(ctx, { C, P }) {
    paint(ctx, shape([[-9, -34, "c"], [10, -34, "c"], [16, -180], [30, -318, "c"], [2, -268], [-8, -160]]), P("metal", { dir: 1.5, len: 40, wid: 4, sh: [8, -3], lt: [-3, 2], ink: 4.2, more: (c) => ink(c, [[2, -40], [6, -170], [20, -290]], 3, C.metal[1], { a: .7 }) }));
    shaft(ctx, P, -34, 66, 9, "belt"); paint(ctx, shape([[-28, -42], [0, -48], [28, -42], [28, -30], [0, -26], [-28, -30]]), P("gold", { sh: [6, -6], ink: 4 })); paint(ctx, shape([[-12, 58], [12, 58], [12, 76], [-12, 76]]), P("gold", { sh: [4, -4], ink: 3.6 }));
  } },
  stick: { far: [.66, .58], bend: -1, angle: 0, draw(ctx, { P }, down) {
    paint(ctx, ribbon([[0, down], [2, down * .5], [0, 0], [-2, -34], [-26, -60], [-56, -46], [-58, -20]], (t) => 9.5 * Math.min(1, .6 + t / .02, .55 + (1 - t) / .04)), P("wood", { dir: 1.57, len: 34, sh: [5, -4], lt: [-3, 3], ink: 4.6 }));
  } },
  hammer: { far: [.62, .34], bend: 1, angle: .14, draw(ctx, { C, P }) {
    shaft(ctx, P, -226, 150, 13);
    paint(ctx, shape([[-104, -286, "c"], [-74, -296, "c"], [78, -296, "c"], [104, -284, "c"], [104, -196, "c"], [78, -186, "c"], [-74, -186, "c"], [-104, -196, "c"]]), P("metal", { dir: .05, len: 40, wid: 7, sh: [26, -20], ink: 5.4, more: (c) => { for (const x of [-76, 78]) { ink(c, [[x, -300], [x + 1, -240], [x, -180]], 6, C.metal[1], { taper: .1 }); ink(c, [[x + 6, -292], [x + 7, -240], [x + 6, -192]], 3.4, C.metal[2], { taper: .1 }); } } }));
    paint(ctx, shape([[-22, -302, "c"], [24, -302, "c"], [22, -178, "c"], [-20, -178, "c"]]), P("belt", { sh: [8, -8], ink: 4.4 }));
  } },
  pinwheel: { far: [.97, -.06], bend: 1, angle: .12, draw(ctx, { C, P }, down, spin) {
    shaft(ctx, P, -158, 62, 6.5); oval(ctx, 0, -158, 62, 62, C.scarf[1]);
    for (let i = 0; i < 4; i++) place(ctx, 0, -158, i * Math.PI / 2 + .3 + spin, 1, 0, 0, (c) => paint(c, shape([[0, 0, "c"], [-8, -46], [6, -84, "c"], [50, -62], [60, -34, "c"], [30, -22]]), P(i % 2 ? "scarf" : "gold", { dir: -.9, len: 24, sh: [8, -8], ink: 4.4, more: (d) => fold(d, [[2, -4], [16, -40], [10, -78]], 7, C[i % 2 ? "scarf" : "gold"][1], .6) })));
    paint(ctx, shape([[-9, -160], [0, -169], [9, -160], [0, -149]]), P("metal", { sh: [3, -3], ink: 3.6 }));
  } },
};
const NEAR = { hip: HIP, sign: [-.32, .6], open: [.72, -.36], basket: [.48, .72] };
export const holdOf = (r) => { const it = ITEMS[r.item.style]; return { far: it?.far || [.36, .8], near: NEAR[r.other.style], stance: it?.stance, bend: { far: it?.bend ?? -1, near: r.other.style === "open" ? -1 : 1 } }; };

export function item(ctx, { r, J, J0, pal }) {
  const it = ITEMS[r.item.style];
  if (it) place(ctx, J.grip[0], J.grip[1], J.angle, 1, 0, 0, (c) => it.draw(c, pal, GROUND - J0.grip[1], J.spin || 0));
  if (r.other.style === "basket") place(ctx, ...(J.basket || [J.near.wrist[0], J.near.wrist[1] + 20]), J.sway || 0, 1, 0, 0, (c) => {
    const { C, P } = pal; paint(c, ribbon([[-62, 104], [-54, 30], [0, 0], [54, 30], [62, 104]], () => 8), P("wood", { sh: [4, -5], ink: 4.2 })); c.fillStyle = C.wood[1]; c.fillRect(-60, 78, 120, 34); for (const x of [-60, 44]) c.fillRect(x, 66, 16, 20);   // the dark inside, behind what lies in it
    for (const [x, y, key] of [[-34, 92, "scarf"], [32, 90, "scarf"], [0, 82, "gold"]]) paint(c, shape([[x - 28, y], [x, y - 24], [x + 28, y], [x + 20, y + 24], [x - 20, y + 24]]), P(key, { sh: [10, -8], ink: 4, dir: .5, more: (d) => { for (const q of [-8, 4]) fold(d, [[x - 24, y + q], [x, y + q - 9], [x + 24, y + q + 4]], 3, C[key][1], .7); } }));
    paint(c, shape([[-76, 98, "c"], [0, 108], [76, 98, "c"], [66, 160], [48, 182, "c"], [0, 188], [-48, 182, "c"], [-66, 160]]), P("wood", { dir: 0, len: 20, sh: [18, -12], ink: 4.8, more: (d) => { for (const y of [124, 144, 164]) fold(d, [[-72, y - 6], [0, y + 6], [72, y - 6]], 4, C.wood[1], .75); for (const x of [-44, -16, 14, 42]) fold(d, [[x, 104], [x * .92, 144], [x * .8, 184]], 3.6, C.wood[1], .55); } }));
  });
}
