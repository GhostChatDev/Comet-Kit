// The face, the same on every head: eyes set into whatever surface is there, brows, mouth, nose.
import { plus } from "./builder.js";

const { min, max, hypot } = Math;

/**
 * Eyes at (x, y) of the head. They are set so deep that a little under half shows. `w` holds
 * { one, big, mood, age }; the skin around must be in place before this is asked.
 */
export function eyes(b, w, { x, y, r, iris, pupil = "round", lash = "lash", yaw = 13 }) {
  const grow = (w.bigEyes || w.mood === "cute" ? 1.13 : 1) * (w.age === "baby" ? 1.06 : 1);
  const one = !!w.oneEye, size = r * grow * (one ? 1.35 : 1);
  // Two eyes never touch: a bigger ball moves out with its size.
  const ex = one ? 0 : max(x * (1 + (grow - 1) * 0.6), size * 1.3), ey = y + (one ? r * 0.12 : 0);
  const skin = b.front(ex, ey, 0.4);
  // Wide lids for the young and the glad, low ones only where the mood is low or hard.
  const bright = w.mood === "happy" || w.mood === "cute" || w.age === "baby";
  const open = { sleepy: 16, angry: 26, scary: 28 }[w.mood] ?? (w.age === "old" ? 36 : bright ? 60 : 54);
  const tilt = { angry: 18, scary: 14, sleepy: -8 }[w.mood] ?? (bright ? -9 : -5);
  const eye = {
    id: "eye", mesh: "body", at: [ex, ey, skin - size * 0.42].map((v) => Math.round(v * 1000) / 1000), r: Math.round(size * 1000) / 1000,
    iris, pupil: w.mood === "scary" ? "slit" : pupil, lash, size: w.mood === "cute" ? 0.92 : w.mood === "scary" ? 0.72 : 0.87,
    open, tilt, yaw: one ? 0 : yaw, thick: 0.1, bone: "head", ...(one ? {} : { mirror: true }),
  };
  b.recipe.eyes.push(eye);
  b.recipe.gaze = [0, Math.round(ey * 1000) / 1000 - 0.05, 3.2];
  return { x: ex, y: ey, r: size, z: eye.at[2], one };
}

/** Painted brows over the eyes, on the skin that is there. Their slant says the mood. */
export function brows(b, w, eye, colour, weight = 1, lift = 1) {
  const [inner, mid, outer] = { angry: [0.95, 1.3, 1.6], scary: [1, 1.38, 1.6], sleepy: [1.3, 1.34, 1.22], happy: [1.4, 1.66, 1.46] }[w.mood] ?? [1.34, 1.54, 1.34];
  const old = w.age === "old" ? 1.7 : w.mood === "angry" || w.mood === "scary" ? 1.65 : 1;
  const at = (dx, up) => { const x = eye.x + dx * eye.r, y = eye.y + up * lift * eye.r; return [x, y, b.front(x, y, eye.z) - 0.004]; };
  const sides = eye.one ? [[at(-0.75, outer), at(0, mid), at(0.75, outer)]] : [1, -1].map((side) => {
    const line = [at(-0.62, inner), at(0.06, mid), at(0.72, outer)];
    return line.map(([x, y, z]) => [x * side, y, z]);
  });
  for (const line of sides) b.stroke(colour, line, [0.006, 0.016 * weight * old, 0.005], { soft: 0.004 });
}

/** A drawn mouth at height y. `plain` is its mood when the wish names none. */
export function mouth(b, w, y, { wide, high, plain = "smile", ...more }) {
  const mood = { angry: "angry", scary: "big smile", happy: "big smile", sleepy: "sleepy", cute: plain === "calm" ? "calm" : "smile" }[w.mood] ?? plain;
  const fangs = more.fangs || w.mood === "scary";
  const one = {
    mesh: "body", at: [0, y, b.front(0, y, 0.5) - 0.008].map((v) => Math.round(v * 1000) / 1000), w: wide, h: high, mood, ...more,
    ...(fangs ? { fangs: true } : {}), bone: "head",
  };
  b.recipe.mouths.push(one);
  return one;
}

/** Two nostrils drawn on the front of a snout, with a small dent each. */
export function nostrils(b, y, apart, size, colour) {
  for (const side of [1, -1]) b.dot(colour, [apart * side, y, b.front(apart * side, y, 0.6) - 0.004], [size * 1.4, size, size * 3], { soft: 0.008, dent: 0.012 });
}

/** A shiny nose that sits on the tip of the muzzle. */
export function nose(b, y, size, colour) {
  b.mesh("nose", { look: "shiny", fine: 3 });
  const z = b.front(0, y, 0.55);
  b.ball("nose", [0, y, z - size[2] * 0.15], size, colour, { mesh: "nose", bone: "head" });
  return z;
}

/** Whiskers that start on the muzzle and reach out past the cheeks. */
export function whiskers(b, f, y, x, colour) {
  b.mesh("whiskers", { swept: true, shade: 0 });
  [[0.025, 0.047, 0.04], [-0.005, -0.045, -0.077]].forEach(([a, mid, end], i) => {
    const start = [x, y + a * f.k, b.front(x, y + a * f.k, 0.5) - 0.005];
    const reach = (dx, dy, dz) => plus(start, [dx * f.k, dy * f.k, dz * f.k]);
    b.curve(`whisker ${i}`, [start, reach(0.13, mid - a, 0.03), reach(0.26, (end + mid) / 2 - a, 0.035), reach(0.375, end - a, -0.005)],
      [0.008, 0.006, 0.004, 0.001], colour, { mesh: "whiskers", mirror: true, bone: "head" });
  });
}

/** Warm cheeks. */
export function blush(b, eye, colour) {
  const x = min(eye.x + eye.r * 1.25, hypot(eye.x, eye.r) + 0.1), y = eye.y - max(0.14, eye.r * 1.25);
  b.dot(colour, [x, y, b.front(x, y, 0.3) - 0.01], [0.11, 0.075, 0.12], { soft: 0.12, strength: 0.6, mirror: true });
}

/** Two small front teeth under the lip. */
export function buckTeeth(b, f, y) {
  b.mesh("teeth", { look: "shiny", fine: 2.5, shade: 0 });
  for (const side of [1, -1]) {
    const x = 0.031 * f.k * side;
    b.part("tooth", "box", { at: [x, y, b.front(x, y, 0.5) + 0.002], size: [0.028 * f.k, 0.04 * f.k, 0.017 * f.k], round: 0.012 * f.k }, "white", { mesh: "teeth", bone: "head" });
  }
}
