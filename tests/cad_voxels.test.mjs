import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { loadManifold } from "../cad/shapes.mjs";
import { buildParts } from "../cad/build.mjs";
import { unionSolid } from "../cad/stl.mjs";

// recipe.make() returns RGBA frames indexed [z, y, x]. Convert to voxel centres (x+0.5, y+0.5, z+0.5),
// plus an equal sample of empty voxel centres so outside points are checked too.
function voxelCentres(name) {
  const script = [
    "import json, sys, numpy as np, recipe",
    "r = json.load(open(f'templates/{sys.argv[1]}/recipe.json'))",
    "made, problems = recipe.make(r)",
    "assert made is not None, problems",
    "occ = made.frames[0].astype(bool)",
    "zs, ys, xs = np.nonzero(occ)",
    "filled = [[float(x)+0.5, float(y)+0.5, float(z)+0.5] for x,y,z in zip(xs,ys,zs)]",
    "allz, ally, allx = np.mgrid[0:occ.shape[0], 0:occ.shape[1], 0:occ.shape[2]]",
    "ez, ey, ex = allz[~occ], ally[~occ], allx[~occ]",
    "rng = np.random.default_rng(7)",
    "idx = rng.choice(len(ez), size=len(filled), replace=False)",
    "empty = [[float(ex[i])+0.5, float(ey[i])+0.5, float(ez[i])+0.5] for i in idx]",
    "print(json.dumps({'recipe': r, 'filled': filled, 'empty': empty}))",
  ].join("\n");
  return JSON.parse(execFileSync("python3", ["-c", script, name], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }));
}

test("3D model centres agree with recipe.py voxels by at least 90% (barn, house, well, cart)", async () => {
  const M = await loadManifold();
  for (const name of ["barn", "house", "well", "cart"]) {
    const { recipe, filled, empty } = voxelCentres(name);
    const parts = buildParts(M, recipe);
    const u = unionSolid(M, parts);
    const wFilled = u.windingNumber(filled);
    const wEmpty = u.windingNumber(empty);
    const matchFilled = wFilled.filter((w) => Math.abs(w) > 0.5).length;
    const matchEmpty = wEmpty.filter((w) => Math.abs(w) <= 0.5).length;
    const pct = ((matchFilled + matchEmpty) / (filled.length + empty.length)) * 100;
    assert.ok(pct >= 90, `${name}: ${pct.toFixed(2)}% voxel-centre agreement (want >= 90%)`);
    u.delete();
    for (const p of parts) p.solid.delete();
  }
});
