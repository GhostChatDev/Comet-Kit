// The head and the face of a painted person. Own units: chin at 0,0 and crown at y -250. The mood lives in the brows, the lids and the mouth.
import { shape, paint, fold, ink, outline, lerp, trace, open, mix, css } from "./brush.js";
import { glow, oval } from "./strokes.js";
import { INK } from "./walker-colours.js";

export const onHead = (ctx, J) => { ctx.translate(...J.chin); ctx.rotate(J.nod); ctx.scale(J.head, J.head); };
// brows [lift near, lift far, slant to the nose], how open the eyes are, the mouth
const PAIN = [-7, -5, 13];
const MOODS = { calm: [0, 2, 0, .95, "soft"], glad: [7, 12, -2, 1, "grin"], kind: [6, 8, -5, 0, "soft"], keen: [-5, 4, 9, .84, "smirk"], stern: [-9, -8, 13, .74, "set"], joy: [15, 19, -3, 1.08, "wide"] };

const jaw = ({ r, J }) => ({ slim: 1, normal: 1.06, stout: 1.3, strong: 1.26 }[r.build.style] + .12 * J.young);
export const broad = ({ r, J }) => ({ slim: .97, normal: 1, stout: 1.08, strong: 1.05 }[r.build.style] + .04 * J.young);

export function head(ctx, b) {
  const { r, J, pal } = b, { C, P } = pal; onHead(ctx, J);
  const j = jaw(b), w = broad(b), hidden = r.hat.style === "hood";
  const ear = (x, s) => paint(ctx, shape([[x - s * 16, -116], [x + s * 18, -128], [x + s * 27, -104], [x + s * 18, -72], [x - s * 2, -62]]), P("skin", { sh: [8, -6], ink: 3.6, more: (c) => fold(c, [[x + s * 4, -108], [x + s * 17, -110], [x + s * 12, -84]], 4, C.skin[1], .8) }));
  if (!hidden) { ear(94 * w, 1); ear(-97 * w, -1); }
  const chin = [[-90, -78], [-62, -32], [-24, -5], [8, 0], [38, -10], [74, -46], [91, -84]].map(([x, y]) => [x * lerp(w, j, Math.max(0, 1 + y / 82)), y * (j > 1.2 ? .92 : 1)]);
  paint(ctx, shape([[-92 * w, -200], [-97 * w, -130], ...chin, [92 * w, -124], [97 * w, -150], [90 * w, -206], [54, -240], [0, -251], [-52, -240]]), P("skin", { dir: 1.2, len: 18, wid: 6, den: .7, sh: [24, -9], lt: [-6, 4], ink: 3.4, more: (c) => {
    c.fillStyle = css(mix(C.skin[1], "#7a2f8a", .3), r.hair.style === "none" && !r.hat.on ? 0 : .45); trace(c, shape([[-120, -260, "c"], [120, -260, "c"], [106, -166], [60, -168], [0, -176], [-60, -166], [-84, -132], [-120, -110, "c"]])); c.fill();
    const red = `${mix(C.skin[0], "#f03c50", .55).map(Math.round)}`; glow(c, -60, -52, 30, red, .55); glow(c, 70, -54, 23, red, .55);
  } }));
}

function eye(c, x, y, w, h, side, wide, iris, lashes, lid, blink, pain) {
  if (pain) {                                                       // squeezed shut; again as many lines as the eye has otherwise
    ink(c, [[x - side * -w, y - 15], [x - side * w * .1, y - 5], [x - side * w * .8, y + 1]], 7.4, INK, { taper: .35 }); ink(c, [[x - side * w * .8, y + 1], [x - side * w * .1, y + 6], [x + side * w * .9, y + 15]], 6, INK, { taper: .4 });
    if (wide && lashes) for (const d of [-7, 9]) ink(c, [[x + side * w * 1.1, y + d], [x + side * w * 1.25, y + d * 1.3], [x + side * w * 1.45, y + d * 1.4]], 3.4, INK);
    return;
  }
  if (wide && blink) {                                              // as many lines as the open eye has, so the strokes after it stay the same
    ink(c, [[x - w * 1.05, y + 2], [x - w * .4, y + 11], [x + w * .4, y + 11], [x + w * 1.05, y + 1]], 7, INK, { taper: .4 });
    if (lashes) for (const d of [.5, .95]) ink(c, [[x + side * w * d, y + 8], [x + side * w * (d + .16), y + 14], [x + side * w * (d + .3), y + 16]], 3.8, INK);
    return ink(c, [[x - w * .6, y - 12], [x, y - 15], [x + w * .6, y - 12]], 2.4, lid, { a: .6 });
  }
  if (!wide) {                                                      // shut and smiling
    ink(c, [[x - w * 1.05, y + 6], [x - w * .5, y - 11], [x + w * .4, y - 12], [x + w * 1.05, y + 5]], 7, INK, { taper: .4 });
    return ink(c, [[x - w * .7, y + 17], [x, y + 13], [x + w * .7, y + 17]], 2.6, lid, { a: .8 });
  }
  const up = h * wide, form = shape([[x - w, y + h * .1], [x - w * .62, y - up * .72], [x + w * .1, y - up * .95], [x + w * .78, y - up * .62], [x + w, y + h * .05], [x + w * .6, y + h * .8], [x - w * .1, y + h * .95], [x - w * .68, y + h * .74]]);
  c.save(); trace(c, form); c.clip(); c.fillStyle = "#fffaf0"; c.fillRect(x - w, y - h * 1.2, 2 * w, 2.4 * h);
  const ix = x + w * .16, a = w * .68, b = h * .84, g = c.createLinearGradient(0, y - b, 0, y + b);
  g.addColorStop(0, css(mix(iris, "#150c3a", .62))); g.addColorStop(.5, iris); g.addColorStop(1, css(mix(iris, "#fff3b0", .62)));
  oval(c, ix, y, a + 2.4, b + 2.4, css(mix(iris, "#120a2c", .8))); oval(c, ix, y, a, b, g); oval(c, ix, y - 1, a * .46, b * .54, "#120a22");
  c.fillStyle = "rgba(70,40,120,.34)"; c.fillRect(x - w, y - up, 2 * w, up * .5);
  oval(c, ix + a * .36, y - b * .34, a * .3, b * .25, "#fff"); oval(c, ix - a * .4, y + b * .42, a * .16, b * .13, "#fff"); c.restore();
  ink(c, [[x - w * 1.08, y + h * .02], [x - w * .66, y - up * .74], [x + w * .1, y - up], [x + w * .82, y - up * .66], [x + w * 1.06, y - h * .02]], 7.4, INK, { taper: .42 });
  if (lashes) { const o = x + side * w; for (const [dx, dy] of [[.34, -.55], [.4, -.24]]) ink(c, [[o - side * 3, y - h * .3], [o + side * w * dx * .6, y + h * (dy * .8)], [o + side * w * dx, y + h * (dy - .1)]], 3.8, INK); }
  ink(c, [[x - w * .6, y + h * .86], [x, y + h], [x + w * .62, y + h * .84]], 2.4, lid, { a: .8 });
}

function mouth(c, kind, J, line) {
  const dark = "#4a1732", inside = (m, teeth, tongue) => { c.save(); trace(c, m); c.fillStyle = "#7a2342"; c.fill(); c.clip(); c.fillStyle = "#fffaf0"; c.fillRect(-70, -80, 160, 80 - teeth); oval(c, 12, tongue, 22, 10, "#e8748a"); if (J.young > .5) { c.fillStyle = "#7a2342"; c.fillRect(14, -60, 9, 44); } c.restore(); outline(c, m, 3.6, dark); };
  if (kind === "grin") { inside(shape([[-28, -42, "c"], [12, -35], [54, -47, "c"], [42, -16], [12, -7], [-14, -17]]), 25, -8); ink(c, [[-36, -45], [-28, -41], [12, -34], [54, -46], [61, -53]], 5, dark, { taper: .5 }); }
  else if (kind === "wide") { inside(shape([[-30, -44, "c"], [12, -39], [54, -48, "c"], [46, -14], [14, 0], [-18, -14]]), 30, -5); ink(c, [[-38, -47], [-29, -43], [12, -38], [54, -47], [62, -54]], 5, dark, { taper: .5 }); }
  else if (kind === "ow") { inside(shape([[-12, -36], [12, -43], [36, -38], [40, -20], [14, -8], [-10, -16]]), 34, -10); }
  else if (kind === "set") { ink(c, [[-20, -25], [8, -33], [42, -27]], 5.4, dark, { taper: .5 }); ink(c, [[-6, -16], [10, -19], [26, -17]], 3, line, { a: .9 }); }
  else if (kind === "smirk") { ink(c, [[-16, -32], [12, -29], [38, -37], [47, -46]], 5, dark, { taper: .5 }); ink(c, [[2, -17], [14, -16], [25, -19]], 2.6, line, { a: .8 }); }
  else { ink(c, [[-26, -39], [-16, -33], [11, -27], [37, -36], [47, -44]], 5, dark, { taper: .5 }); ink(c, [[0, -14], [11, -12], [22, -15]], 2.6, line, { a: .7 }); }
}

export function face(ctx, b) {
  const { r, J, pal } = b, { C } = pal, [near, far, slant, wide, lips] = J.pain ? [...PAIN, MOODS[r.mood.style][3], "ow"] : MOODS[r.mood.style], lashes = r.eyes.with.includes("lashes"); onHead(ctx, J);
  const k = lerp(lashes ? 1 : .88, 1.1, J.young) * lerp(1, .86, J.old), code = (c) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join(""), lid = code(mix(C.skin[1], "#6a1f3a", .45));
  const y = -92 + 6 * J.young;
  if (J.old > .3) {                                                 // the years: under the eyes, beside the nose, on the brow
    for (const p of [[[-66, y + 34], [-42, y + 42], [-18, y + 36]], [[30, y + 34], [50, y + 41], [68, y + 34]], [[-22, -58], [-34, -44], [-32, -28]], [[48, -58], [60, -46], [56, -30]], [[-46, -176], [-6, -181], [40, -177]], [[-86, y], [-94, y - 6], [-99, y - 5]], [[-85, y + 8], [-94, y + 9], [-98, y + 14]]]) ink(ctx, p, 3.2, lid, { a: .7 * J.old });
  }
  eye(ctx, -38, y, 29 * k, 32 * k, -1, wide, r.eyes.colour, lashes, lid, J.blink, J.pain); eye(ctx, 47, y - 1, 23.5 * k, 31 * k, 1, wide, r.eyes.colour, lashes, lid, J.blink, J.pain);
  const bc = r.beard.on ? "beard" : "hair", brow = code(mix(C[bc][0], C[bc][1], r.age > 58 ? .5 : .8)), t = r.build.style === "strong" ? 13 : lashes ? 8 : 10.5, w = lerp(1, .8, J.young);
  ink(ctx, [[-76, -126 - near * .6], [-46, -139 - near], [-11, -130 - near + slant]], t * w, brow, { taper: .6 }); ink(ctx, [[24, -132 - far + slant], [52, -143 - far], [78, -130 - far * .6]], t * .92 * w, brow, { taper: .6 });
  nose(ctx, r.nose.style, pal, lid);
  if (r.eyes.with.includes("freckles")) for (const [x, q] of [[-72, -50], [-59, -43], [-48, -51], [60, -50], [71, -45], [80, -53]]) oval(ctx, x, q, 2.7, 2.2, css(mix(C.skin[1], "#a0402a", .5), .75));
  mouth(ctx, lips, J, lid);
  if (r.beard.style === "full" && MOODS[r.mood.style][3] < 1) ink(ctx, [[-10, -19], [11, -15], [32, -20]], 7, C.skin[0], { a: .9 });       // the lip shows in the beard
  if (r.eyes.with.includes("glasses")) { for (const [col, g] of [[INK, 7], [C.gold[0], 3.4]]) { ctx.strokeStyle = col; ctx.lineWidth = g; for (const [x, a] of [[-38, 38], [49, 31]]) { ctx.beginPath(); ctx.ellipse(x, y + 5, a, 35, 0, 0, 7); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(0, y + 2); ctx.quadraticCurveTo(9, y - 6, 18, y + 2); ctx.moveTo(-76, y); ctx.lineTo(-98, y - 8); ctx.moveTo(80, y); ctx.lineTo(94, y - 6); ctx.stroke(); } for (const x of [-52, 38]) ink(ctx, [[x, y - 14], [x - 8, y + 2], [x - 6, y + 16]], 5, "#ffffff", { a: .5 }); }
}

function nose(ctx, kind, pal, line) {
  const { P } = pal;
  if (kind === "small") { ink(ctx, [[18, -68], [25, -55], [15, -51]], 3.2, line); return oval(ctx, 17, -61, 1.8, 2.8, "rgba(255,250,232,.8)"); }
  const [w, top, low] = { round: [21, -84, -46], broad: [23, -98, -47], long: [16, -104, -42] }[kind], x = 14;
  const form = shape([[x - 5, top], [x + 4, top + 2], [x + w * .8, low - 20], [x + w, low - 9], [x + w * .5, low + 1], [x - w * .2, low + 3], [x - w * .8, low - 1], [x - w * .95, low - 12], [x - w * .5, low - 24]]);
  paint(ctx, form, P("skin", { len: 10, wid: 3, sh: [7, -6], lt: [-3, 3], ink: 0, rim: 0 }));
  const o = open([[x + 6, top + 10], [x + w * .8, low - 20], [x + w * 1.02, low - 8], [x + w * .4, low + 2], [x - w * .3, low + 4], [x - w * .9, low - 3], [x - w * .9, low - 14]], 10);
  ink(ctx, o, 4, line, { raw: true, taper: .5 }); oval(ctx, x + w * .3, low - 18, 4.4, 5.4, "rgba(255,250,232,.6)");
}
