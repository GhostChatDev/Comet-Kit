# Our look: a painting that moves

The owner's own formula (31 December 2026):

**3D body + painted skin + bones + light in two tones + dark outline + brush strokes on top = a painting that moves**

## Formula 1: paint to 3D
1. Build a simple 3D body from round shapes: head, belly, arms, legs.
2. Unfold its skin flat, like a paper toy.
3. Paint on that flat skin: colour, brush strokes, soft shadows.
4. Put bones inside, so it can move.
5. Light it with a warm side and a cool side.
6. Add the dark outline and the brush strokes last, on the finished picture.

**Bake the face:** anything the game draws on top at the end, like eyes, mouth and cheeks, gets painted onto the skin before you save the 3D file.

## Formula 2: paint to pixel
1. Take pictures of the 3D body in every pose.
2. Choose the size first: 48 pixels tall looks old school, 96 shows more detail.
3. Pick one set of colours for all the pictures: 12 for small, 24 for big. Otherwise the colours flicker.
4. Each pixel takes the colour that covers most of its spot. Never mix colours, or it gets blurry.
5. Small things like eyes count extra, or they disappear.
6. Remove lonely pixels.
7. Add a dark outline in the figure's own colour, not black.
8. Make it bigger only in whole steps: 2x, 3x, 4x.

## Formula 3: bones
**still body + joints + bones + skin that follows + feet that stay on the ground + things that swing behind = a body that moves**

1. Turn the body to face front, so left and right are clear.
2. Find the separate pieces: head, arms, legs, coat, scarf, hair. Pieces that are not glued together move cleanly and do not tear.
3. Mark the joints: hips, chest, neck, shoulders, elbows, wrists, knees and ankles.
4. Join them in a chain. The hips come first, and everything hangs from them. Move the hips and the whole body moves; move the elbow and only the lower arm and hand move.
5. Tell the skin which bone to follow. Near a joint it follows two bones, a bit of each, so an elbow bends softly like rubber and does not break like a stick.
6. Small things ride along: buttons, fur and buckles follow whatever they sit on.
7. Place the foot first, then work out the knee. Decide where the foot stands, and find how far the knee must bend. Then feet do not slide.
8. Give soft things their own bones: scarf, coat, ponytail. They move a little later than the body, and that delay makes them feel alive.
9. Make a move from a few key poses. A strike is: wind up, hit, come back. Wind up slowly, hit fast.

**For a new character:** build it from separate pieces, the arms a little away from the body and the hands open.

## How to use it
| Step | Here |
|---|---|
| 1 to 4: body, skin, bones | `node tools/make_person.mjs "a tall old man with a red jacket" man.glb`, or any GLB with a painted skin |
| 5: warm and cool side, fine lines | `PaintedLook.dress(body)` in Godot (`painted/painted.gd`), with one DirectionalLight3D |
| 6: strokes and outline on the finished picture | Draw the figure in a SubViewport with a clear background and show it in a TextureRect with `painted/finish.gdshader` |
| Formula 2 | Save the pictures of a move, then `python3 tools/paint_to_pixel.py out 96 24 walk/f*.png` |

Change `hold` of `finish.gdshader` six or so times a second and the strokes are painted anew, as in a painted film. A mesh or a material whose name begins with `face`, `skin` or `eye` stays clear: no shadow of others falls on it.

## What we learned
- The outline is a second body on the same bones. As a second pass of the first it threw a shadow over it, and all was in shade.
- The edge between light and shade is made of strokes: each stroke takes the light as one dab, and sticks to the body because it reads where the point stood before the bones moved it.
- A stroke that would wipe out something small, as an eye, is left away.
- A line as wide as a curl swallows the curl: hair gets a finer one, brows and lashes none.
- One look for lonely dots leaves a few: taking one away can make its neighbour lonely. The program looks again until there is none.
- At 48 dots and 12 colours small eyes can still get lost. Look, and take 96 when they do.
- Not tried: a phone, or many figures at once. The last step looks at many dots for each dot.
