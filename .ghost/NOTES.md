# Task notes

Written by Ghost Code from the task's records after each save.

## Goal

The page opens at 390 px wide with the 3D view at least half the screen and no sideways scroll; each of the 12 sliders changes the body and undo brings it back; 3 skins, 3 hairs and 2 outfits swap, and a test finds no skin poking through clothes at both ends of every slider; the character idles and 

## Done

- Read the old body, face and hair code and see it as pictures; pick what to reuse
- Body: one net, bones, 12 sliders, tested
- Skin, eyes, hair and 2 outfits that follow the sliders, baked maps
- Moves, moods and blink, with foot-slide and loop checks

## Left

- The page, undo, and Save as one GLB tested in Godot (in progress: its work so far is in this save, not checked yet)
- Look at it, score it, mend the weakest, checks green

## Decisions

- I start from the body, face and hair code already on your own unfinished Comet Kit branches, not from zero
- The figures are clearly grown up and always dressed at least in fitted underclothes
- The page is reached at its own address and from the hero pages; I change no existing page's behaviour
- The style is a stylised film look, not photo realism

## Files touched

- .github/workflows/ghost-screenshots.yml
- ghost-checks.json
- ghost-scratch/ed.py
- ghost-scratch/ed11.py
- ghost-scratch/ed12.py
- ghost-scratch/ed13.py
- ghost-scratch/ed2.py
- ghost-scratch/ed3.py
- ghost-scratch/ed6.py
- ghost-scratch/ed9.py
- ghost-scratch/look.mjs
- people/GUIDE.md
- people/cloth-bake.mjs
- people/cloth.mjs
- people/form/body-cage.js
- people/form/body-field.js
- people/form/body-fit.js
- people/form/body-head.js
- people/form/body-loft.js
- people/form/body-measure.js
- people/form/body-net-hand.js
- people/form/body-net-head.js
- people/form/body-net.js
- people/form/body-parts.js
- people/form/box.js
- people/form/person-net.js
- people/form/skin-bake.js
- people/form/skin-paint.js
- people/hair.mjs
- people/make.mjs
- people/pack.mjs
- people/pictures.py
- people/skin.mjs
- people/wear-outfits.mjs
- people/wear-pieces.mjs
- site/assets/people/courier-top-colour.jpg
- site/assets/people/courier-top-normal.jpg
- site/assets/people/courier-top-orm.jpg
- site/assets/people/head-deep-colour.jpg
- site/assets/people/head-fair-colour.jpg
- site/assets/people/head-normal.jpg
- site/assets/people/head-orm.jpg
- site/assets/people/head-tan-colour.jpg
- site/assets/people/kit.glb
- site/assets/people/pick-bob.jpg
- site/assets/people/pick-courier.jpg
- site/assets/people/pick-crop.jpg
- site/assets/people/pick-ranger.jpg
- site/assets/people/pick-tail.jpg
- site/assets/people/ranger-top-colour.jpg
- site/assets/people/ranger-top-normal.jpg
- site/assets/people/ranger-top-orm.jpg
- site/index.html
- site/people-stage.js
- site/people.css
- site/people.html
- site/people.js
- site/person-glb.js
- site/person-kit.js
- site/person-moves.js
- site/person-pose.js
- tests/people.test.mjs
- tests/people_browser.test.mjs
- tests/people_check.gd
- tests/people_godot.test.mjs
- tools/people_cards.cjs

## Lessons

Tasks: 91 · task 59790f8d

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
- [dropped] Worked here: 'node --test tests/game_music.test.mjs' passed. | id=386d686c | kind=command | cmd=node --test tests/game_music.test.mjs | made=62 | used=65

<!-- Ghost Code wrote: 21b8f8,fee514,3b88cb,821476,26c3ab,d40093,22dbb5,690a36,77e9e3,888542,b551e6,cd6898,6c303c,d6b60d,5ce7aa,8a09c9,3875c7,4ed845,d4fa2c,c8c73a,29a23d,89f951,7cd7a2,5080a6,ddc065,3933a7,379d8f,cfc4d2,00906e,38180c,1497e0,4f8207,955a72,f223f0,027471,65d1f9,2e2ae7,ccbaf3,292b99,68cecf,16830b,337595,dd2827,a31c70,e46be7,9da042,8f2f64,20a9f0,377c94,5aa912,588424,51c875,bc74de,bbd23d,b4141c,ce0d3d,5da3d9,5f1a8f,c13491,62359e,c809f9,5cddeb,6c89e9,3164d7,766f90,c58e36,48e8a0,71467b,4ec117,5b5be9,a4fc56,b17e18,eeaff9,eacedd,6d4a70,463405,0d9bd8,85c547,0673bf,dd8cac,8a45e8,e600f4,4f9e16,5cbb12,8cb100,5b5838,910b1b,5127af,bde243,fb6985,05acbe,7ea2aa,6777dc,6cb644,8d5ed2,5e1b59,b1ac1d,455b84,56e956,3f3d54,7411e1,366b06 -->
