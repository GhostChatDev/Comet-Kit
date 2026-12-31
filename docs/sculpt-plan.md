# Block-out, Sculpt, Retopology, Texture inside Comet Kit Studio

The owner, 30 December 2026: "block-out, sculpt, retopology, texture, built this inside comet kit studio", and "dont remove".
So the new way comes **beside** the old one. No file, page, tool or feature goes away. The cute heroes stay the default.

## Built so far: people (2026-12-31)
At `studio.html#sculpt`, with a button on the Studio (the owner saw the pictures and said yes, 2026-12-31). One build, four steps, three helpers beside the page:
`step-build.js` (every choice, words to build, checks), `step-make.js` (the steps and the file), `step-engine.js` and `step-worker.js`
(the helpers), `step-view.js` (the 3D stage), `step-ui.js` and `step.css` (the page). Tests: `tests/smooth_sculpt_steps.test.mjs` and `people` in `tests/web_pages_check.cjs`.
Measured in Chromium on the 4 processor machine: clay 3.9 s, painted preview 7.0 s (pictures of 256), the file with 1024 pictures 40 s and
6.4 MB, the cartoon file 0.7 MB, 17,252 triangles, 37 bones. Both kinds of file come from the same net; the full one was opened in Godot 4.7.2 and walks.
Not yet: the other 28 kinds, folds and plates by hand, the Metal view, the AI tools; no real phone was tried.

### Clothes
`cut-table.js` is the wardrobe: one row for each thing. A top or bottom is a **cut** of the body's own form (`cut-form.js`: thickness, hem,
where the sleeve ends) with its sewn lines (`cut-lines.js`). What hangs or stands off is a **shell** (`shell.js`): a formula at(u, v) -> place
gives the net, and the folds, seams and cloth are baked from the same formula. Folds are drawn by hand as short lists (`FOLDS`), the sums
lay them over the form: skirts and coat tails `shell-skirt.js`, capes `shell-cape.js`, hats `shell-hats.js`, plates `shell-armour.js`.
A new hat is one more drawn profile in `HATS`. Every shell brings its own bones: a skirt follows thighs and shins, and the body it hides is left
out of the model. The first six people wear no cut: their form is byte for byte what it was. Tests: `tests/smooth_sculpt_clothes.test.mjs`.

### Hands, shoes, curls (2026-12-31)
- **Hands:** `hand-form.js` is the form: a palm that widens from a narrow wrist to the knuckles, skin between the fingers, joints thicker than the bones between them. `handKind` reads slim, strong, soft or bony from the person's muscle, fat and age. The net is Blender's (`tools/blender/hand_net.*`): 20 nets are tried, the nearest to the form is kept (454 faces for phones, 985 else, all four sided). `hand-net.js` lays it on a person: near the palm by the palm's measures, out on a finger by that finger's own.
- **Shoes:** `shoe-form.js` holds five kinds, each a row of numbers: outline, top line, sole, heel. `wear-boots.js` makes even rows that follow the foot's slope (level lines tore high heels open), with sharp sole edges; `shoe-lines.js` draws seams, caps, plates and socks, and lays real cords from hole to hole.
- **Speed:** a woman in a dress on the Studio page (Chromium, 390 wide, the 4 processor machine): first picture after 8.7 s, sharp after 31.2 s; before, on the same machine but busier, 27.7 and 113.2 s. The face's waves are kept as three short tables, the form of clothes is read from a grid.
- **Skirts in the walk:** the cloth follows the leg before it nearly whole; a test poses eight moments of the walk and counts what comes through.
- **Curls:** a soft tube that swells once a turn; the winding strands are painted and embossed, one picture for a dozen curls (`share` in `hair-paint.js`).
- **Beard:** drawn for one man, then moved to each wearer's own nose, mouth and chin (`onFace` in `hair-sculpt.js`).

## 1. Proved (two trials in `site/smooth/sculpt/`; tests, the guard's 1024 bake and its net run again by the planner)
- **Bake with no fine net.** Each texel of a light model walks to the formula's surface and reads normal, bend and openness.
  Lizard guard: 31,672 triangles, 1024 colour, normal and ORM, 0.21% of texels missed, 20.4 s on one thread. Far richer than the old way.
- **It works on kit recipes too.** Dragon, cat, knight with flat paint: at most 0.01% missed, net 2.6 to 4.0 s, maps 4.4 to 7.6 s.
  Only their melted meshes were tried. No relief, no real materials, no swept parts, no eyes, no bones.
- **A net of four sided faces from a template**, on a body formula: six grown people, about 20,000 triangles, loops round eyes and mouth,
  five fingers, bone weights, its own flat layout, about 1.1 s. A net grown from the field lost fingers and face: not used.
- Tests: 4 of 4 and 7 of 7 pass (about 10 s each). The kit's whole test suite was not run.

## 2. Not proved (say "not yet" on the page until it is)
- The two trials are **not joined**. The baked guard has no bones. The template people have no baked maps.
- Nothing in a browser, a worker, on a phone, as GLB or in Godot.
- The sculpt layer is hand written numbers for one guard. No slider or word drives it.
- The baked light model is **open**: 7,098 open edges and 3 over used, where hidden triangles were taken away.
- The trial block-out is only a view cut from the finished body. It cannot be changed yet. It must become the source.
- The old engine refuses the guard's block-out as too much work.
- `site/smooth/` is **not on the site at all**: `tools/make_site.py` does not copy it.
- Looks, scored by the planner alone: textured guard 5.5 of 10, people's faces 3.5, their bodies and clothes 3. Goal pictures: about 9.

## 3. The four steps and the data between them
One plain object, the **build**, holds every choice. It is what the page saves and what an AI sends. Missing keys mean the usual.
```js
{ sculptBuild: 1,
  wish:   { kind, style: "cute"|"grown"|"rugged", colours, size, head, chub, legs, seed, ... },   // as wish.js today, plus style
  block:  { parts: { "<part id>": { move: [x,y,z], scale: k, hide: bool } }, pose: { arms: deg, stance: m } },
  sculpt: { muscle: 0..1, folds: 0..1, plates: 0..1, scales: 0..1, wear: 0..1, face: { jaw: -1..1, ... as FACE },
            stamps: [ { kind, bone, at: [x,y,z], r, strength: -1..1, mirror: bool } ] },          // at is measured from the bone
  net:    { preset: "phone"|"game"|"close" },
  paint:  { materials: { "<colour key>": { kind, colour, rough, metal } }, edges: 0..1, dirt: 0..1, dust: 0..1, shine: 0..1 } }
```
Later choices name parts, bones and colour keys, **never vertex numbers**. So going back keeps them. What no longer fits (a stamp on a
wing that is now off) stays in the build and is listed as "not on this one".

| Step | Function (new file) | Gives |
|---|---|---|
| all | `defaultBuild(wish)`, `checkBuild(build) -> [sentences]` (`step-build.js`) | a sound build |
| 1 Block-out | `makeBlock(build)` (`step-block.js`) | `Block { build, recipe, style, solids: [{ id, mesh, bone, box }], view: { positions, normals, indices, solid: Uint16Array }, notOnThisOne }` |
| 2 Sculpt | `makeForm(block)` (`step-form.js`; grown people `step-people.js`) | `Form { pieces: [Piece], extras, chains, bones: [{ name, parent, at }], height, notOnThisOne }` |
| 3 Retopology | `makeNet(form, build.net)` (`step-net.js`) | `Net { positions, normals, indices, group, joints, weights, quads or null, report: { triangles, vertices, fourSided, openEdges, seconds } }` |
| 4 Texture | `makeMaps(form, net, build.paint, { size })` (`step-maps.js`) | `Maps { flat, size, colour, normal, orm, texels, missed }` |
| Save | `makeGlb(form, maps)` (`step-save.js`) | GLB bytes: skin, weights, three maps |

- `Piece { name, kind, F(x,y,z), box: [6], cell, share, exact, solid, region(x,y,z) }`, as `pieces()` in `bake-pieces.js` gives today,
  plus `exact` and `solid`. `step-maps` adds `fine(at,x,y,z,loc,piece) -> height` and `rivets` by `kind`.
- `chains: [{ bones: [name], points: [[x,y,z]], radii: [r] }]` for scale rows; `extras`: eye and lid meshes with their own picture.
- `Net`: typed arrays, `group` = piece of each corner, `joints` and `weights` 4 each. `quads` is a Uint32Array, 4 each.
- `flat = unwrap(perCornerArraysOnly, { size, density, border })` (`unwrap.js`). It copies every array it is given by corner, so
  `quads` and `report` must be kept out. Then `bakeTexels(flat, form.pieces, size, { chains, paint })` (`bake-texel.js`, the
  last part is new: today the chains and colours are typed in for the guard).

**Where a piece comes from** (no engine file needs to change for this):
- Melted mesh: `F = makeField(recipe).mesh(name).distance`, `exact: true`. `cell` from `mesh.thin`.
- Shell (armour, clothes): `shell(parentF, regionF, numbers)` from `bake-forms.js`; `regionF` = the same mesh in a copy without `over`.
- Swept mesh (claws, wings, hair, trim: 7 of the dragon's 8, 13 of the knight's 22): `solid = directMesh(...)`, `exact: false`.
  No walking: its own normal plus fine relief and paint.
- Eyes and lids: `eyeBall`, `lidMeshes` (`skin.js` joins the balls in a private function: write it again). Mouths: `drawMouth`
  in the paint step. Recipe paint patches: `paintsOf`.
- Weights: `paintMesh(recipe, field, mesh, net).joints / .weights` (`paint.js`).
- Chains come from the recipe's bones.

## 4. The 29 kinds, the words, three styles
- **cute** (default): the kit's own recipes and proportions, untouched. The old Make stays byte for byte; the four steps add maps.
- **grown** (new): animals and monsters get longer legs, a smaller head and eyes, muscle forms along the bones. People get the
  template body of `body-make.js` (5.5 to 7 heads), with the kit's clothes and gear as shells over `field.skin`, and its bone names
  mapped to the kit's. **rugged** (new): grown, plus sharper plates, scales, scars, wear and dirt.
- Words: "grown up", "heroic" give grown; "rugged", "battle worn" give rugged; "cute", "cartoon" give cute. Unknown words are still said.
- `kid` and `baby` are cute only; the other two say "not on this one". Grown means 18 or over. Everyone is decently dressed: clothes
  are their own loose shells, never a second skin.
- Every kind must pass all four steps in all allowed styles, in tests. A kind with no hand sculpt sheet still gets muscle, wear and maps.

## 5. Inside the Studio
`studio.html` gets one section `<section id="sculpt" hidden>`; `studio.js` loads `smooth/sculpt/ui.js` only when it opens:
`openSculpt(root, { wish })`. Until the owner has seen pictures it opens only at `studio.html#sculpt`; then it gets its own card
beside "Hero". Same header, same words box, same "My pack" (a pack entry is the build).

**Phone first, 390 px:** four step buttons in one row (each 44 px high); the picture (about half the screen, drag to turn); one row of
chips that wraps; **one** big slider for the chosen chip; "Undo" and "Next" at the thumb. No sideways scroll. Colours from `comet.css`
(text 4.5:1). Every target 44 px. All of it works with keys too.
1. **Block-out**: type words or pick a kind; chips Size, Build, Head, Legs, Arms, Stance. Tap a block: Move, Bigger, Smaller, Hide.
2. **Sculpt**: clay view; chips Muscle, Face, Folds, Plates, Scales, Wear; stamps (scar, dent, wrinkle, scale patch, rivet, our sign):
   pick one, tap the model. The tap is stored as bone plus offset.
3. **Retopology**: the net drawn on the form. Phone (6,000), Game (20,000), Close up (40,000). Shows triangles, four sided share,
   open edges, map size and file size. If a choice is too low it says the lowest it can do.
4. **Texture**: a card per material (kind, colour); chips Edges, Dirt, Dust, Shine; look at Full, Colour, Normal, Shade, Rough, Metal
   alone. Then **Save for Godot**.

**Worker** (`sculpt/worker.js`): in `{ id, upTo: "block"|"sculpt"|"net"|"maps"|"glb", build, rough }`, out
`{ id, step, rough, data, report }` or `{ id, error }`. Rough first, then fine. Newest id wins; a long stale job's worker is replaced.
Each step is cached by the part of the build it reads, so a Dirt slider never rebuilds the net.

**For an AI** (`mcp/tools_sculpt.mjs`): `sculpt_blockout`, `sculpt_sculpt`, `sculpt_retopology`, `sculpt_texture`, `sculpt_save`. Each takes
`{ build or wish, change }`, gives `{ build, report, problems }` and a PNG from four sides drawn on the CPU (`sculpt/look.js`).
It reads words and numbers only, never code or file paths.

## 6. Numbers to reach (Node on the 4 processor machine; a phone is not measured yet)
| What | Aim | Today |
|---|---|---|
| Block-out after a slider | 0.3 s | rough engine mesh 0.3 to 0.6 s |
| Clay: rough / fine | 1 s / 6 s | not made |
| Net | 5 s | 2.6 to 4.0 s (kit), 11.4 s (guard) |
| Maps 512 / 1024 | 5 s / 10 s, 3 workers | guard 1024: 8 s texels, 20.4 s in all |
| GLB phone 512 / game 1024 / close 2048 | 1.5 / 4 / 10 MB | 1024 maps alone 2.8 MB |

Also: texels missed under 1%; no hole seen in any pose; no edge stretched over 2.5 times (today 2.89 at one elbow); GLB opens in Godot
4.4 and 4.7; same build, same bytes; 20 sentences from someone else, two judges: 15 of 20 get 7 of 10, none under 5.

## 7. Branches, in order (about 400 code lines each, tests first, seen big before merge)
**Step 0**: save the trial as it is on `claude/sculpt-0-trial` (about 2,800 lines, over the size; no page uses it). Both start from it.
Builder A owns the shape (and `body-*.js`), builder B the pictures and screen (and `bake-*.js`). No file is in both lists.

| Round | Builder A | Builder B |
|---|---|---|
| 1 | `sculpt-1-block`: `step-build.js`, `step-block.js` (style rides in `build.wish`) | `sculpt-2-maps`: `step-maps.js`, `materials.js`, `relief.js` (input: the guard's `pieces()`) |
| 2 | `sculpt-3-form`: `step-form.js`, `chains.js` (kinds tested in groups) | `sculpt-4-save`: `step-save.js`, `look.js`, ORM added in `file.js` |
| 3 | `sculpt-5-net`: `step-net.js`, presets, weights, moves tried | `sculpt-6-worker`: `worker.js`, copy `site/smooth/` in `make_site.py`, import test |
| 4 | `sculpt-7-layers`: `layers.js` (muscle, stamps, plates, face) | `sculpt-8-screen`: `ui.js`, `ui-view.js`, `ui-block.js` |
| 5 | `sculpt-9-style`: `style` in `wish.js`, `words-list.js`; grown creatures | `sculpt-10-screen`: `ui-sculpt.js`, `ui-net.js`, `ui-paint.js`, hidden in the Studio |
| 6 | `sculpt-11-people`: `step-people.js` | `sculpt-12-ai`: `mcp/tools_sculpt.mjs`, one line in `mcp/tools.mjs` |

Moves and the Godot project come from the moves branch (`claude/smooth-3-moves`, not finished): no sculpt branch copies them.

## 8. The five riskiest things
1. **The shape still looks like a toy.** Maps cannot mend an outline. Then: spend rounds on block-out, muscle and loose clothes before
   more maps; a second judge each round; grown and rugged stay hidden below 7 of 10.
2. **Too slow on a phone.** Then: 512 maps first and 1024 behind it, pieces split over 3 workers, keep the field cache; only after
   that a graphics card bake, as its own plan.
3. **The sculpt layer does not carry over to 29 kinds.** Then: every kind gets materials, wear and maps (cheap); hand sheets only for
   the 8 kinds used most; the page says what is not on this one.
4. **Holes and bad bends when it moves.** Then: keep covered skin instead of cutting it (costs texels), test every move for holes and
   stretch, add a helper bone at elbow and knee.
5. **Grown faces stay weak** (3.5 today). Then: do not show grown people; ship grown and rugged creatures and armour first, and
   keep people cute until six faces score 7.
