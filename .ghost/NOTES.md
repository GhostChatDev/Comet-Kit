# Task notes

Written by Ghost Code from the task's records after each save.

## Goal

meshPreviewPng uses a per-pixel depth buffer and barn/shed previews match 3d.html without walls through roofs; MCP.md exists at root and is linked from README.md and start page; list_templates/get_template include 14 group "3d" templates; root index.html is the Comet Kit start page, old viewer is sp

## Done

- Fix 3 review findings (SFX length, exact music length, music download cache) with tests
- Cut the Ghost Comet logo from the owner's photo into assets/ghost-comet.png
- Show the logo on index.html, start page, 3d.html and both audio pages; publish assets/ in make_site.py

## Left

- Run all tests, browser checks and CI; report review points (in progress: its work so far is in this save, not checked yet)

## Decisions

- Existing root index.html and site/index.html stay working for existing CI tests; the new one-start-page for both products is published as start.html (and linked
- MCP output folder is chosen by the person via --out <folder> argument or SOUND_FORGE_OUT environment variable (default ./mcp-output); tools never accept absolut
- MCP server uses pure Node 22 built-in modules only (no package.json, no npm install), communicating via standard MCP newline-delimited JSON over stdio so offici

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
- MCP.md
- PLAN.md
- README.md
- RECIPES.md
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
- assets/comet-kit.svg
- assets/ghost-comet.png
- audio/index.html
- audio/music.mjs
- audio/music_theory.mjs
- audio/music_ui.mjs
- audio/render.mjs
- audio/sfx.mjs
- audio/sfx_extra.mjs
- audio/templates.html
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
- ghost-comet.svg
- index.html
- kit_api.py
- main.gd
- main.tscn
- mcp/png.mjs
- mcp/templates3d.mjs
- mcp/tools.mjs
- recipe_rules.py
- recipe_shapes.py
- requirements-dev.txt
- requirements.txt
- samples.py
- server.py
- site/.gdignore
- site/3d.html
- site/3d.js
- site/assets/comet-kit.svg
- site/assets/ghost-comet.png
- site/build-worker.js
- site/build.html
- site/build.js
- site/farm.html
- site/gallery.html
- site/index.html
- site/phaser.html
- site/recipe-light.js
- site/recipe-voxels.js
- site/sprites.html
- site/stack.js
- site/start.html
- site/three-scene.mjs
- site/vendor/manifold/LICENSE
- site/vendor/manifold/manifold.js
- site/vendor/manifold/wasm-data.js
- site/vendor/three/LICENSE
- site/vendor/three/three.bundle.min.js
- site/viewer.js
- sprite_stack.gd
- sprites.html
- start.py
- templates/lighthouse/recipe.json
- templates/shed/recipe.json
- templates/tractor/recipe.json
- test_sprite_stack.gd
- tests/audio_review_fixes.test.mjs
- tests/cad.test.mjs
- tests/cad_check.test.mjs
- tests/cad_export.test.mjs
- tests/cad_handed.test.mjs
- tests/cad_round.test.mjs
- tests/cad_voxels.test.mjs
- tests/cad_winding.test.mjs
- tests/mcp.test.mjs
- tests/mcp_preview.test.mjs
- tests/music_review2.test.mjs
- tests/picture.gd
- tests/plan_golden.json
- tests/stack.test.mjs
- tests/stack_scale.gd
- tests/stack_scale.gd.uid
- tests/test_blink.py
- tests/test_check_views.py
- tests/test_faces.py
- tests/test_hero_model.py
- tests/test_make_site_vendor.py
- tests/test_release.py
- tests/test_repair.py
- tests/test_server_side_faces.py
- tests/test_sheet_build.py
- tests/test_template.py
- tests/test_top_fit.py
- tests/test_view_sheet.py
- tests/test_vox.py
- tests/vox.check.mjs
- tests/web_3d_check.cjs
- tests/web_pages_check.cjs
- tools/get_godot.sh
- tools/make_site.py
- tools/release.py
- view_sheet.py
- vox.py
- voxel_rover.py

## Lessons

Tasks: 14 · task d45fb1d1

- [guess] The checks failed with "AssertionError" and went green after a change in site/3d.html, site/3d.js, site/three-scene.mjs, site/recipe-voxels.js. | id=6b601533 | kind=fix | cmd=github-checks | sig=010a5af5 | files=site/3d.html,site/3d.js,site/three-scene.mjs,site/recipe-voxels.js | made=1 | used=1
- [guess] The checks failed with "AssertionError" and went green after a change in RECIPES.md, cad/glb.mjs, site/three-scene.mjs, templates/lighthouse/recipe.json. | id=bc1ffb36 | kind=fix | cmd=github-checks | sig=ee6f400e | files=RECIPES.md,cad/glb.mjs,site/three-scene.mjs,templates/lighthouse/recipe.json | made=3 | used=14

<!-- Ghost Code wrote: 21b8f8,fee514,3b88cb,a6aeb2,26c3ab,20cdd1,827bbc,c20a2e,888542,168f1e,6c303c,1e27a9,3c545d,7079d3,4ed845,85024b,6f2adb,d4fa2c,da48f8,0a5a96,ce401a,635135,a841ac,538c01,572d78,b84c9c,35f004,edb665,d05de5,2b791f,c4b238,99f450,93f693,5bd637,a6087f,888148,d7a4db,760e3a,197133,7bbb86,f0ad8f,bd05b8,762935,e3c9bc,9f2a3d,75f498,599738,a2366c,74cea6,12b9bb,86cd9c,53bcc0,8d6450,9249fa,03dcd9,7a92fc,f68610,2eaeb1,29f43c,25c536,e4fe1a,b4c405,4d8eef,c0e39e,8496a0,397307,083e7b,20b02b,ef561e,db9c24,6f123c,038a2b,f0259c,b9ac3d,427ab8,839b07,a90419,e458b3,a4c25a,932ef7,7132fc,6e6e5f,531da0,62efe3,99ead1,9d9301,6b93d2,f1f22d,3e33e4,443960,757541,284345,c69e0f,0e8170,43c360,5a531e,de33b9,05ddb4,3d5694,a4fc56,4cfaf1,ec6b4d,71751f,872f26,070bf9,28e9dd,034798,541e60,0077b6,a2294c,fd5487,ffac6d,a343a5,77266c,599e52,d68f3e,96c5df,09733a,504830,c72bd2,81c82f,9bf45e,56ed6c,529db5,997104,074010,f3c9c2,1bef5b,dd8af1,417fa0,289db3,406071,d549ac,aa9629,a68ea9,78d639,71b811,2613fd,14c9f8,81d4d8,7337aa,fbffda,0853d2,7161a9,c1ddf0,da9f72,447957,641593,706faa,c2229f,f8cca7,dd99e9,6e1186,1dc3cb,885b12,58f157,a04def,2af4bd,8cb100,002836,36bfa2,bad624 -->
