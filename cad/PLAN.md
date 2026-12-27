# Recipe to 3D print: plan

## Goal
Turn the SAME recipe JSON that `recipe.py` turns into a sprite strip into smooth 3D
solids and printable files, using `manifold-3d@4.0.0` (Apache-2.0, no GPL code).
No `package.json` and no build step. Vendor files live in `site/vendor/manifold/`.

## Coordinate contract
Recipe `at` is the low corner and `size` is `[width(x), length(y), height(z)]`, front at
high y. Every solid's bounding box is exactly `at` to `at + size` in world units
(1 voxel = 1 unit). `top` (0..1) sets far-end width; `along` sets axis (gable ridge
is `x` or `y`). Colours, `noise` and `seed` never change 3D geometry.

## Step 1 (built): smooth 3D solids per part
- `site/vendor/manifold/`: `manifold.js` and Apache-2.0 `LICENSE` from npm
  `manifold-3d@4.0.0`; `manifold.wasm` is loaded from pinned jsDelivr `manifold-3d@4.0.0`.
- `cad/shapes.mjs`: `loadManifold()` (WASM setup once) and `partSolid(M, part)` for
  `box`, `cylinder`, `cone`, `sphere`, `gable` (incl. `top` ridge width) and `lattice`
  (1-unit bars across the two largest axes) with `at`, `size`, `top`, `along`.
- `cad/model.mjs`: `buildModel(recipe)` and `solidFor(part)` built on `partSolid` and
  `loadManifold` from `cad/shapes.mjs` (no `part_mesh.mjs` or `load_manifold.mjs`).
- `cad/build.mjs`: `buildParts(M, recipe, { state, pose })` goes through parts in order.
  Mirror, linear/ring `repeat` and `turn` (`from`..`to` by `pose`) are applied per copy.
  Later solids take their space from earlier ones; `cut` only subtracts and is not
  returned. Returns `[{ name, colour, solid }]` (caller deletes each `.solid`).

### Step 1 tests: `tests/cad.test.mjs` (`node --test tests/cad.test.mjs`)
- Every shape and `along`/`top` case has exact bounding box `at..at+size`.
- A `cut` lowers volume; `mirror: "x"` doubles volume and makes two pieces.
- The RECIPES.md shed's parts union into one connected piece.
- Changing roof `colour` (and `noise`) changes no other part or volume.

## Step 2 (built): export and print checks
- `cad/stl.mjs`: `toStl(M, parts, { heightCm })` unions all parts into one closed solid
  and writes binary STL scaled to `heightCm` cm (units mm). `readStl` reads it back.
- `cad/glb.mjs`: `toGlb(parts, { palette, heightCm })` writes a GLB with named nodes and
  colours, rotated from z-up to y-up (`(x,y,z)->(x,z,-y)`), height in metres. `readGlb` reads it back.
- `cad/check.mjs`: `checkPrint(M, parts, { heightCm })` returns plain sentences for parts
  that don't touch, walls under 1.2 mm thick, and the finished size in cm.
- Tests: `node --test tests/cad_export.test.mjs` (size, names, colours read back, watertight STL).

## Later steps (not built yet)
- Step 3: browser page in `site/` to load a recipe JSON, preview the parts with colour,
  and download `.stl` and `.glb` locally (no server upload). Test: browser check + download bytes.
