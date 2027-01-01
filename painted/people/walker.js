// The lamp walker, standing: the first painted person. Own units: feet on y 1040, chin at y 440, warm light from the upper right.
import { shape, ribbon, paint, fold, ink, lerp } from "./brush.js";
import { C, P, INK, lampLight } from "./walker-colours.js";
import { backHair, head, face, frontHair, hat } from "./walker-head.js";
export const GROUND = 1040;

const cape = (ctx) => {
  paint(ctx, shape([[380, 456, "c"], [322, 560], [262, 672], [176, 790], [70, 862, "c"], [150, 884], [186, 946, "c"], [262, 902], [318, 962, "c"], [396, 914], [474, 950, "c"], [548, 830], [572, 660], [548, 456, "c"]]), P("lining", { dir: 1.95, len: 46, wid: 7, sh: [26, -20], ink: 5, more: (c) => {
    // what lies behind the body is in deep shade
    const g = c.createLinearGradient(210, 700, 400, 640); g.addColorStop(0, "rgba(74,24,84,0)"); g.addColorStop(1, "rgba(74,24,84,.62)"); c.fillStyle = g; c.fillRect(40, 430, 580, 560);
    for (const p of [[[352, 560], [280, 720], [160, 868]], [[380, 600], [330, 760], [262, 890]], [[440, 700], [410, 820], [396, 906]], [[540, 640], [524, 780], [480, 930]]]) fold(c, p, 9, C.lining[1], .7);
  } }));
  // the outside of the cape, where the wind turns its edge over
  paint(ctx, shape([[374, 456, "c"], [300, 552], [232, 660], [146, 776], [64, 862, "c"], [140, 836], [216, 742], [292, 640], [352, 540]]), P("cape", { dir: 2.15, len: 44, wid: 7, sh: [16, -10], ink: 4.6, more: (c) => fold(c, [[340, 540], [250, 676], [120, 824]], 6, C.cape[1], .6) }));
};

const leg = (hip, knee, ankle, far) => (ctx) => {
  const a = ankle, k = knee, G = GROUND;
  paint(ctx, shape([[hip - 50, 700, "c"], [hip + 48, 700, "c"], [k + 50, 800], [k + 46, 896, "c"], [k - 44, 896, "c"], [k - 54, 800]]), P("trousers", { dir: 1.5, len: 40, wid: 7, sh: far ? [26, -8] : [20, -12], ink: 4.4, more: (c) => {
    fold(c, [[k - 28, 760], [k - 22, 820], [k - 34, 874]], 6, C.trousers[1], .7); fold(c, [[k + 40, 838], [k + 8, 860], [k - 30, 856]], 6, C.trousers[1], .7);
    if (far) { c.fillStyle = "rgba(33,20,80,.32)"; c.fillRect(k - 90, 690, 200, 220); }
  } }));
  paint(ctx, shape([[k - 45, 872, "c"], [k + 47, 872, "c"], [a + 42, 944], [a + 42, 978], [a + 72, 994], [a + 100, 1012], [a + 104, 1030], [a + 94, G, "c"], [a - 46, G, "c"], [a - 52, 1008], [a - 42, 950]]), P("boots", { dir: 1.4, len: 30, wid: 6, sh: [18, -10], ink: 4.8, more: (c) => {
    fold(c, [[a - 30, 960], [a + 6, 974], [a + 40, 966]], 5, C.boots[1], .8); fold(c, [[a - 34, 944], [a, 954], [a + 38, 944]], 4, C.boots[1], .6);
    ink(c, [[a - 60, 1024], [a + 20, 1028], [a + 110, 1022]], 9, C.boots[1], { taper: .1 }); fold(c, [[a + 44, 984], [a + 34, 1004], [a + 40, 1024]], 4, C.boots[1], .8);
    if (far) { c.fillStyle = "rgba(50,20,80,.28)"; c.fillRect(a - 80, 860, 220, 200); }
  } }));
  paint(ctx, shape([[k - 54, 866], [k, 858], [k + 56, 864], [k + 56, 896], [k + 2, 908], [k - 54, 898]]), P("leather", { dir: .1, sh: [14, -10], ink: 4 }));
};

const body = (ctx) => {
  paint(ctx, shape([[416, 406, "c"], [492, 406, "c"], [500, 476, "c"], [410, 476, "c"]]), P("skin", { sh: [20, 8], lt: 0, rim: 0, ink: 3, more: (c) => { c.fillStyle = "rgba(140,66,120,.55)"; c.fillRect(400, 396, 110, 58); } }));
  paint(ctx, shape([[372, 470], [424, 454, "c"], [456, 486, "c"], [490, 454, "c"], [546, 470], [552, 560], [530, 650, "c"], [382, 650, "c"], [364, 560]]), P("blouse", { dir: 1.5, sh: [24, -8], ink: 4, more: (c) => fold(c, [[456, 486], [458, 520], [456, 560]], 4, C.blouse[1]) }));
};

const clothes = (ctx) => {
  // the skirt of the vest: the near side lies over the far one
  const hem = (c, p) => ink(c, p, 6.4, C.gold[0], { taper: .12 }), line = (c, list) => { for (const p of list) fold(c, p, 7, C.vest[1], .75); };
  paint(ctx, shape([[440, 640, "c"], [530, 640, "c"], [562, 710], [592, 790, "c"], [540, 808], [440, 796, "c"]]), P("vest", { dir: 1.45, len: 42, wid: 7, sh: [22, -12], ink: 4.8, more: (c) => {
    line(c, [[[506, 670], [518, 730], [530, 802]], [[526, 670], [550, 730], [568, 790]]]); hem(c, [[430, 782], [540, 794], [596, 776]]);
  } }));
  paint(ctx, shape([[384, 640, "c"], [490, 640, "c"], [496, 700], [478, 760], [446, 826, "c"], [384, 818], [312, 788, "c"], [346, 712]]), P("vest", { dir: 1.7, len: 42, wid: 7, sh: [26, -12], ink: 4.8, more: (c) => {
    line(c, [[[402, 670], [378, 730], [350, 796]], [[430, 670], [416, 740], [394, 814]], [[466, 670], [456, 730], [430, 796]]]);
    hem(c, [[308, 774], [384, 804], [444, 811]]); hem(c, [[482, 640], [484, 700], [468, 756], [447, 806]]);
  } }));
  // the vest, laced in front
  paint(ctx, shape([[380, 500, "c"], [420, 486, "c"], [452, 546, "c"], [462, 546, "c"], [498, 486, "c"], [542, 500, "c"], [540, 580], [528, 656, "c"], [386, 656, "c"], [376, 580]]), P("vest", { dir: 1.5, sh: [26, -8], ink: 4, more: (c) => {
    fold(c, [[457, 548], [458, 600], [457, 650]], 4, C.vest[1], .9);
    for (const y of [562, 584, 606]) { ink(c, [[444, y], [457, y + 9], [470, y]], 3.6, C.gold[0]); }
    fold(c, [[404, 520], [408, 580], [416, 636]], 6, C.vest[1], .6); fold(c, [[520, 520], [514, 580], [506, 636]], 5, C.vest[1], .6);
  } }));
  // belt, buckle and a pouch on the near hip
  paint(ctx, shape([[378, 630, "c"], [456, 642], [536, 630, "c"], [542, 662, "c"], [456, 676], [374, 662, "c"]]), P("leather", { dir: .05, len: 36, sh: [14, -10], ink: 4 }));
  paint(ctx, shape([[436, 634, "c"], [478, 634, "c"], [480, 682, "c"], [434, 682, "c"]]), P("gold", { sh: [6, -6], ink: 3.4, more: (c) => { c.fillStyle = C.leather[1]; c.fillRect(447, 647, 21, 22); } }));
  paint(ctx, shape([[500, 664, "c"], [554, 660, "c"], [566, 700], [558, 732], [524, 738], [500, 722]]), P("leather", { sh: [12, -10], ink: 4, more: (c) => { fold(c, [[500, 688], [530, 706], [562, 684]], 5, C.leather[1], .9); c.fillStyle = C.gold[0]; c.beginPath(); c.arc(531, 706, 6, 0, 7); c.fill(); } }));
};

const sleeve = (ctx, pts, w, o) => paint(ctx, ribbon(pts, w, 16), P("blouse", { len: 34, wid: 6, ink: 4.4, ...o }));
const cuff = (ctx, a, b, w) => paint(ctx, ribbon([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b], () => w), P("vest", { sh: [6, -8], ink: 3.6 }));
const puff = (t) => (t < .12 ? lerp(26, 38, t / .12) : lerp(38, 36, Math.min(1, (t - .12) / .3))) * (t > .5 ? lerp(1, .6, (t - .5) / .5) : 1);

const farArm = (ctx) => {
  sleeve(ctx, [[530, 492], [582, 548], [640, 576], [696, 562]], puff, { dir: .7, sh: [10, -24], more: (c) => { fold(c, [[560, 520], [600, 580], [650, 618]], 7, C.blouse[1], .6); fold(c, [[640, 560], [652, 590], [644, 628]], 6, C.blouse[1], .65); fold(c, [[664, 562], [676, 584], [682, 604]], 4, C.blouse[1], .6); lampLight(c, 800, 420, 260, .55); } });
  cuff(ctx, [684, 574], [704, 556], 25);
};
const nearArm = (ctx) => {
  sleeve(ctx, [[388, 494], [330, 540], [296, 604], [306, 654], [344, 676]], puff, { dir: 2, sh: [22, -14], more: (c) => { fold(c, [[366, 510], [322, 580], [282, 630]], 7, C.blouse[1], .6); fold(c, [[330, 612], [302, 630], [262, 632]], 7, C.blouse[1], .7); fold(c, [[338, 640], [320, 650], [306, 670]], 4, C.blouse[1], .6); } });
  cuff(ctx, [332, 668], [352, 676], 24);
};

const finger = (ctx, pts, w) => paint(ctx, ribbon(pts, (t) => w * (1 - .18 * t) * Math.sqrt(Math.min(1, .3 + t / .12, .12 + (1 - t) / .12)), 16), P("skin", { len: 12, wid: 3, sh: [3, -6], lt: [-2, 3], ink: 3 }));
const hands = (ctx) => {
  // near hand on the hip: the back of the hand, four fingers forward along the belt
  finger(ctx, [[366, 662], [384, 642], [402, 630]], 11);
  paint(ctx, shape([[346, 660, "c"], [372, 650], [398, 656], [404, 684], [394, 706], [366, 706], [344, 692, "c"]]), P("skin", { sh: [10, -10], lt: [-4, 4], ink: 3.4 }));
  for (const [y, l] of [[704, 32], [692, 42], [678, 46], [664, 40]]) finger(ctx, [[382, y], [382 + l * .55, y - 2], [382 + l, y + 4]], 9.5);
  // far hand: the palm behind the staff
  paint(ctx, shape([[698, 548, "c"], [722, 524], [752, 520], [768, 540], [762, 574], [736, 588], [708, 578, "c"]]), P("skin", { sh: [8, -10], lt: [-4, 4], ink: 3.4 }));
};

// shoulders of the cape and its collar: over the arms, so no joint shows
const mantle = (ctx) => {
  paint(ctx, shape([[392, 440, "c"], [350, 462], [318, 516], [312, 556, "c"], [360, 548], [398, 560, "c"], [430, 516], [456, 498, "c"], [486, 516], [520, 558, "c"], [556, 542], [604, 546, "c"], [592, 500], [560, 460], [516, 440, "c"], [456, 470]]), P("cape", { dir: 1.4, len: 36, wid: 7, sh: [18, -18], ink: 4.8, more: (c) => {
    ink(c, [[308, 546], [360, 538], [400, 550], [430, 506], [456, 488], [486, 506], [520, 548], [556, 532], [608, 538]], 5, C.lining[0], { taper: .15 });
    fold(c, [[384, 462], [356, 500], [346, 540]], 6, C.cape[1], .7); fold(c, [[536, 466], [560, 500], [566, 534]], 5, C.cape[1], .65); lampLight(c, 760, 400, 260, .5);
  } }));
  paint(ctx, shape([[388, 440, "c"], [404, 420], [456, 446], [508, 418], [526, 440, "c"], [506, 476], [456, 500], [406, 478]]), P("cape", { dir: .1, sh: [12, -14], ink: 4.4, more: (c) => fold(c, [[396, 446], [456, 474], [518, 444]], 5, C.cape[1], .7) }));
  paint(ctx, shape([[438, 484], [456, 470], [474, 484], [472, 506], [456, 516], [440, 506]]), P("gold", { sh: [5, -5], ink: 3.4, more: (c) => { c.fillStyle = "#8ff0d8"; c.beginPath(); c.arc(456, 492, 7, 0, 7); c.fill(); } }));
};

const item = (ctx) => {
  // the crook staff, from the ground to the hook
  paint(ctx, ribbon([[746, GROUND], [740, 760], [734, 480], [730, 250], [746, 168], [792, 138], [832, 160], [826, 198]], (t) => lerp(11, 8, t) * Math.min(1, .5 + (1 - t) / .06), 20), P("wood", { dir: 1.57, len: 40, sh: [5, -3], lt: [-3, 2], ink: 4.6 }));
  for (const y of [470, 616]) paint(ctx, ribbon([[722, y], [736, y + 3], [750, y]], () => 9), P("leather", { sh: [3, -4], ink: 3 }));
  // the lantern: ring, cap, glass with the only thing that glows, foot
  ctx.translate(826, 204); ctx.rotate(-.06);
  for (const [w, colour] of [[11, INK], [5, C.gold[0]]]) ink(ctx, [[-13, 28], [-16, 6], [0, -9], [16, 6], [13, 28]], w, colour, { taper: .1 });
  paint(ctx, shape([[-34, 48, "c"], [34, 48, "c"], [42, 90], [34, 134, "c"], [-34, 134, "c"], [-42, 90]]), { base: "#ffc64a", dark: "#e06a2c", light: "#fff6b8", sh: [10, -6], rim: 0, ink: 4, more: (c) => {
    const g = c.createRadialGradient(0, 98, 2, 0, 94, 46); g.addColorStop(0, "rgba(255,255,238,1)"); g.addColorStop(.45, "rgba(255,244,160,.85)"); g.addColorStop(1, "rgba(255,190,70,0)"); c.fillStyle = g; c.fillRect(-50, 40, 100, 100);
    for (const x of [-15, 15]) ink(c, [[x, 44], [x * 1.25, 90], [x, 138]], 4, C.gold[1], { taper: .1 });
  } });
  paint(ctx, shape([[-44, 52, "c"], [-24, 26], [0, 18], [24, 26], [44, 52, "c"], [0, 60]]), P("gold", { sh: [10, -10], ink: 4 }));
  paint(ctx, shape([[-40, 128, "c"], [40, 128, "c"], [34, 150, "c"], [-34, 150, "c"]]), P("gold", { sh: [8, -6], ink: 4 }));
};

// the fingers close over the staff, so they come after it
const grip = (ctx) => {
  for (const [y, l] of [[582, 32], [566, 38], [549, 40], [532, 36]]) finger(ctx, [[764, y - 2], [764 - l * .5, y - 5], [764 - l, y + 2]], 9.5);
  finger(ctx, [[714, 546], [728, 524], [748, 516]], 10);
};

export const walker = { name: "lamp walker", at: [40, -50, 880, 1110], ground: GROUND, face: [310, 130, 290, 330],
  nearFace: ["back hair", "cape", "body", "mantle", "head", "face", "hair", "hat"], pieces: [
  ["back hair", backHair], ["cape", cape], ["far leg", leg(500, 536, 572, true)], ["near leg", leg(414, 384, 346, false)], ["body", body], ["clothes", clothes],
  ["far arm", farArm], ["near arm", nearArm], ["hands", hands], ["mantle", mantle], ["head", head], ["face", face], ["hair", frontHair], ["hat", hat], ["item", item], ["grip", grip],
].map(([name, draw]) => ({ name, draw })) };
