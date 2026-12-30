// A person put together: the body, the outfit of the kind, then everything else asked.
import { frame } from "./builder.js";
import { personBody } from "./person.js";
import { beard } from "./hair.js";
import { ARMOURED } from "./outfits.js";
import { CLOTHED } from "./outfits-cloth.js";
import { wings } from "./wings.js";
import { tail } from "./tails.js";
import { horns, spikes } from "./spikes.js";
import { stripes, spots } from "./marks.js";
import { extras } from "./extras.js";

export function person(b, w, spec, shape, rand) {
  const body = personBody(b, w, shape);
  ({ ...ARMOURED, ...CLOTHED })[w.kind](b, w, body);
  // The wizard brings his own; a ninja's mask covers where one would grow.
  if (w.beard && !["wizard", "ninja"].includes(w.kind)) beard(b, body.f, w.age === "old" ? 1.35 : 1);
  if (w.wings) wings(b, w.wings, { root: [0.14, body.wingY, b.back(0.14, body.wingY, -0.25, "torso") + 0.02], k: 0.9 });
  if (w.tail === "long" || w.tail === "short") tail(b, "cat", [0, body.tailRoot[1], b.back(0, body.tailRoot[1], -0.2, "torso") + 0.04], 1, w.tail);
  // Horns are measured from above a person's head, not from an animal's.
  if (w.horns) horns(b, frame([0, body.head.at[1] + 0.4, 0], 0.8 * body.f.k), { x: 0.26, size: 0.8 });
  if (w.spikes) spikes(b, [0.25, 0.05, -0.15].map((dy) => ({ middle: [0, body.torso.at[1] + dy, 0], dir: [0, 0.12, -1], size: 0.8, bone: "chest" })));
  // Stripes and spots go on the skin of a person: brow and cheeks.
  if (w.stripes) stripes(b, body.head, { at: body.head.at, r: body.head.r });
  if (w.spots) spots(b, body.head, body.head, rand, "brow");
  extras(b, w, spec, body);
}
