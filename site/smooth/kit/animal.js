// An animal put together: a body plan, a head on it, then tail, wings and everything else asked.
import { softBody, scalyBody, headFrame } from "./biped.js";
import { fourBody, blanket } from "./four.js";
import { birdBody, sideWings } from "./bird.js";
import { HEADS } from "./heads.js";
import { LIZARDS } from "./heads-lizard.js";
import { BETWEEN } from "./kinds.js";
import { wings } from "./wings.js";
import { tail } from "./tails.js";
import { horns, spikes } from "./spikes.js";
import { softBelly, plates, stripes, spots } from "./marks.js";
import { extras } from "./extras.js";

function bodyOf(b, w, spec, shape) {
  let plan = spec.body;
  if (w.legCount === 4 && plan === "soft") plan = "four";
  if (w.legCount === 2 && plan === "four") plan = "soft";
  if (plan === "bird") return birdBody(b, w, shape);
  const claws = w.kind === "cat" ? false : w.mood === "scary";
  const body = plan === "scaly" ? scalyBody(b, shape) : plan === "four" ? fourBody(b, shape) : softBody(b, { ...shape, claws, feet: spec.feet });
  const f = body.frame ? body.frame(shape.headK) : headFrame(body.S, body.head.source, shape.headK, body.head.ry);
  const scaly = plan === "scaly";
  const eye = (scaly ? LIZARDS : HEADS)[w.kind](b, w, f);
  const middle = scaly ? [0, 1.82, 0.08] : [0, 1.52, 0];
  return { ...body, eye, f, head: { at: f(...middle), rx: 0.6 * f.k, ry: 0.5 * f.k, r: 0.55 * f.k } };
}

/** Where the middle row of spikes stands: over the head and down the back. */
function spikeRow(body, w) {
  const { head, torso } = body, at = head.at;
  const onHead = (w.hat || w.crown ? [1.05, 1.6] : [0.1, 0.62, 1.12, 1.66]).map((a, i) => (
    { middle: at, dir: [0, Math.cos(a), -Math.sin(a)], size: [1, 1.05, 1, 0.9][i] * body.f.k, bone: "head" }));
  if (body.fourLegs) return [...onHead, ...[0.02, -0.2, -0.42].map((z) => ({ middle: [0, torso.at[1], z], dir: [0, 1, -0.1], size: 0.85, bone: "chest" }))];
  return [...onHead, ...[0.28, 0.06, -0.16].map((dy, i) => ({ middle: [0, torso.at[1] + dy, 0], dir: [0, 0.12, -1], size: 0.95 - i * 0.09, bone: "chest" }))];
}

export function animal(b, w, spec, shape, rand) {
  const body = bodyOf(b, w, spec, shape);
  const has = (key) => w[key] ?? spec[key];
  const bird = w.kind === "bird";
  if (w.kind === "dragon") plates(b, body.belly ?? { at: [0, body.torso.at[1], 0.4], size: [0.2, 0.3, 0.2] });
  else if (body.belly) softBelly(b, body.belly);
  if (w.tail !== false && spec.tail !== "none") tail(b, spec.tail, body.tailRoot, body.k, w.tail);
  if (bird) sideWings(b, body);
  const wing = w.wings ?? spec.wings;
  if (wing && !(bird && wing === "feather")) {
    const root = body.wingRoot ? body.wingRoot() : [0.16 * body.k, body.wingY, b.back(0.16, body.wingY, -0.3) + 0.02];
    wings(b, wing, { root, k: body.k * (w.kind === "dragon" ? 1 : 0.9) });
    if (wing === "skin" && w.kind === "dragon") {
      b.paint("wing deep", "ball", { at: [root[0] + 0.28, root[1] + 0.12, root[2] - 0.09], size: [0.34, 0.34, 0.4] }, { mesh: "membrane", soft: 0.45, mirror: true });
    }
  }
  if (has("horns")) {
    const eared = !["dragon", "dinosaur", "bird"].includes(w.kind);
    horns(b, body.f, { x: eared ? 0.14 : w.hat ? 0.38 : 0.24, size: eared ? 0.7 : 1 });
  }
  if (has("spikes")) spikes(b, spikeRow(body, w));
  if (has("stripes")) stripes(b, body.head, body.torso);
  if (has("spots")) spots(b, body.head, body.torso, rand);
  if (w.kind === "dragon" || w.kind === "dinosaur") scales(b, body);
  if (w.cape && body.fourLegs) blanket(b, body.torso.at[1] - 0.68);
  extras(b, w, spec, body, BETWEEN[w.kind] === undefined ? undefined : BETWEEN[w.kind] * (body.f?.k ?? 1));
}

/** Fine scales over a lizard's hide, kept off its face and belly. */
function scales(b, body) {
  const { head, torso } = body, k = body.f.k;
  b.recipe.meshes.body.pattern = {
    name: "scales", size: 0.1, depth: 0.005, clear: [
      { at: [0, head.at[1] - 0.06 * k, head.at[2] + 0.54 * k], r: 0.42 * k, soft: 0.34 }, { at: [0, torso.at[1], 0.46], r: 0.4, soft: 0.08 },
      { at: [0, head.at[1] - 0.57 * k, 0.4], r: 0.22, soft: 0.1 },
    ].map((c) => ({ ...c, at: c.at.map((v) => Math.round(v * 1000) / 1000) })),
  };
}
