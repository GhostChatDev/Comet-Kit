// The armoured and suited people: knight, ninja and astronaut.
import { face, clothes, hands, boots, belt } from "./person.js";
import { hair } from "./hair.js";

const circle = (y, z, rx, rz, many) => [...Array(many).keys()].map((i) => {
  const a = (i / many) * 2 * Math.PI;
  return [Math.sin(a) * rx, y, z + Math.cos(a) * rz];
});

/** A helmet shell round the head: a dome, hollow, open at the face and below. */
function helmet(b, f, { size, colour, open = [0.34, 0.34, 0.42], look = "metal", under = 1.18, round = 0.2, at = 1.585 }) {
  b.mesh("helmet", { look, fine: 2.4 });
  const o = { mesh: "helmet", bone: "head" }, cut = { ...o, cut: true };
  b.ball("dome", f(0, 1.77, -0.005), f.len(size), colour, o);
  b.ball("hollow", f(0, 1.77, -0.005), f.len(size.map((v) => v - 0.053)), colour, cut);
  b.part("face opening", "box", { at: f(0, at, 0.45), size: f.len(open), round: round * f.k }, colour, { ...cut, blend: 0.008 });
  b.part("under", "box", { at: f(0, under, 0), size: f.len([0.9, 0.32, 0.9]), round: 0.02 }, colour, cut);
}

function armour(b, S) {
  b.mesh("armour", { over: "suit", look: "metal", thick: 0.038, sink: 0.04, fine: 1.6 });
  b.part("breastplate", "box", { at: S(0, 1.06, 0.06), size: [S.r(0.205), 0.165, S.r(0.28)], round: 0.12 }, "steel", { mesh: "armour", bone: "chest", rim: { r: 0.015, colour: "gold" } });
  b.mesh("emblem", { look: "metal", swept: true });
  const z = S(0, 0, 0.276)[2];
  const points = [[-0.085, 1.155], [-0.085, 1.07], [0, 0.965], [0.085, 1.07], [0.085, 1.155], [0, 1.155]].map(([x, y]) => [x, S.y(y), z]);
  b.part("emblem", "sheet", { points, thick: 0.034, inner: "accent" }, "gold", { mesh: "emblem", bone: "chest" });
  b.mesh("pauldrons", { look: "metal", swept: true });
  for (const [id, size, thick, open] of [["pauldron", [0.152, 0.146, 0.166], 0.032, 4], ["pauldron under", [0.12, 0.116, 0.134], 0.026, -22]]) {
    b.part(id, "lid", { at: S(0.31, 1.125, 0), size, thick, open, turn: [0, 0, -36], inner: "gold" }, "steel", { mesh: "pauldrons", mirror: true, bone: "arm" });
  }
}

function crest(b, f) {
  b.mesh("trim", { look: "metal", swept: true });
  const line = (id, points, r) => b.curve(id, f.all(points), points.map(() => r * f.k), "gold", { mesh: "trim", bone: "head" });
  line("helmet band", [[0.343, 1.515, 0.19], [0.355, 1.64, 0.284], [0.346, 1.76, 0.321], [0.295, 1.87, 0.346], [0.182, 1.918, 0.389], [0, 1.93, 0.418], [-0.182, 1.918, 0.389], [-0.295, 1.87, 0.346], [-0.346, 1.76, 0.321], [-0.355, 1.64, 0.284], [-0.343, 1.515, 0.19]], 0.032);
  line("ridge", [[0, 2.02, 0.4], [0, 2.13, 0.29], [0, 2.257, 0], [0, 2.2, -0.26], [0, 1.97, -0.468], [0, 1.66, -0.5], [0, 1.52, -0.49]], 0.03);
  line("helmet edge", [[0.343, 1.515, 0.19], [0.378, 1.502, 0.07], [0.388, 1.5, -0.06], [0.34, 1.5, -0.19], [0.21, 1.5, -0.3], [0, 1.5, -0.352], [-0.21, 1.5, -0.3], [-0.34, 1.5, -0.19], [-0.388, 1.5, -0.06], [-0.378, 1.502, 0.07], [-0.343, 1.515, 0.19]], 0.036);
  b.mesh("rivets", { look: "metal", fine: 2 });
  b.mesh("plume", { look: "soft", fine: 1.5, shade: 0.45 });
  b.bone("plume", "head", f(0, 2.17, -0.07));
  b.limb("plume holder", f(0, 2.2, -0.04), f(0, 2.29, -0.06), f.len([0.06, 0.045]), "gold", { mesh: "rivets", bone: "head" });
  const o = { mesh: "plume", bone: "plume", blend: 0.09 * f.k };
  b.curve("feather", f.all([[0, 2.28, -0.05], [0, 2.45, -0.08], [0, 2.52, -0.25], [0, 2.45, -0.43], [0, 2.28, -0.55], [0, 2.12, -0.6]]), f.len([0.05, 0.12, 0.145, 0.125, 0.08, 0.02]), "accent", o);
  b.curve("feather low", f.all([[0, 2.32, -0.08], [0, 2.38, -0.27], [0, 2.28, -0.42], [0, 2.12, -0.52]]), f.len([0.07, 0.1, 0.075, 0.015]), "accent", o);
}

function knight(b, w, P) {
  const { S, f } = P;
  face(b, w, f);
  const bare = w.hat || w.crown;
  // Under a helmet only the fringe and the side locks show.
  hair(b, bare ? w.hair || "short" : "helmet", f);
  clothes(b, S);
  armour(b, S);
  belt(b, S);
  hands(b, S, "leather", "leather");
  boots(b, S, { cuffs: "leather light" });
  if (!bare) {
    helmet(b, f, { size: [0.505, 0.45, 0.47], colour: "steel" });
    crest(b, f);
  }
}

function ninja(b, w, P) {
  const { S, f } = P;
  face(b, w, f, { covered: true });
  // A hat in place of the hood has hair under it, not a bare skull.
  if (w.hat) hair(b, w.hair || "short", f);
  clothes(b, S);
  b.limb("neck cloth", S(0, 1.12, 0), S(0, 1.34, 0.005), [0.17, 0.15], "shirt", { mesh: "suit", bone: "chest", blend: 0.04 });
  b.mesh("mask", { over: "body", look: "soft", thick: 0.026, sink: 0.04, fine: 1.8 });
  b.part("mask", "box", { at: f(0, 1.44, 0.3), size: f.len([0.38, 0.135, 0.3]), round: 0.1 * f.k }, "shirt", { mesh: "mask", bone: "head" });
  if (!w.hat) helmet(b, f, { size: [0.475, 0.455, 0.455], colour: "shirt", open: [0.33, 0.215, 0.42], look: "soft" });
  b.mesh("band", { swept: true });
  const y = f(0, 1.92, 0)[1];
  const ring = w.hat ? b.around([0, y, 0], 0.012, { count: 12 }) : circle(y, f(0, 0, -0.005)[2], 0.45 * f.k, 0.435 * f.k, 14);
  b.curve("headband", ring, ring.map(() => 0.045 * f.k), "accent", { mesh: "band", loop: true, flat: 0.5, bone: "head" });
  for (const [x, low] of [[0.12, 1.72], [-0.05, 1.62]]) {
    b.curve("band tail", [ring[ring.length / 2], f(x, 1.84, -0.62), f(x * 1.8, low, -0.66)], f.len([0.05, 0.055, 0.02]), "accent", { mesh: "band", flat: 0.4, bone: "head" });
  }
  belt(b, S, "accent", false);
  hands(b, S, "shoes", "accent");
  boots(b, S, { sole: "accent" });
}

function astronaut(b, w, P) {
  const { S, f } = P;
  face(b, w, f);
  clothes(b, S, { puff: 1.15 });
  hands(b, S, "gloves", "accent");
  boots(b, S, { cuffs: "accent", sole: "gloves", fat: 1.14 });
  belt(b, S, "accent", false);
  b.mesh("panel", { look: "shiny" });
  const z = b.front(0, S.y(1.03), 0.25, "suit");
  b.part("panel", "box", { at: [0, S.y(1.03), z], size: [0.13, 0.09, 0.04], round: 0.025 }, "panel", { mesh: "panel", bone: "chest" });
  b.mesh("buttons", { look: "glow" });
  for (const x of [-0.06, 0, 0.06]) b.ball("button", [x, S.y(1.03), z + 0.042], 0.022, x ? "accent" : "gold", { mesh: "buttons", bone: "chest" });
  if (w.hat || w.crown) {
    hair(b, w.hair || "short", f);
    return;
  }
  helmet(b, f, { size: [0.54, 0.5, 0.51], colour: "shirt", open: [0.37, 0.295, 0.45], look: "shiny", under: 1.14, round: 0.28, at: 1.665 });
  b.mesh("trim", { look: "metal", swept: true });
  // The collar sits in the bottom of the helmet, on the shoulders of the suit.
  const collar = circle(f(0, 1.31, 0)[1], f(0, 0, -0.005)[2], 0.285 * f.k, 0.27 * f.k, 14);
  b.curve("neck ring", collar, collar.map(() => 0.07), "accent", { mesh: "trim", loop: true, flat: 0.7, bone: "head" });
  // The rim is laid on the very edge of the opening, so that it is part of the helmet.
  const rim = [...Array(16).keys()].map((i) => {
    const a = (i / 16) * 2 * Math.PI;
    const at = (far) => f(Math.sin(a) * far, 1.665 + Math.cos(a) * far, 0);
    let low = 0.15, high = 0.55;
    for (let n = 0; n < 12; n += 1) {
      const mid = (low + high) / 2, [x, y] = at(mid);
      if ((b.hit([x, y, 3], [0, 0, -1], "helmet")?.[2] ?? 1) > f(0, 0, 0.05)[2]) high = mid; else low = mid;
    }
    const [x, y] = at(high + 0.008);
    return [x, y, b.front(x, y, f(0, 0, 0.3)[2], "helmet") - 0.008];
  });
  b.curve("visor rim", rim, rim.map(() => 0.032 * f.k), "gold", { mesh: "trim", loop: true, bone: "head" });
  b.mesh("aerial", { swept: true });
  b.limb("aerial", f(0.45, 1.92, -0.05), f(0.55, 2.35, -0.1), [0.02, 0.014], "steel", { mesh: "aerial", bone: "head" });
  b.limb("aerial tip", f(0.55, 2.35, -0.1), f(0.56, 2.39, -0.1), [0.045, 0.045], "accent", { mesh: "aerial", bone: "head" });
}

export const ARMOURED = { knight, ninja, astronaut };
