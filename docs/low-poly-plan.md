# Low-poly people: the main look for 3D people

The owner's rules of 2026-12-31. The owner then said to go all in on low poly. The sculpted people's files stay, to be upgraded later, and no page opens them.

1. One good male and one female base body, drawn plane by plane: 7.5 heads high, clear waist, chest, knees and elbows, about 800 triangles each. Never shrink the smooth body by machine: faces break.
2. Flat shading, one colour per plane, 8 to 12 colours per character, no skin or cloth pictures.
3. Big separate pieces with thickness: hair as 12 to 20 thick locks, a fur collar as big spikes, a coat with flare and a coloured lining, belts, gloves, boots, weapons. 2,000 to 5,000 triangles in all.
4. Words first: "black coat with red lining and gold edges", "spiky hair", "man". Each piece keeps its own colours. A word that is not understood is said, never swapped.
5. From a picture: first a list (man or woman, hair shape, every piece, every colour), then build, then compare the black outline from front, side and back. Do not go on while the outline is wrong.
6. Test with five: fire swordsman, monk fighter, viking, elf archer, robot. Each from front, side, back and in a strike. Somebody who did not build them gives points; under 7 of 10 goes back.
Our own designs, no copies of reference pictures.

## Built so far (`site/facet/`)
- `kit.js` rows of drawn points to planes; `hero-body.js` the man's body; `hero-head.js` heads, eyes, locks; `wear.js` cloth, strips, blocks; `glow.js` planes to meshes, one plain colour each; `hero.js` 37 bones, the moves of the sculpted people, the file.
- `fighter.js`, the monk fighter: measured with `node` on the built file.
- Monk fighter: 3456 triangles, 9 colours, 37 bones, 460 KB, moves idle, walk, strike. The bare lean body has 972 triangles without its head (452): more than the 800 asked for; hands with five fingers and the face cost them.

## The library (`site/library.html`)
Pick a character, watch it stand, walk and strike, save a GLB. The brush paint on the page is the recipe of `painted/painted.gdshader` and `line.gdshader`; the saved file carries plain colours, one for each part.
It holds 35: 16 medieval, 13 of modern life, 3 heroes and 3 made from a recipe (`facet/cast.js`).
`node --test tests/person_godot.test.mjs` opens all of them in Godot, with twelve more: every body in every build.

## One recipe, any person (`site/facet/person-*.js`)
A person is JSON: body (woman, man, child), build (normal, slim, strong, stout), height, colours, and a word for each thing worn or held. The explorer, the lumberjack and the balloon kid (`cast-made.js`) are only three such recipes. `reshape()` in `person-body.js` changes the measures bone by bone, before the clothes go on, so a child is no shrunken man: a bigger head, shorter legs, a softer face.
`person-words.js` is the one list of words. The reader, the instruction for an AI and the tests all take it from there; a new hat is one word there and one drawing in `person-things.js`. A word that is not known is said, never swapped.
An AI writes the recipe: by copy and paste on the page, or itself with the tool `make_person` (`get_guide` with kind person, then `look`).
The saved file names its round moves `idle-loop` and `walk-loop`; Godot takes `-loop` off and lets them go round.

**Smooth** is a second look of the 32 people drawn by hand (not of the three made from a recipe) (`library.html?look=smooth`): sculpted, baked and brush-painted in Blender, each with a face of its own. They are ready files, `site/assets/smooth-people/<id>.glb`, with a little picture `<id>.webp`; `site/smooth-people.js` reads them for the page. Low poly stays the main look and the one that opens first.
