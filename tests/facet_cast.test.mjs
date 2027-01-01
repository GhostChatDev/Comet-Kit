import test from "node:test";
import assert from "node:assert/strict";
import { CAST, GROUPS } from "../site/facet/cast.js";
import { CAST as medieval } from "../site/facet/cast-medieval.js";
import { CAST as modern } from "../site/facet/cast-modern.js";

test("the library holds every person, each with an id of its own on a shelf that is there", () => {
  assert.equal(new Set(CAST.map((c) => c.id)).size, CAST.length);
  for (const c of CAST) assert.ok(GROUPS.some(([g]) => g === c.group), c.group);
  for (const c of [...medieval, ...modern]) assert.ok(CAST.some((in_) => in_.make === c.make), c.name);
});
