// Tools of the trades, drawn as they are held when the person stands: pan, whisk, hammer, fork, wrench, box of tools, torch.
import { add, unit, cross } from "./kit.js";
import { block, disc } from "./wear.js";
import { tube, turnedShape } from "./modern-wear.js";
import { inHand } from "./modern-base.js";

/** Its own three directions for a thing that lies along `way`. */
function frame(way, up = [0, 1, 0]) { const y = unit(way), x = unit(cross(Math.abs(y[1] * up[1]) > 0.95 ? [0, 0, 1] : up, y)); return { x, y, z: cross(x, y) }; }

/** A frying pan held level by its handle, with an egg in it. */
export function pan(p, side, { iron = "dark", wood = "dark" } = {}) {
  inHand(p, side, (g) => {
    const way = unit([side === "l" ? 0.3 : -0.3, 0.04, 1]), at = (l) => add(g, way, l), c = add(at(0.29), [0, 0.014, 0]), bone = `hand_${side}`;
    const ring = (r, y) => [r, y, r, 0];
    // The pan is tipped towards whoever looks, so that the egg is seen.
    const tip = (piece, a = 0.42) => ({ ...piece, points: piece.points.map((q) => { const y = q[1] - c[1], z = q[2] - c[2]; return [q[0], c[1] + y * Math.cos(a) - z * Math.sin(a), c[2] + y * Math.sin(a) + z * Math.cos(a)]; }) });
    return [tube([at(-0.07), at(0.04), at(0.09), at(0.16)], [0.016, 0.018, 0.012, 0.012], wood, bone, { n: 6, flat: 0.8 }),
      ...[turnedShape(c, [ring(0.1, -0.024), ring(0.14, 0.024), ring(0.152, 0.026), ring(0.146, 0.012), ring(0.11, -0.008)], iron, bone, { n: 12 }),
        turnedShape(add(c, [0.02, 0.002, 0.01]), [[0.078, -0.002, 0.068], [0.055, 0.01, 0.07]], "white", bone, { n: 7 }),
        turnedShape(add(c, [0.028, 0.012, 0.0]), [[0.032, 0], [0.02, 0.022]], "yolk", bone, { n: 7 })].map((piece) => tip(piece))];
  });
}
/** A balloon whisk. */
export function whisk(p, side, { wire = "silver", grip = "dark" } = {}) {
  inHand(p, side, (g) => {
    const way = unit([0, 0.55, 0.83]), f = frame(way), at = (l, a = 0, b = 0) => add(add(add(g, way, l), f.x, a), f.z, b), bone = `hand_${side}`;
    return [tube([at(-0.08), at(0.07)], 0.016, grip, bone, { n: 6 }), ...[0, 1, 2].map((i) => { const a = (i / 3) * Math.PI, u = Math.cos(a), v = Math.sin(a); return tube([at(0.07), at(0.15, u * 0.04, v * 0.04), at(0.23, u * 0.045, v * 0.045), at(0.265), at(0.23, -u * 0.045, -v * 0.045), at(0.15, -u * 0.04, -v * 0.04), at(0.07)], 0.0045, wire, bone, { n: 3 }); })];
  });
}
/** A heavy claw hammer. */
export function hammer(p, side, { head = "steel", haft = "wood", grip = "dark" } = {}) {
  inHand(p, side, (g) => {
    const s = side === "l" ? 1 : -1, way = unit([s * 0.14, 0.42, 0.9]), f = frame(way), at = (l, a = 0, b = 0) => add(add(add(g, way, l), f.x, a), f.z, b), bone = `hand_${side}`, how = { x: f.x, y: f.y, z: f.z };
    return [tube([at(-0.11), at(-0.07), at(0.34)], [0.022, 0.018, 0.016], haft, bone, { n: 6 }), tube([at(-0.085), at(0.07)], 0.022, grip, bone, { n: 6 }),
      block(at(0.36), [0.035, 0.038, 0.06], head, bone, { ...how, cut: 0.2 }), block(at(0.36, 0, 0.082), [0.03, 0.031, 0.026], head, bone, { ...how, cut: 0.1 }),
      tube([at(0.362, 0, -0.05), at(0.355, 0, -0.1), at(0.325, 0, -0.132)], [0.024, 0.016, 0.004], head, bone, { n: 4 })];
  });
}
/** A hay fork that stands on the ground. */
export function fork(p, side, { haft = "wood", iron = "steel" } = {}) {
  inHand(p, side, (g, w) => {
    const bone = `hand_${side}`, low = w.ground + 0.015, top = g[1] + 0.56, x = g[0], z = g[2], c = (y) => [x, y, z];
    return [tube([c(low + 0.24), c(top)], 0.017, haft, bone, { n: 6 }), tube([c(top), c(top + 0.015)], 0.024, iron, bone, { n: 6 }),
      // The tines stand on the ground, the grip is at the top.
      tube([c(low + 0.245), c(low + 0.2)], 0.024, iron, bone, { n: 6 }), block(c(low + 0.19), [0.085, 0.018, 0.016], iron, bone, { cut: 0.2 }),
      ...[-0.07, 0, 0.07].map((d) => tube([[x + d, low + 0.19, z], [x + d * 1.08, low + 0.1, z], [x + d * 1.1, low, z + 0.012]], [0.011, 0.01, 0.002], iron, bone, { n: 4 })),
      tube([[x - 0.052, top + 0.05, z], [x + 0.052, top + 0.05, z]], 0.016, haft, bone, { n: 6 }), tube([c(top), c(top + 0.04)], 0.015, haft, bone, { n: 6 })];
  });
}
/** A big open-ended spanner, its head up. */
export function wrench(p, side, { metal = "silver", grip = "red" } = {}) {
  inHand(p, side, (g) => {
    const s = side === "l" ? 1 : -1, way = unit([s * 0.22, 0.82, 0.52]), f = frame(way, [0, 0, 1]), at = (l, a = 0, b = 0) => add(add(add(g, way, l), f.x, a), f.z, b), bone = `hand_${side}`, how = { x: f.x, y: f.y, z: f.z };
    const jaw = (k) => tube([at(0.29, k * 0.02), at(0.34, k * 0.065), at(0.41, k * 0.072), at(0.455, k * 0.042)], [0.028, 0.03, 0.028, 0.014], metal, bone, { n: 4, flat: 0.55, face: f.x });
    return [tube([at(-0.12), at(0.29)], [0.02, 0.022], metal, bone, { n: 6, flat: 0.7, face: f.x }), tube([at(-0.09), at(0.08)], 0.026, grip, bone, { n: 6, flat: 0.75, face: f.x }),
      block(at(0.305), [0.05, 0.034, 0.017], metal, bone, { ...how, cut: 0.3 }), jaw(1), jaw(-1),
      disc(at(-0.14), f.z, [[0.016, -0.016], [0.036, -0.014], [0.036, 0.014], [0.016, 0.016]], metal, bone, { n: 8, up: f.y })];
  });
}
/** A steel box of tools with a lifting lid, hanging from the fist. */
export function toolbox(p, side, { paint = "red", metal = "silver", grip = "dark" } = {}) {
  inHand(p, side, (g) => {
    const s = side === "l" ? 1 : -1, z = unit([-s * 0.45, 0, 1]), x = cross([0, 1, 0], z), how = { x, z }, bone = `hand_${side}`, at = (a, b, c) => add(add(add(g, x, a), [0, 1, 0], b), z, c);
    return [tube([at(0, -0.075, -0.07), at(0, -0.005, -0.045), at(0, -0.005, 0.045), at(0, -0.075, 0.07)], 0.012, grip, bone, { n: 5 }),
      block(at(0, -0.175, 0), [0.075, 0.062, 0.18], paint, bone, { ...how, cut: 0.05 }), block(at(0, -0.095, 0), [0.08, 0.022, 0.186], paint, bone, { ...how, cut: 0.3 }), block(at(0, -0.116, 0), [0.083, 0.008, 0.19], metal, bone, how),
      ...[-0.09, 0.09].flatMap((c) => [block(at(s * 0.08, -0.125, c), [0.008, 0.024, 0.02], metal, bone, how), block(at(-s * 0.08, -0.125, c), [0.008, 0.024, 0.02], metal, bone, how)])];
  });
}
/** A long torch, pointing down and forward. */
export function torch(p, side, { body = "dark", metal = "silver", light = "yolk" } = {}) {
  inHand(p, side, (g) => {
    const way = unit([0, -0.2, 1]), at = (l) => add(g, way, l), bone = `hand_${side}`;
    return [tube([at(-0.11), at(-0.085), at(0.1), at(0.13), at(0.18)], [0.02, 0.022, 0.022, 0.036, 0.038], body, bone, { n: 8 }), tube([at(0.175), at(0.195)], [0.042, 0.04], metal, bone, { n: 8 }), tube([at(0.19), at(0.2)], [0.03, 0.028], light, bone, { n: 8 }), tube([at(0.05), at(0.07)], 0.025, metal, bone, { n: 8 })];
  });
}
