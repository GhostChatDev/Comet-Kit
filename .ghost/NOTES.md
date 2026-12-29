# Task notes

Written by Ghost Code from the task's records after each save.

## Goal

Both new tests fail before the fixes; both fixes work through the real functions; existing pages and unrelated tools stay unchanged; checks pass.

## Done

- (nothing was ticked off yet when this was saved)

## Left

- Verify the seven new review claims against current code and tests (in progress: its work so far is in this save, not checked yet)
- Fix confirmed UV, seam, distance, and walk-continuity issues with regression tests
- Regenerate assets, run browser and unit checks, and report every point

## Decisions

- The detailed 3D work should remain a separate build; only verified bugs and missing generated assets need changes now.

## Files touched

- audio/pick.html
- audio/pick.mjs
- audio/pick_sounds.mjs
- detailed3d/bust.mjs
- detailed3d/generate.mjs
- detailed3d/glb.mjs
- detailed3d/mesh.mjs
- detailed3d/recipes.mjs
- detailed3d/textures.mjs
- ghost-scratch/pages.cjs
- site/assets/detailed3d/keeper_beacon.glb
- site/assets/detailed3d/keeper_cowl.glb
- site/assets/detailed3d/keeper_helm.glb
- site/assets/detailed3d/manifest.json
- site/character-input.js
- site/character-joints.js
- site/character-walk.js
- site/character-words.js
- site/character.js
- site/detailed-3d-loader.js
- site/detailed-3d.html
- site/detailed-3d.js
- site/index.html
- site/make.html
- site/myfarm-store.js
- site/myfarm.html
- site/myfarm.js
- tests/belt.test.mjs
- tests/detailed3d.test.mjs
- tests/farm_and_hero_input.test.mjs
- tests/pick_and_farm.test.mjs
- tests/review_fixes.test.mjs
- tests/review_second.test.mjs
- tests/twist.test.mjs
- tests/walk.test.mjs

## Lessons

Tasks: 88 · task dbc1bc3e

- [dropped] The checks failed with "AssertionError" and went green after a change in site/3d.html, site/3d.js, site/three-scene.mjs, site/recipe-voxels.js. | id=6b601533 | kind=fix | cmd=github-checks | sig=010a5af5 | files=site/3d.html,site/3d.js,site/three-scene.mjs,site/recipe-voxels.js | made=1 | used=1
- [dropped] The checks failed with "AssertionError" and went green after a change in RECIPES.md, cad/glb.mjs, site/three-scene.mjs, templates/lighthouse/recipe.json. | id=bc1ffb36 | kind=fix | cmd=github-checks | sig=ee6f400e | files=RECIPES.md,cad/glb.mjs,site/three-scene.mjs,templates/lighthouse/recipe.json | made=3 | used=14
- [dropped] The checks failed with "Error" and went green after a change in site/pixel.html. | id=947fb724 | kind=fix | cmd=github-checks | sig=2fdd8b63 | files=site/pixel.html | made=31 | used=31
- [dropped] The checks failed with "Error" and went green after a change in site/studio.html. | id=6a6cc237 | kind=fix | cmd=github-checks | sig=b693f8fd | files=site/studio.html | made=31 | used=31
- [dropped] Worked here: 'python3 -m pytest tests/test_gif_pillow.py -q' passed. | id=200d416c | kind=command | cmd=python3 -m pytest tests/test_gif_pillow.py -q | made=33 | used=33
- [dropped] The checks failed with "CalledProcessError" and went green after a change in site/gif.js, tests/test_gif_pillow.py. | id=9af1b456 | kind=fix | cmd=github-checks | sig=75b25dac | files=site/gif.js,tests/test_gif_pillow.py | made=33 | used=33
- [dropped] Worked here: 'node --test tests/home-page.test.mjs' passed. | id=81efb6c3 | kind=command | cmd=node --test tests/home-page.test.mjs | made=33 | used=33
- [dropped] Worked here: 'node --test tests/gif.test.mjs tests/home-page.test.mjs' passed. | id=6ef741fb | kind=command | cmd=node --test tests/gif.test.mjs tests/home-page.test.mjs | made=33 | used=33
- [dropped] Worked here: 'node --test ghost-scratch/hostile-1.test.mjs' passed. | id=dbe0442e | kind=command | cmd=node --test ghost-scratch/hostile-1.test.mjs | made=33 | used=33
- [dropped] Worked here: 'node --test ghost-scratch/hostile-2.test.mjs' passed. | id=97932782 | kind=command | cmd=node --test ghost-scratch/hostile-2.test.mjs | made=33 | used=33
- [dropped] Worked here: 'node --test ghost-scratch/hostile-3.test.mjs' passed. | id=c33135c5 | kind=command | cmd=node --test ghost-scratch/hostile-3.test.mjs | made=33 | used=33
- [dropped] Worked here: 'node --test ghost-scratch/hostile-4.test.mjs' passed. | id=9f338e06 | kind=command | cmd=node --test ghost-scratch/hostile-4.test.mjs | made=33 | used=33
- [dropped] Worked here: 'node --test ghost-scratch/hostile-5.test.mjs' passed. | id=15624aec | kind=command | cmd=node --test ghost-scratch/hostile-5.test.mjs | made=33 | used=33
- [dropped] The checks failed with "CalledProcessError" and went green after a change in tools/check_all.py. | id=09f95b41 | kind=fix | cmd=github-checks | sig=67128e06 | files=tools/check_all.py | made=37 | used=41
- [dropped] The checks failed with "AssertionError" and went green after a change in tools/check_all.py. | id=5e816476 | kind=fix | cmd=github-checks | sig=ae8f6277 | files=tools/check_all.py | made=41 | used=41
- [dropped] Worked here: 'node --test tests/game_music.test.mjs' passed. | id=386d686c | kind=command | cmd=node --test tests/game_music.test.mjs | made=62 | used=65

<!-- Ghost Code wrote: 21b8f8,fee514,3b88cb,c53af8,26c3ab,191bb3,888542,37ee19,d079bc,6e7aff,6c303c,1340fb,4ed845,85c155,c7e91c,6f8239,84c664,6466c2,2e1540,4e0d65,a14113,1e0cbb,f9b144,af1125,781967,bf64f9,12aa01,994f09,18f145,b0c9d3,f23100,bb91f9,cecf9f,445650,d7b398,a4fc56,606152,47e4c6,2746bc,68fb88,0f85af,8ae1cd,5b6db7,52209d,6c6674,144607,f8d259,7f05ad,8cb100,a26494,910b1b,5127af,bde243,fb6985,05acbe,7ea2aa,6777dc,6cb644,8d5ed2,5e1b59,b1ac1d,455b84,56e956,3f3d54,7411e1,366b06 -->
