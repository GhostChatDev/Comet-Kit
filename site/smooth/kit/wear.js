// Things put on: a scarf, a cape, glasses, a backpack, a bell. Each asks the body where it is.
import { plus } from "./builder.js";

const { min, max } = Math;

/** A scarf round the neck at height y, knotted at the side, with two ends lying on the chest. */
export function scarf(b, { y, z = 0, k, bell = false, axis }) {
  b.mesh("scarf", { look: "soft", swept: true, pattern: { name: "folds", size: 0.2, depth: 0.011 } });
  const r = 0.072 * k, loop = b.around([0, y, z], r * 0.45, { most: 0.5 * k, axis, mesh: "torso" });
  b.curve("scarf", loop, loop.map(() => r), "scarf", { mesh: "scarf", loop: true, bone: "chest" });
  const front = (x, dy, lift) => [x * k, y + dy * k, max(b.front(x * k, y + dy * k, loop[0][2], "torso"), loop[0][2] - 0.1 * k) + lift * k];
  b.limb("knot", front(0.11, -0.01, 0.045), front(0.17, -0.03, 0.04), [0.08 * k, 0.072 * k], "scarf", { mesh: "scarf", bone: "chest" });
  const end = (id, points, colour, lift) => b.part(id, "sheet", { points: points.map(([x, dy]) => front(x, dy, lift)), thick: 0.032 * k }, colour, { mesh: "scarf", bone: "chest" });
  end("scarf end", [[0.1, -0.03], [0.18, -0.03], [0.2, -0.3], [0.07, -0.28]], "scarf", 0.04);
  end("scarf end two", [[0.14, -0.03], [0.22, -0.04], [0.33, -0.24], [0.23, -0.26]], "scarf deep", 0.025);
  if (bell) {
    b.mesh("bell", { look: "metal", fine: 2.6 });
    const at = front(-0.05, -0.155, 0.045);
    b.ball("bell", at, 0.072 * k, "gold", { mesh: "bell", bone: "chest" });
  }
}

/** A cape from the shoulders that hangs clear of the back, down to `low`. */
export function cape(b, { y, low, k }) {
  b.mesh("cape", { look: "soft", swept: true, pattern: { name: "folds", size: 0.22, depth: 0.014 } });
  b.mesh("collar", { look: "soft", swept: true });
  b.bone("cape", "chest", [0, y, -0.18]);
  const behind = (x, h) => min(b.back(x, h, -0.1, "torso"), b.back(0, h, -0.1, "torso")) - 0.02;
  const top = behind(0.24 * k, y) - 0.035, middle = (y + low) / 2;
  const mid = min(behind(0.3 * k, middle), behind(0, middle), top - 0.05) - 0.07 * k;
  const end = min(mid - 0.1 * k, behind(0.3 * k, low + 0.1) - 0.1);
  const points = [[-0.27, y, top], [0.27, y, top], [0.38, middle, mid], [0.55, low + 0.06, end + 0.03], [0.2, low, end], [-0.2, low, end], [-0.55, low + 0.06, end + 0.03], [-0.38, middle, mid]]
    .map(([x, h, z]) => [x * k, h, z]);
  b.part("cape", "sheet", { points, thick: 0.034, folds: [0.075 * k, 3], dents: [0, 0, 0, 0.14, 0.14, 0.14, 0, 0], hub: [0, middle, mid] }, "cape", { mesh: "cape", bone: "cape" });
  const at = (x, dy) => [x * k, y + dy, b.back(x * k, y + dy, -0.15, "torso") - 0.015];
  b.curve("cape collar", [[-0.25 * k, y - 0.01, b.hit([-0.25 * k, y - 0.01, -3], [0, 0, 1], "torso")?.[2] ?? top + 0.06], at(0, -0.02), [0.25 * k, y - 0.01, b.hit([0.25 * k, y - 0.01, -3], [0, 0, 1], "torso")?.[2] ?? top + 0.06]],
    [0.05 * k, 0.062 * k, 0.05 * k], "cape", { mesh: "collar", bone: "chest" });
}

/** Round glasses just before the eyes, with a bridge and arms back to the head. */
export function glasses(b, eye, head) {
  b.mesh("glasses", { look: "metal", swept: true, shade: 0 });
  const r = eye.r * 1.13, thin = max(0.012, eye.r * 0.1), z = eye.z + eye.r * 1.14;
  const spots = eye.one ? [0] : [eye.x, -eye.x];
  for (const x of spots) b.part("lens", "ring", { at: [x, eye.y, z], r: [r, thin], turn: [90, 0, 0] }, "frames", { mesh: "glasses", bone: "head" });
  if (!eye.one) b.curve("bridge", [[eye.x - r, eye.y + r * 0.2, z], [0, eye.y + r * 0.34, z + 0.012], [r - eye.x, eye.y + r * 0.2, z]], [thin, thin, thin], "frames", { mesh: "glasses", bone: "head" });
  const out = (eye.one ? 0 : eye.x) + r, side = (dz) => [b.hit([3, eye.y, head.at[2] + dz], [-1, 0, 0])?.[0] ?? out, eye.y, head.at[2] + dz];
  const far = side(-0.02), near = side((z - head.at[2]) * 0.55);
  b.curve("arm of glasses", [[out, eye.y, z], [max(out, near[0] + thin), eye.y + 0.01, near[2]], far], [thin, thin, thin], "frames", { mesh: "glasses", mirror: true, bone: "head" });
}

/** A backpack on the back at height y, its straps over the shoulders. */
export function backpack(b, { y, k, straps = true }) {
  const z = min(b.back(0, y, -0.3, "torso"), b.back(0.15 * k, y, -0.3, "torso"));
  b.mesh("pack", { look: "soft", fine: 1.4 });
  b.part("pack", "box", { at: [0, y, z - 0.11 * k], size: [0.24 * k, 0.26 * k, 0.15 * k], round: 0.1 * k }, "pack", { mesh: "pack", bone: "chest" });
  b.part("pocket", "box", { at: [0, y - 0.08 * k, z - 0.25 * k], size: [0.15 * k, 0.11 * k, 0.07 * k], round: 0.05 * k }, "pack light", { mesh: "pack", bone: "chest", blend: 0.01 });
  // A face on the body would be crossed by them: the bag then rides on the back alone.
  if (!straps) return plus([0, y, z], [0, 0, -0.2 * k]);
  b.mesh("straps", { swept: true });
  const x = 0.17 * k, up = y + 0.24 * k;
  const over = b.hit([x, y + 1.2 * k, 0], [0, -1, 0], "torso");
  const chest = (h) => [x * 1.12, h, b.front(x * 1.12, h, 0.2, "torso") + 0.008];
  b.curve("strap", [[x, up, b.back(x, up, z, "torso") - 0.02], [x, min(over?.[1] ?? up, up + 0.13 * k) + 0.02, b.back(x, up, z, "torso") * 0.2], chest(y + 0.16 * k), chest(y - 0.02 * k), chest(y - 0.14 * k)],
    [0.04 * k, 0.04 * k, 0.04 * k, 0.04 * k, 0.03 * k], "pack strap", { mesh: "straps", flat: 0.45, mirror: true, bone: "chest" });
  return plus([0, y, z], [0, 0, -0.2 * k]);
}
