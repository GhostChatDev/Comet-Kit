// The new body: every slider still moves it at least 1.5 mm, and the rebuild steps name the right script.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { SLIDERS, readKit, buildPerson } from "../site/person-kit.js";

test("every slider moves the body at least 1.5 mm, both ways", () => {
  const b = fs.readFileSync(new URL("../site/assets/people/kit.glb", import.meta.url));
  const kit = readKit(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  const corners = (sliders) => buildPerson(kit, { sliders }, { morphs: [] }).meshes.flatMap((m) => [...m.positions]);
  const plain = corners({});
  for (const { id } of SLIDERS) for (const v of [-1, 1]) {
    const far = corners({ [id]: v }).reduce((m, x, i) => Math.max(m, Math.abs(x - plain[i])), 0);
    assert.ok(far > 0.0015, `${id} ${v} moves ${far} m`);
  }
});

test("the script the rebuild steps name is the one that writes the body file", () => {
  const source = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
  const named = /then node (tools\/\S+\.mjs)/.exec(source("tools/newbody.mjs"))?.[1];
  assert.ok(named, "the steps name a script");
  assert.match(source(named), /writeFileSync\(`\$\{OUT\}kit\.glb`/);
});
