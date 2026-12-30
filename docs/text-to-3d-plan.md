# Text to 3D: smooth game characters from one sentence

The owner, 30 December 2026: "focus on comit kit upgrades improve the text to cad 3d". This is step 4 and 5 of `ROADMAP.md`.

**A person** types "a small blue dragon with big wings", sees a smooth cartoon model in a few seconds, changes it by tapping
parts and colours, sees it stand, walk and strike, and downloads a file that opens in Godot. No AI, no account, nothing uploaded.
**An AI** (the person's own, through `mcp/`, or by copy and paste) can write a finer recipe, see it from four sides and mend it.

The bar: the little dragon made by hand on 30 December (round, glossy, big eyes with a light in them, soft belly, clear
silhouette). Never a pile of balls. Our own shapes and names; never a known character, toy or game.

## 1. The recipe (plain data, never code) and its coordinates
y is up, the character looks to +z, the feet stand on y = 0, x is symmetric. The whole is about 2 units high; `height` says how
many metres it is in a game.

```json
{ "smooth": 1, "name": "Blue dragon", "height": 1.2, "plan": "biped",
  "colours": { "skin": "#1f6fb0", "belly": "#f2d59b" },
  "bones": [ { "name": "hips", "at": [0,0.7,0] }, { "name": "head", "parent": "chest", "at": [0,1.4,0] } ],
  "parts": [
    { "id": "belly", "mesh": "body", "shape": "ball", "at": [0,0.7,0], "size": [0.47,0.56,0.45], "blend": 0.2, "bone": "hips", "colour": "skin" },
    { "id": "arm", "mesh": "body", "shape": "limb", "from": [0.36,1.1,0.1], "to": [0.55,0.8,0.3], "r": [0.13,0.09], "blend": 0.1, "mirror": true, "bone": "arm", "colour": "skin" } ],
  "paint": [ { "mesh": "body", "colour": "belly", "shape": "ball", "at": [0,0.7,0.4], "size": [0.3,0.5,0.3], "soft": 0.08 } ] }
```

- `shape`: `ball` (`at`, `size` = 3 radii, `turn`), `limb` (`from`, `to`, `r` = 2 radii), `curve` (`points`, `r` = one radius for each
  point; tails, horns, hair locks), `box` (`at`, `size` = 3 half sizes, `round`, `turn`), `cone` (`from`, `to`, `r`), `ring` (`at`, `r` = [big, thin],
  `turn`), `sheet` (`points` = outline in 3D near one plane, `thick`, `dents` = how far the edges curve in; wings, fins, capes, leaves).
- `mesh`: parts with the same mesh melt together (`blend` = how softly); different meshes stay separate pieces. `cut: true` takes away
  (eye holes, mouth). `mirror: true` makes the other side, with the bone's `_r` / `_l` partner.
- `look` of a mesh: `skin` (default), `shiny` (eyes, metal), `soft` (cloth, hair), `glow`.
- A mesh is set in `"meshes": { "name": { ... } }`: `look`; `fine` (how small its triangles are, 1 is normal);
  `shade` (crease shade, 0 to 1); `over` (another mesh), `thick` and `sink` make a shell that lies on that mesh, shaped by
  its own parts: clothes, armour, a helmet, belly plates.
- A `sheet` may `bow` (bend); `dents` may be one number for each edge. A `paint` may have `mirror` and `strength`.
- No cuts in a face. A head is one closed smooth form with soft dents; nothing is beaded round an eye or a mouth.
- Eyes: `"eyes": [{ "mesh": "body", "at": [x,y,z], "r": 0.14, "mirror": true, "iris": colour, "pupil": "round" or
  "slit", "size": iris share, "lash": line colour, "open": degrees, "tilt": degrees, "yaw": degrees, "thick": share
  of r, "bone": "head" }]` and `"gaze": [x,y,z]` (the one point both eyes look at). The engine makes a soft socket,
  a ball that passes through the skin (a third to a half shows; place it so it stays inside the line from brow to
  cheek) and a thin upper lid that runs into the head with the head's colour and normals, with a darker line under
  its edge and its shadow on the ball. All balls are the mesh `eyes`, all lids of a mesh `<mesh> lids`.
- Mouths: `"mouths": [{ "mesh": "body", "at": [x,y,z], "w": half width, "h": height, "mood": "calm", "smile",
  "big smile", "sad", "angry", "surprised" or "sleepy", "shape": "cat", "teeth": 0, 1 or 2, "fangs": true,
  "weight": line, "lip": colour, "tongue": colour, "inside": colour, "bone" }]`. Drawn by formula into the colour
  picture over a soft dent (none for a cat's shut line); the head gets denser texels there (90 or more across).
  A big open mouth also gets a soft swell of skin for its
  lower lip. A crisp paint edge (`soft` 0.008 or less) on the front of the body gets more texels. Only big fangs or a beak are solids, their roots inside the skin. Nostrils and brows: paint, with `dent` if wanted.
- A mesh may have `"pattern": { "name": "scales", "leather" or "folds", "size": 0.02 to 2, "depth": 0 to 0.05,
  "clear": [{ "at", "r", "soft" }] }`: fine detail in the normal picture only; `clear` keeps a place smooth.
- A mesh with `"swept": true` is not melted: each part is built as its own clean solid (`sheet`, `lid`, `curve`,
  `limb`, `cone`, `ring`). Use it for wings, capes, blades, shields, horns, claws, whiskers, trim, hair locks.
  A line may be `flat` (a band) or a `loop`; a sheet may have `folds` [depth, count], `bevel`, `hub` and an
  `inner` colour for its front. A sheet with `through: true` passes through its own 3D points however it bows
  (a wing skin that meets its bones); `ribs` (lines of corner numbers and 3D points, so a rib may bend) and
  `sag` make the skin hang between them. Sharp corners of a sheet's outline are rounded off. `lid` (`at`, `size`, `thick`, `open` degrees) is an eyelid or a shoulder cap.
- A mesh `look` may also be `fur` or `metal`.
- `"rim": { "r": 0.004 to 0.06, "colour" }` on a part of a shell mesh (armour, helmet): a clean closed bead along
  its edge. Never on a cut. Mesh names ending " rim" or " lids" are the engine's.
- `paint` colours the surface inside a shape with a soft edge. It is worked out again for each texel of the colour
  picture, so no triangle is ever cut or pulled for it. It never changes the form: `dent` (up to 0.05) draws a
  crease or a nostril into the normal picture only. A blush colour becomes a soft warm glow with no edge.

## 2. Files (all under `site/smooth/`, plain ES modules, no dependency, each under 250 lines, usable in Node and in a worker)
| File | Job |
|---|---|
| `rules.js` | `checkRecipe(recipe)` -> list of plain sentences, one for each fault ("part 'arm': r needs two numbers over 0"); unknown keys, NaN, loops of bones, over 160 parts, sizes over 10 are all faults. A recipe is data from a stranger |
| `field.js` | distance of a point to one mesh of the recipe: shapes, smooth union, cut, mirror, turn, exact boxes around parts so far parts are skipped |
| `spine.js`, `sweep.js`, `slab.js`, `cap.js`, `direct.js` | the swept solids: the line through points, tubes, sheets, lids, and one mesh of them |
| `normals.js`, `paint.js`, `colour.js` | normals from triangles; colour of a point, soft shade, warm glow |
| `eyes.js`, `eye.js`, `lid.js` | the eyes: sockets and balls; the ball's mesh and picture; the lids |
| `mouth.js` | drawn mouths by formula, and their soft dents; usable for any head |
| `seams.js`, `rim.js` | the loops round a shell's edge; the beads laid on them |
| `simplify.js`, `quadric.js`, `queue.js`, `mesh-links.js`, `mesh-pack.js` | thins the fine net to the triangle limit by quadric error |
| `dress.js`, `pictures.js`, `charts.js`, `unwrap.js`, `raster.js`, `pack-boxes.js`, `tangents.js`, `patterns.js`, `noise.js`, `stamps.js`, `png.js` | `addPictures(recipe, made)`: the colour and normal pictures |
| `skin.js` | `makeMeshes(recipe, { triangles })` -> for each mesh positions, normals (from the field), colours (paint, soft shade in the creases), indices, 4 bone weights. Own surface nets on a sparse grid, only near the surface |
| `parts-*.js` | the kit: heads, bodies, arms, legs, feet, wings, tails, horns, ears, eyes, mouths, hair, hats, clothes, held things: each a small function `(size words) -> { parts, bones, paint }` |
| `wish.js` | `makeRecipe(wish)`: `{ kind:"dragon", colours, size, head, wings, tail, eyes, mood, hat, held, seed ... }` -> recipe. `KINDS` lists what there is |
| `words.js` | `wishFromWords(sentence)` -> `{ wish, used, unknown }`: English first; misspellings one letter off; says honestly which words it did not know |
| `moves.js` | `idle`, `walk`, `run`, `jump`, `strike`, `hurt`, `win`, `fly`, `swim` for each `plan`, as bone turns over time, looped with no jump |
| `file.js` | `toGlb(meshes, bones, moves)`: one GLB: skin, weights, colours, moves by name; and `toGodotZip`: the GLB, a small scene to walk in, a README |
| `wish.js` | `makeRecipe(wish, { rough })` and `KINDS`: any wish makes a recipe that passes the check |
| `words.js`, `words-list.js` | `wishFromWords(sentence)` -> `{ wish, used, unknown }` |
| `rough.js` | `roughMeshes(recipe)`: the first look in under 1 s |
| `kit/` | the parts: body plans (`biped`, `four`, `bird`, `person`), heads, ears, hair, tails, wings, spikes, hats, things worn and held, outfits, colours, `vary` (what a seed changes). `builder.js` asks the field where the surface is, so each part sits on the body it is given |
| `kit/creature.js`, `creatures.js`, `limbs.js` and one file each (`frog.js`, `fish.js` and so on) | the creatures with their own frames. What a wish may not ask of one is in its `no` list; `refused(wish)` says it as "not on this one". Meshes named `... afloat` float on purpose beside a body with no arms |
| `worker.js` | does the heavy work off the page, newest wish wins, older ones are dropped |
| `../text3d.html`, `text3d.js`, `text3d.css` | the page |

## 3. Numbers to reach (measured, and said as they are)
- A character at the game size (at most 20,000 triangles) in at most 3 s in Node here, first rough picture on the page in under 1 s.
- Every mesh closed (each edge used twice, opposite ways), no crumb under 1% of the triangles, no NaN, weights add up to 1.
- Feet touch y = 0 within 0.01 in `idle`; in `walk` the standing foot does not slide more than 0.03.
- No skin stretched: in every move no edge longer than 2.5 times its length at rest, except inside a joint's own fold.
- GLB with skin and pictures under 1.5 MB; opens in Godot 4.4 and 4.7 with no error, all moves there, right side up, looking to +z.
- The same wish gives the same bytes each time.

## 4. What it must be able to make on day one
Kinds: dragon, dinosaur, cat, dog, bear, rabbit, fox, frog, bird, penguin, fish, octopus, bee, turtle, slime, ghost, mushroom, tree spirit, robot,
alien, monster, and people: knight, wizard, ninja, pirate, princess, farmer, astronaut, kid. Things that change them: colours, small, big, fat,
thin, tall, baby, old, cute, scary, angry, happy, sleepy, big eyes, one eye, wings, horns, long tail, spikes, stripes, spots, hat, crown, scarf,
cape, glasses, sword, shield, staff, bow, backpack.

## 5. Branches (each complete and green alone, tests first)
1. `claude/smooth-1-engine`: rules, field, skin, 3 recipes written by hand (dragon, cat, knight), pictures.
2. `claude/smooth-2-kit`: parts, wish, words. 3. `claude/smooth-3-moves`: moves, file, Godot.
4. `claude/smooth-4-page`: worker, page, saved models, the link from the studio. 5. `claude/smooth-5-ai`: tools in `mcp/`, copy and paste for any AI.
Nothing of it goes on the site before the owner has seen pictures.

## 6. How it is judged
Two people who did not build it look at pictures from four sides and in motion. 20 sentences written by someone else. Each gets a score out of
10 for: is it what was asked, silhouette, face, smoothness, colours. At least 15 of 20 get 7 or more, none under 5. The weakest thing is named.
