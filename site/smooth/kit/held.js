// Things held. Each is placed by the middle of the palm it is given: the right hand is at -x.
import { frame } from "./builder.js";

/** The frame of a hand, tipped outward by `lean` radians, so that long things pass a big head. */
function handFrame(at, k, from, lean, side) {
  const f = frame(at, k, from), ca = Math.cos(lean), sa = Math.sin(lean) * side;
  const p = (x, y, z) => {
    const q = f(x, y, z), u = q[0] - at[0], v = q[1] - at[1];
    return [at[0] + u * ca + v * sa, at[1] + v * ca - u * sa, q[2]];
  };
  return Object.assign(p, { k, all: (points) => points.map((q) => p(...q)), len: f.len });
}

const metal = (b, name) => b.mesh(name, { look: "metal", swept: true });
const wood = (b) => b.mesh("grip", { swept: true });
const by = (mesh) => ({ mesh, bone: "hand" });

function sword(b, f, curved) {
  wood(b); metal(b, "hilt"); metal(b, "blade"); metal(b, "ridge");
  b.limb("grip", f(-0.555, 0.6, 0.3), f(-0.555, 0.91, 0.3), f.len([0.035, 0.035]), "leather", by("grip"));
  b.limb("pommel", f(-0.555, 0.56, 0.3), f(-0.555, 0.6, 0.3), f.len([0.05, 0.05]), "gold", by("hilt"));
  b.curve("guard", f.all([[-0.69, 0.95, 0.3], [-0.555, 0.905, 0.3], [-0.42, 0.95, 0.3]]), f.len([0.036, 0.046, 0.036]), "gold", by("hilt"));
  if (curved) {
    b.curve("blade", f.all([[-0.555, 0.93, 0.3], [-0.55, 1.2, 0.3], [-0.575, 1.44, 0.3], [-0.64, 1.62, 0.3], [-0.73, 1.72, 0.3]]), f.len([0.062, 0.078, 0.09, 0.062, 0.004]), "blade", { ...by("blade"), flat: 0.34 });
    return;
  }
  b.curve("blade", f.all([[-0.555, 0.93, 0.3], [-0.555, 1.2, 0.3], [-0.555, 1.46, 0.3], [-0.555, 1.62, 0.3], [-0.555, 1.78, 0.3]]), f.len([0.072, 0.074, 0.07, 0.05, 0.003]), "blade", { ...by("blade"), flat: 0.36 });
  for (const z of [0.322, 0.278]) b.limb("blade ridge", f(-0.555, 0.94, z), f(-0.555, 1.73, (z + 0.3) / 2), f.len([0.017, 0.003]), "white", by("ridge"));
}

function shield(b, f) {
  wood(b); metal(b, "hilt");
  b.mesh("shield", { look: "shiny", swept: true });
  b.part("shield", "sheet", {
    points: f.all([[0.46, 0.88, 0.435], [0.53, 0.66, 0.435], [0.69, 0.5, 0.435], [0.85, 0.66, 0.435], [0.92, 0.88, 0.435], [0.92, 1.07, 0.435], [0.69, 1.12, 0.435], [0.46, 1.07, 0.435]]),
    thick: 0.065 * f.k, bow: -0.045 * f.k, inner: "shield",
  }, "gold", by("shield"));
  b.limb("boss", f(0.69, 0.86, 0.45), f(0.69, 0.86, 0.5), f.len([0.06, 0.045]), "gold", by("hilt"));
  b.curve("strap", f.all([[0.555, 0.775, 0.292], [0.62, 0.79, 0.36], [0.66, 0.82, 0.43]]), f.len([0.045, 0.04, 0.04]), "leather", by("grip"));
}

/** A long stick through the hand, from the floor to above the head, leaning out from it. */
function pole(b, hand, top, k, paint = "wood") {
  wood(b);
  const [x, y, z] = hand, foot = [x - 0.02, 0.06, z + 0.02], end = [x - 0.2 * k, top, z];
  b.curve("pole", [foot, [x, y, z], [x - 0.09 * k, (y + end[1]) / 2, z], end], [0.038 * k, 0.04 * k, 0.04 * k, 0.04 * k], paint, by("grip"));
  return end;
}

function staff(b, hand, top, k) {
  const [x, y, z] = pole(b, hand, top, k, "staff");
  b.mesh("orb", { look: "glow" });
  b.ball("orb", [x, y + 0.1 * k, z], 0.105 * k, "orb", by("orb"));
  metal(b, "hilt");
  for (const side of [1, -1]) {
    b.curve("claw of staff", [[x, y - 0.04 * k, z], [x + 0.11 * k * side, y + 0.03 * k, z], [x + 0.09 * k * side, y + 0.17 * k, z]], [0.035 * k, 0.028 * k, 0.012 * k], "gold", by("hilt"));
  }
}

function fork(b, hand, top, k) {
  const [x, y, z] = pole(b, hand, top, k);
  metal(b, "hilt");
  b.curve("fork", [[x - 0.15 * k, y + 0.22 * k, z], [x - 0.14 * k, y + 0.04 * k, z], [x, y - 0.02 * k, z], [x + 0.14 * k, y + 0.04 * k, z], [x + 0.15 * k, y + 0.22 * k, z]],
    [0.008, 0.028 * k, 0.03 * k, 0.028 * k, 0.008], "steel", by("hilt"));
  b.cone("tine", [x, y - 0.02 * k, z], [x, y + 0.25 * k, z], 0.028 * k, "steel", by("hilt"));
}

function wand(b, f) {
  wood(b); metal(b, "star");
  b.limb("wand", f(-0.555, 0.68, 0.29), f(-0.6, 1.22, 0.33), f.len([0.026, 0.022]), "white", by("grip"));
  const points = [...Array(10).keys()].map((i) => {
    const a = (i / 10) * 2 * Math.PI, r = i % 2 ? 0.055 : 0.135;
    return f(-0.605 + Math.sin(a) * r, 1.29 + Math.cos(a) * r, 0.33);
  });
  b.part("star", "sheet", { points, thick: 0.04 * f.k }, "star", { mesh: "star", bone: "hand" });
}

function bow(b, f) {
  wood(b);
  b.curve("bow", f.all([[0.6, 1.36, 0.14], [0.6, 1.2, 0.32], [0.557, 0.99, 0.31], [0.557, 0.775, 0.3], [0.557, 0.56, 0.31], [0.6, 0.35, 0.32], [0.6, 0.19, 0.14]]),
    f.len([0.018, 0.032, 0.035, 0.05, 0.035, 0.032, 0.018]), "wood", by("grip"));
  b.curve("string", f.all([[0.6, 1.355, 0.14], [0.6, 0.775, 0.14], [0.6, 0.195, 0.14]]), f.len([0.009, 0.009, 0.009]), "white", by("grip"));
  b.curve("nock", f.all([[0.557, 0.775, 0.3], [0.6, 0.775, 0.14]]), f.len([0.016, 0.01]), "white", by("grip"));
}

/** `hands` holds r and l, the middles of the palms; `top` the height the long things reach. */
export function held(b, w, hands, k, top, lean = 0) {
  const right = handFrame(hands.r, k, [-0.557, 0.775, 0.292], lean, -1), left = handFrame(hands.l, k, [0.557, 0.775, 0.292], lean * 0.3, 1);
  if (w.sword || w.cutlass) sword(b, right, w.cutlass);
  else if (w.staff) staff(b, hands.r, top, k);
  else if (w.fork) fork(b, hands.r, top, k);
  else if (w.wand) wand(b, right);
  if (w.shield) shield(b, left);
  else if (w.bow) bow(b, left);
  // With a sword in the right hand, a staff goes to nobody: one thing to a hand.
}

/** On four legs there is no hand: a blade lies along the back, a shield hangs on the side. */
export function carried(b, w, body) {
  const [, y, z] = body.torso.at;
  const on = (x, dz, lift) => [x, b.top(x, z + dz, y + 0.3) + lift, z + dz];
  if (w.sword || w.cutlass || w.staff || w.fork || w.wand) {
    wood(b); metal(b, "hilt"); metal(b, "blade");
    const stick = w.staff || w.fork || w.wand, line = [on(-0.14, -0.34, 0.04), on(0, -0.05, 0.05), on(0.14, 0.24, 0.05)];
    if (stick) b.curve("stick", line, [0.035, 0.04, 0.035], "wood", { mesh: "grip", bone: "chest" });
    else {
      b.curve("blade", line, [0.008, 0.07, 0.06], "blade", { mesh: "blade", bone: "chest", flat: 0.5 });
      b.curve("guard", [on(0.06, 0.29, 0.045), on(0.14, 0.24, 0.06), on(0.22, 0.19, 0.045)], [0.032, 0.036, 0.032], "gold", { mesh: "hilt", bone: "chest" });
      b.limb("grip", on(0.14, 0.24, 0.06), on(0.2, 0.34, 0.09), [0.035, 0.035], "leather", { mesh: "grip", bone: "chest" });
    }
    if (w.staff || w.wand) {
      b.mesh("orb", { look: "glow" });
      b.ball("orb", on(0.17, 0.29, 0.08), 0.08, "orb", { mesh: "orb", bone: "chest" });
    }
  }
  if (w.bow) {
    // The bow lies along the side, its string above it.
    wood(b);
    const side = (dy, dz, lift) => [(b.hit([3, y + dy, z + dz], [-1, 0, 0])?.[0] ?? 0.3) + lift, y + dy, z + dz];
    const ends = [side(0.1, -0.34, 0.015), side(0.1, 0.3, 0.015)];
    b.curve("bow", [ends[0], side(-0.02, -0.2, 0.03), side(-0.07, 0, 0.035), side(-0.02, 0.18, 0.03), ends[1]], [0.018, 0.032, 0.045, 0.032, 0.018], "wood", { mesh: "grip", bone: "chest" });
    b.curve("string", [ends[0], side(0.1, -0.02, 0.02), ends[1]], [0.01, 0.01, 0.01], "white", { mesh: "grip", bone: "chest" });
  }
  if (w.shield && !w.bow) {
    b.mesh("shield", { look: "shiny", swept: true });
    const x = b.hit([3, y, z], [-1, 0, 0])?.[0] ?? 0.3;
    const points = [...Array(10).keys()].map((i) => [x + 0.02, y + Math.cos((i / 10) * 6.283) * 0.2, z + Math.sin((i / 10) * 6.283) * 0.18]);
    b.part("shield", "sheet", { points, thick: 0.05, inner: "accent", through: true, hub: [x + 0.07, y, z] }, "gold", { mesh: "shield", bone: "chest" });
  }
}
