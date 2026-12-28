# Task notes

Written by Ghost Code from the task's records after each save.

## Goal

Studio cannot restore an older preview after a newer error; Pixel turn errors clear old pictures and downloads; all three pages use the requested step text; focused tests and repository checks pass; phone screenshots are shown; no merge without your yes.

## Done

- (nothing was ticked off yet when this was saved)

## Left

- Fix stale Studio and Pixel results on errors and overlapping attempts (in progress: its work so far is in this save, not checked yet)
- Align the four-step labels and verify copied-instruction parsing
- Run focused regression tests and repository checks
- Show phone-width screenshots and wait for your yes before merge

## Decisions

- Keep the existing page layout and download behavior.
- Use the shared parser already committed in site/ai-handoff.js.

## Files touched

- ghost-checks.json
- site/ai-handoff.js
- site/parts.html
- site/parts.js
- site/pixel.html
- site/pixel.js
- site/studio.html
- site/studio.js
- tests/ai-handoff-make.test.mjs
- tests/ai-handoff.test.mjs
- tests/pages_handoff.test.mjs
- tests/studio_handoff.test.mjs

## Lessons

Tasks: 27 · task 8d1cda47

- [dropped] The checks failed with "AssertionError" and went green after a change in site/3d.html, site/3d.js, site/three-scene.mjs, site/recipe-voxels.js. | id=6b601533 | kind=fix | cmd=github-checks | sig=010a5af5 | files=site/3d.html,site/3d.js,site/three-scene.mjs,site/recipe-voxels.js | made=1 | used=1
- [guess] The checks failed with "AssertionError" and went green after a change in RECIPES.md, cad/glb.mjs, site/three-scene.mjs, templates/lighthouse/recipe.json. | id=bc1ffb36 | kind=fix | cmd=github-checks | sig=ee6f400e | files=RECIPES.md,cad/glb.mjs,site/three-scene.mjs,templates/lighthouse/recipe.json | made=3 | used=14

<!-- Ghost Code wrote: 21b8f8,fee514,3b88cb,8f1362,26c3ab,191bb3,888542,7b889c,373f87,3b2dbb,45b1e0,6c303c,5e706f,1389d3,4ed845,c8c73a,ec1b85,9ac4a3,7fafb2,d99803,9cced9,cba232,59e740,d85c35,97eef6,cc68d8,967716,8cb100,5bfcde,910b1b,bad624 -->
