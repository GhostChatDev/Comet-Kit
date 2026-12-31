// The people in cloth: wizard, pirate, princess, farmer and kid.
import { face, clothes, hands, boots, belt } from "./person.js";
import { hair, beard } from "./hair.js";

/** A skirt from the waist, flared, with a level hem above the floor. */
function skirt(b, S, { top = 0.8, hem, wide, colour = "shirt" }) {
  b.mesh("skirt", { look: "soft", fine: 1.1 });
  const o = { mesh: "skirt", bone: "hips" };
  // The wide end sits at the hem and is cut level there, so it flares like cloth.
  b.limb("skirt", S(0, top, 0), [0, hem + 0.05, 0], [S.r(0.275), S.r(wide)], colour, o);
  b.part("hem", "box", { at: [0, hem - 0.4, 0], size: [1, 0.4, 1], round: 0.01 }, colour, { ...o, cut: true, blend: 0.015 });
}
const rows = (b, colour, S, heights, high = 0.022) => {
  for (const y of heights) b.paint(colour, "box", { at: S(0, y, 0), size: [0.7, high, 0.5] }, { mesh: "suit", soft: 0.005 });
};

function wizard(b, w, P) {
  const { S, f } = P;
  const bearded = w.age !== "baby" && w.age !== "young";
  // Behind a beard no mouth is drawn: its edge would show through the moustache.
  face(b, w, f, { covered: bearded });
  hair(b, w.hair || "long", f);
  if (bearded) beard(b, f, w.age === "old" ? 1.35 : 1);
  clothes(b, S);
  skirt(b, S, { hem: 0.14, wide: 0.37 });
  b.mesh("sleeves", { look: "soft", fine: 1.2 });
  const o = { mesh: "sleeves", mirror: true, bone: "forearm" };
  b.limb("sleeve", S(0.42, 0.95, 0.02), S(0.535, 0.815, 0.19), [0.095, 0.135], "shirt", o);
  b.ball("sleeve mouth", S(0.56, 0.78, 0.265), [0.085, 0.085, 0.085], "shirt", { ...o, cut: true, blend: 0.02 });
  belt(b, S, "accent");
  hands(b, S);
  boots(b, S);
  for (const [x, y] of [[0.19, 0.5], [-0.12, 0.36], [-0.17, 0.62], [0.08, 0.24]]) {
    b.dot("gold", [x, S.y(y), b.front(x, S.y(y), 0.3, "skirt")], 0.035, { mesh: "skirt", soft: 0.006 });
  }
}

function pirate(b, w, P) {
  const { S, f } = P;
  const eye = face(b, w, f, { patch: true });
  hair(b, w.hair || "tail", f);
  clothes(b, S);
  rows(b, "accent", S, [0.9, 1.0, 1.1, 1.2]);
  b.mesh("vest", { over: "suit", look: "soft", thick: 0.03, sink: 0.03, fine: 1.4 });
  b.ball("vest", S(0, 0.98, 0), S.r([0.4, 0.3, 0.34]), "vest", { mesh: "vest", bone: "chest" });
  b.part("vest opening", "cone", { from: S(0, 1.3, 0.3), to: S(0, 0.7, 0.3), r: 0.19 }, "vest", { mesh: "vest", cut: true, blend: 0.01 });
  if (!eye.one) {
    b.mesh("patch", { swept: true });
    const at = (x, y) => [x, y, b.front(x, y, 0.35) + 0.014];
    const points = [...Array(10).keys()].map((i) => at(-eye.x + Math.sin((i / 10) * 6.283) * eye.r * 1.2, eye.y + Math.cos((i / 10) * 6.283) * eye.r * 1.15));
    b.part("patch", "sheet", { points, thick: 0.035, through: true, hub: [-eye.x, eye.y, b.front(-eye.x, eye.y, 0.35) + 0.035] }, "dark", { mesh: "patch", bone: "head" });
    const round = [-1.0, -0.55, 0, 0.6, 1.2, 1.9, 2.5].map((a, i) => {
      const y = eye.y + eye.r * 0.9 + (i - 2) * 0.035;
      const p = b.out([0, y, 0], [Math.sin(a), 0, Math.cos(a)]);
      return [p[0] * 1.03, y, p[2] * 1.03 + 0.004];
    });
    b.curve("patch strap", round, round.map(() => 0.02), "dark", { mesh: "patch", flat: 0.6, bone: "head" });
  }
  belt(b, S, "leather");
  hands(b, S, "skin", "leather");
  boots(b, S, { shaft: 0.36, cuffs: "leather light" });
}

function princess(b, w, P) {
  const { S, f } = P;
  face(b, w, f);
  hair(b, w.hair || "long", f);
  clothes(b, S, { sleeves: "short" });
  skirt(b, S, { hem: 0.1, wide: 0.47 });
  b.mesh("puffs", { look: "soft", fine: 1.4 });
  b.ball("puff", S(0.31, 1.1, 0), [0.135, 0.12, 0.13], "accent", { mesh: "puffs", mirror: true, bone: "arm" });
  belt(b, S, "gold", false);
  b.mesh("jewel", { look: "shiny", swept: true });
  const y = S.y(1.17), z = b.front(0, y, 0.2, "suit") + 0.012;
  b.limb("brooch", [0, y, z - 0.015], [0, y, z + 0.008], [0.045, 0.04], "jewel", { mesh: "jewel", bone: "chest" });
  b.paint("gold", "box", { at: [0, 0.17, 0], size: [0.7, 0.028, 0.7] }, { mesh: "skirt", soft: 0.005 });
  hands(b, S);
  boots(b, S, { shaft: 0.18, sole: "accent" });
}

function farmer(b, w, P) {
  const { S, f } = P;
  face(b, w, f);
  hair(b, w.hair || "short", f);
  clothes(b, S);
  rows(b, "shirt deep", S, [0.99, 1.09, 1.19], 0.016);
  for (const x of [0.12, 0.3, 0.45]) b.paint("shirt deep", "box", { at: S(x, 1.05, 0), size: [0.014, 0.25, 0.5] }, { mesh: "suit", soft: 0.005, mirror: true });
  b.paint("legs", "box", { at: S(0, 0.93, 0.2), size: [0.16, S.y(1.06) - S.y(0.93), 0.2] }, { mesh: "suit", soft: 0.005 });
  b.mesh("braces", { swept: true });
  const strap = [[0.13, 1.04], [0.15, 1.14], [0.17, 1.22]].map(([x, y]) => [S(x, 0, 0)[0], S.y(y), b.front(S(x, 0, 0)[0], S.y(y), 0.18, "suit") + 0.008]);
  b.curve("brace", strap, [0.036, 0.034, 0.03], "legs", { mesh: "braces", mirror: true, flat: 0.45, bone: "chest" });
  b.mesh("buttons", { look: "metal", fine: 2 });
  b.ball("button", [strap[0][0], strap[0][1], strap[0][2] + 0.012], 0.033, "gold", { mesh: "buttons", mirror: true, bone: "chest" });
  belt(b, S, "legs", false);
  hands(b, S);
  boots(b, S);
}

function kid(b, w, P) {
  const { S, f } = P;
  face(b, w, f);
  // Under a hat no spikes stand up: they would come through it.
  hair(b, w.hair || (w.hat || w.crown ? "short" : "spiky"), f);
  clothes(b, S, { sleeves: "short", legs: "short" });
  b.paint("skin", "box", { at: S(0, 0.34, 0), size: [0.45, S.y(0.45) - S.y(0.34), 0.35] }, { mesh: "suit", soft: 0.006 });
  b.paint("accent", "box", { at: S(0, 1.05, 0), size: [0.3, 0.03, 0.5] }, { mesh: "suit", soft: 0.005 });
  b.paint("white", "box", { at: S(0, 0.995, 0), size: [0.3, 0.012, 0.5] }, { mesh: "suit", soft: 0.005 });
  hands(b, S);
  boots(b, S, { shaft: 0.2, sole: "white" });
}

export const CLOTHED = { wizard, pirate, princess, farmer, kid };
