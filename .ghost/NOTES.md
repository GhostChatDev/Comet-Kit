# Task notes

Written by Ghost Code from the task's records after each save.

## Goal

Pillow reads and pixel-checks GIFs at 4, 16, 60, 120, 200 and 256 colours; all 14 templates export; background, frame consistency, determinism, 480x480, 24 frames, looping and under 3 MB pass; disabled GIF controls explain why; phone-size barn export is viewed; three GIFs delivered; #43 merged with 

## Done

- Finish the merged GIF fixes and palette edge cases
- Build the six-card home page with Gallery and Farm
- Use the server’s real tool count everywhere
- Add visual previews inside Studio, 3D, Machine parts, Pixel art

## Left

- Run checks and make phone-size barn GIF test pass (in progress: its work so far is in this save, not checked yet)
- Check pictures at 390, 768 and 1280
- Make PR ready, close #43 and verify live site
- Deliver three GIFs and report every finding

## Decisions

- Gallery and Farm cards will link to the existing pages; I will not change those pages.
- The existing barn turning GIF will be the temporary home-page hero.
- The tool count comes from the MCP server’s own tool list.

## Files touched

- QUALITY.md
- docs/fire_sword.json
- ghost-checks.json
- site/ai-handoff.js
- site/assets/gifs/chest.gif
- site/assets/gifs/house.gif
- site/assets/gifs/tree.gif
- site/assets/gifs/well.gif
- site/assets/gifs/windmill.gif
- site/assets/parts-preview.png
- site/assets/pixel-preview.png
- site/gif-thing.js
- site/gif.js
- site/index.html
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
- tests/ai-handoff-make.test.mjs
- tests/ai-handoff.test.mjs
- tests/gif.test.mjs
- tests/home-page.test.mjs
- tests/pages_handoff.test.mjs
- tests/studio_handoff.test.mjs
- tools/make_gif.mjs

## Lessons

Tasks: 32 · task 93dafbaa

- [dropped] The checks failed with "AssertionError" and went green after a change in site/3d.html, site/3d.js, site/three-scene.mjs, site/recipe-voxels.js. | id=6b601533 | kind=fix | cmd=github-checks | sig=010a5af5 | files=site/3d.html,site/3d.js,site/three-scene.mjs,site/recipe-voxels.js | made=1 | used=1
- [guess] The checks failed with "AssertionError" and went green after a change in RECIPES.md, cad/glb.mjs, site/three-scene.mjs, templates/lighthouse/recipe.json. | id=bc1ffb36 | kind=fix | cmd=github-checks | sig=ee6f400e | files=RECIPES.md,cad/glb.mjs,site/three-scene.mjs,templates/lighthouse/recipe.json | made=3 | used=14
- [guess] The checks failed with "Error" and went green after a change in site/pixel.html. | id=947fb724 | kind=fix | cmd=github-checks | sig=2fdd8b63 | files=site/pixel.html | made=31 | used=31
- [guess] The checks failed with "Error" and went green after a change in site/studio.html. | id=6a6cc237 | kind=fix | cmd=github-checks | sig=b693f8fd | files=site/studio.html | made=31 | used=31
- [guess] Worked here: 'python3 -m pytest tests/test_gif_pillow.py -q' passed. | id=200d416c | kind=command | cmd=python3 -m pytest tests/test_gif_pillow.py -q | made=32 | used=32
- [guess] The checks failed with "CalledProcessError" and went green after a change in site/gif.js, tests/test_gif_pillow.py. | id=9af1b456 | kind=fix | cmd=github-checks | sig=75b25dac | files=site/gif.js,tests/test_gif_pillow.py | made=32 | used=32

<!-- Ghost Code wrote: 21b8f8,fee514,3b88cb,ea1125,26c3ab,26037c,9c5ae8,71d138,842563,888542,44de90,27fb38,a331d9,03506c,6c303c,9f9aa4,ac7ae3,83502c,4ed845,95635d,246aaa,c8c73a,ec1b85,109acc,d3a838,6dee1e,ed4c25,e2f789,551594,84b636,330c39,6be626,a4fc56,9ac4a3,7fafb2,d99803,9cced9,cba232,59e740,e224bb,fcee0b,ea6807,53f470,5a40cb,8e5122,d85c35,97eef6,5021a3,b44917,cc68d8,967716,427e97,8cb100,05a1d1,910b1b,bad624,4d82c4,30ca43,827a08,e775e9 -->
