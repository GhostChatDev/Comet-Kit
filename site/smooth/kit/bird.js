// The bird: an egg of a body, a round head, a beak, feathered wings at its sides and thin legs.
import { frame } from "./builder.js";
import { eyes, brows, blush } from "./face.js";

export function birdBody(b, w, { legK, chub, headK }) {
  const lift = 0.3 * (legK - 1);
  const p = (x, y, z) => [x * chub, y + lift, z * chub];
  b.recipe.plan = "bird";
  b.bone("hips", undefined, p(0, 0.6, 0));
  b.bone("chest", "hips", p(0, 0.85, 0));
  b.bone("head", "chest", p(0, 1.15, 0.05));
  b.bone("wing", "chest", p(0.4, 0.92, -0.02), true);
  b.bone("hand", "wing", p(0.5, 0.66, 0.14), true);
  b.bone("leg", "hips", [0.18, 0.34 + lift, 0], true);
  b.bone("foot", "leg", [0.2, 0.06, 0.03], true);
  b.ball("body", p(0, 0.72, -0.04), [0.53 * chub, 0.5, 0.52 * chub], "skin", { bone: "hips" });
  const f = frame(p(0, 1.34 + (headK - 1) * 0.25, 0.06), headK);
  b.ball("head", f(0, 0, 0), f.len([0.46, 0.43, 0.43]), "skin", { bone: "head", blend: 0.34 });
  b.dot("belly", p(0, 0.66, 0.4), [0.32 * chub, 0.4, 0.22], { soft: 0.012 });
  const [ex, ey] = f(0.19, 0.08, 0);
  const eye = eyes(b, w, { x: ex, y: ey, r: 0.12 * f.k, iris: "iris", yaw: 18 });
  brows(b, w, eye, "brow", 0.8);
  blush(b, eye, "blush");
  b.mesh("beak", { look: "shiny", swept: true });
  const y = f(0, -0.09, 0)[1], z = b.front(0, y, 0.45);
  b.curve("beak", [[0, y + 0.01, z - 0.06], [0, y, z + 0.13 * f.k], [0, y - 0.055 * f.k, z + 0.24 * f.k]], f.len([0.115, 0.075, 0.008]), "beak", { mesh: "beak", bone: "head" });
  b.curve("lower beak", [[0, y - 0.07 * f.k, z - 0.06], [0, y - 0.09 * f.k, z + 0.12 * f.k]], f.len([0.075, 0.02]), "beak deep", { mesh: "beak", bone: "head", flat: 0.6 });
  if (!w.hat && !w.crown) b.mesh("tuft", { swept: true });
  for (const [x, dz, high] of w.hat || w.crown ? [] : [[0, 0.02, 0.24], [0.07, -0.06, 0.17], [-0.07, -0.06, 0.17]]) {
    const low = b.top(x, f(0, 0, dz)[2], f(0, 0.43, 0)[1]) - 0.04;
    b.curve("tuft", [[x, low, f(0, 0, dz)[2]], [x * 1.4, low + high * 0.7, f(0, 0, dz - 0.03)[2]], [x * 2, low + high, f(0, 0, dz - 0.13)[2]]], [0.05, 0.035, 0.008], "accent", { mesh: "tuft", bone: "head" });
  }
  b.mesh("legs", { swept: true });
  b.curve("leg", [p(0.17, 0.34, 0), [0.19, 0.2 + lift * 0.5, -0.02], [0.2, 0.055, 0.02]], [0.05, 0.042, 0.042], "beak", { mesh: "legs", mirror: true, bone: "leg" });
  for (const [x, z2] of [[0.1, 0.19], [0.21, 0.23], [0.32, 0.17], [0.2, -0.13]]) b.limb("toe", [0.2, 0.05, 0.02], [x, 0.032, z2], [0.045, 0.032], "beak", { mesh: "legs", mirror: true, bone: "foot" });
  b.mesh("tail feathers", { swept: true });
  for (const [x, y2] of [[0, 0.92], [0.16, 0.82], [-0.16, 0.82]]) {
    b.curve("tail", [p(x * 0.3, 0.6, -0.38), p(x, y2 * 0.85, -0.68), p(x * 1.6, y2, -0.86)], [0.09, 0.11, 0.02], x ? "dark" : "accent", { mesh: "tail feathers", flat: 0.35, bone: "hips" });
  }
  return {
    eye, f, head: { at: f(0, 0, 0), rx: 0.46 * f.k, ry: 0.43 * f.k, r: 0.45 * f.k }, torso: { at: p(0, 0.72, -0.03), r: 0.46 * chub }, belly: null,
    neck: { y: 1.02 + lift, z: 0 }, wingY: 0.95 + lift, capeLow: 0.3 + lift, packY: 0.75 + lift,
    hands: { r: p(-0.52, 0.66, 0.16), l: p(0.52, 0.66, 0.16) }, tailRoot: p(0, 0.6, -0.4), k: 1,
  };
}

/** Wings folded along the sides, their feather ends a little out; they hold what a bird holds. */
export function sideWings(b, body) {
  b.mesh("side wings", { fine: 1.5, shade: 0.4 });
  const [, y, z] = body.torso.at, x = b.hit([3, y + 0.08, z - 0.03], [-1, 0, 0])?.[0] ?? 0.46;
  const o = { mesh: "side wings", mirror: true, bone: "wing" };
  b.ball("wing", [x - 0.01, y + 0.1, z], [0.12, 0.25, 0.22], "wing", { ...o, turn: [-14, 0, 20] });
  for (const [dx, dy, dz, r] of [[0.14, -0.2, -0.02, 0.075], [0.11, -0.22, -0.2, 0.075], [0.04, -0.14, -0.35, 0.065]]) {
    // Round ends in a deeper shade: sharp dark tips read as claws.
    b.limb("flight feather", [x + 0.02, y + 0.06, z + dz * 0.4], [x + dx, y + dy, z + dz], [0.1, 0.045], "wing", { ...o, blend: 0.03 });
    b.dot("wing deep", [x + dx, y + dy, z + dz], r * 1.5, { mesh: "side wings", soft: 0.04, mirror: true });
  }
  b.dot("wing light", [x + 0.12, y + 0.2, z + 0.02], [0.1, 0.11, 0.2], { mesh: "side wings", soft: 0.02, mirror: true });
}
