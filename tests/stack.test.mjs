import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { askedScale, fitScale, plan } from "../site/stack.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const golden = JSON.parse(fs.readFileSync(path.join(__dirname, "plan_golden.json"), "utf8"));

const TOL = 1e-4;

test("plan_golden.json has 30 cases", () => {
  assert.equal(golden.cases.length, 30);
});

for (const tc of golden.cases) {
  test(`golden: ${tc.name}`, () => {
    const slices = plan(tc.meta, tc.turn, tc.scale, tc.frame);
    assert.equal(slices.length, tc.meta.count);
    const s = slices[tc.z];
    assert.equal(s.sx, tc.expected.sx, "sx");
    assert.equal(s.sy, tc.expected.sy, "sy");
    assert.equal(s.sw, tc.expected.sw, "sw");
    assert.equal(s.sh, tc.expected.sh, "sh");
    for (let i = 0; i < 6; i += 1) {
      assert.ok(
        Math.abs(s.m[i] - tc.expected.m[i]) <= TOL,
        `m[${i}]: got ${s.m[i]}, expected ${tc.expected.m[i]}`
      );
    }
  });
}

test("a viewer without ?scale opens large, never at 1x", () => {
  const meta = { slice_w: 14, slice_h: 8, count: 22 };
  assert.equal(askedScale(new URLSearchParams("")), null);
  assert.equal(askedScale(new URLSearchParams("scale=")), null);
  assert.equal(askedScale(new URLSearchParams("scale=abc")), null);
  assert.equal(askedScale(new URLSearchParams("scale=4")), 4);
  assert.equal(askedScale(new URLSearchParams("scale=99")), 8);
  assert.equal(fitScale(meta, 358, 360), 6);
  assert.equal(fitScale({ slice_w: 64, slice_h: 64, count: 64 }, 358, 360), 2);
  assert.equal(fitScale({ slice_w: 500, slice_h: 500, count: 64 }, 358, 360), 1);
});
