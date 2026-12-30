// An octopus: a great round head over eight arms that spread on the floor and curl up at the tips.
import { frame } from "./builder.js";
import { face } from "./limbs.js";
import { mix } from "./palette.js";

const { sin, cos, PI } = Math;

export function octopus(b, w, { P, headK, chub, legK, held }) {
  const c = b.recipe.colours;
  c.sucker = mix(c.skin, "#fff1ea", 0.7);
  b.recipe.meshes.body = { fine: 1.05, shade: 0.3 };
  b.bone("hips", undefined, P(0, 0.55, 0));
  b.bone("chest", "hips", P(0, 0.8, 0));
  b.bone("head", "chest", P(0, 1, 0));
  const at = P(0, 1.08, 0), f = frame(at, headK, [0, 1.08, 0]);
  b.ball("head", f(0, 1.1, -0.02), [0.53 * chub * f.k, 0.55 * f.k, 0.5 * f.k], "skin", { bone: "head" });
  b.ball("skirt", P(0, 0.62, 0), [0.4 * chub, 0.24, 0.38 * chub], "skin", { bone: "hips", blend: 0.2 });
  const hands = {};
  // Arm 0 and arm 7 are the front pair: they are the ones that hold.
  for (let i = 0; i < 8; i += 1) {
    const a = ((i + 0.5) / 8) * 2 * PI, x = sin(a), z = cos(a), turn = x > 0 ? 1 : -1;
    const holds = (i === 0 && held.l) || (i === 7 && held.r);
    b.bone(`arm${i + 1}`, "hips", [0.24 * x, 0.56, 0.24 * z]);
    const long = (0.55 + 0.45 * legK) * (i % 2 ? 0.94 : 1.04);
    const p = (far, y, swing = 0) => [(x * far + z * swing * turn) * long, y, (z * far - x * swing * turn) * long];
    const line = holds
      ? [p(0.2, 0.6), [0.46 * turn, 0.34, 0.42], [0.68 * turn, 0.38, 0.4], [0.74 * turn, 0.55, 0.3]]
      : [p(0.2, 0.58), p(0.5, 0.18), p(0.79, 0.07, 0.04), p(0.97, 0.13, 0.18), p(0.9, 0.25, 0.25)];
    const r = holds ? [0.15, 0.11, 0.09, 0.085] : [0.16, 0.115, 0.07, 0.05, 0.036];
    b.curve("tentacle", line, r, "skin", { bone: `arm${i + 1}`, blend: 0.035 });
    if (i === 0) hands.l = line.at(-1);
    if (i === 7) hands.r = line.at(-1);
    if (!holds) for (const [n, size] of [[2, 0.04], [3, 0.03]]) b.dot("sucker", [line[n][0], line[n][1] + r[n] * 0.85, line[n][2]], size, { soft: 0.006 });
  }
  const [ex, ey] = f(0.2, 1.07, 0);
  const eye = face(b, w, { x: ex, y: ey, r: 0.165 * f.k, yaw: 16, browWeight: 0.8, mouthY: f(0, 0.83, 0)[1], wide: 0.11 * f.k, high: 0.085 * f.k, plain: "big smile" });
  for (const [x, y, z, r] of [[0.2, 1.5, 0.24, 0.085], [0.33, 1.36, 0.22, 0.05], [-0.3, 1.42, -0.2, 0.1], [0.12, 1.3, -0.45, 0.11], [-0.42, 1.12, -0.2, 0.06]]) {
    b.dot("sucker", b.out(at, [x, y - 1.08, z]), r * f.k, { soft: 0.012, strength: 0.65 });
  }
  return {
    eye, f: frame(at, f.k, [0, 1.6, 0]), head: { at, rx: 0.5 * f.k, ry: 0.56 * f.k, r: 0.52 * f.k }, torso: { at: P(0, 0.72, -0.05), r: 0.4 * chub },
    neck: null, wingRoot: [0.14, f(0, 1.05, 0)[1], -0.42], wingY: f(0, 1, 0)[1], capeLow: 0.3, packY: 0.9,
    hands, lean: 0.3, k: 0.9, between: 0.36, poleTop: 1.6,
  };
}
