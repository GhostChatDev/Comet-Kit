# AGENTS.md

Rules and commands for working in Comet Kit.

## Rules
- Python uses `numpy` and `pillow` only (`things/` also needs Blender as a module, asked for by the owner). The web page has no build step and no `package.json`.
- New files stay small (under ~250 lines), one job each. Our own art, names and code only. One exception the owner chose (2026-12-31): the human body, head, hair and clothes are made from MakeHuman's CC0 assets (the People studio: `tools/newbody*`; the New face page: `tools/newface.py`). A second exception of the owner (2026-12-31): the engine in `mech/engine/` for exact machine parts.
- Every 3D character and thing: **code + math + hand drawn, then sculpt and bake** (the owner's rule, 2026-12-31). Code builds the form, math solves the exact numbers against a goal, the hand draws what gives it life, and all of it is sculpted as real detail and baked onto a light model. How: `docs/film-like-characters.md`
- Never weaken a check or test. If a test fails, fix the code.
- The JSON beside each strip is the contract. New fields are optional; old strips must load.
- One strip for any angle. Never store pre-turned pictures.
- Every number in docs comes from a command you ran. After changing `art/`, run `godot --headless --path . --import --quit`.
- Never build a public upload server, user accounts or tracking, and never commit a signing key.
- Never build a place where strangers upload. The gallery shows only our own templates.
- Free in this repository: the farm set and the 50 templates made from words (`templates/wishes/`, the owner made them free on 2026-12-27). Any other template pack never goes into this repository: packs are for members.

## File map
- `ROADMAP.md` — where the studio goes, step by step, and what is live, built or only tried
- `site/tools-list.js` — the one list of everything that makes something; the create page, the MCP server and `studio.mjs` read it, and `tests/tools_list.test.mjs` goes red when a maker is missing
- `site/create.html`, `create.js`, `create.css`, `create-comet.css`, `site/create/` — one box for every tool: `comet.js` the flying logo and its 0 to 100, `agent.js` the steps (plan, make, measure, look, correct), `facts.js` the plan judged by code, `make-*.js` the door to each maker and what it measures, `openrouter.js` the person's own key and limit, `closed-code.js` and `closed.html` JavaScript shut in, `examples.js` ready ideas; `make-song.js` listens to a song, `make-sheet.js` and `make-sprites.js` with `cast-wears.js` (what each pixel person wears), `indexed.js`, `sheet-show.js`, `sheet-pack.js` the sheets, `make-background.js` with `layers.js` (the seam), `layers-show.js`, `background-pack.js`, `unzip.js` the backgrounds, `python-worker.js` Python inside the page for them; `make-house.js` houses, things and places: `retint.js` new colours in a ready file, `palette.js` colours as a small picture (Godot ignores those on points), `solid-facts.js` what floats, `blender-run.js` Blender on a computer, `model-pack.js` a still model for Godot; `make-crusher.js` the crusher (tests: `tests/create_house.test.mjs`, `create_crusher.test.mjs`, `create_house_browser.test.mjs`, `create_python_browser.test.mjs`; the others: `tests/create_song_sheet.test.mjs`, `create_background.test.mjs`, `create_media_browser.test.mjs`); the people: `make-hero.js`, `make-people.js`, `make-painted.js`, `make-person.js` with `person-more.js` (jump, hurt, fall, cheer), `moving-file.js` and `moving-facts.js` measure a finished GLB with its moves, `wears.js` what each hero wears and holds, `tuned.js` changes pace and size in it, `moving-view.js` and `painted-show.js` show it (tests: `tests/create_hero.test.mjs`, `create_people.test.mjs`, `create_people_browser.test.mjs`); the small game from one sentence: `several.js` the list and each thing by its own tool, `make-game.js` the door, `game-rules.js` styles, roles and colours, `game-world.js` where everything stands, the light and the sky, `game-pack.js` with `game-gd.js` and `game-gd-scene.js` the Godot project, `game-show.js` the same world on the page, `godot-run.js` opens it in Godot on a computer, `game-guide.js`, `games/` the ready one (tests: `tests/create_game.test.mjs`, `create_game_browser.test.mjs`); `mcp/tools_create.mjs` the same steps for an AI app
- `docs/CREATE-PLAN.md` — the plan for `site/create.html`, one box for every tool: the owner's words, what is finished, open and learned
- `docs/moves-from-words.md` — a finding about making moves from words with an outside model; nothing built
- `docs/film-like-characters.md` — how we make 3D characters that look like film: the four steps, every formula, what failed. Read it before any 3D character work
- `docs/sculpt-plan.md`, `site/smooth/sculpt/` — people and armour sculpted by formula and baked: `body-*` the net, `face-*` and `people/*.json` the solved faces, `skin-*` the bake, `hair-*`, `cloth-*`, `wear-*` the outfit, `cut-*` the cuts of shirt, coat, dress and the rest, `shell-*` what is worn on top (skirts, hats, capes, armour), `hand-*` the hands, `shoe-*` the shoes, `person-*` words to a person with bones and moves, `step-*` the four steps of the Studio (`studio.html#sculpt`)
- `tools/blender/` — scripts that need Blender, only to remake a table or net: `hand_net.*`, `hair_strands.py`, `scarf_drape.py` (the folds of the People studio's scarf, from real cloth)
- `docs/low-poly-plan.md`, `site/facet/`, `site/library.html` — the main look for 3D people: low poly, flat planes, brush paint (`facet/brush.js`); `facet/cast.js` lists the character library
- `site/facet/person-*.js`, `cast-made.js` — any low poly person from one JSON recipe (`kind: person`): `person-words.js` every word there is, `person-recipe.js` reads, `person-body.js` the measures of woman, man and child, `person-clothes.js`, `person-things.js`, `person-make.js` builds, `person-guide.js` the instruction for an AI; `mcp/tools_person.mjs` the tool `make_person`. Tests: `tests/facet_person.test.mjs`, `tests/facet_boots.test.mjs` (trousers stay inside the boots), `tests/person_godot.test.mjs` (the whole library in Godot, with `low_poly_check.gd`)
- `site/ai-box.js` — "Design with your AI": the same box in every studio, no key and no server; `ai-guides.js` what an AI may design in Sprite Studio, Painted people and the hero pages, `ai-hero.js` the box of Make, Moves and Workshop (`tests/ai_box.test.mjs`)
- `site/smooth-people.js`, `site/assets/smooth-people/` — the second look of the character library, Smooth: one finished GLB (bones, moves, paint and relief inside) and one little picture for each id in `facet/cast.js`; `tests/smooth_people.test.mjs`
- `likeness/` — a figure after a picture: a form is filled in by looking, code dresses one of the bodies of `site/facet/`, paints it with the brush of `painted/people/` and measures it (`likeness/GUIDE.md`). `node tools/likeness.cjs OUT_FOLDER wanderer`; on the bones of `bones/` with all moves as one GLB: `node tools/likeness_file.cjs OUT_FOLDER wanderer`; tests: `tests/likeness_*.test.mjs`
- `site/wanderer.html`, `wanderer.js`, `glb-read.js` (reads a GLB of our own writer), `assets/likeness/wanderer.glb` — the page of the wanderer, on the stage of the library (`library-view.js`). After a change in `likeness/` or `bones/` make the file anew: `node tools/likeness_file.cjs site/assets/likeness wanderer`; `tests/wanderer_page.test.mjs` tells when it is old
- `tools/make_person.mjs` — a person from a sentence, as one GLB with bones, idle, walk and strike
- `painted/people/` — painted people, stroke by stroke in the browser: `brush.js` the ink-and-paint brush, `stack.js` pieces with a fixed seed each and the picture, `walker*.js` the first figure, `recipe.js` a short text, `bones.js` the joints, `person.js` the text becomes a figure from `limbs`, `clothes`, `face`, `hair`, `hats`, `items` and `tones` (three tones from one colour), `five.js` five ready recipes. `node tools/paint_people.cjs OUT_FOLDER baker ninja` or a recipe `.txt` saves the pictures to judge them by; `tests/painted_people.test.mjs` needs Playwright `moves.js` stand, walk and the list of moves, `actions.js` run, strike, hit and wave, `pose.js` the limbs and their limits, `warp.js` carries the strokes along with a moving form (tests: `tests/painted_moves.test.mjs`). `shoes.js` shoes and boots, `more.js` five more people, `pixels.js` a painting becomes pixel art, `sheet.js` all moves on one sheet with its JSON for `sheet_sprite.gd`, `painter.js` the same in a worker. `touch.js` paint put on by hand: `paint:` lines of the recipe, kept per form and carried through every move; `hand.js` the standing picture while painting (only the touched piece is painted anew)
- `site/painted.html`, `painted.js`, `painted-words.js` (a sentence changes the recipe), `painted-panel.js` (the same by tapping), `painted-crew.js` (the workers), `painted-stage.js`, `painted-colours.js`, `painted-brush.js` (painting by hand: brush, fill, both sides; `tests/painted_hand.test.mjs`) — the page Painted people; on the site (`tests/painted_page.test.mjs`, which also walks the sheet in Godot with `tests/test_painted_sheet.gd`)
- `bones/` — the shared skeleton, the moves stand, walk, strike and hit, and cloth on chains that swings with weight; its measures are in `bones/check.mjs`. Read `bones/GUIDE.md`; tests: `tests/bones.test.mjs`
- `voxel_rover.py` — demo voxel model (11×14×16) and its four views
- `carve.py` — visual-hull carve, paint, pack, checks
- `align.py` — keep animation frames on one anchor; find how much a sheet was enlarged
- `faces.py` — per-face painting from the view that sees each outside voxel
- `blink.py` — blink measurement for thin parts as the strip turns
- `view_sheet.py` — cut a 4-view sheet into top, side, front, back
- `check_views.py` — validate view agreement before carving
- `palette.py` — shared n-colour palette reduction before carving
- `build.py` — CLI exporter writing strip PNG + JSON
- `recipe.py`, `recipe_rules.py`, `recipe_shapes.py` — recipe JSON -> voxels -> strip, no carving; guide in `RECIPES.md`
- `light.py` — the light strip beside a recipe strip: open sides and footprint
- `lit_stack.gd`, `lit_stack.gdshader`, `site/lit.js`, `site/lit-pixels.js` — draw a lit strip; Godot and web do the same sums
- `site/index.html`, `home.css` — the home page: a game scene made of our own things, each a door, then every tool in three groups. The box sends its words to Make (`make.html?say=...`); `home.js` only remembers them on this device. Its pictures in `site/assets/home/` come from `tools/home_pictures.py` (with `tools/home_shots.cjs`). Tests: `tests/home-page.test.mjs` (the last one needs Playwright)
- `site/gallery.html`, `gallery.js`, `gallery.json` — pictures of all things; a tap shows one turning
- `templates/` — the farm things: recipe, prompt, changes, pictures; `index.json` lists them. `templates/wishes/` — 50 templates made from words
- `farm.gd`, `farm.tscn`, `site/farm.html`, `site/farm.js` — the farm scene, both from `art/farm.json`; `site/farm-walk.js` — where the robot can walk and the way there
- `site/recipe-voxels.js`, `recipe-frames.js`, `recipe-light.js`, `recipe-export.js` — `recipe.py` and `light.py` in JavaScript, for pages and the AI tools. Change both or neither: `tests/same_answers.*` holds them together
- `cad/` — smooth 3D solids, STL, GLB and print checks from a recipe
- `audio/` — sound and music made by math
- `mcp/` — local tools for an AI (no network)
- `crusher/` — Comet Crusher, a Rust program: a heavy figure (GLB) becomes a light one for phone games, checked from eight sides; guide in `crusher/README.md`, all its checks in `crusher/check.sh`. `mcp/tools_crush.mjs` is its door for an AI
- `studio.mjs` — the same tools from a terminal, one command each
- `site/lit-still.js`, `recipe-change.js` — still pictures and direction sheets without a canvas; change one part
- `tools/measure_wishes.mjs`, `wishes.txt` — 50 wishes through your own AI, pictures for a person to score
- `mech/words.mjs`, `words-parts.mjs`, `tools/make_part.mjs` — a machine part from a sentence: reads the words, draws the kind, writes STEP, STL, GLB
- `mech/` — machine parts in millimetres: part recipe -> STEP, STL, GLB, report; guide in `mech/GUIDE.md`; page `site/parts.html`. `exact-*.mjs` is the exact maker: `exact-shapes`, `exact-more` (loft, sweep, text), `exact-thread`, `exact-gear` (true involutes), `exact-edges` (edges by name), `exact-build`, `exact-files` (net, STEP, measures); `engine.mjs` loads it, `letters.mjs` our letters. `shapes.mjs`, `build.mjs` and `step.mjs` hold the old maker of small flats, the fallback (`tests/mech_exact.test.mjs`). Measuring (`mcp/tools_measure.mjs`, `tests/mech_measure.test.mjs`): `features` names every hole, face and edge, `measure` and `wall` the numbers, `change` one thing, `compare` two versions, `fit` two parts
- `mech/library.mjs` standard screws, nuts, washers, bearings; `mech/made.mjs` can it be printed, milled, cut; `mech/import.mjs` a STEP file as the beginning of a part
- `mech/engine/` — replicad and OpenCascade, not ours, LGPL-2.1 and MIT, kept unchanged with their licences; 23 MB, loaded only when a part is made
- `site/photo3d.html`, `photo3d.js` — the page Photo to 3D: `photo3d-cut.js` cuts the figure out (white clothes on white, gaps, floor shadow, torn or whole), `photo3d-depth.js` how deep each place is (round, without steps; arms beside the body), `photo3d-thin.js` a sword gets two blocks or is left out and said, `photo3d-build.js` makes the blocks, the model and the GLB, `photo3d-skin.js` the texture (the picture itself, calm colours where nobody looked), `photo3d-sheets.js` lays the model flat for it; `photo/views.mjs` uses them too. Test pictures from `tools/photo_figure.cjs`
- `photo/` (tests: `tests/photo*.test.mjs`) — one picture -> a 3D thing by code and math: recipe (kind photo) -> GLB with baked pictures, STL, preview, match; guide in `photo/GUIDE.md`; `photo/table.mjs` finds a thing on a table; test pictures from `tools/make_test_photos.py`, and as a phone takes them from `tools/phone_photos.py`; `tools/depth_picture.py` fits an outside depth tool's numbers to the optional depth hint
- `site/clay-*.mjs`, `fill.mjs` — the clay look of a hero, the same code on the page and in Node: soft form, light net, marks of hands, pictures, one skin on bones, hands with fingers, cloth and robes that swing, GLB. `clay-worker.js` kneads beside the page, `clay-stage.js` and `clay-mesh.mjs` show it on Make and Moves. `clay/` holds the guide (`clay/GUIDE.md`) and the maker for `make_hero` with `look: clay`; tests: `tests/clay*.test.mjs`
- `pixel/` — 2D pixel art: pixel recipe -> sheet PNG and JSON; guide in `pixel/GUIDE.md`; page `site/pixel.html`
- `tools/paint_to_pixel.py` — painted pictures of a figure to pixel art with one set of colours; `tools/sprites/` uses its colour sums
- `tools/sprites/` — our 2D pixel people, 192 dots tall, from the low-poly bodies: `make.py` (run it) → `shoot.cjs` opens `stage.html`; `body.js` one skin, `joints.js` knees, elbows, shoulders, wrists, toes and fingers, `moves.js` walk, run, cheer and reaching hands, `actions.js` what each job does, `cuts.js` blows with a sword, axe or staff, `bow.js` the hunter's string and arrow, `egg.js` the chef's egg, `cloth.js` skirts that give way to the legs, `ground.js` what is dropped in a fall, `heads.js` hoods and long hair, `work.js` the anvil and the post, `clips.js` the rows; `dots.py` the pixels and whose each dot is (`places` in the JSON), `face.py` the face, `smear.py` the comet of a blow, `people.json` who. Tests: `tests/test_sprites.py`, `tests/sprite_joints.test.mjs` (they bend like people), `tests/test_people_sheets.gd`
- `site/sprite-studio.html`, `sprite-studio.js`, `sprite-colours.js` (new colours for a sheet), `sprite-pack.js` (a small Godot game) — the Sprite Studio (`tests/sprite_studio.test.mjs`)
- `site/turn-sheet.js` — a 3D recipe -> 4 or 8 direction sheet; `sheet_sprite.gd` plays either sheet in Godot
- `site/recipe-rules.js` — the recipe rules in JavaScript (`mcp/validate.mjs` passes them on)
- `site/studio.html`, `studio.js`, `pack.js`, `zip.js`, `png.js`, `pack/` — the studio and its packs: one ZIP that opens in Godot
- `site/studio-find.js` — plain words to the closest ready thing (no AI); `studio-hero.js` — the Studio's walking hero and its pack files
- `site/workshop.html`, `workshop*.js`, `part-groups.js`, `explode*.js`, `part-swap.js`, `viewer-fit.mjs` — a hero split into parts, pulled apart, swapped, coloured and saved (`tests/workshop_check.cjs`)
- `site/hero-stage.css`, `stage-touch.js`, `hero-store.js`, `hero-engine.js` — the header and 3D stage of the hero pages, their gestures, and the one saved hero (`tests/hero_browser.test.mjs` needs Playwright)
- `site/hero-words.js` — what typed words mean on every hero page: spelling slips, colours on the thing they name, no and without, and which words were left out; `hero-borrow.js` puts another hero's thing on ("pirate hat")
- `site/make.html`, `make.js`, `hero-history.js`, `hero-save.js` — Make: words or pictures change the hero; Save gives GLB, picture, sheet, Godot project (`hero-game-gd.js` is its main.gd; `hero-scene-gd.js` the main.gd of the 3D walk scene); `assets/heroes/` holds the little pictures
- `site/looks.js`, `block-*.js`, `look-build.js`, `voxels.js` — a workshop hero drawn as blocks or voxels; `cast.js` — the eight ready heroes; `rig.js`, `workshop-moves.js` — idle, walk, strike; `moves-more.js` — the table of all eight moves; `hero-sheet.js` — any move drawn to a PNG and JSON sheet; `character.html`, `moves.js` — the Moves page; `workshop-pictures.js`, `workspace.js` — the workshop swap pictures and tool bar
- `site/figure.js`, `figure-*.js` — the styles beside Clay with a body of their own (Pixelated, Round, Low poly, 3D, Anime): `figure-builds.js` the joints and sizes of each, `figure-mesh.js` rings, sheets, tubes and plates, then `face`, `hair`, `hats`, `clothes` (with `tailor`) and `held`; `look-paint.js` draws pixels and anime ink; `brick-look.js` — Bricks; `block-more.js` — the ten further heroes (viking to grandma), numbered in `block-kinds.js`
- `site/brush-paint.mjs`, `brush-cut.mjs`, `brush-view.mjs`, `brush-panel.js` — the paintbrush of Make and Moves: what is kept with the hero, the paint cut into the shape (so pictures, sheets and game files have it), the 3D window, the buttons
- `site/moves-borrowed.js` (its data `moves-borrowed-data.js`, `turns.js`) — seventeen more moves from the free mesh2motion library (CC0), for the Moves page and `make_hero` with `moves: all`. `tools/borrow_moves.mjs` writes the data from a clone of that library: `clear_arms.mjs` keeps the arms out of a stocky body, `plant_feet.mjs` puts the feet where they belong
- `site/hero-model.mjs`, `model-glb.mjs`, `flat-faces.mjs`, `held-up.mjs` — built hero parts to a GLB with every move, the same code on the page and in Node
- `mcp/tools_hero.mjs`, `hero_make.mjs` — make_hero, list_heroes, change_hero; a new kind of hero is one more maker in `tools_hero.mjs`
- `tools/make_models.mjs` (with `model_glb.mjs` — the Node door to `site/model-glb.mjs` — `model_picture.mjs`, `remi_moves.mjs` for Remi's adventure) — writes `models/`, the ready game models shown on `site/models.html`. Run it after changing how a hero is drawn
- `backdrop/` — 2D game backgrounds in layers that repeat sideways, with moving particles (numpy and pillow only); guide in `backdrop/GUIDE.md`; `things/sky.py` holds the moods and skies; page `site/backgrounds.html`, its pictures written by `backdrop/web_page.py` (test: `tests/test_backdrop.py`)
- `things/` — furniture and houses from recipes, built with Blender, as a module or the plain app, in twelve looks (toy with faces, anime, paint, low, pixel, smooth, blocks, clay, paper, candy, crayon, felt; the last five in `things/crafts.py`; `palette.py` the colours of a saved file); guide in `things/GUIDE.md`, places (terrain and backgrounds) in `things/PLACES.md` (test: `tests/test_things.py`) ; page `site/things.html` (`things.js`, `things-view.js`; its pictures and models in `site/things/` are written by `things/page.py`)
- `server.py` — local upload server (4-view sheet -> zip)
- `sprite_stack.gd` — Godot 4 viewer (`draw_plan()`, `_draw()`, idle shift)
- `character.gd`, `game.gd`, `game.tscn` — walk-and-turn character scene
- `main.gd`, `main.tscn` — demo viewer scene
- `test_sprite_stack.gd`, `test_game.gd`, `tests/` — Godot and pytest suites
- `tools/get_godot.sh` — download Godot 4 with SHA-512 verification
- `tools/make_site.py`, `tools/release.py` — the web pages in `dist/site`, and the release zip
- `.github/workflows/` — `checks.yml` (matrix 4.4.1 & 4.7.2) and `exports.yml` (4.7.2)

## Commands
```bash
python3 -m pip install -r requirements-dev.txt
python3 build.py --scale 3
python3 recipe.py my_barn.json --out art/my_barn_strip.png
python3 build.py --sheet art/courier_bot_f1_views.png
python3 -m pytest tests -q
node --test tests/*.test.mjs
tools/get_godot.sh 4.4.1
tools/get_godot.sh 4.7.2 --templates
godot --headless --path . --script res://test_sprite_stack.gd
godot --headless --path . --script res://tests/stack_scale.gd
godot --headless --path . --script res://test_game.gd
godot --headless --path . --script res://tests/test_lit.gd
godot --headless --path . res://tests/smoke.tscn
GODOT=$(which godot) node tests/same_look.cjs
xvfb-run -a godot --path . --audio-driver Dummy --rendering-driver opengl3 --script res://tests/picture.gd
python3 tools/make_site.py && node tests/web_pages_check.cjs
```
