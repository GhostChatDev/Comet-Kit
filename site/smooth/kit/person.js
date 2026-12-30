// A person: the body of the hand made knight under any clothes. Head, face, shirt, legs, hands and
// shoes; an outfit adds what makes it a wizard or a farmer.
import { stretch, headFrame } from "./biped.js";
import { eyes, brows, mouth, blush } from "./face.js";

const on = (bone) => ({ bone: "head", ...bone });

function skeleton(b, S) {
  b.bone("hips", undefined, S(0, 0.76, 0));
  b.bone("chest", "hips", S(0, 1, 0));
  b.bone("head", "chest", S(0, 1.39, 0));
  b.bone("arm", "chest", S(0.27, 1.11, 0), true);
  b.bone("forearm", "arm", S(0.46, 0.94, 0.04), true);
  b.bone("hand", "forearm", S(0.54, 0.81, 0.2), true);
  b.bone("leg", "hips", S(0.14, 0.62, 0), true);
  b.bone("foot", "leg", S(0.2, 0.15, 0.02), true);
}

function headOf(b, S, f) {
  b.recipe.meshes.body = { fine: 2.3, shade: 0.12 };
  const ball = (id, at, size, o) => b.ball(id, f(...at), f.len(size), "skin", on(o));
  ball("head", [0, 1.7, 0.01], [0.4, 0.4, 0.385], {});
  ball("cheek", [0.17, 1.56, 0.2], [0.17, 0.145, 0.18], { blend: 0.14 * f.k, mirror: true });
  ball("jaw", [0, 1.53, 0.12], [0.26, 0.19, 0.25], { blend: 0.14 * f.k });
  ball("chin", [0, 1.44, 0.24], [0.13, 0.085, 0.11], { blend: 0.15 * f.k });
  ball("nose", [0, 1.606, 0.408], [0.049, 0.043, 0.068], { blend: 0.045 * f.k });
  ball("brow skin", [0.16, 1.812, 0.315], [0.14, 0.07, 0.1], { blend: 0.13 * f.k, mirror: true });
  b.limb("neck", S(0, 1.1, 0), f(0, 1.5, 0.02), [0.135, 0.13], "skin", { blend: 0.07, bone: "chest" });
}

/** The face of a person. `covered` leaves the mouth out, for a mask. */
export function face(b, w, f, { covered = false, patch = false } = {}) {
  const [ex, ey] = f(0.16, 1.68, 0);
  const eye = eyes(b, w, { x: ex, y: ey, r: 0.108 * f.k, iris: "iris", yaw: 14 });
  // A patch: the right eye stays away, the left one looks.
  if (patch && !eye.one) delete b.recipe.eyes[0].mirror;
  brows(b, w, eye, "brow", 0.72, 0.84);
  if (!covered) mouth(b, w, f(0, 1.498, 0)[1], { wide: 0.1 * f.k, high: 0.072 * f.k, plain: "big smile", teeth: 1, lip: "lips", tongue: "tongue" });
  blush(b, eye, "blush");
  return eye;
}

/** The plain clothes: shirt, sleeves and trousers in one soft mesh. `puff` swells them. */
export function clothes(b, S, { sleeves = "long", legs = "long", puff = 1 } = {}) {
  b.mesh("suit", { look: "soft", fine: 0.9 });
  const k = (r) => S.r(r).map((v) => v * puff);
  const part = (id, from, to, r, colour, bone, more = {}) => b.limb(id, S(...from), S(...to), k(r), colour, { mesh: "suit", bone, ...more });
  b.ball("chest", S(0, 1.01, 0), k([0.29, 0.26, 0.22]), "shirt", { mesh: "suit", bone: "chest" });
  part("waist", [0, 0.98, 0], [0, 0.74, 0], [0.23, 0.25], "shirt", "hips", { blend: 0.1 });
  part("arm", [0.24, 1.12, 0], [0.44, 0.93, 0.03], [0.13, 0.09], "shirt", "arm", { blend: 0.07, mirror: true });
  part("forearm", [0.44, 0.93, 0.03], [0.54, 0.81, 0.2], [0.09, 0.082], sleeves === "short" ? "skin" : "shirt", "forearm", { blend: 0.04, mirror: true });
  part("leg", [0.14, 0.7, 0], [0.19, 0.27, 0.02], [0.15, 0.125], "legs", "leg", { blend: 0.05, mirror: true });
  b.paint("legs", "box", { at: S(0, 0.6, 0), size: [0.5, S.y(0.8) - S.y(0.6), 0.4] }, { mesh: "suit", soft: 0.006 });
}

export function hands(b, S, colour = "skin", cuffs) {
  b.mesh("gloves", { fine: 2.2 });
  const at = (x, y, z) => S(x, y, z);
  const o = { mesh: "gloves", mirror: true, bone: "hand" };
  if (cuffs) b.limb("cuff", at(0.515, 0.855, 0.15), at(0.54, 0.81, 0.215), [0.105, 0.092], cuffs, o);
  else b.limb("wrist", at(0.525, 0.84, 0.17), at(0.552, 0.79, 0.27), [0.068, 0.07], colour, o);
  b.ball("palm", at(0.557, 0.775, 0.292), [0.09, 0.086, 0.098], colour, { ...o, blend: 0.035 });
  b.curve("thumb", [at(0.5, 0.79, 0.27), at(0.494, 0.835, 0.34), at(0.545, 0.84, 0.385)], [0.042, 0.037, 0.03], colour, { ...o, blend: 0.012 });
  for (const dy of [0.017, -0.023]) {
    b.stroke("crease", [at(0.63, 0.775 + dy, 0.36), at(0.57, 0.775 + dy, 0.39), at(0.515, 0.775 + dy, 0.37)], [0.003, 0.006, 0.003], { mesh: "gloves", soft: 0.003, dent: 0.009, mirror: true });
  }
}

export function boots(b, S, { shaft = 0.3, cuffs, sole = "dark", fat = 1 } = {}) {
  b.mesh("boots", { fine: 1.1, pattern: { name: "leather", size: 0.04, depth: 0.001 } });
  const o = { mesh: "boots", mirror: true };
  const top = S(0.19, shaft, 0.01);
  b.limb("shaft", top, S(0.2, 0.13 * fat, 0.02), [0.138 * fat, 0.128 * fat], "shoes", { ...o, bone: "leg" });
  b.ball("boot", S(0.21, 0.124, 0.09), [0.15 * fat, 0.115, 0.215 * fat], "shoes", { ...o, bone: "foot", blend: 0.06 });
  b.paint(sole, "box", { at: [0, 0, 0], size: [0.6, 0.035, 0.6] }, { mesh: "boots", soft: 0.008 });
  if (cuffs) {
    b.mesh("cuffs", { swept: true });
    b.part("boot top", "ring", { at: [top[0], top[1] + 0.035, top[2]], r: [0.14 * fat, 0.033] }, cuffs, { mesh: "cuffs", mirror: true, bone: "leg" });
  }
}

/** A band round the waist with a buckle before it. */
export function belt(b, S, colour = "leather", buckle = true, lift = 0.012) {
  b.mesh("belt", { swept: true, over: "suit" });
  const y = S.y(0.83);
  const points = [...Array(16).keys()].map((i) => {
    const a = (i / 16) * 2 * Math.PI, dir = [Math.sin(a), 0, Math.cos(a)];
    const at = b.hit([0, y, 0], dir, "suit");
    const r = Math.min(0.42, at ? Math.hypot(at[0], at[2]) : 0.26) + lift;
    return [dir[0] * r, y, dir[2] * r];
  });
  b.curve("belt", points, points.map(() => 0.052), colour, { mesh: "belt", loop: true, flat: 0.42, bone: "hips" });
  if (!buckle) return;
  b.mesh("buckle", { look: "metal", fine: 2 });
  b.part("buckle", "box", { at: [0, y, points[0][2] + 0.022], size: [0.07, 0.062, 0.03], round: 0.02 }, "gold", { mesh: "buckle", bone: "hips" });
}

export function personBody(b, w, { legK, chub, headK }) {
  const S = stretch(legK, chub, 0.7);
  const f = headFrame(S, [0, 1.7, 0.01], headK, 0.4);
  b.recipe.plan = "person";
  skeleton(b, S);
  headOf(b, S, f);
  const hand = S(0.557, 0.775, 0.292);
  return {
    S, f, head: { at: f(0, 1.72, 0), rx: 0.4 * f.k, ry: 0.4 * f.k, r: 0.4 * f.k }, torso: { at: S(0, 0.98, 0), r: 0.29 * chub }, belly: null,
    neck: { y: S.y(1.3), z: 0 }, wingY: S.y(1.08), capeLow: S.y(0.33), packY: S.y(1.0),
    hands: { r: [-hand[0], hand[1], hand[2]], l: hand }, tailRoot: S(0, 0.74, -0.2), k: 1,
  };
}
