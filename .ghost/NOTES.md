# Task notes

Written by Ghost Code from the task's records after each save.

## Goal

The three pages use the four-step handoff, copied instructions show the requested message, errors clear old previews, focused and repository checks pass, and a phone screenshot is shown. No merge happens without your yes.

## Done

- Bug-fixer review of the Studio, Parts and Pixel handoff changes
- Replace the Studio placeholder with real behaviour checks
- Run focused tests and repository checks

## Left

- Show the phone-width screenshot and wait for your yes (in progress: its work so far is in this save, not checked yet)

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

Tasks: 25 · task 4a13e791

- [dropped] The checks failed with "AssertionError" and went green after a change in site/3d.html, site/3d.js, site/three-scene.mjs, site/recipe-voxels.js. | id=6b601533 | kind=fix | cmd=github-checks | sig=010a5af5 | files=site/3d.html,site/3d.js,site/three-scene.mjs,site/recipe-voxels.js | made=1 | used=1
- [guess] The checks failed with "AssertionError" and went green after a change in RECIPES.md, cad/glb.mjs, site/three-scene.mjs, templates/lighthouse/recipe.json. | id=bc1ffb36 | kind=fix | cmd=github-checks | sig=ee6f400e | files=RECIPES.md,cad/glb.mjs,site/three-scene.mjs,templates/lighthouse/recipe.json | made=3 | used=14

<!-- Ghost Code wrote: 21b8f8,fee514,3b88cb,f3f095,26c3ab,843cf3,f558c3,51e489,888542,c31942,6c303c,5e706f,1389d3,4ed845,c8c73a,ec1b85,9ac4a3,7fafb2,d99803,9cced9,cba232,59e740,d85c35,97eef6,cc68d8,967716,8cb100,68af5c,910b1b,bad624 -->
