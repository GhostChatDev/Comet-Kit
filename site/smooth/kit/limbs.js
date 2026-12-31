// What the creatures share: a face set into any front, arms that reach out when they hold
// something, round feet with toes.
import { eyes, brows, mouth, blush } from "./face.js";

/** Eyes, brows, warm cheeks and a drawn mouth at the places given. A `mouthY` of nothing: no mouth. */
export function face(b, w, { x, y, r, yaw = 13, pupil = "round", iris = "iris", browWeight = 0.8, cheeks = true, mouthY, ...lips }) {
  const eye = eyes(b, w, { x, y, r, iris, pupil, yaw });
  if (browWeight) brows(b, w, eye, "brow", browWeight);
  if (cheeks) blush(b, eye, "blush");
  if (mouthY !== undefined) mouth(b, w, mouthY, { wide: r, high: r * 0.65, lip: "lash", tongue: "tongue", inside: "mouth", ...lips });
  return eye;
}

/** Which hands have something to hold: the right one is at -x. */
export function holding(w) {
  return { r: !!(w.sword || w.cutlass || w.staff || w.fork || w.wand), l: !!(w.shield || w.bow) };
}

/**
 * Two arms from the shoulder to the palm. `rest` is where a palm hangs, `grip` where it goes when
 * it holds something; points are written for the +x side. Returns the two palms.
 */
export function arms(b, held, { shoulder, rest, grip, r = [0.1, 0.085], hand = 0.11, colour = "skin", mesh = "body", blend = 0.05, fingers = 0, bend = 0.06 }) {
  b.bone("arm", "chest", shoulder, true);
  b.bone("hand", "arm", rest, true);
  const make = (side, to, mirror) => {
    const s = (p) => [p[0] * side, p[1], p[2]];
    const elbow = [(shoulder[0] + to[0]) / 2 + bend, (shoulder[1] + to[1]) / 2 - bend * 0.5, (shoulder[2] + to[2]) / 2];
    const o = { mesh, mirror, bone: "arm", blend };
    b.limb("arm", s(shoulder), s(elbow), r, colour, o);
    b.limb("forearm", s(elbow), s(to), [r[1], r[1] * 0.95], colour, { ...o, blend: blend * 0.6 });
    b.ball("paw", s(to), [hand, hand * 0.95, hand], colour, { ...o, bone: "hand", blend: blend * 0.6 });
    for (let i = 0; i < fingers; i += 1) {
      const a = (i - (fingers - 1) / 2) * 0.85;
      b.ball("finger", s([to[0] + Math.sin(a) * hand * 0.95, to[1] - hand * 0.45, to[2] + Math.cos(a) * hand * 0.95]),
        [hand * 0.45, hand * 0.42, hand * 0.45], colour, { ...o, bone: "hand", blend: 0.015 });
    }
    return s(to);
  };
  if (!held.r && !held.l) return { r: make(1, rest, true) && [-rest[0], rest[1], rest[2]], l: [...rest] };
  return { r: make(-1, held.r ? grip : rest, false), l: make(1, held.l ? grip : rest, false) };
}

/** A round foot flat on the floor with `toes` round toes before it. Written for +x, made twice. */
export function foot(b, [x, z], size, colour = "skin", { toes = 3, spread = 0.75, long = 0.9, mesh = "body", bone = "foot" } = {}) {
  const [w, h, d] = size, o = { mesh, mirror: true, bone };
  b.ball("foot", [x, h, z], size, colour, { ...o, blend: 0.06 });
  for (let i = 0; i < toes; i += 1) {
    const a = (i - (toes - 1) / 2) * spread;
    b.ball("toe", [x + Math.sin(a) * w * long, h * 0.55, z + Math.cos(a) * d * long], [h * 0.6, h * 0.55, h * 0.72], colour, { ...o, blend: 0.03 });
  }
}

/** Palms beside a body that has no arms: what it holds floats there. `half` is how wide it is. */
export function beside(half, y, z = 0.2) {
  return { r: [-half - 0.24, y, z], l: [half + 0.24, y, z] };
}
