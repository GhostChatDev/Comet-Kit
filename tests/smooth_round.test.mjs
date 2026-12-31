// Outlines that should be round are round, and bones of a wing may bend.
import test from "node:test";
import assert from "node:assert/strict";
import { checkRecipe } from "../site/smooth/rules.js";
import { makeMeshes } from "../site/smooth/skin.js";
import { sweep } from "../site/smooth/sweep.js";
import { slab } from "../site/smooth/slab.js";
import { cap } from "../site/smooth/cap.js";
import { small } from "./smooth_helpers.mjs";

/** The largest turn, in degrees, between one short line and the next. */
function turns(points, loop = false) {
  const way = (a, b) => { const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d) || 1; return d.map((v) => v / l); };
  const line = points.filter((p, i) => !i || Math.hypot(...p.map((v, k) => v - points[i - 1][k])) > 1e-6);
  const ways = line.map((p, i) => way(p, line[(i + 1) % line.length])).slice(0, loop ? line.length : -1);
  return Math.max(...ways.map((w, i) => {
    const n = ways[(i + 1) % ways.length];
    if (!loop && i === ways.length - 1) return 0;
    return (Math.acos(Math.min(1, w[0] * n[0] + w[1] * n[1] + w[2] * n[2])) * 180) / Math.PI;
  }));
}

test("a bent tube bends in small steps, with no corner to see", () => {
  const { positions } = sweep({ shape: "curve", points: [[0, 0, 0], [0.3, 0.3, 0], [0.6, 0, 0]], r: [0.04, 0.04, 0.04] });
  // The first corner of every ring, the two poles and caps left out.
  const sides = 6, rings = [];
  for (let v = 2 * sides + 1; v + sides * 3 + 1 < positions.length / 3; v += sides) {
    rings.push([0, 1, 2].map((k) => Array.from({ length: sides }, (_, i) => positions[(v + i) * 3 + k]).reduce((s, c) => s + c, 0) / sides));
  }
  assert.ok(rings.length >= 17, `${rings.length} rings`);
  assert.ok(turns(rings) < 30, `${turns(rings)}`);
});

test("the rim of a shoulder cap is round", () => {
  const { positions, indices } = cap({ at: [0, 0, 0], size: [0.15, 0.15, 0.15], thick: 0.03, open: 0 });
  const around = new Set(indices).size && positions.length / 3;
  // Two shells of four rings or three with a top each, and the bead: at least 22 round.
  assert.ok(around >= 22 * 7 + 2, `${around}`);
});

test("the corners of a sheet are rounded off", () => {
  const points = [[-0.3, 0, 0], [0.3, 0, 0], [0.3, 0.6, 0], [-0.3, 0.6, 0]];
  const { positions } = slab({ points, thick: 0.02 });
  // The outermost ring is the last one made: one point for each step of the outline.
  const all = [];
  for (let v = 0; v < positions.length; v += 3) if (Math.abs(positions[v + 2]) < 1e-9) all.push([positions[v], positions[v + 1], 0]);
  assert.ok(turns(all, true) < 50, `${turns(all, true)}`);
  assert.ok(all.every((p) => p[0] - 0.3 + (p[1] - 0.6) < 0.004), "the corner itself is cut off");
  assert.ok(all.every((p) => Math.abs(p[0]) <= 0.311 && p[1] >= -0.011 && p[1] <= 0.611));
});

const wing = (ribs) => ({ points: [[0, 0, 0], [0.8, 0, 0], [0.8, 0.8, 0], [0, 0.8, 0]], thick: 0.02, through: true, sag: 0.1, ribs });

test("a rib may bend through points of its own, and the skin stays on it there", () => {
  const depth = (part, at) => {
    const { positions } = slab(part);
    let best = 1e9, z = 0;
    for (let v = 0; v < positions.length; v += 3) {
      const d = Math.hypot(positions[v] - at[0], positions[v + 1] - at[1]);
      if (d < best) { best = d; z = Math.abs(positions[v + 2]); }
    }
    return z;
  };
  const straight = wing([[0, 2]]), bent = wing([[0, [0.56, 0.24, 0], 2]]);
  assert.ok(depth(straight, [0.56, 0.24]) > 0.08);
  assert.ok(depth(bent, [0.56, 0.24]) < 0.03, `${depth(bent, [0.56, 0.24])}`);
});

test("bent ribs are checked like the rest of a recipe", () => {
  const make = (ribs) => {
    const r = small();
    r.meshes = { w: { swept: true } };
    r.parts.push({ id: "w", mesh: "w", colour: "skin", shape: "sheet", ...wing(ribs) });
    return checkRecipe(r).join(" ");
  };
  assert.equal(make([[0, [0.4, 0.4, 0], 2], [1, 3]]), "");
  for (const ribs of [[[0]], [[0, 9]], [[0, [1, 2], 2]], [[0, "x"]], [[0, 1, 2, 3, 0, 1, 2]]]) assert.match(make(ribs), /ribs/, JSON.stringify(ribs));
});

test("a very small thing keeps enough triangles to stay round", () => {
  const r = small();
  r.meshes = { bell: { look: "metal" } };
  r.parts.push({ id: "bell", mesh: "bell", shape: "ball", at: [0, 0.9, 0.5], size: [0.025, 0.025, 0.025], colour: "light" });
  const bell = makeMeshes(r, { triangles: 20000 }).meshes.find((m) => m.name === "bell");
  assert.ok(bell.indices.length / 3 >= 280, `${bell.indices.length / 3}`);
});
