# Task notes

Written by Ghost Code from the task's records after each save.

## Goal

The parser accepts valid JSON followed by Make; copied instructions show the requested message; errors clear old previews; focused tests pass; a phone screenshot is shown; no merge happens without your yes.

## Done

- (nothing was ticked off yet when this was saved)

## Left

- Fix the Make parser edge case and add its regression test (in progress: its work so far is in this save, not checked yet)
- Review and finish the Studio, Parts and Pixel page changes
- Run focused tests and repository checks
- Check the pages at phone width and show a screenshot
- Wait for approval before merging

## Decisions

- Keep the existing page layout and download behavior.
- Use the shared parser already committed in site/ai-handoff.js.

## Files touched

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

Tasks: 23 · task 4a20d774

- [dropped] The checks failed with "AssertionError" and went green after a change in site/3d.html, site/3d.js, site/three-scene.mjs, site/recipe-voxels.js. | id=6b601533 | kind=fix | cmd=github-checks | sig=010a5af5 | files=site/3d.html,site/3d.js,site/three-scene.mjs,site/recipe-voxels.js | made=1 | used=1
- [guess] The checks failed with "AssertionError" and went green after a change in RECIPES.md, cad/glb.mjs, site/three-scene.mjs, templates/lighthouse/recipe.json. | id=bc1ffb36 | kind=fix | cmd=github-checks | sig=ee6f400e | files=RECIPES.md,cad/glb.mjs,site/three-scene.mjs,templates/lighthouse/recipe.json | made=3 | used=14

<!-- Ghost Code wrote: 21b8f8,fee514,3b88cb,3250cf,26c3ab,191bb3,888542,fc5f27,c0ad64,51e489,a7608b,20d2a0,6c303c,5e706f,1389d3,4ed845,ec1b85,9ac4a3,7fafb2,d99803,9cced9,cba232,59e740,d85c35,97eef6,cc68d8,967716,8cb100,b276cc,910b1b,bad624 -->
