# Hero Workshop: Split, Explode, Swap

One new page, `site/workshop.html`: see a hero as parts, pull the parts apart, and trade parts between heroes.
Code and math only. No AI, no paid service, nothing uploaded, no account. Works on a phone.

A picture-to-3D tool has to guess where the head ends. We never guess: every hero here is a recipe of named parts
(`head`, `arm_l`, `cape`), so a split is exact, instant and free.

## Rules for the whole job
- Three small parts, in this order. Each is complete, green and useful alone. The next one builds on the one before.
- Tests first: write it, see it fail, make it pass. Never weaken a test or a check.
- Files stay under ~250 lines, one job each. No build step, no `package.json`. `AGENTS.md` and `QUALITY.md` hold.
- Our own look (`site/comet.css`), our own words, our own parts. Do not copy another tool's screens, names or art.
- **Another task is changing these now, so only read them:** `site/character-words.js`, `site/character-walk.js`,
  `site/character-joints.js`, `detailed3d/`, `site/detailed-3d*`, `tests/belt.test.mjs`, `tests/twist.test.mjs`.
- Shared files (`site/three-scene.mjs`, `cad/build.mjs`, `cad/glb.mjs`, `cad/stl.mjs`) only gain optional settings.
  Without the new setting they give the same bytes and the same picture as before, and a test says so.
- Look at every screen at 390 and 1280 px wide before calling it done. Buttons are 44 px or taller, no sideways scroll,
  no page error. Everything a tap or drag does can also be done with the keyboard.

## Part 1: Split
**The person can:** pick a hero (words box, or a preset: knight, wizard, robot, small hero), choose how finely it is split,
tap a part to light it up and read its name, recolour it, and download one part or all of them.

1. `site/part-groups.js`, pure: `groupsOf(recipe, level)` returns `[{ id, label, names: [part names] }]`.

   | Level | Groups of a hero |
   |---|---|
   | Simple | Head, Body, Arms, Legs, Gear |
   | Balanced | Head, Headwear, Body, Left arm, Right arm, Left leg, Right leg, Cape or hair, Held item |
   | Detailed | every named part on its own |

   Empty groups are left out. Every part lands in exactly one group at every level. A recipe that is not a hero (a barn)
   gives one group per part name at every level, and an unknown part name never disappears: it goes to Gear.
2. `groupsFromWords(recipe, "head, hands")` in the same file: the named parts become groups, the rest is one group "Rest".
   Plain words: head, hands, arms, legs, boots, body, belt, cape, hat, helmet, staff, and any real part name. A word it does
   not know is returned in `unknown`, and the page says which one. It never guesses in silence.
3. **Whole parts.** `buildParts` lets a later part take its space out of an earlier one, so a lone torso has a notch where
   the belt sat. Add an optional `whole: true`: parts keep their full shape; `cut` parts still cut. Use it whenever parts
   are shown or saved apart. Every whole part must be closed (`checkPrint` or manifold status) and not empty.
4. **Same size when saved apart.** `toGlb` and `toStl` scale whatever they are given to `heightCm`, so a boot saved alone
   would come out as tall as the hero. Add an optional `scale` or `reference` so every part keeps its real size and place.
   Test: the saved parts, put together, have the hero's bounding box within 0.01 mm.
5. Downloads: **This part** (GLB, STL) and **All parts** (one ZIP from `site/zip.js` with each group as GLB, one
   `hero.glb` with named groups as parent nodes, `hero-moves.glb` with joints and every move, and the recipe
   JSON). File names are safe and never collide.
6. Viewer: add `pick(x, y)`, `highlight(names)` and `onTap` to `createViewer`. A drag of more than 6 px turns the model and
   is never a tap. Free the old model's memory when a new one loads.
7. Link the page from `site/index.html` and the page lists the site checks read.

**Tests:** `tests/part_groups.test.mjs`, `tests/whole_parts.test.mjs`, `tests/parts_export.test.mjs`, and a browser check
`tests/workshop_check.cjs` (tap, recolour, both downloads, at 390 and 1280 px).

## Part 2: Explode
**The person can:** drag a slider from Together to Apart, and tap a part that floats free. Works at every split level.

1. `site/explode.js`, pure: `explodeOffsets(boxes, amount)` gives each group a move from the body's centre. Head and
   headwear go up, arms and held items sideways, legs down and outward, cape and hair back.
2. At 0 every move is exactly zero and the picture is the same as before. At 1 no two groups' boxes overlap, with a gap of
   at least 1 voxel. In between, each group moves steadily and never swaps sides. Left and right are mirror images.
3. The camera backs away as the parts spread, so nothing leaves the screen at 390 px. Parts never go below the ground: the
   whole model rises instead.
4. The slider is a real `<input type="range">` with a label and a spoken value, so arrow keys work. Two buttons, Together
   and Apart, glide there in about 0.4 s; with reduced motion on they jump.
5. **Save picture** (PNG) of what is on screen, and each group's name beside it if "Show names" is on. Names never overlap.
6. Downloads always save the hero together at its real place, never the exploded positions.

**Tests:** `tests/explode.test.mjs` for all of point 2 on every preset and every level; the browser check gains the slider.

## Part 3: Swap
**The person can:** tap a place (head, headwear, body, arms, legs, back, held item) and pick another hero's part for it:
a robot head on a knight, a wizard's hat on a robot. Undo, Start again, and Surprise me.

1. `site/part-swap.js`, pure: `partsLibrary()` cuts the presets into places; `swapPart(recipe, place, choice)` returns a
   new recipe and never changes the one it was given. `none` is a choice for headwear, back and held item.
2. **Fit:** each place has an anchor (head on the torso's top centre, arms at its sides, legs under it, cape behind it).
   A small body with big arms still joins up: move the arms to the new torso's sides. No part floats and none leaves the
   recipe's box. Test every place against every choice: the result is one connected body, apart from parts that are apart
   in the original hero as well.
3. **Colours:** two heroes both have a colour called `main`. Give an incoming part its own palette name, so swapping an arm
   never repaints the body. A choice "Match my hero" uses the hero's colours instead.
4. **Order:** later parts take space from earlier ones, so new parts go in at the place's normal spot in the list.
5. **Still a hero:** every result passes `findProblems`, keeps the limb names (`leg_l`, `shin_l`, `boot_l`, `arm_l`, `fore_l`,
   `hand_l` and the right side), and can walk: `walkRecipe(result)` passes the rules for all 8 frames. Swapping there and
   back gives the first recipe again, byte for byte.
6. **Surprise me** uses a seed that is shown, so a hero can be made again. Never `Math.random` in the maker.
7. Saved on the device under `comet.workshop`. A damaged or old save starts fresh and says so. The Make page's own save
   (`comet.hero`) is not touched.

**Tests:** `tests/part_swap.test.mjs` for points 1 to 6, every place with every choice; the browser check swaps, undoes,
reloads and downloads.

## Later, not now
Blender clean-up of outside models, wear and rust, new parts beyond the presets, a "Test in game" room, photo to 3D.

## Done means
Each part: its tests and the old ones pass, two screenshots looked at (390 and 1280 px), and a report in plain words that
says what was not checked.
