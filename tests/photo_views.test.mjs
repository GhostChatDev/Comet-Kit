// Three views in, one model out: the backpack and tail come out, and a lantern is turned.
import test from "node:test";
import assert from "node:assert/strict";
import { makeFromViews, isThreeViews } from "../photo/views.mjs";
import { makeFromPicture } from "../photo/make.mjs";
import { frogViews, frogOne, lantern } from "./photo_views_things.mjs";

/** The farthest point towards the back, and its colour, between two heights (metres, model 1.7 tall). */
function behind({ positions: P, colors: C }, low, high) {
  let at = -1;
  for (let i = 0; i < P.length; i += 3) if (P[i + 1] >= low && P[i + 1] <= high && (at < 0 || P[i + 2] < P[at + 2])) at = i;
  return { z: P[at + 2], red: C[at] > C[at + 1] };
}

test("a backpack and a tail drawn in the side and back views stick out of the back", () => {
  const wide = frogViews();
  assert.equal(isThreeViews(wide), true);
  const full = makeFromViews({ wide }), bare = makeFromViews({ wide: frogViews(false) });
  // Each model is centred on its own depth, so measure from the back of its own head.
  const out = (model, low, high) => behind(model, 1.1, 1.3).z - behind(model, low, high).z;
  assert.ok(out(full.model, 0.45, 0.85) > 0.25, `pack ${out(full.model, 0.45, 0.85)}`);
  assert.ok(out(bare.model, 0.45, 0.85) < 0.1, `no pack ${out(bare.model, 0.45, 0.85)}`);
  assert.ok(behind(full.model, 0.45, 0.85).red, "the pack keeps its colour from behind");
  assert.ok(out(full.model, 0.13, 0.22) > 0.25, `tail ${out(full.model, 0.13, 0.22)}`);
  assert.ok(out(bare.model, 0.13, 0.22) < 0.1, `no tail ${out(bare.model, 0.13, 0.22)}`);
  assert.equal(full.glb.length > 1000 && full.stl.length > 1000, true);
});

test("three separate files give the same kind of model, lined up by height", () => {
  const got = makeFromViews({ front: frogOne("front"), side: frogOne("side"), back: frogOne("back") });
  assert.equal(got.count, 3);
  assert.ok(behind(got.model, 0.45, 0.85).red);
});

test("one picture of one thing is not read as three views", () => {
  assert.equal(isThreeViews(lantern()), false);
});

test("a lantern is guessed as turned round its axis", () => {
  assert.equal(makeFromPicture(lantern(), { name: "lantern" }).recipe.parts[0].form, "turn");
});
