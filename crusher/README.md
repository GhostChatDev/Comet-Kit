# Comet Crusher

One command turns a heavy 3D figure into a light one for phone games. Code and math only: no trained model, no network, no cost.

![Before, the wrong way, and after](before-after.jpg)

```bash
cargo build --release
target/release/crush figure.glb folder --pictures
```

You get `figure-light.glb`, a plain GLB for every program, `figure-web.glb`, packed for web pages, and a picture of before and after.
Needs Rust, a C++ compiler and libclang. `--triangles N`, `--skin 1024`, `--max-mb 0.5` and `--json` may be added;
`crush check old.glb new.glb` only compares two files.

An AI reaches it as the tool `crush` of Comet Kit's MCP (`mcp/tools_crush.mjs`, see `MCP.md`). That door never builds the program itself.
With `"size": "hero"`, `"middle"` or `"phone"` it crushes part by part.

## The problem
Picture-to-3D tools give every triangle its own scrap of a huge picture. A graphics card mixes neighbouring dots, and far away it
reads small copies of the picture. So colour from the empty space and from strange neighbours creeps in, and every triangle gets a
dark rim. Making the picture smaller makes it worse. We built such a figure from one of our own people and measured the share of
dots with a colour that is not on the figure there:

| | 1024 dots tall | 512 | 192 | File |
|---|---|---|---|---|
| Only the picture made smaller | 10.71% | 21.48% | 50.43% | 2.21 MB |
| Comet Crusher | 0.00% | 0.01% | 0.01% | 0.81 MB, web 0.55 MB |

## A figure with parts: `crush parts`
A lump is the last resort. When the figure still has its parts (face, hair, hands, jacket, trousers, shoes), crush that one:

```bash
target/release/crush parts person.glb folder          # "hero" 20,000 triangles, "middle" 15,000, "phone" 9,000; one name after the folder makes only that one
```

![The original, hero, middle and phone](parts.jpg)

- **Parts** (`regions.rs`) are named by their paints, bones and colours. What is never seen in any frame of any move goes first (`seen.rs`).
- **Triangles** (`spend.rs`) are shared out by what the eye looks at: face 22 of 100, hair 24, hands 15, clothes 30, shoes 9. On phone and
  middle the jacket gets 1,000 more: that halved its specks, while 1,000 spread over all parts brought new ones at the collar. Hems and folds keep their line.
- **Look and hold** (`hold.rs`): after thinning it looks from 64 sides. Where a sock shows over a hem, skin between two locks or through a
  cuff, or a triangle was flipped, it holds the old points of that place still and thins again, 16 times. Only a better try is kept.
- **Skin** goes in only where it comes through a cloth in some frame (`gap.rs`). A gap everywhere made the dark inside of the cuffs show.
- **The finish** is for "middle" only: it also looks from close by, 16 times each at face, collar, hands and shoes, keeps the lids round and
  the stripe of a sole straight, and leaves the dark tips of the hair as they are. Tried on the phone it brought 16 specks instead of 5, for
  want of triangles, and the hero had 8 instead of 2.
- **Lashes** (`lash.rs`) become a thin curved strip with a see-through picture.
- **Colour and relief** (`atlas.rs`, `relief.rs`) come from the closest place of the same piece, looking the same way, seen from outside.
  8 dots of its own colour run past every edge. On a shoe with few triangles the laces are painted on.
- **Single black dots at the hem of the hair** are touched up (`mend.rs`). Only there: on a cuff or a shoe such a touch is a little square one sees.
- **Measured** (`judge.rs`, `faults.rs`, `fingers.rs`): the outline from 16 directions, colour differences and dark specks for each part, patches
  of a colour that is nowhere around, the fingers counted by cutting the hand across, and skin through the clothes in all 98 frames. Skin
  counts when it lies along the cloth and has the tone of skin. The limits for specks, patches and skin are zero.

| Our person, 41,700 triangles | Hero | Middle | Phone |
|---|---|---|---|
| Triangles | 19,965 | 14,857 | 8,987 |
| Plain, web | 2.51 MB, 1.17 MB | 1.51 MB, 0.59 MB | 1.28 MB, 0.51 MB |
| Outline, worst of 16 | 99.50% | 99.25% | 98.52% |
| Good fingers | 5 and 5 | 5 and 5 | 5 and 5 |
| Skin through clothes, all 98 frames | 0 | 0 | 0 |
| Dark specks in 16 pictures, plain and web | 2 and 4 | 2 and 3 | 4 and 6 |
| The same from 16 other sides, never used for mending | 0 and 0 | 5 and 5 | 2 and 2 |
| Patches of a wrong colour, 32 pictures | 0 | 1 | 2 |

So they are still called NOT READY. What is left are single dots: laces, stitches of the jacket that lie a little off, and on "middle" dark
tips of the hair. The plain files are over 1 MB; the web files of middle and phone are not.

## The six steps
1. **Clean** (`clean.rs`, `fill.rs`): points in the same place are joined. Bits that are small *and* float free go; small holes are closed.
2. **Fewer triangles** (`thin.rs`, `parts.rs`): half of them go. Hands keep nearly all, the head up to 8 of 10. They are found by the names of the
   bones, and without bones by the shape: the ends one reaches last when walking over the skin.
3. **New skin** (`wrap.rs`, `join.rs`, `lay.rs`): cut into pieces and laid flat; scraps move in with a large neighbour; 8 empty dots between pieces.
4. **Old colours** (`paint.rs`, `bake.rs`): each new dot looks up its place on the old figure. An old dot counts only when it belongs to
   the same scrap: that is what keeps the cracks out. The outermost ring of a scrap is not trusted: some tools
   leave dots unpainted there, and copied they were dark specks. Colours run on into the margin.
5. **Pack** (`pack.rs`): JPEG in the plain file; meshoptimizer and WebP in the web file. Bones and moves are kept.
6. **Measure** (`check.rs`): the finished files are opened again and compared with the old figure from eight sides.

When an outline, shape or colour check fails, it tries again with more triangles. A file that fails is called `.NOT-READY.glb`, and the command ends with an error.

## Measured
| Figure | Before | After, plain | Web | Triangles | Outline, worst side |
|---|---|---|---|---|---|
| Person, 37 bones, 3 moves | 16.7 MB | 0.81 MB | 0.55 MB | 6,015 to 2,924 | 98.47% |
| Keeper, no bones | 8.5 MB | 0.38 MB | 0.18 MB | 6,025 to 2,990 | 99.42% |

The person took 7 seconds on 4 cores.

![Face and hand](close.jpg)

## `check.sh`
Makes both figures, shows that the wrong way fails, crushes them, then spoils the good result in several ways: moved, larger, a triangle gone,
colours changed, thinner, bones or a move lost. Each time the right check must say no. Then `crush` of the MCP puts a figure into a game,
and must refuse one with far too few triangles. Last it opens the files in Godot 4.7.2 and three.js
and asks the official glTF validator.

## Limits
- **The web file does not open in Godot 4.7.2**: it does not know this kind of packing. Godot takes the plain file.
- Only our own test figures went through. No file of a real picture-to-3D tool has been tried.
- Only the colour picture is carried over. With a relief or shine picture the result is NOT READY and says what is lost.
- Refused with a plain sentence: see-through paint, colours on points, face shapes, parts that move without one skin on bones.
- The light figure is not tried on a real phone.

Libraries and licences: [LICENCES.md](LICENCES.md)
