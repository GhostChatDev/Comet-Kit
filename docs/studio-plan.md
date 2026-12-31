# Comet Studio: the workshop as a real 3D workspace

The owner, 29 December 2026: "yes, put #50 and the workshop live then build 2 and 3.. i want the get exact quality of that."
The bar is a professional 3D workspace (the owner showed one). We match its quality and ease with our own design, words, icons
and colours. Never copy its screens, names, logo, icons or art. No AI, no paid service, nothing uploaded, no account.

## Part 0, first of all: the heroes, in three styles, saved as ready models
The owner, 29 December 2026, about the Workshop's rounded hero: "how about you make a voxel type 3d here just like roblox".
Then, after the block sample: "thats way more better. we can make games with that kind of graphics. improve it more mate..
then after that moved to round shapes.. after that move to realism shape.. save all of this models.."
The studio look, opening files and cutting come after this. Each branch is complete and green alone, about 400 code lines
(generated model files, tests and docs do not count).

A. **Blocks and Voxels** (`claude/studio-0-blocks` and the branches stacked on it). Clearly better than the sample, at game quality.
   - Looks: **Blocks** (big smooth plastic blocks, the default), **Voxels** (small cubes), **Classic** (the rounded hero of before).
   - Mend the sample: upper and lower arm line up, the legs stand apart, the chest badge has a shape, the sword is upright and
     readable, the beard is not one slab. In Classic, the belt no longer sticks out like a shelf.
   - Go further: silhouettes readable at 64 px, layered clothes (collar, cuffs, shoulder pads, pouch, scarf), hair and hats with
     character, hands that hold things properly (sword and shield, staff, wrench), a few face moods, small shade steps so big
     blocks do not look flat.
   - At least 8 heroes (knight, wizard, robot, adventurer, archer, ninja, farmer, pirate), plus words and colours as today.
   - They walk, idle and strike.
   - Our own heroes: a generic block body is fine; never another company's name, logo, faces, clothes, items or exact body.
   - Same part names as before (`leg_l`, `shin_l`, `boot_l`, `arm_l`, `fore_l`, `hand_l`, `head`, ...), so split, apart, swap,
     colour, save and words all work. Old saves open in Classic, unchanged.
   - Voxels are real cubes: whole cells only, one draw call for each part, only faces that can be seen, a tiny shade difference
     between cubes that is the same every time. A phone must turn it smoothly: measure it.
B. **Round** (`claude/studio-0-round`): the same heroes in a soft, smooth style: capsule limbs, round head, blended joints (no
   visible seams), toy-like, big eyes.
C. **Realistic** (`claude/studio-0-real`): human proportions (7 to 7.5 heads tall), torso, shoulders, neck, tapered limbs, hands with
   fingers, a face with nose, brow, lips and ears, hair as shaped locks, cloth folds, armour plates with edges, believable metal,
   leather, cloth and skin. Our own maths, no outside model, no AI. If it looks like a doll, say so. At least 4 heroes.
D. **Saved models**, inside each of A, B and C: every hero saved as a ready game model (`models/<style>/<hero>.glb`, its recipe and
   a small picture beside it, and one list file with name, style, size, triangles and file size), made by one script that gives
   the same files each time, with a test that opens each file (closed parts, colours, under 1 MB each, list matches the folder).
   A page shows them as a picture gallery by style, with Open and Download. They are free to use in games under this
   repository's MIT licence (keep the licence note with them).

## Part 1: The studio look (site/workshop.html becomes the studio)
**A person sees at once:** the 3D model big and beautiful, and one clear thing to do.

1. Computer (from 900 px): a slim tool rail on the left (icon and word: Hero, Split, Apart, Swap, Colour, Open file, Save), ONE panel
   for the picked tool beside it, and the 3D view filling everything else to the edge of the window. No page scroll; a long panel
   scrolls by itself. One big main button at the bottom of each panel.
2. Phone (390 px): the 3D view on top, at least 50% of the screen's height, the tools in a bar at the bottom under the thumb, the panel
   between them as a sheet that can be pulled low. The model stays in sight while anything is changed.
3. Choices are picture cards, not bare words: Simple, Balanced and Detailed each show the person's own hero in its part colours; presets and
   swap choices show a small picture. Drawn by our own viewer, once, then kept.
4. The view: soft light with a gentle shadow on the ground, a quiet dark backdrop, smooth turning with a little glide, wheel and
   pinch zoom, two-finger or right-drag move, double tap or a button to frame the model again. A "part colours" switch gives each part its own clear
   colour. A picked part has a crisp outline. A small line shows parts and triangles.
5. Undo and Redo for every change (swap, colour, split, cut), also with Ctrl/Cmd+Z. Work is kept on the device as today; old saves still open.
6. Our own simple line icons as inline SVG, one style. States: hover, focus, pressed, off, busy, empty, failed. Reduced motion respected.
7. Everything the Workshop does today still works, by touch, mouse and keyboard.

## Part 2: Open your own 3D file
**The person can:** open a .glb, .stl or .obj from their device (button or drop), see it with its own colours, and get parts.

1. `site/open-model.js`, pure where it can be: reads GLB (embedded only; nodes with their moves, normals, base colours, embedded pictures, vertex colours),
   binary and text STL, OBJ (without outside files). Nothing leaves the device. Bad, cut-off, huge or unsupported files
   (Draco, outside links, over 20 MB or 500,000 triangles) give one plain sentence, never a crash or an endless wait. Every length and index in the
   file is checked before it is used: a file is data from a stranger.
2. Pieces: named meshes stay parts; one mesh made of loose pieces is split into them; tiny crumbs join the nearest piece.
3. Heavy work runs in a worker, so the page never freezes, with a bar and a Cancel button.
4. Apart, part colours, names, pick, recolour and Save work on an opened model too. Swap is off for it, and says why.

## Part 3: Cut and fill
**The person can:** cut a part where they want, and every cut comes out closed and whole.

1. A cut plane shown in the view: drag it, turn it, or use sliders; which part to cut is picked first. Preview, then "Cut". Undo works.
2. `site/cut-fill.js`: a closed part is cut by the solid engine we have (Manifold): both halves closed, no open edge, the halves' volumes add up to the
   whole within 0.1%.
3. "Fill holes" for a part that is not closed: finds each open edge loop, closes flat and gently bent holes cleanly (triangles in the size of
   their neighbours, smoothly shaded into the edge), with the colour of the surface around it. It says how many it closed and which it
   could not. It never claims to know what was hidden: the words are "closed", not "restored".
4. The new inner side can be given its own colour. Saved files (GLB, STL, ZIP) hold the filled parts at their real size and place.

## Honest limits (also said on the page, in one line where it matters)
Math closes holes; it cannot invent detail nobody drew. A picture into 3D and AI part filling are a later step with a price, and are not in this plan.

## Rules
- Three pull-request-sized steps at least, each complete and green alone, about 400 code lines each at most: split further where needed.
- Tests first, seen failing. Never weaken, skip or delete a test. All old checks stay green.
- Files under about 250 lines, one job each. No build step, no package.json, no new dependency, no .github change.
- Colour contrast at least 4.5:1, targets 44 px, no sideways scroll at 390 px, no console errors.
- Measured, not felt: turning a 200,000-triangle model stays smooth in the test browser's numbers; opening a 5 MB file shows progress in under 1 second. Say the real numbers.

## Done means
Pictures at 390x844, 820x1180 and 1440x900 of every tool, looked at and mended until nothing looks unfinished; an honest score
out of 10 against the bar above with the weakest thing named; and a plain list of what was not checked.

## The saved models
`node tools/make_models.mjs` writes `models/`: for each style and hero a `.glb` (one unit is one metre; parts on joints;
one named material for each colour; every move of the Moves page inside, where `idle`, `walk` and `run` are saved as
`idle-loop` and so on, which Godot reads as "go round" and names `idle`, `walk`, `run`), the hero's recipe `.json` and a small
`.png`, plus `list.json`. `node tools/make_models.mjs --for remi-adventure --out FOLDER` writes the same heroes with the moves
Remi's 3D adventure asks for, looking to +x.
The page is `site/models.html`. They are free to use in games under the repository's MIT licence: keep
`models/LICENSE.txt` with them.
