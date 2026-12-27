# Task notes

Written by Ghost Code from the task's records after each save.

## Goal

PR #28 contains cad/build.mjs, tests/cad.test.mjs, site/vendor/manifold/manifold.js and LICENSE (and manifold.wasm or exact block reported); model.mjs uses shapes.mjs and part_mesh/load_manifold are absent; gable top and lattice implemented and tested; all tests and check_ci pass; verified files exi

## Done

- (nothing was ticked off yet when this was saved)

## Left

- Inspect PR #28 branch state, test manifold.wasm commit route (in progress: its work so far is in this save, not checked yet)
- Add gable top and lattice to cad/shapes.mjs; add cad/model.mjs using partSolid/loadManifold
- Update tests/cad.test.mjs (keep old tests + gable top + lattice + model.mjs) and cad/PLAN.md; run all tests
- Commit all to PR #28, verify files exist on the PR branch remotely, and run check_ci

## Decisions

- Gable default top stays 0 (triangle ridge) matching recipe_shapes.py and the existing shed; top: 0.5 makes ridge half the foot width.
- Lattice bars are 1 unit wide on cells where index % 3 == 0 or index == size-1 along the two largest axes, with thickness equal to the smallest size.
- part_mesh.mjs and load_manifold.mjs were already removed from PR #28; I will create model.mjs cleanly using partSolid and loadManifold.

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
- tests/cad_export.test.mjs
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

<!-- Ghost Code wrote: 21b8f8,fee514,3b88cb,68bc68,26c3ab,191bb3,888542,357ae9,5316e0,0296a4,c30962,6c303c,c5b026,017ee5,3d50a4,4ed845,85024b,6f2adb,d4fa2c,da48f8,0a5a96,ce401a,635135,a841ac,538c01,35f004,d05de5,2b791f,c4b238,99f450,93f693,5bd637,a6087f,888148,d7a4db,760e3a,197133,7bbb86,f0ad8f,bd05b8,762935,e3c9bc,9f2a3d,75f498,599738,2eaeb1,29f43c,25c536,e4fe1a,b4c405,4d8eef,c0e39e,8496a0,397307,083e7b,20b02b,ef561e,db9c24,6f123c,038a2b,f0259c,b9ac3d,427ab8,a90419,e458b3,a4c25a,932ef7,9d9301,6b93d2,f1f22d,3e33e4,443960,43c360,5a531e,de33b9,a4fc56,4cfaf1,070bf9,541e60,0077b6,a343a5,77266c,d68f3e,c72bd2,9bf45e,529db5,406071,d549ac,aa9629,a68ea9,78d639,71b811,2613fd,14c9f8,81d4d8,fbffda,0853d2,7161a9,c1ddf0,da9f72,447957,641593,706faa,c2229f,6e1186,1dc3cb,885b12,58f157,a04def,2af4bd -->
