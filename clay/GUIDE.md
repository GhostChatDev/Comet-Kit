# Clay: heroes of soft pressed clay that move like puppets

![Clay heroes: open hands, fists, a robe and capes that swing](clay.jpg)

```bash
node studio.mjs make_hero '{"words":"red knight","look":"clay","moves":"all"}'
```

You get one GLB for Godot: one skin, one clay, its bones, and 8 moves (25 with `moves: all`). Code builds the form, math solves the
numbers, the marks of hands are pressed on, and all of it is baked onto a light model.

**On the pages:** tap Clay on Make or Moves. A worker beside the page kneads the hero, so the page can still be touched. First it comes
with quick pictures (512 x 512), then with the fine ones. Save gives the same GLB as `make_hero` with `moves: all`, 1.6 m tall.

## The body
1. **Form.** Each box of the hero becomes a soft cloud: 1 inside, 0 outside, a slope between. The clouds are added up; the skin is
   where the sum is one half. So boxes that touch melt into one lump, and corners go round by themselves.
2. **Pieces.** Trunk, head, arms, legs, cape and held things are separate, so they move cleanly and do not tear at each other.
3. **Hands.** Uneven lumps, thumb presses that meet in soft ridges, a few fingerprints. They are formulas of the place alone: no seams.
4. **Bake.** Paint, relief and shade go into three pictures of 1024 x 1024. The eyes are glossy beads, the rest is dull.

## The bones (the owner's formula)
*still body + joints + bones + skin that follows + feet that stay on the ground + things that swing behind = a body that moves*

- **A family:** hips, then belly, chest, and from it head and arms; thigh, shin, boot. 17 bones, 2 for each hand, 4 for a cape or a scarf, 4 for a robe.
- **Skin that listens:** near a joint a point follows two bones, `new place = upper bone's move x share + lower bone's move x share`.
- **Cloth is a chain** of 4 bones that comes after: it has weight, the air holds it, back and legs push it away. A pack or a quiver is not
  cloth and rides along.
- **Hands** have a palm, four fingers and a thumb. The fingers close together: a fist to punch, open to wave, round what they hold.
- **A robe** hangs in four quarters. Knee and shin push a quarter out, and a spring brings it back a moment later.
- **Feet first:** the foot is placed, then the leg is solved (`tools/plant_feet.mjs`), for the borrowed moves.
- **A move is a list of poses,** 30 a second. A loop is played three times first, so the cloth has found its swing and the end meets the start.

## Measured (all moves inside)
| Hero | Triangles | Bones | File |
|---|---|---|---|
| Knight | 18,068 | 25 | 3.1 MB |
| Wizard | 19,540 | 29 | 3.2 MB |
| Ninja | 14,708 | 25 | 2.9 MB |
| Small hero | 9,816 | 21 | 2.4 MB |

Making a hero with its file took 3 to 5 seconds here.

## Limits
- `make_hero` makes it only for `for: godot`. On the pages it is on Make and Moves; Workshop and Studio show the same hero in blocks.
- Tried in a browser at phone size, not on a real phone: there the clay will take longer, and blocks stand in until it is ready.
- Colours are baked in: to change one, use `change_hero`, which makes the hero again.
- In the slash back the free arm still brushes the body for a sixtieth of a second on some heroes. The cape can touch an arm in a fast turn.
- The four fingers of a hand move as one, and have no joints inside.

## Where the method comes from
Learned, no code taken: joins that melt, thumb presses that meet in ridges, few prints, dull skin with glossy eyes, from
[claymation](https://github.com/fournarin/claymation) (MIT). It draws clay with a shader in its own page; we bake it, so any game shows it.
