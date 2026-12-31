// Words to a person with bones and moves: what is understood, and that the file holds together.
import test from "node:test";
import assert from "node:assert/strict";
import { personFromWords } from "../site/smooth/sculpt/person-words.js";
import { bonesOf, weightsOf } from "../site/smooth/sculpt/person-bones.js";
import { MOVES, movesOf, stand } from "../site/smooth/sculpt/person-moves.js";
import { personFromText } from "../site/smooth/sculpt/person-file.js";
import { makePerson } from "../site/smooth/sculpt/body-make.js";
import { PEOPLE } from "../site/smooth/sculpt/body-people.js";

test("a sentence gives age, build, hair, beard and clothes", () => {
  const { person: p, unknown } = personFromWords("a tall old man with a white beard and a red jacket");
  assert.equal(p.body.sex, "m");
  assert.ok(p.body.age >= 65 && p.body.height > 1.85 && p.look.beard);
  assert.ok(p.look.cloth[0] > 2 * p.look.cloth[2] && p.look.hairColour.every((v) => v > 150));
  assert.deepEqual(unknown, []);
});

test("a colour belongs to the thing after it, and no means no", () => {
  const { person: p } = personFromWords("young woman, dark skin, black hair in a bun, green eyes, yellow coat, blue trousers");
  assert.equal(p.look.hair, "bun");
  assert.ok(p.look.skin[0] < 135 && p.look.iris[1] > p.look.iris[0] && p.look.cloth[0] > 150 && p.look.trousers[2] > p.look.trousers[0]);
  assert.equal(personFromWords("an old man without a beard").person.look.beard, false);
  assert.equal(personFromWords("a woman with a beard").person.look.beard, false);
});

test("what is not understood is said, everybody is grown, strange input does no harm", () => {
  assert.deepEqual(personFromWords("a man with a jetpack").unknown, ["jetpack"]);
  assert.ok(personFromWords("a boy of 9 years").person.body.age >= 18);
  for (const odd of ["", null, undefined, "!!!", "constructor __proto__ toString", "🙂", "red red red", "a ".repeat(9000)]) {
    const { person: p } = personFromWords(odd);
    assert.ok(Object.values(p.body).every((v) => typeof v === "string" || Number.isFinite(v)) && p.look.cloth.every(Number.isFinite), String(odd).slice(0, 20));
  }
});

test("the same words give the same person, other words another", () => {
  assert.deepEqual(personFromWords("a strong man"), personFromWords("a strong man"));
  assert.notDeepEqual(personFromWords("a strong man", { seed: 1 }).person.face, personFromWords("a strong man", { seed: 2 }).person.face);
});

const person = makePerson(PEOPLE[1]), bones = bonesOf(person);

test("bones: parents come first, left mirrors right, every weight has its bone", () => {
  const seen = new Set();
  for (const b of bones) { assert.ok(!b.parent || seen.has(b.parent), b.name); seen.add(b.name); }
  for (const b of bones.filter((x) => x.name.endsWith("_l"))) assert.ok(Math.abs(b.at[0] + bones.find((x) => x.name === b.name.replace("_l", "_r")).at[0]) < 1e-9);
  for (const list of person.weights) for (const [bone] of list) assert.ok(seen.has(bone), bone);
  const boot = { name: "boot_l", positions: [0.1, 0.01, 0, 0.1, person.measure.y.ankle + 0.1, 0] };
  assert.deepEqual(weightsOf(boot, person), [[["foot_l", 1]], [["shin_l", 1]]]);
});

test("moves go round without a jump, a sole is always on the ground, knees bend the right way", () => {
  for (const { name, tracks } of movesOf(bones, person)) {
    for (const { bone, path, values } of tracks) {
      const wide = path === "rotation" ? 4 : 3;
      for (let k = 0; k < wide; k += 1) assert.ok(Math.abs(values[k] - values[values.length - wide + k]) < 1e-9, `${name} ${bone}`);
      if (path === "rotation") for (let i = 0; i < values.length; i += 4) assert.ok(Math.abs(Math.hypot(...values.slice(i, i + 4)) - 1) < 1e-6);
    }
    for (let t = 0; t < 1; t += 0.05) {
      const world = stand(bones, MOVES[name].pose(t)), knee = world.get("shin_l").at, hip = world.get("thigh_l").at, foot = world.get("foot_l").at;
      // The knee is never behind the line from hip to ankle.
      const along = (hip[1] - knee[1]) / (hip[1] - foot[1]);
      assert.ok(knee[2] >= hip[2] + (foot[2] - hip[2]) * along - 0.012, `${name} at ${t.toFixed(2)}`);
    }
  }
});

test("the strike: a closed fist lands in front of the chest, and he ends as he began", () => {
  const at = (t) => stand(bones, MOVES.strike.pose(t)), far = (w) => w.get("hand_r").at[2] - w.get("chest").at[2], hit = at(0.43);
  assert.ok(far(hit) > 0.35 && far(at(0.27)) < 0.05, `${far(hit)} ${far(at(0.27))}`);
  assert.ok(Math.abs(hit.get("hand_r").at[1] - hit.get("upperarm_r").at[1]) < 0.12);
  const tip = (w) => Math.hypot(...[0, 1, 2].map((k) => w.get("index2_r").at[k] - w.get("hand_r").at[k]));
  assert.ok(tip(hit) < tip(at(0)), "the knuckles do not fold");
  assert.deepEqual(MOVES.strike.pose(1), MOVES.strike.pose(0));
  const rest = MOVES.idle.pose(0), start = MOVES.strike.pose(0);
  for (const bone of ["hips", "chest", "head", "hand_r", "foot_l", "foot_r"]) for (let k = 0; k < 4; k += 1) assert.ok(Math.abs(rest[bone][k] - start[bone][k]) < 0.04, bone);
});

test("the file: one skin, 37 bones, three moves, all numbers in range", async () => {
  const { file } = await personFromText("a man", { size: 64, wearSize: 64 }), view = new DataView(file.buffer);
  const long = view.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(file.subarray(20, 20 + long)));
  assert.equal(view.getUint32(8, true), file.length);
  assert.equal(json.skins[0].joints.length, 37);
  assert.deepEqual(json.animations.map((a) => a.name), ["idle", "walk", "strike"]);
  assert.equal(json.buffers[0].byteLength, file.length - 28 - long);
  for (const p of json.meshes[0].primitives) {
    const at = json.accessors[p.attributes.WEIGHTS_0], from = 28 + long + json.bufferViews[at.bufferView].byteOffset;
    for (let i = 0; i < at.count * 4; i += 4) assert.equal(file[from + i] + file[from + i + 1] + file[from + i + 2] + file[from + i + 3], 255);
  }
});

test("the flat file has plain named colours, no pictures, and the same bones", async () => {
  const { file, meshes } = await personFromText("a man with a red jacket and blue trousers", { size: 64, wearSize: 64, flat: true }), view = new DataView(file.buffer);
  const json = JSON.parse(new TextDecoder().decode(file.subarray(20, 20 + view.getUint32(12, true))));
  assert.ok(!json.images && !json.textures && json.materials.length <= 32 && json.skins[0].joints.length === 37);
  assert.equal(new Set(json.materials.map((m) => m.name)).size, json.materials.length, "two materials of one name");
  const body = meshes.filter((m) => m.kind === "wear" && m.name === "body").map((m) => m.colour);
  assert.ok(body.some(([r, , b]) => r > 1.5 * b) && body.some(([r, , b]) => b > r), JSON.stringify(body));
});

test("curly hair is real curls that stand clear of the face", async () => {
  const { sculptCurls } = await import("../site/smooth/sculpt/hair-curls.js");
  const { frame } = await import("../site/smooth/sculpt/hair-flow.js");
  const { hairOf } = await import("../site/smooth/sculpt/hair-people.js");
  assert.equal(personFromWords("a man with short black curly hair").person.look.hair, "coils");
  assert.equal(personFromWords("a short man with an afro").person.look.hair, "afro");
  for (const hair of ["curls", "afro"]) {
    const F = frame(person.field), made = sculptCurls(F, hairOf({ look: { hair, hairColour: [60, 40, 30] } }), { detail: 0.4 }), mesh = made.done ? made.done() : made, { centre: c, H } = person.field;
    assert.ok(mesh.indices.length / 3 < 16000 && mesh.positions.every(Number.isFinite), hair);
    let over = 0;
    for (let i = 0; i < mesh.positions.length; i += 3) { const [x, y, z] = [0, 1, 2].map((k) => (mesh.positions[i + k] - c[k]) / H); if (z > 0.25 && Math.abs(x) < 0.2 && y < 0.02) over += 1; }
    assert.equal(over, 0, `${hair}: ${over} points before the eyes`);
    const bold = sculptCurls(F, hairOf({ look: { hair, bold: true, hairColour: [60, 40, 30] } }), { detail: 1 }), fine = sculptCurls(F, hairOf({ look: { hair, hairColour: [60, 40, 30] } }), { detail: 1 }), size = (m) => (m.done ? m.done() : m).indices.length;
    assert.ok(size(bold) < size(fine) * 0.55, `${hair}: bold curls are few`);
    // The curls' tips are closed: the last ring of each tube is hardly wider than a point.
    for (const m of [fine, bold].map((q) => (q.done ? q.done() : q))) {
      const uses = new Map(), key = (v) => [0, 1, 2].map((k) => Math.round(m.positions[v * 3 + k] * 2e5)).join();
      for (let t = 0; t < m.indices.length; t += 3) for (let k = 0; k < 3; k += 1) { const a = key(m.indices[t + k]), b = key(m.indices[t + ((k + 1) % 3)]); if (a !== b) { const e = a < b ? `${a}|${b}` : `${b}|${a}`; uses.set(e, (uses.get(e) || 0) + 1); } }
      const rims = [...uses].filter(([, n]) => n === 1).map(([e]) => e.split("|").map((p) => p.split(",").map((v) => v / 2e5))).filter(([a]) => a[1] > person.measure.y.chin);
      const wide = rims.map(([a, b]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])).sort((x, y) => x - y);
      assert.ok(wide[Math.floor(wide.length * 0.3)] < 0.0012, `${hair}: no closed tips`);
    }
  }
});
