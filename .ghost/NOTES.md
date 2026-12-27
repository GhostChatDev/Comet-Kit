# Task notes

Written by Ghost Code from the task's records after each save.

## Goal

cad/stl.mjs, cad/glb.mjs and cad/check.mjs each under 150 lines; round-trip tests pass for size, names, colours and watertight STL; all Node and pytest tests pass; shed 8 cm STL and GLB delivered via give_file; changes committed and CI checked

## Done

- (nothing was ticked off yet when this was saved)

## Left

- Write cad/stl.mjs (<150 lines): one unioned watertight solid, binary STL in mm (in progress: its work so far is in this save, not checked yet)
- Write cad/glb.mjs (<150 lines): named, coloured parts rotated to y-up GLB
- Write cad/check.mjs (<150 lines): touch, wall thickness and finished-size sentences
- Write round-trip tests and run all Node and Python tests
- Generate 8 cm shed STL and GLB, give files, commit and run check_ci

## Decisions

- In build.mjs each output part is {name, colour, solid}; later positive parts and cut parts subtract their volume from earlier positive parts, cut parts are not
- Work stays local on sandbox branch recipe-3d; commit locally with git commit (never git push or commit_files that opens a PR).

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

<!-- Ghost Code wrote: 21b8f8,fee514,3b88cb,80ab13,26c3ab,191bb3,888542,2c5819,df9241,a011ac,de3b48,4d6db2,6c303c,92753f,1381db,4ed845,85024b,6f2adb,d4fa2c,da48f8,0a5a96,ce401a,635135,a841ac,538c01,35f004,d05de5,2b791f,c4b238,99f450,93f693,5bd637,a6087f,888148,d7a4db,760e3a,197133,7bbb86,f0ad8f,bd05b8,762935,e3c9bc,9f2a3d,75f498,599738,2eaeb1,29f43c,25c536,e4fe1a,b4c405,4d8eef,c0e39e,8496a0,397307,083e7b,20b02b,ef561e,db9c24,6f123c,038a2b,f0259c,b9ac3d,427ab8,a90419,e458b3,a4c25a,932ef7,9d9301,6b93d2,f1f22d,3e33e4,443960,43c360,5a531e,de33b9,a4fc56,4cfaf1,070bf9,541e60,0077b6,a343a5,77266c,d68f3e,c72bd2,9bf45e,529db5,406071,d549ac,aa9629,a68ea9,78d639,71b811,2613fd,14c9f8,81d4d8,fbffda,0853d2,7161a9,c1ddf0,da9f72,447957,641593,706faa,c2229f,6e1186,1dc3cb,885b12,58f157,a04def,2af4bd -->
