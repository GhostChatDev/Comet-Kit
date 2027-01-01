// A hero as a figure of one style, with that style's own body: anime, real 3D, low poly, round or a pixel sprite. Not the
// block hero with another finish. Pure: the plain hero in, parts for look-build.js out; each part makes its mesh when asked.
import { reader, shade } from "./block-hero.js";
import { buildOf } from "./figure-builds.js";
import { ball, level, stack, tube } from "./figure-mesh.js";
import { face } from "./figure-face.js";
import { hair, hairColour } from "./figure-hair.js";
import { hats, isCovered } from "./figure-hats.js";
import { clothes } from "./figure-clothes.js";
import { backs, held } from "./figure-held.js";

export const CX = 28, CY = 19;
const TROUSERS = { knight: "#566079", robot: "#4b5870" }, HELD = /^(sword|shield|staff|orb|tool)$/;
const GLOVES = { robot: "#39445a", knight: "#6b4a35", ninja: "#232733", adventurer: "#6b4a35", viking: null, samurai: "#33303f", astronaut: "#5b7fa8", doctor: "#8fd0d8", police: "#2b2f3d" };
const BARE = ["farmer", "adventurer", "skater", "viking", "hero"]; // the lower arm shows skin

/** One mesh of several. */
export const join = (...list) => list.reduce((all, m) => { const n = all.pos.length / 3; return { pos: [...all.pos, ...m.pos], idx: [...all.idx, ...m.idx.map((i) => i + n)] }; }, { pos: [], idx: [] });

function trunkRows(b) {
  if (b.ball) { const low = b.hip - 4, r = (b.top - low) / 2, mid = low + r; return Array.from({ length: 13 }, (_, i) => { const a = ((i / 12) - 0.5) * Math.PI; return [mid + r * Math.sin(a), Math.max(0.1, b.chest * Math.cos(a)), Math.max(0.1, b.depth * Math.cos(a)), CY]; }); }
  const bust = b.waist + (b.top - b.waist) * 0.56, d = b.depth;
  return [[b.hip - 2.4, b.hips * 0.5, d * 0.6, CY], [b.hip - 1, b.hips * 0.92, d * 0.92, CY], [b.hip + 1, b.hips, d, CY - 0.1], [b.waist, b.slim, d * 0.84, CY], ...(b.plain ? [] : [[b.waist + 1.5, b.slim * 1.07, d * 0.93, CY + 0.1]]), [bust, b.chest * (b.soft ? 0.94 : 0.95), d * (b.soft ? 1.16 : 1.05), CY + 0.25],
    [b.top - 3.4, b.chest, d * 0.95, CY], [b.top - 1.7, b.chest * 0.8, d * 0.78, CY - 0.1], [b.top - 0.6, b.chest * 0.46 + 0.4, d * 0.56, CY - 0.2], [b.top + 0.3, b.neck * 1.12, b.neck * 1.12, CY - 0.2]];
}

/** The recipe to draw for a hero in one of these styles. */
export function figure(hero, style) {
  const me = reader(hero), { part, colour, kindOf, build } = me, whole = part("torso") ? "torso" : "chest_l", kind = kindOf(whole), face_ = kindOf("head");
  const b = { ...buildOf(style, kind, build.wide < 20 ? -1 : build.wide > 20 ? 1 : 0), plain: me.robot || ["knight", "samurai", "astronaut"].includes(kind) }, { sides, steps } = b, low = Boolean(b.flat), parts = [];
  const shoulder = b.top - 3, wrist = b.ball ? b.hip + 1 : b.hip - 1.5, elbow = (shoulder + wrist) / 2, hz = b.chin + b.head.h, grip = b.hand * (b.ball || style === "pixel" ? 0.9 : 1.1);
  // A person's arms are never straight down: the elbow is a little out and back, the wrist in front.
  const bent = !b.ball && style !== "pixel", swing = (z) => { if (!bent) return [0, 0]; const k = z > elbow ? (shoulder - z) / (shoulder - elbow) : 1 + (elbow - z) / (elbow - wrist); return k < 0 ? [0, 0] : k <= 1 ? [0.55 * k, -0.5 * k] : [0.55 - 0.25 * (k - 1), -0.5 + 2.1 * (k - 1)]; };
  const armAt = (s, z) => { const [out, front] = swing(z); return [x[s] + (s === "l" ? -1 : 1) * out, CY + front]; };
  const box = (x0, y0, z0, x1, y1, z1) => ({ at: [x0, y0, z0], size: [x1 - x0, y1 - y0, z1 - z0] }), x = { l: CX - b.armX, r: CX + b.armX }, legX = { l: CX - b.legX, r: CX + b.legX };
  // The room each part takes, for the joints: the moves are the same ones the block hero has.
  const rooms = { head: box(CX - b.head.w, CY - b.head.d, b.chin, CX + b.head.w, CY + b.head.d, hz + b.head.h), chest: box(CX - b.chest, CY - b.depth, b.waist, CX + b.chest, CY + b.depth, b.top), hips: box(CX - b.hips, CY - b.depth, b.hip - 1, CX + b.hips, CY + b.depth, b.waist) };
  for (const s of ["l", "r"]) {
    const arm = (lo, hi) => box(x[s] - 2, CY - 2, lo, x[s] + 2, CY + 2, hi), leg = (lo, hi, front = 2) => box(legX[s] - 2, CY - 2, lo, legX[s] + 2, CY + front, hi);
    Object.assign(rooms, { [`arm_${s}`]: arm(elbow, b.top), [`fore_${s}`]: arm(wrist, elbow), [`hand_${s}`]: arm(wrist - b.hand * 2, wrist), [`leg_${s}`]: leg(b.knee, b.hip), [`shin_${s}`]: leg(b.ankle, b.knee), [`boot_${s}`]: leg(0, b.ankle, b.boot[1] - b.boot[0]) });
  }
  const roomOf = (name) => rooms[/^(chest|torso|cape|hair$)/.test(name) ? "chest" : /^(hips|belt)/.test(name) ? "hips" : name] || rooms.head;
  /** A shape of part `name`; what is held brings its own room, so the blow's trail follows it. */
  const put = (name, hex, make) => {
    if (HELD.test(name)) {
      const { pos } = make(), span = (i, pick) => pos.reduce((m, v, k) => (k % 3 === i ? pick(m, v) : m), pos[i]), lo = [0, 1, 2].map((i) => span(i, Math.min));
      parts.push({ name, shape: "mesh", at: lo, size: [0, 1, 2].map((i) => span(i, Math.max) - lo[i]), colour: hex, make });
    } else parts.push({ name, shape: "mesh", ...roomOf(name), colour: hex, make });
  };
  const limb = (path, more = {}) => () => tube(path, { sides: Math.max(6, Math.round(sides * 0.6)), steps, ...more });
  const rows = trunkRows(b), trunk = stack(rows, { power: me.robot ? 5 : 2.35, steps }), { w, d, h } = b.head;
  const headAt = (more = 0) => stack(b.head.rows.map(([k, kw, kd, y]) => [hz + k * (h + more), Math.max(0.02, kw * w + more * Math.min(1, kw * 2)), Math.max(0.02, kd * d + more * Math.min(1, kd * 2)), CY + y * d]), { power: me.robot && !b.ball ? 6 : b.head.power, steps });
  const main = colour(whole), skin_ = face_ === "knight" && colour("head") === "#d9dee6" ? "#f0c69a" : colour("head");
  const in_ = b.ball ? 2.9 : 0, sx = { l: x.l + in_, r: x.r - in_ }, sz = shoulder - (b.ball ? 1 : bent ? 0.9 : 0); // the round of the shoulder
  const fig = { ...me, b, sx, sz, style, kind, low, parts, put, limb, trunk, rows, headAt, head: headAt(0), hz, w, d, h, CX, CY, x, legX, shoulder, elbow, wrist, grip, armAt, main, skin: skin_, sides, steps, cols: low ? 8 : sides, k: b.ball || style === "pixel" ? 0.66 : low ? 0.94 : 1,
    handAt: (s) => { const [ax, ay] = armAt(s, wrist); return [ax - (s === "l" ? -1 : 1) * 0.2, ay + b.hand * 0.35, wrist - grip]; }, bald: me.robot };

  // Trunk. One skin for the chest and one for the hips: two halves would show a seam.
  const chest = part("torso") ? "torso" : part("chest_l") ? "chest_l" : "chest_r", hips = part("hips_l") ? "hips_l" : part("hips_r") ? "hips_r" : chest;
  Object.assign(fig, { chest, hips, covered: isCovered(me), hooded: ["archer", "astronaut", "ninja"].includes(part("hat_top") ? kindOf("hat_top") : ""), hairHex: hairColour(me) });
  const body = clothes(fig); // what the base of the chest and the legs are coloured, after the clothes are laid on
  put(chest, body.shirt, () => stack(rows.filter((r) => b.ball || r[0] >= b.waist - 0.01), { power: me.robot ? 5 : 2.35, steps }).mesh(sides));
  put(hips, body.legs, () => stack([...rows.filter((r) => r[0] < b.waist - 0.01), [b.waist + 0.6, trunk.row(b.waist)[1] * 0.98, trunk.row(b.waist)[2] * 0.98, CY]], { power: me.robot ? 5 : 2.35, steps }).mesh(sides, b.ball ? 0.25 : 0));

  for (const s of ["l", "r"]) {
    const [a0, a1, a2] = b.arm, [l0, l1, l2] = b.leg, sleeve = part(`arm_${s}`) ? colour(`arm_${s}`) : main, way = s === "l" ? -1 : 1;
    const plain = String(part(`shin_${s}`)?.colour).startsWith("dark"), cloth = plain ? TROUSERS[kind] || shade(main, 0.45) : body.legs;
    if (part(`arm_${s}`)) put(`arm_${s}`, body.sleeve || sleeve, limb(b.ball ? [[sx[s] - way * 2.6, CY, sz + 0.2, a0 * 0.8], [sx[s], CY, sz - 0.4, a0 * 1.04], [x[s], CY, elbow, a1]] : !bent ? [[x[s] - way * a0 * 0.85, CY, shoulder + a0 * 0.18, a0 * 0.78], [x[s] - way * a0 * 0.12, CY, shoulder - a0 * 0.45, a0 * 1.04], [x[s], CY, (shoulder + elbow) / 2 - 0.5, a0 * 0.96], [x[s], CY, elbow, a1]]
      : low ? [[x[s] - way * a0 * 0.95, CY, shoulder + 0.1, a0 * 0.85], [x[s], CY, shoulder - a0 * 0.75, a0 * 1.05], [...armAt(s, elbow), elbow, a1]]
      : [[x[s] - way * a0 * 1.25, CY - 0.1, shoulder + 0.15, a0 * 0.72], [x[s] - way * a0 * 0.3, CY - 0.05, shoulder - a0 * 0.42, a0 * 0.98], [...armAt(s, shoulder - a0 * 1.5), shoulder - a0 * 1.5, a0 * 0.97], [...armAt(s, elbow + a1), elbow + a1, a1 * 1.02], [...armAt(s, elbow), elbow, a1]]));
    if (part(`fore_${s}`)) {
      const bare = BARE.includes(kindOf(`fore_${s}`));
      put(`fore_${s}`, bare ? skin_ : body.sleeve || colour(`fore_${s}`), limb([1, 0.72, 0.35, 0].map((k) => { const z = wrist + (elbow - wrist) * k; return [...armAt(s, z), z, [a2, a2 * 0.45 + a1 * 0.55, a1 * 1.06, a1][[0, 0.35, 0.72, 1].indexOf(k)]]; })));
      if (bare) put(`arm_${s}`, shade(body.sleeve || sleeve, 1.2), () => tube(ringOn(...armAt(s, elbow + 0.5), elbow + 0.5, a1 * 1.08, low ? 6 : 16, a1 * 0.28), { loop: true, sides: low ? 4 : 8 }));
      else put(`fore_${s}`, body.cuff || shade(body.sleeve || colour(`fore_${s}`), 0.8), () => tube([[...armAt(s, wrist + 1.5), wrist + 1.5, a2 * 1.34], [...armAt(s, wrist), wrist - 0.1, a2 * 1.44]], { sides: low ? 6 : 16, steps: 1, round: false }));
    }
    if (part(`hand_${s}`)) hand(fig, s, GLOVES[kindOf(`hand_${s}`)] || (colour(`hand_${s}`) === "#d9dee6" ? skin_ : colour(`hand_${s}`)), way);
    if (part(`leg_${s}`)) put(`leg_${s}`, cloth, limb([[legX[s], CY, b.hip - (b.ball ? 0 : 0.6), l0], [legX[s], CY + (bent ? 0.2 : 0), (b.hip + b.knee) / 2, (l0 + l1) / 2 + 0.15], [legX[s], CY + (bent ? 0.25 : 0), b.knee, l1]]));
    const loose = bent && !low && !body.shinSkin && !b.plain; // trousers that lie in folds over the boot
    if (loose && part(`shin_${s}`)) put(`shin_${s}`, cloth, limb([[0.3, 1.02], [0.22, 1.2], [0.15, 1.08], [0.08, 1.3], [0.02, 1.12]].map(([k, r], i) => [legX[s] + way * 0.05 * (i % 2), CY - 0.22 + 0.12 * (i % 2), b.ankle - 0.3 + (b.knee - b.ankle) * k, l2 * r + (k > 0.25 ? 0.12 : 0)])));
    if (part(`shin_${s}`)) put(`shin_${s}`, body.shinSkin ? skin_ : cloth, limb([[legX[s], CY + (bent ? 0.25 : 0), b.knee, l1], [legX[s] + (bent ? way * 0.12 : 0), CY - (bent ? 0.35 : 0.25), b.knee - (b.knee - b.ankle) * 0.34, l1 * (bent ? 1.1 : 1.02)], [legX[s], CY - 0.2, b.ankle - 0.5, l2]]));
    if (part(`boot_${s}`)) boot(fig, s, colour(`boot_${s}`));
  }
  if (part("head")) {
    put("head", skin_, () => fig.head.mesh(sides + (low ? 2 : 6)));
    if (!b.ball && style !== "pixel") put("head", me.robot ? "#39445a" : shade(skin_, 0.92), limb([[CX, CY - 0.3, b.top - 1.5, b.neck * (bent ? 0.8 : 1.1)], [CX, CY - 0.2, b.chin + h * 0.35, b.neck * 0.95]]));
    face(fig);
    hair(fig);
  }
  hats(fig);
  backs(fig);
  held(fig);
  return { name: hero.name, size: [56, 48, 80], palette: {}, parts, unit: 2, figure: style, source: hero, ...(fig.hem ? { hem: fig.hem } : {}), ...(low ? { flat: true, planes: true } : {}),
    ...(style === "anime" ? { paint: { kind: "anime" } } : style === "pixel" ? { paint: { kind: "pixels", dots: 72, toon: true } } : style === "round" ? { shine: 0.34 } : style === "real" ? { shine: 0.5 } : {}) };
}

/** A ring of points for a loop: cuffs, belts, collars. */
export const ringOn = (x, y, z, r, many, thick, deep = r) => Array.from({ length: many }, (_, i) => { const a = (i / many) * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * deep, z, thick]; });

function hand({ put, b, low, wrist, armAt }, s, hex, way) {
  const r = b.hand, [cx, y] = armAt(s, wrist), z = wrist - r * 0.9, name = `hand_${s}`, n = low ? 6 : 12;
  if (!b.fingers) {
    put(name, hex, () => ball([cx, y + 0.2, b.ball ? wrist - r * 0.55 : z], b.ball ? [r, r, r] : [r * 0.85, r, r * 1.15], low ? 6 : 18, low ? 5 : 11));
    return put(name, hex, () => tube([[cx - way * r * 0.3, y + r * 0.8, z + r * 0.35, r * 0.4], [cx - way * r * 0.55, y + r * 1.15, z - r * 0.35, r * 0.34]], { sides: low ? 5 : 10 }));
  }
  put(name, hex, () => join(tube([[cx, y + 0.1, wrist + 0.3, r * 0.72], [cx, y + 0.2, z + r * 0.1, r * 0.98], [cx, y + 0.25, z - r * 0.55, r * 0.9]], { sides: 12, flat: 1.1, thin: [0, 1, 0] }),
    ...[0, 1, 2, 3].map((i) => { const fy = y + 0.25 + (1.5 - i) * r * 0.48, long = [1.0, 1.12, 1.05, 0.85][i]; return tube([[cx + way * r * 0.3, fy, z - r * 0.55, r * 0.3], [cx + way * r * 0.42, fy, z - r * (0.9 + 0.35 * long), r * 0.28], [cx - way * r * 0.1, fy, z - r * (1.15 + 0.5 * long), r * 0.26], [cx - way * r * 0.55, fy, z - r * (0.85 + 0.35 * long), r * 0.22]], { sides: 8 }); }),
    tube([[cx - way * r * 0.1, y + r * 0.75, z + r * 0.2, r * 0.34], [cx - way * r * 0.3, y + r * 1.3, z - r * 0.35, r * 0.31], [cx - way * r * 0.55, y + r * 1.25, z - r * 0.95, r * 0.25]], { sides: n })));
}

function boot({ put, b, low, legX, CY: y }, s, hex) {
  const [w, long] = b.boot, cx = legX[s], name = `boot_${s}`, n = low ? 6 : 18, toe = y + long - w, out = b.ball || b.style === "pixel" ? 0 : (s === "l" ? -1 : 1) * 0.16, foot = (k) => () => level(tube([[cx, y - w * 0.5, w * 0.72, w * 0.84 * k], [cx + out * w * 0.3, y + w * 0.3, w * 0.82, w * 0.92 * k], [cx + out * (long - w * 1.7), toe - w * 0.7, w * 0.62, w * 0.98 * k], [cx + out * (long - w * 0.9), toe + w * 0.1, w * 0.45, w * 0.72 * k]], { sides: n, steps: low ? 1 : 4, flat: 0.92, thin: [0, 0, 1] }), 0);
  put(name, hex, foot(1));
  put(name, hex, () => tube([[cx, y - 0.1, w * 0.7, w * 0.86], [cx, y - 0.1, b.ankle + 1.4, b.leg[2] * 1.18]], { sides: n, steps: 1, round: false }));
  put(name, shade(hex, 1.25), () => tube([[cx, y - 0.1, b.ankle + 0.6, b.leg[2] * 1.3], [cx, y - 0.1, b.ankle + 1.9, b.leg[2] * 1.34]], { sides: n, steps: 1, round: false }));
  put(name, shade(hex, 0.45), () => level(foot(1.07)(), 0, w * 0.24));
}
