// Low poly people for an AI: read the words, look at the person from all sides, save a GLB with its moves.
import { build, fileOf } from "../site/facet/hero.js";
import { makePerson } from "../site/facet/person-make.js";
import { personGuide } from "../site/facet/person-guide.js";
import { MOVES, stand } from "../site/smooth/sculpt/person-moves.js";
import { drawModel, reachOf } from "../tools/model_picture.mjs";
import { encodePng } from "./png.mjs";

export const isPerson = (recipe) => Boolean(recipe) && typeof recipe === "object" && recipe.kind === "person";
export const personSpecs = (recipeProp) => [
  { name: "make_person", description: "Make a low poly person (a woman, a man or a child, with clothes, a hat and things in the hands) and save a GLB with 37 bones and the moves idle, walk, strike, guard, jab, cross, kick, block and hit, ready for Godot. Read get_guide with kind person first. Example: {\"recipe\":{\"kind\":\"person\",\"name\":\"Smith\",\"body\":\"man\",\"build\":\"strong\",\"top\":{\"style\":\"tank\",\"colour\":\"#7a4b32\"},\"right\":{\"style\":\"hammer\"}}}",
    inputSchema: { type: "object", properties: { recipe: recipeProp("The person recipe") }, required: ["recipe"], additionalProperties: false } },
];
export const personRules = () => personGuide();

const spin = ([x, y, z, w], v) => { const t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };
/** The meshes as the person stands, for the picture: each point goes with its bones. */
function standing(made, person) {
  const at = new Map(made.bones.map((b) => [b.name, b.at])), pose = stand(made.bones, { ...MOVES.idle.pose(0), ...person.hold?.idle });
  return made.meshes.map((m) => {
    const position = new Float32Array(m.positions.length);
    m.weights.forEach((own, i) => { for (const [bone, share] of own) { const { at: to, q } = pose.get(bone), from = at.get(bone), v = spin(q, [0, 1, 2].map((k) => m.positions[i * 3 + k] - from[k])); for (let k = 0; k < 3; k += 1) position[i * 3 + k] += (v[k] + to[k]) * share; } });
    const own = m.colour.map((c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return { position, color: Float32Array.from({ length: position.length }, (_, i) => own[i % 3]) };
  });
}
const WIDE = 220, HIGH = 340, SIDES = [0, -0.78, -1.57, Math.PI];
/** Four sides beside each other: the front, a corner, the side, the back. */
function picture(made, person) {
  const meshes = standing(made, person), all = new Uint8Array(WIDE * SIDES.length * HIGH * 4), pitch = 0.1;
  const reach = SIDES.map((yaw) => reachOf(meshes, { yaw, pitch })), scale = Math.min(...reach.map(([a, b]) => Math.min((WIDE - 12) / (b[0] - a[0]), (HIGH - 12) / (b[1] - a[1]))));
  SIDES.forEach((yaw, n) => {
    const [a, b] = reach[n], one = drawModel(meshes, { width: WIDE, height: HIGH, yaw, pitch, fine: 2, frame: { scale, middle: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] } });
    for (let y = 0; y < HIGH; y += 1) for (let x = 0; x < WIDE; x += 1) { const from = (y * WIDE + x) * 4, to = (y * WIDE * SIDES.length + n * WIDE + x) * 4, k = one[from + 3] / 255; [200, 205, 195].forEach((ground, c) => { all[to + c] = Math.round(one[from + c] * k + ground * (1 - k)); }); all[to + 3] = 255; }
  });
  return encodePng(WIDE * SIDES.length, HIGH, all);
}
const about = (got, made) => ({ name: got.recipe.name, body: got.recipe.body, tallM: got.recipe.tall ?? undefined, triangles: made.report.triangles, colours: made.report.colours, moves: made.report.moves, ...(got.warnings.length ? { warnings: got.warnings, note: "Mend what the warnings say, or tell the user it was left out." } : {}) });

/** check_recipe (no picture) and look. */
export function lookAtPerson(recipe, withImage) {
  const got = makePerson(recipe);
  if (got.problem) return got;
  const made = build(got.person);
  return withImage ? { image: picture(made, got.person), text: `${JSON.stringify(about(got, made))} Seen from the front, a corner, the side and the back. Is it clear who it is? Do colours that touch differ in lightness?` } : { text: JSON.stringify({ ok: true, ...about(got, made) }) };
}
export async function runMakePerson(recipe, base, write) {
  const got = makePerson(recipe);
  if (got.problem) return got;
  const made = build(got.person), glb = await fileOf(made, got.recipe.name);
  const glbPath = write(`${base}.glb`, glb).path, recipePath = write(`${base}_person.json`, new TextEncoder().encode(`${JSON.stringify(recipe)}\n`)).path;
  return { text: JSON.stringify({ glbPath, recipePath, ...about(got, made), sizeBytes: glb.length, use: "Open it in Godot: idle and walk go round, strike plays once. It looks to +z." }), image: picture(made, got.person) };
}
