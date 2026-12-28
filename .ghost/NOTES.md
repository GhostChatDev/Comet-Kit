# Task notes

Written by Ghost Code from the task's records after each save.

## Goal

python3 tools/check_all.py runs checks and prints one green/red line plus what was not run; tests/golden.json covers every template and sound; 300 broken/odd inputs per maker return one helpful sentence in <=5s; limits table has a test; a changed maker number turns the command red naming the thing; 

## Done

- (nothing was ticked off yet when this was saved)

## Left

- Run baseline checks on main and inspect makers/tools (in progress: its work so far is in this save, not checked yet)
- Write failing tests for golden list, strange inputs and limits
- Implement golden list, strange-input handling, limits table and tools/check_all.py
- Run all checks, verify changed-number proof and file sizes, update PROGRESS.md
- Commit, open PR, verify green CI and merge

## Decisions

- Strange-input checks run against the makers reachable from Node/Python without building 300 heavy 3D meshes slowly; limits table lives in a small JSON or Python module with a test.

## Files touched

- QUALITY.md
- ai-handoff-boundary.test.mjs
- art/barn_strip.png.import
- art/barn_strip_light.png.import
- art/carrot_strip.png.import
- art/carrot_strip_light.png.import
- docs/fire_sword.json
- ghost-checks.json
- ghost-scratch/probe.mjs
- ghost-scratch/record_film.mjs
- site/ai-handoff.js
- site/assets/gifs/barn_small.gif
- site/assets/gifs/chest.gif
- site/assets/gifs/house.gif
- site/assets/gifs/lighthouse.gif
- site/assets/gifs/shed.gif
- site/assets/gifs/tractor.gif
- site/assets/gifs/tree.gif
- site/assets/gifs/well.gif
- site/assets/gifs/windmill.gif
- site/audio/chiptune.mjs
- site/audio/controls.mjs
- site/audio/dsp.mjs
- site/audio/fx.mjs
- site/audio/index.html
- site/audio/music.mjs
- site/audio/music_theory.mjs
- site/audio/music_ui.mjs
- site/audio/prng.mjs
- site/audio/prompt.mjs
- site/audio/render.mjs
- site/audio/sfx.mjs
- site/audio/sfx_air.mjs
- site/audio/sfx_extra.mjs
- site/audio/sfx_impact.mjs
- site/audio/templates.html
- site/audio/templates.mjs
- site/audio/templates_ui.mjs
- site/audio/ui.mjs
- site/audio/worker.mjs
- site/gif-thing.js
- site/gif.js
- site/index.html
- site/parts.html
- site/parts.js
- site/pixel.html
- site/pixel.js
- site/studio.html
- site/studio.js
- templates/lighthouse/changes.json
- templates/lighthouse/prompt.md
- templates/shed/changes.json
- templates/shed/prompt.md
- templates/tractor/changes.json
- templates/tractor/prompt.md
- tests/ai-handoff-boundary.test.mjs
- tests/ai-handoff-make.test.mjs
- tests/ai-handoff.test.mjs
- tests/gif.test.mjs
- tests/limits.json
- tests/pages_handoff.test.mjs
- tests/studio_handoff.test.mjs
- tools/make_gif.mjs

## Lessons

Tasks: 36 · task df567ce2

- [dropped] The checks failed with "AssertionError" and went green after a change in site/3d.html, site/3d.js, site/three-scene.mjs, site/recipe-voxels.js. | id=6b601533 | kind=fix | cmd=github-checks | sig=010a5af5 | files=site/3d.html,site/3d.js,site/three-scene.mjs,site/recipe-voxels.js | made=1 | used=1
- [dropped] The checks failed with "AssertionError" and went green after a change in RECIPES.md, cad/glb.mjs, site/three-scene.mjs, templates/lighthouse/recipe.json. | id=bc1ffb36 | kind=fix | cmd=github-checks | sig=ee6f400e | files=RECIPES.md,cad/glb.mjs,site/three-scene.mjs,templates/lighthouse/recipe.json | made=3 | used=14
- [guess] The checks failed with "Error" and went green after a change in site/pixel.html. | id=947fb724 | kind=fix | cmd=github-checks | sig=2fdd8b63 | files=site/pixel.html | made=31 | used=31
- [dropped] The checks failed with "Error" and went green after a change in site/studio.html. | id=6a6cc237 | kind=fix | cmd=github-checks | sig=b693f8fd | files=site/studio.html | made=31 | used=31
- [trusted] Worked here: 'python3 -m pytest tests/test_gif_pillow.py -q' passed. | id=200d416c | kind=command | cmd=python3 -m pytest tests/test_gif_pillow.py -q | made=33 | used=33
- [guess] The checks failed with "CalledProcessError" and went green after a change in site/gif.js, tests/test_gif_pillow.py. | id=9af1b456 | kind=fix | cmd=github-checks | sig=75b25dac | files=site/gif.js,tests/test_gif_pillow.py | made=33 | used=33
- [trusted] Worked here: 'node --test tests/home-page.test.mjs' passed. | id=81efb6c3 | kind=command | cmd=node --test tests/home-page.test.mjs | made=33 | used=33
- [trusted] Worked here: 'node --test tests/gif.test.mjs tests/home-page.test.mjs' passed. | id=6ef741fb | kind=command | cmd=node --test tests/gif.test.mjs tests/home-page.test.mjs | made=33 | used=33
- [trusted] Worked here: 'node --test ghost-scratch/hostile-1.test.mjs' passed. | id=dbe0442e | kind=command | cmd=node --test ghost-scratch/hostile-1.test.mjs | made=33 | used=33
- [trusted] Worked here: 'node --test ghost-scratch/hostile-2.test.mjs' passed. | id=97932782 | kind=command | cmd=node --test ghost-scratch/hostile-2.test.mjs | made=33 | used=33
- [trusted] Worked here: 'node --test ghost-scratch/hostile-3.test.mjs' passed. | id=c33135c5 | kind=command | cmd=node --test ghost-scratch/hostile-3.test.mjs | made=33 | used=33
- [trusted] Worked here: 'node --test ghost-scratch/hostile-4.test.mjs' passed. | id=9f338e06 | kind=command | cmd=node --test ghost-scratch/hostile-4.test.mjs | made=33 | used=33
- [trusted] Worked here: 'node --test ghost-scratch/hostile-5.test.mjs' passed. | id=15624aec | kind=command | cmd=node --test ghost-scratch/hostile-5.test.mjs | made=33 | used=33

<!-- Ghost Code wrote: 21b8f8,fee514,3b88cb,e7456e,26c3ab,191bb3,888542,08cd30,bdee69,eb86fa,f166fc,7eba3d,6c303c,a36c54,4ed845,95635d,174ece,bd7556,9e49fa,c1b39a,b25c57,246aaa,c8c73a,a064fa,0e9c23,ec1b85,ac3191,109acc,d3a838,9f5fc3,7a2da2,ff6506,6dee1e,ed4c25,e2f789,b6c4c9,86319b,3f882b,63075f,cbd14a,6533a9,457d9c,1dc9cd,6a639b,90c3fa,c4148e,3cee3d,07419d,f54917,455d91,a110c6,c3e18b,bb541c,83cf6f,dd18d9,330c39,6be626,a4fc56,9ac4a3,7fafb2,d99803,9cced9,cba232,59e740,e224bb,fcee0b,ea6807,53f470,5a40cb,8e5122,ccbc30,d85c35,97eef6,5021a3,b5c8de,cc68d8,967716,427e97,8cb100,9f1b19,910b1b,5127af,4d82c4,fb6985,8e6b8d,3ffb2e,29d3a7,ea0e67,eec3e1,71e10a,750ae8,d9eed9,b29eea -->
