// A creature put together: its own frame first, then the tail, wings, horns, marks and things.
import { stretch } from "./biped.js";
import { frame } from "./builder.js";
import { holding } from "./limbs.js";
import { wings } from "./wings.js";
import { tail } from "./tails.js";
import { horns, spikes } from "./spikes.js";
import { stripes, spots } from "./marks.js";
import { extras } from "./extras.js";

/** Spikes over the top of the head and down the back of the body. */
function row({ head, torso, k }, mesh, hat) {
  const top = (hat ? [1.1, 1.7] : [0.15, 0.65, 1.15, 1.7]).map((a) => (
    { middle: head.at, dir: [0, Math.cos(a), -Math.sin(a)], size: 0.95 * k, bone: "head", mesh }));
  return [...top, ...[0.12, -0.12].map((dy) => ({ middle: torso.at, dir: [0, dy, -1], size: 0.8 * k, bone: "chest", mesh }))];
}

export function creature(b, w, spec, shape, rand) {
  b.recipe.plan = w.kind.replace(" ", "-");
  const chub = Math.min(1.45, shape.chub * shape.fat);
  const P = stretch(shape.legK, chub, 0.5);
  const body = spec.build(b, w, { ...shape, chub, P, held: holding(w), rand });
  const cover = body.cover ?? "body";
  if (body.tailRoot && (spec.tail || w.tail === "long" || w.tail === "short") && w.tail !== false) {
    tail(b, spec.tail || "cat", body.tailRoot, body.tailK ?? body.k, w.tail);
  }
  const wing = w.wings ?? spec.wings;
  if (wing) wings(b, wing, { root: body.wingRoot, k: 0.9 * body.k });
  if (w.horns ?? spec.horns) {
    const { at, ry } = body.head, k = body.hornK ?? body.k * 0.85;
    horns(b, frame([at[0], at[1] + ry * 0.6, at[2]], k, [0, 2.0, 0]), { x: w.hat || w.crown ? 0.36 : 0.24, size: 0.8, on: cover });
  }
  if (w.spikes) spikes(b, body.spikes ?? row(body, cover, w.hat || w.crown));
  // A bee's rings are its stripes: the marks of a cat have no place on it.
  if (w.stripes && w.kind !== "bee") stripes(b, body.head, body.torso, cover);
  if (w.spots) spots(b, body.head, body.torso, rand, "stripe", cover);
  // Where no arm has a hand bone, what is held moves on one of its own.
  const held = holding(w);
  if ((held.r || held.l) && !b.has("hand")) b.bone("hand", "chest", body.hands.l, true);
  extras(b, w, spec, body);
  // A bow's notch would be lost inside a round paw; the string holds to the bow without it.
  b.recipe.parts = b.recipe.parts.filter((p) => p.id !== "nock");
}
