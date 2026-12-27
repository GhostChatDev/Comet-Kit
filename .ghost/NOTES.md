# Task notes

Written by Ghost Code from the task's records after each save.

## Goal

Newest main merged in; all 7 numbered fixes have passing tests (seen failing before fix unless already done); 11 farm recipes checkPrint clean under 2s each; 4 recipes reach >=90% voxel-centre agreement with recipe.py; check_ci passes on latest commit

## Done

- (nothing was ticked off yet when this was saved)

## Left

- Merge newest main into branch; check item 1 (gable brackets + test probe x positions) (in progress: its work so far is in this save, not checked yet)
- Item 2: test roof cross-section width near ground vs near top for along x and y
- Item 3: shared y-mirror for STL+GLB so chirality matches sprite; test front nose + right flag
- Item 4: buildParts default state = recipe.states[0] (wheat 10 parts not 66); test
- Item 5: fast checkPrint on union (loose pieces + ray inward dot<-0.9 walls); 11 farm recipes no warn <2s, 0.6mm wall found at 0 and 45 deg
- Item 6: glb.mjs browser-safe (Uint8Array, DataView, TextEncoder/Decoder, no Buffer); test
- Item 7: build.mjs delete intermediate solids after translate/rotate/mirror; test
- Voxel agreement test (>=90% centre match vs recipe.py for barn, house, well, cart); run all tests, commit and verify CI

## Decisions

- Item 1 bracket nesting was already fixed and pushed (commit e88059e has 2 brackets, all tests pass); will still correct the gable top probe coordinates and show
- Mirroring y in STL/GLB flips handedness so y (front) still maps sensibly: nose at high y and flag at high x stay on the right from the front view after coordina

## Files touched

- .github/workflows/checks.yml
- .github/workflows/exports.yml
- .github/workflows/ghost-screenshots.yml
- .github/workflows/release.yml
- .gitignore
- AGENTS.md
- BUILD-PLAN.md
- CLAUDE.md
- LICENSE
- README.md
- REPO-DESCRIPTION.md
- art/courier_bot_f1_views.png
- art/courier_bot_f2_views.png
- art/courier_bot_f3_views.png
- art/courier_bot_f4_views.png
- art/courier_bot_strip.png
- art/hero_strip.json
- art/hero_strip.png
- art/lamp_post_strip.png
- art/lamp_post_views.png
- art/pine_tree_strip.png
- art/pine_tree_views.png
- art/rover_strip.json
- art/rover_strip.png
- art/rover_views.png
- art/rowboat_strip.png
- art/rowboat_views.png
- art/stone_well_strip.png
- art/stone_well_views.png
- blink.py
- build.py
- cad/PLAN.md
- cad/build.mjs
- cad/check.mjs
- cad/copies.mjs
- cad/glb.mjs
- cad/load_manifold.mjs
- cad/model.mjs
- cad/part_mesh.mjs
- cad/shapes.mjs
- cad/stl.mjs
- carve.py
- character.gd
- export_presets.cfg
- faces.py
- game.gd
- game.tscn
- index.html
- kit_api.py
- main.gd
- main.tscn
- requirements-dev.txt
- requirements.txt
- samples.py
- server.py
- site/.gdignore
- site/build-worker.js
- site/build.html
- site/build.js
- site/index.html
- site/phaser.html
- site/stack.js
- site/vendor/manifold/LICENSE
- site/vendor/manifold/manifold.js
- site/viewer.js
- sprite_stack.gd
- start.py
- test_sprite_stack.gd
- tests/cad.test.mjs
- tests/cad_check.test.mjs
- tests/cad_export.test.mjs
- tests/cad_handed.test.mjs
- tests/cad_voxels.test.mjs
- tests/picture.gd
- tests/plan_golden.json
- tests/stack.test.mjs
- tests/stack_scale.gd
- tests/stack_scale.gd.uid
- tests/test_blink.py
- tests/test_check_views.py
- tests/test_faces.py
- tests/test_hero_model.py
- tests/test_release.py
- tests/test_repair.py
- tests/test_server_side_faces.py
- tests/test_sheet_build.py
- tests/test_template.py
- tests/test_top_fit.py
- tests/test_view_sheet.py
- tests/test_vox.py
- tests/vox.check.mjs
- tools/get_godot.sh
- tools/make_site.py
- tools/release.py
- view_sheet.py
- vox.py
- voxel_rover.py

<!-- Ghost Code wrote: 21b8f8,fee514,3b88cb,723928,26c3ab,191bb3,888542,d81dd0,81d324,424755,9571f0,ef392a,0063d2,9d8969,f7a965,6c303c,fb60e3,14f4ad,4ed845,85024b,6f2adb,d4fa2c,da48f8,0a5a96,ce401a,635135,a841ac,538c01,35f004,d05de5,2b791f,c4b238,99f450,93f693,5bd637,a6087f,888148,d7a4db,760e3a,197133,7bbb86,f0ad8f,bd05b8,762935,e3c9bc,9f2a3d,75f498,599738,2eaeb1,29f43c,25c536,e4fe1a,b4c405,4d8eef,c0e39e,8496a0,397307,083e7b,20b02b,ef561e,db9c24,6f123c,038a2b,f0259c,b9ac3d,427ab8,a90419,e458b3,a4c25a,932ef7,9d9301,6b93d2,f1f22d,3e33e4,443960,43c360,5a531e,de33b9,a4fc56,4cfaf1,070bf9,541e60,0077b6,a343a5,77266c,d68f3e,c72bd2,9bf45e,56ed6c,529db5,997104,f3c9c2,406071,d549ac,aa9629,a68ea9,78d639,71b811,2613fd,14c9f8,81d4d8,fbffda,0853d2,7161a9,c1ddf0,da9f72,447957,641593,706faa,c2229f,6e1186,1dc3cb,885b12,58f157,a04def,2af4bd -->
