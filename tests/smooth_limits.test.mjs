// A recipe too big to build is refused at once, with one sentence that says what to make smaller.
import test from "node:test";
import assert from "node:assert/strict";
import { checkRecipe } from "../site/smooth/rules.js";
import { makeMeshes } from "../site/smooth/skin.js";
import { surfaceNets } from "../site/smooth/nets.js";
import { makeMeter, TOO_MUCH } from "../site/smooth/limits.js";
import { makeField } from "../site/smooth/field.js";
import { small } from "./smooth_helpers.mjs";

const colour = "#1f6fb0";
const mk = (parts, meshes) => ({ smooth: 1, meshes, parts });
const ball = (id, size, at = [0, 0, 0], mesh = "b") => ({ id, mesh, shape: "ball", at, size, colour });
const flat = (id, w, thick) => ({ id, mesh: "b", shape: "sheet", points: [[-w, 0, -w], [w, 0, -w], [w, 0, w], [-w, 0, w]], thick, colour });

const TOO_BIG = {
  "a vast thin sheet": [mk([flat("s", 10, 0.004)]), /thinnest part thicker/],
  "a sheet of two units, very thin": [mk([flat("s", 0.5, 0.004)]), /thinnest part thicker/],
  "a glint beside a big glow ball": [mk([ball("p", [2, 2, 2]), ball("q", [0.001, 0.001, 0.001])], { b: { look: "glow" } }), /mesh 'b'/],
  "a fine big ball": [mk([ball("p", [4, 4, 4])], { b: { fine: 6 } }), /'fine'/],
  "160 big balls": [mk(Array.from({ length: 160 }, (_, i) => ball(`p${i}`, [3, 3, 3], [(i % 10) - 5, (i >> 4) - 5, 0]))), /mesh 'b'/],
  "the largest ball": [mk([ball("p", [10, 10, 10])]), /smaller/],
  "scales too fine for a big body": [mk([ball("p", [3, 3, 3])], { b: { pattern: { name: "scales", size: 0.02 } } }), /pattern 'size'/],
};

for (const [name, [recipe, words]] of Object.entries(TOO_BIG)) {
  test(`${name} is refused before the work starts`, () => {
    const start = performance.now();
    const faults = checkRecipe(recipe);
    assert.equal(faults.length, 1, faults.join());
    assert.match(faults[0], words);
    assert.throws(() => makeMeshes(recipe), words);
    assert.ok(performance.now() - start < 1000);
  });
}

test("a very large triangle budget does not make the net larger without end", () => {
  const start = performance.now();
  const made = makeMeshes(small(), { triangles: 1e9 });
  assert.ok(made.triangles > 30000 && made.triangles <= 60000, String(made.triangles));
  assert.ok(performance.now() - start < 30000);
});

test("one net stops by itself at its most cells", () => {
  assert.throws(() => surfaceNets((x, y) => y, [-10, -0.1, -10, 10, 0.1, 10], 0.01), { message: TOO_MUCH });
});

test("the work is counted and stops at its most", () => {
  const meter = makeMeter(100), { distance } = makeField(small(), meter).mesh("body");
  assert.throws(() => { for (let i = 0; i < 200; i += 1) distance(0.4, 0.7, 0); }, { message: TOO_MUCH });
  assert.ok(meter.used > 100 && meter.used < 110);
});

test("swept parts past the triangle budget are refused before they are shaded", () => {
  const points = [[1, 0, 0], [3, 0, 0], [3, 2, 0], [1, 2, 0]];
  const recipe = mk(Array.from({ length: 160 }, (_, i) => ({ id: `s${i}`, mesh: "b", shape: "sheet", points, thick: 0.02, mirror: true, colour })), { b: { swept: true } });
  const start = performance.now();
  assert.throws(() => makeMeshes(recipe), /triangles/);
  assert.ok(performance.now() - start < 3000);
});

test("a hundred big paints over each other are refused for their pictures", () => {
  const recipe = mk([ball("p", [0.6, 0.6, 0.6])]);
  recipe.paint = Array.from({ length: 100 }, () => ({ mesh: "b", colour, shape: "ball", at: [0, 0, 0.3], size: [2, 2, 2] }));
  assert.match(checkRecipe(recipe).join(), /fewer paints/);
});
