// The lamp walker's head: back hair and braid, head, face, front hair, hat. Own units: chin at 0,0, crown at y -250.
import { shape, ribbon, lockW, open, paint, fold, ink, outline, lerp, trace } from "./brush.js";
import { C, P, INK, lampLight } from "./walker-colours.js";

export const onHead = (ctx) => { ctx.translate(452, 440); ctx.rotate(.05); ctx.scale(1.1, 1.1); };

const tilt = (ctx) => { ctx.translate(0, -190); ctx.rotate(-.13); ctx.translate(0, 190); };      // the hat sits crooked

// strokes that run along a line of points
const along = (pts) => { const s = open(pts, 8); return (x, y) => {
  let b = 0, d = 1e9;
  s.forEach((q, i) => { const e = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (e < d) { d = e; b = i; } });
  const a = s[Math.max(0, b - 1)], z = s[Math.min(s.length - 1, b + 1)];
  return Math.atan2(z[1] - a[1], z[0] - a[0]);
}; };

function lock(ctx, pts, w, { shine = [.2, .48], n = 3, line = 2.8 } = {}) {
  paint(ctx, ribbon(pts, lockW(w)), P("hair", { dir: along(pts), len: 30, wid: 2.6, den: 1.6, sh: [w * .35, -w * .2], lt: [-w * .16, w * .14], ink: line, more: (c) => {
    for (let i = 0; i < n; i++) { const off = (i - 1) * w * .42; fold(c, pts.map(([x, y], j) => [x + off * (1 - j / pts.length) * .8, y + off * .25]), 1.7, C.hair[1], .7); }
    const s = open(pts.map(([x, y]) => [x + w * .24, y - w * .14]), 14);
    ink(c, s.slice(Math.floor(s.length * shine[0]), Math.floor(s.length * shine[1])), w * .3, "#ffd59a", { raw: true, a: .8, taper: .8 });
  } }));
}

export function backHair(ctx) {
  onHead(ctx);
  // the braid, thrown back by the wind: fat beads that lie over each other, small end first
  const path = open([[-78, -34], [-138, 6], [-196, 14], [-246, -18], [-282, -66]], 12), n = 8, end = path.length - 1;
  for (const p of [[[-280, -58], [-314, -92], [-326, -136]], [[-278, -62], [-290, -108], [-282, -156]], [[-272, -62], [-262, -100], [-240, -132]]]) lock(ctx, p, 15, { n: 2 });
  for (let i = n - 1; i >= 0; i--) {
    const at = Math.round(i / (n - 1) * (end - 4)), q = path[at], z = path[at + 4], r = lerp(39, 23, i / (n - 1)), side = i % 2 ? 1 : -1;
    ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(Math.atan2(z[1] - q[1], z[0] - q[0]));
    paint(ctx, shape([[-r * .9, side * r * .5], [-r * .2, -side * r * .85], [r * .9, -side * r * .55], [r * 1.05, side * r * .2], [r * .2, side * r * .95]]),
      P("hair", { dir: side * .7, len: 22, wid: 3, sh: 0, lt: 0, ink: 3.6, more: (c) => { for (const k of [-.3, .1, .5]) fold(c, [[-r, side * r * k], [0, side * r * (k - .35)], [r, side * r * (k - .5)]], 2.4, C.hair[1], .75); ink(c, [[-r * .5, -side * r * .1], [r * .1, -side * r * .5], [r * .6, -side * r * .4]], r * .2, "#ffd59a", { a: .7 }); } }));
    ctx.restore();
  }
  paint(ctx, shape([[-300, -58, "c"], [-262, -78, "c"], [-250, -54, "c"], [-288, -34, "c"]]), P("cape", { sh: [6, -6], ink: 3.4 }));
  // the mass behind the face
  paint(ctx, shape([[-112, -190], [-124, -110], [-116, -40], [-84, 12], [-30, 26], [40, 20], [92, -10], [112, -70], [112, -180], [0, -250]]), P("hair", { dir: 1.5, len: 34, sh: [20, -10], ink: 3.8 }));
  // the dark underside of the brim
  tilt(ctx);
  paint(ctx, shape([[-206, -146, "c"], [-120, -204], [0, -222], [120, -208], [206, -160, "c"], [130, -118], [0, -104], [-130, -108]]), { base: "#1b3a5a", dark: C.cape[1], light: "#23656e", sh: 0, lt: 0, rim: 0, ink: 4 });
}

export function head(ctx) {
  onHead(ctx);
  paint(ctx, shape([[-92, -200], [-97, -130], [-90, -78], [-62, -32], [-24, -5], [8, 0], [38, -10], [74, -46], [91, -84], [92, -124], [97, -150], [92, -210], [0, -240]]), P("skin", {
    dir: 1.2, len: 18, wid: 6, den: .7, sh: [24, -9], lt: [-6, 4], ink: 3.2, more: (c) => {
      // the shade of hat and hair falls on the forehead, violet and never grey
      c.fillStyle = "rgba(150,78,130,.5)"; trace(c, shape([[-110, -250, "c"], [110, -250, "c"], [104, -160], [70, -152], [30, -162], [-20, -152], [-60, -160], [-82, -120], [-110, -100, "c"]])); c.fill();
    } }));
}

const glow = (c, x, y, r, rgb, a) => { const g = c.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
const oval = (c, x, y, a, b, col, turn = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, turn, 0, 7); c.fill(); };

function eye(c, x, y, w, h, side) {
  const form = shape([[x - w, y + h * .1], [x - w * .62, y - h * .72], [x + w * .1, y - h * .95], [x + w * .78, y - h * .62], [x + w, y + h * .05], [x + w * .6, y + h * .8], [x - w * .1, y + h * .95], [x - w * .68, y + h * .74]]);
  c.save(); trace(c, form); c.clip();
  c.fillStyle = "#fffaf0"; c.fillRect(x - w, y - h, 2 * w, 2 * h);
  const ix = x + w * .16, a = w * .68, b = h * .84, g = c.createLinearGradient(0, y - b, 0, y + b);
  g.addColorStop(0, "#123a4e"); g.addColorStop(.45, "#1f8a86"); g.addColorStop(.85, "#8fe6a8"); g.addColorStop(1, "#e2ffc0");
  oval(c, ix, y, a + 2.4, b + 2.4, "#10203f"); oval(c, ix, y, a, b, g); oval(c, ix, y - 1, a * .44, b * .52, "#120a22");
  c.fillStyle = "rgba(70,40,120,.34)"; c.fillRect(x - w, y - h, 2 * w, h * .52);       // the lid's shadow
  oval(c, ix + a * .36, y - b * .38, a * .3, b * .25, "#fff"); oval(c, ix - a * .4, y + b * .42, a * .16, b * .13, "#fff");
  c.restore();
  ink(c, [[x - w * 1.08, y + h * .02], [x - w * .66, y - h * .74], [x + w * .1, y - h * 1.0], [x + w * .82, y - h * .66], [x + w * 1.06, y - h * .02]], 7.4, INK, { taper: .42 });
  const o = x + side * w; for (const [dx, dy] of [[.34, -.5], [.4, -.14]]) ink(c, [[o - side * 3, y - h * .3], [o + side * w * dx * .6, y + h * (dy * .7)], [o + side * w * dx, y + h * (dy - .2)]], 3.8, INK);
  ink(c, [[x - w * .6, y + h * .86], [x, y + h * 1.0], [x + w * .62, y + h * .84]], 2.2, "#8a4058", { a: .8 });
}

// The mood: sure of herself and a little amused. One brow up, one corner of the mouth up.
export function face(ctx) {
  onHead(ctx);
  glow(ctx, -56, -56, 27, "236,96,96", .5); glow(ctx, 68, -58, 21, "236,96,96", .5);
  eye(ctx, -38, -92, 29, 32, -1); eye(ctx, 47, -93, 23.5, 31, 1);
  ink(ctx, [[-74, -129], [-44, -142], [-12, -131]], 8, "#5a1f36", { taper: .7 });
  ink(ctx, [[26, -139], [50, -157], [77, -143]], 7.4, "#5a1f36", { taper: .7 });
  ink(ctx, [[18, -68], [25, -55], [15, -51]], 3.2, "#944a60"); oval(ctx, 17, -61, 1.8, 2.8, "rgba(255,250,232,.85)");
  for (const [x, y] of [[-70, -52], [-58, -45], [-47, -53], [58, -52], [68, -46]]) oval(ctx, x, y, 2.5, 2, "rgba(150,64,58,.72)");
  // the smile: a line, the open lower part, teeth, a lifted corner
  const m = shape([[-10, -33, "c"], [14, -30], [42, -41, "c"], [30, -21], [10, -18]]);
  ctx.save(); trace(ctx, m); ctx.fillStyle = "#7a2342"; ctx.fill(); ctx.clip(); ctx.fillStyle = "#fffaf0"; ctx.fillRect(-14, -44, 60, 17.5); oval(ctx, 16, -17, 13, 5, "#e8748a"); ctx.restore();
  ink(ctx, [[-17, -35], [-8, -32], [14, -29], [38, -38], [47, -47]], 4.4, "#4a1732", { taper: .5 });
  ink(ctx, [[-4, -21], [11, -16], [28, -21]], 2.4, "#4a1732"); ink(ctx, [[4, -9], [12, -8], [20, -10]], 2, "#b3687e", { a: .7 });
}

export function frontHair(ctx) {
  onHead(ctx);
  lock(ctx, [[-84, -206], [-110, -140], [-112, -70], [-92, -14], [-106, 30]], 21);
  lock(ctx, [[90, -206], [112, -146], [112, -84], [98, -34], [110, -2]], 17);
  lock(ctx, [[-60, -212], [-92, -176], [-102, -138], [-94, -104]], 18);
  lock(ctx, [[74, -212], [98, -182], [102, -142], [92, -108]], 15);
  lock(ctx, [[40, -222], [70, -196], [84, -176], [84, -154]], 16);
  lock(ctx, [[30, -224], [-14, -200], [-54, -178], [-82, -142]], 21);
  lock(ctx, [[38, -224], [16, -196], [-6, -178], [-20, -154]], 17);
  lock(ctx, [[42, -224], [40, -198], [34, -178], [22, -162]], 13, { n: 2 });
}

export function hat(ctx) {
  onHead(ctx);
  tilt(ctx);
  const teal = (o) => P("cape", o);
  // crown, soft and dented, then its band, then the brim with the light on its edge
  paint(ctx, shape([[-104, -212, "c"], [-112, -268], [-92, -318], [-46, -336], [-8, -316], [38, -338], [88, -318], [106, -262], [104, -214, "c"], [0, -226]]), teal({ dir: 1.4, len: 36, wid: 7, sh: [26, -16], ink: 5, more: (c) => {
    fold(c, [[-8, -316], [-20, -290], [-10, -262]], 8, C.cape[1], .75); fold(c, [[-70, -318], [-84, -284], [-78, -254]], 6, C.cape[1], .55); fold(c, [[62, -318], [72, -290], [66, -262]], 5, C.cape[2], .5); lampLight(c, 260, -190, 230, .4);
  } }));
  paint(ctx, shape([[-110, -254, "c"], [-40, -270], [40, -272], [106, -256, "c"], [108, -214, "c"], [0, -228], [-108, -212, "c"]]), P("lining", { dir: .05, sh: [16, -10], ink: 3.4 }));
  paint(ctx, shape([[-216, -140, "c"], [-196, -186], [-124, -220], [0, -236], [126, -226], [200, -196], [214, -154, "c"], [120, -184], [0, -194], [-122, -178]]), teal({ dir: .05, len: 44, wid: 6, sh: [14, -16], ink: 5, more: (c) => {
    ink(c, [[-206, -150], [-122, -188], [0, -203], [120, -193], [206, -162]], 5, C.lining[0], { a: .95, taper: .3 }); lampLight(c, 270, -110, 230, .5);
  } }));
  // the feather and the pin that holds it
  const f = [[84, -240], [142, -300], [116, -378], [6, -408], [-92, -384]], s = open(f, 14);
  paint(ctx, ribbon(f, (t) => 1 + 29 * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, t * .97 + .03), .8)), .75) * (1 + .07 * Math.sin(t * 34))), P("feather", { dir: along(f), len: 24, wid: 3, sh: [8, -10], ink: 3.8, more: (c) => {
    ink(c, f, 4, C.feather[1], { taper: .4 });
    for (let i = 8; i < s.length - 4; i += 5) for (const k of [-1, 1]) { const q = s[i], z = s[Math.min(s.length - 1, i + 6)], a = Math.atan2(z[1] - q[1], z[0] - q[0]) + k * .7; fold(c, [q, [q[0] + 12 * Math.cos(a), q[1] + 12 * Math.sin(a)], [q[0] + 25 * Math.cos(a - k * .2), q[1] + 25 * Math.sin(a - k * .2)]], 2, C.feather[1], .55); }
  } }));
  const star = Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 10 : 23, a = -Math.PI / 2 + i * Math.PI / 5 + .2; return [80 + r * Math.cos(a), -238 + r * Math.sin(a), "c"]; });
  paint(ctx, shape(star, 4), P("gold", { sh: [4, -4], lt: [-3, 3], ink: 3 }));
}
