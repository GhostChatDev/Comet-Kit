# Task notes

Written by Ghost Code from the task's records after each save.

## Goal

The 9 game songs work on top of main and main's tests stay unchanged and pass; new CAD samples build to STL/GLB; a worded hero makes a moving sprite sheet; one page walks words to 3D to sprite to sound; sounds measurably better; GitHub checks green on one new PR that replaces #46; nothing merged

## Done

- (nothing was ticked off yet when this was saved)

## Left

- Old songs on top of main: finish tests, save, check GitHub (in progress: its work so far is in this save, not checked yet)
- More mechanical text-to-CAD samples, each a full 3D part
- Character maker: words to 3D hero to moving sprite sheet
- One workflow page inside Comet: words, 3D, sprite, sound
- Better sounds, checked by tests

## Decisions

- (none)

## Files touched

- .gitignore
- PROGRESS.md
- QUALITY.md
- ai-handoff-boundary.test.mjs
- art/barn_strip.png.import
- art/barn_strip_light.png.import
- art/carrot_strip.png.import
- art/carrot_strip_light.png.import
- art/cart_strip.png.import
- art/cart_strip_light.png.import
- art/chest_strip.png.import
- art/chest_strip_light.png.import
- art/courier_bot_f1_views.png.import
- art/courier_bot_f2_views.png.import
- art/courier_bot_f3_views.png.import
- art/courier_bot_f4_views.png.import
- art/courier_bot_strip.png.import
- art/fence_strip.png.import
- art/fence_strip_light.png.import
- art/house_strip.png.import
- art/house_strip_light.png.import
- art/lamp_post_strip.png.import
- art/lamp_post_views.png.import
- art/pine_tree_strip.png.import
- art/pine_tree_views.png.import
- art/pumpkin_strip.png.import
- art/pumpkin_strip_light.png.import
- art/rowboat_strip.png.import
- art/rowboat_views.png.import
- art/stone_well_strip.png.import
- art/stone_well_views.png.import
- art/tree_strip_light.png.import
- art/well_strip.png.import
- art/well_strip_light.png.import
- art/wheat_strip.png.import
- art/wheat_strip_light.png.import
- art/windmill_strip.png.import
- art/windmill_strip_light.png.import
- assets/comet-kit.svg.import
- assets/ghost-comet.png.import
- audio/game-music/boss_fight.beats.json
- audio/game-music/boss_fight.wav
- audio/game-music/boss_last_phase.beats.json
- audio/game-music/boss_last_phase.wav
- audio/game-music/boss_quiet.beats.json
- audio/game-music/boss_quiet.wav
- audio/game-music/calm_fight.beats.json
- audio/game-music/calm_fight.wav
- audio/game-music/calm_last_phase.beats.json
- audio/game-music/calm_last_phase.wav
- audio/game-music/calm_quiet.beats.json
- audio/game-music/calm_quiet.wav
- audio/game-music/jazz_fight.beats.json
- audio/game-music/jazz_fight.wav
- audio/game-music/jazz_last_phase.beats.json
- audio/game-music/jazz_last_phase.wav
- audio/game-music/jazz_quiet.beats.json
- audio/game-music/jazz_quiet.wav
- audio/game_music.mjs
- audio/music.mjs
- audio/music_theory.mjs
- audio/music_ui.mjs
- audio/prompt.mjs
- audio/render.mjs
- audio/sfx.mjs
- docs/fire_sword.json
- farm.gd.uid
- ghost-checks.json
- ghost-comet.svg.import
- ghost-scratch/probe.mjs
- ghost-scratch/record_film.mjs
- lit_stack.gd.uid
- lit_stack.gdshader.uid
- mcp/server.mjs
- mcp/tools.mjs
- sheet_sprite.gd.uid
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
- site/farm.js
- site/gif-thing.js
- site/gif.js
- site/home.js
- site/index.html
- site/lit.js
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
- tests/game_music.test.mjs
- tests/gif.test.mjs
- tests/golden.json
- tests/limits.json
- tests/lit_picture.gd.uid
- tests/mcp_parallel.test.mjs
- tests/music_extras.test.mjs
- tests/pages_handoff.test.mjs
- tests/picture.gd.uid
- tests/speed_200.gd.uid
- tests/studio_handoff.test.mjs
- tests/test_farm.gd.uid
- tests/test_frames.gd.uid
- tests/test_lit.gd.uid
- tests/test_safe_ground.py
- tests/test_sheet.gd.uid
- tools/check_all.py
- tools/check_safe.py
- tools/make_gif.mjs
- tools/safe_makers.mjs

## Lessons

Tasks: 62 · task 8af5e3a0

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
- [guess] Worked here: 'node --test tests/game_music.test.mjs' passed. | id=386d686c | kind=command | cmd=node --test tests/game_music.test.mjs | made=62 | used=62

<!-- Ghost Code wrote: 21b8f8,fee514,3b88cb,2468af,26c3ab,191bb3,888542,ec0188,6612c0,d4e252,b03250,dfca0a,6c303c,5883c9,4ed845,0a5a96,bfd81b,95635d,174ece,bd7556,9e49fa,c1b39a,b25c57,4110fb,7b4f3f,72c3e1,45a4ec,87ec8f,21678e,ed6c04,372415,c6fbe1,ced726,f6675e,3e41eb,cbc6b1,be281d,a6adfc,55659a,a32346,c1d290,ec7b01,265dbf,42eac9,269667,3a528e,8cf240,51d6b2,943ed3,ef8562,1f672f,c462d0,c90fd5,180fb1,521c80,ca7762,d44b51,c134ee,550c5f,357bd5,7dcb28,0c496c,3a6ddc,ba4905,77b29d,b9ca25,2e1d02,1ae140,2c9d12,f2f3d2,0e476d,f2ab99,70f3c2,649e2f,86cd9c,53bcc0,8d6450,50004d,9249fa,03dcd9,246aaa,f62db8,c8c73a,2c6cff,a064fa,0e9c23,bf5324,1802c5,e306ef,531da0,e16596,ec1b85,ac3191,109acc,d3a838,9f5fc3,7a2da2,ff6506,6dee1e,ed4c25,e2f789,b6c4c9,86319b,3f882b,63075f,cbd14a,6533a9,457d9c,1dc9cd,6a639b,90c3fa,c4148e,3cee3d,07419d,f54917,455d91,a110c6,c3e18b,bb541c,83cf6f,dd18d9,52d3b6,330c39,6be626,d2aa74,a4fc56,fef73f,9ac4a3,7fafb2,d99803,9cced9,cba232,59e740,e224bb,fcee0b,ea6807,53f470,5a40cb,8e5122,ccbc30,d85c35,97eef6,ead17e,5021a3,8b5743,b5c8de,9e01f1,71831e,3c194e,cc68d8,513671,2c2fd5,967716,521f91,ae40b3,ba5a3b,42b54a,47c52f,4c89f2,8b6d55,427e97,357bdd,8cb100,11606a,910b1b,5127af,bde243,fb6985,05acbe,7ea2aa,6777dc,6cb644,8d5ed2,5e1b59,b1ac1d,455b84,56e956,3f3d54,7411e1,36214f -->
