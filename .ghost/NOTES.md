# Task notes

Written by Ghost Code from the task's records after each save.

## Goal

Pillow reads and pixel-checks GIFs at 4, 16, 60, 120, 200 and 256 colours; all 14 templates export; background, frame consistency, determinism, 480x480, 24 frames, looping and under 3 MB pass; disabled GIF controls explain why; phone-size barn export is viewed; three GIFs delivered.

## Done

- (nothing was ticked off yet when this was saved)

## Left

- Read GIF export, tests, and studio controls (in progress: its work so far is in this save, not checked yet)
- Add Pillow and all-template tests; confirm both bugs fail
- Fix LZW timing and shared 256-colour palette
- Add short reasons where GIF export is unavailable
- Run checks and inspect phone-size barn export
- Commit fixes and deliver three GIFs

## Decisions

- I will keep the change limited to GIF export, its tests, and the short disabled-button explanations.
- I will use the existing 14 templates listed by the studio.
- The three sample GIFs will come from real studio exports, including the barn.

## Files touched

- .github/workflows/ghost-screenshots.yml
- site/gif-thing.js
- site/gif.js
- tests/gif_fixture.mjs
- tests/test_gif_pillow.py

## Lessons

Tasks: 16 · task 8e50350b

- [guess] The checks failed with "AssertionError" and went green after a change in site/3d.html, site/3d.js, site/three-scene.mjs, site/recipe-voxels.js. | id=6b601533 | kind=fix | cmd=github-checks | sig=010a5af5 | files=site/3d.html,site/3d.js,site/three-scene.mjs,site/recipe-voxels.js | made=1 | used=1
- [guess] The checks failed with "AssertionError" and went green after a change in RECIPES.md, cad/glb.mjs, site/three-scene.mjs, templates/lighthouse/recipe.json. | id=bc1ffb36 | kind=fix | cmd=github-checks | sig=ee6f400e | files=RECIPES.md,cad/glb.mjs,site/three-scene.mjs,templates/lighthouse/recipe.json | made=3 | used=14

<!-- Ghost Code wrote: 21b8f8,fee514,3b88cb,77d66b,26c3ab,191bb3,888542,c38476,12cd0a,539e8c,187937,23d1fc,b1f4c3,6c303c,687c42,7418b9,65624b,4ed845,d4fa2c,330c39,6be626,684828,fba915,8cb100,8808d7,36bfa2,bad624 -->
