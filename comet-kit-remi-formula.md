# What makes Remi work, and what Comet Kit should build

**Gate:** Study and plan only. No game gate opened.

**Now:** Turn the source study into an ordered Comet Kit plan.

**Proof:** Source lines below show the implementation. The checks in the plan are future acceptance tests, not results.

## The formula in one line

**One recipe defines each thing, one clock decides when things happen, and one confirmed event drives the picture and sound.** Copy that method. Keep Comet's own art, names, music and code.

Sources under **Remi** are paths in the [reference repository](https://github.com/GhostChatDev/Remi-and-Nerin-Adventure); **Comet** paths are in the selected repository. Line numbers refer to the files read for this study.

## 1. Art: painted shapes with a skeleton, not a stack of finished poses

- **Figure recipe.** The text names the body type, colours by surface, costume and prop proportions, and paint size. The frog example uses a `1024` paint setting. This is an input, not a screen size. **Remi:** `game/art/remi/figure.txt:2–10`.
- **Build.** The Python tool turns the recipe into body and clothes geometry, lays paint out into a texture, and packs the figure with skin weights (up to four bone influences per vertex). Output is `figure.json` and `paint.webp`; an optional inspection sheet shows directions, face and paint. **Remi:** `tools/pictures/pnt_make.py:2–9,33–49,52–93,127–134,172–204,222–233`.
- **Move.** The painted body is driven by the rig. Look at the geometry and poses as different layers of the work: body drawing and updates in `kit/paint/pnt_frog_body.gd:17–40,110–132,145–192`; authored pose examples in `game/art/remi/poses.txt:248–335`. The figure recipe alone does not create a good walk.
- **Place.** The room is a stack of passes, not one painted backdrop. The mist layers use parallax factors `.30` and `.62`; the renderer handles rim light, darkness and water separately, and caches the board. **Remi:** `game/scripts/room_show.gd:15–19,42–63,135–173,264–288`.
- **Comet today:** The word maker already describes a hero as parts and a palette. Keep that exporter and use a better silhouette and cleaner joints first. A second, painted mesh exporter would be a different job. **Comet:** `site/character-words.js:29–63,82–106`; `site/character-joints.js:5–43`.

## 2. Gameplay: data defines the move; code decides whether it lands

- **Units.** Run at 60 simulation steps a second. Read reach and hit height in hero body heights, speed in body heights per second. Use a separate table for ground and air button sequences. **Remi:** `game/data/hero.json:4–7,12–38`.
- **Exact examples.** Wind-up / active / recovery: first stroke `5 / 3 / 14`, second `6 / 3 / 14`, heavy straight hit `9 / 3 / 15`, big finisher `15 / 4 / 28`. First stroke damage is `8`, forward reach ends at `1.3` body heights, and follow-up opens at step `8` after a hit or `11` after a miss. These are game data, not the timings in the move notes. **Remi:** `game/data/hero.json:48–53`.
- **Guard.** Repeat presses shrink the repel window to `10 → 7 → 4 → 0` steps; `30` quiet steps restore it. Balance max is `100`; the normal block-through damage fraction is `.25`. Difficulty scales the timing window, damage and pace separately. **Remi:** `game/data/duel.json:7–11`; guard implementation `kit/combo/cmb_guard.gd:21–30,149–158`; game loads its overrides in `game/scripts/remi_hero.gd:90–114`.
- **Teach before testing.** The duel data lists training and opponent rules; the map script handles encounter beats. The second playable form changes the figure and moves while sharing the underlying hero; its strikes wet targets, freeze moves turn wet targets to ice, and a later blow breaks it. These are examples of authored rules, not features Comet needs to copy. **Remi:** `game/data/duel.json:22–37`; `game/scripts/map_beats.gd:31–61,72–130`; `game/scripts/nerin_form.gd:3–6`.

## 3. VFX: react at contact, then get out of the way

- **Impact layers.** The target picture jolts and squashes, a white contact star flashes, and ink drops take the target's colour; a red seal marks broken balance where applicable. Exact counters: `10` steps for jolt, `6` for the star. Those are **visual durations, not hit-stop**. Reduced motion skips the jolt and uses fewer drops; drawing is batched. **Remi:** `game/scripts/map_impact.gd:3–11,45–61,107–118,154–174`.
- **Shape carries the effect.** The water stroke is built along a curve with four cross-stroke rims. The rim offsets are `[0, .30, .66, 1]` times thickness, with a scale factor `1.05` in the expression; the moving water edge blends into a more jagged frozen edge. **Remi:** `game/scripts/nerin_form.gd:764–785`.
- **Comet direction.** Start with three readable outcomes in one gray-box room: whiff, hit and block. No contact effect on a miss. Draw effects from the resolved contact point and leave the underlying hit area unchanged. Don't make ink, water, or lighting do the job of a clear warning.

## 4. Sound and music: synthesize layers, then place them in the room

- **Inputs and rate.** Song text goes through the song player; noise, drum and voice recipes come from `noises.json`. Offline generation uses `32,000` samples per second. Song export uses per-channel pan and gain. **Remi:** `game/tools/make_sounds.gd:2–11,38–77`.
- **Build the sound in layers.** Noise recipes combine generated layers; the voice path uses vowel formants. The exporter can apply a synthetic room response, treat loop tails separately and limit peaks; the output is Ogg, stereo for music loops and mono for one-shots in this export path. **Remi:** `game/tools/make_sounds.gd:83–99,102–133,138–151,172–185`.
- **Play sounds from events.** Runtime playback is separate from generation, with game-side routing for footsteps, actions and room sound. **Remi:** `game/scripts/map_sounds.gd:8–10,51–78,131–152,166–186`.
- **Comet today:** The picker already offers three real recipes each for step, jump, swing, hit and coin. Reuse it for a level-matched audition rather than making a second picker. A nice swing is not the same as a readable hit; test them together, without automatically choosing a favourite. **Comet:** `audio/pick_sounds.mjs:2–28,30–38`.

## Build in this order

| Order | Smallest useful piece | Proof before moving on |
|---|---|---|
| 1. One page | Check the existing **Make** hub and Home → Hero link. Repair only what is missing. Keep the existing maker, sound, music and farm routes. | Browser: Home → Hero → make one hero → download sheet PNG and JSON. Open the PNG and confirm the JSON matches the exported sheet. Check at phone width. |
| 2. Real phone | Try the same flow on a physical phone: type, turn the hero, save the sheet and open it from Downloads or Files. | Record device/browser and the first confusing or awkward moment. I can do the browser check, not the physical-phone check; that needs the owner's phone. Keep this item unverified until then. |
| 3. Walking | Keep the existing knee solve and elbow poses. Define cadence, stride and torso lean first; set joint limits; then fix the weakest part of the walk. Use planted-foot IK, hip-led swing, opposite shoulder/hip turn, a steady head and delayed wrist motion. | Test world-space foot drift during planted steps, joint continuity and angle limits, and loop wrap. Compare front and side at full and slow speed; old sheets must still open. |
| 4. Sounds | Use the existing picker. Audition three meaningfully different options for the weakest cue first, at matched listening level. Tie sound to the actual contact or step, not the button press. | All samples play and export; no clipping or obvious cuts. Owner picks by ear. No claim of listening from waveform checks alone. |
| 5. Farm | Start with existing farm items and local placement. Reuse the current saved layout format; no server, account or new pack. | Place and turn a few items on a phone-width screen, refresh, and see the same items and positions. An old save still loads. |
| Later: one game sample | Only after the relevant game gate opens: one gray room, one hero, one foe. Use a small move recipe, one timed guard, one confirmed contact event, and one matching visual and sound response. Painted look, water, room layers and music follow only if the gray sample earns the owner's yes. | Headless: deterministic move and result, no effect on a miss, no benefit from mashing. Film once at full speed and once slow; ask the owner to play before adding art or more content. |

**Why start by checking, not rebuilding?** Comet already has Home links for Make and Hero (`site/index.html:76`), the maker and next steps (`site/make.html:37–60`), an eight-frame pose function (`site/character-joints.js:35–43`), a sound picker recipe list, and a local farm layout model (`site/myfarm-store.js:2–32`). Those are source findings, not proof that every path works on a phone.

**Not verified:** No build, playtest, picture review, listening test or real-phone run was done for this study. `game/data/duel.json:5` records earlier bot outcomes; I did not rerun them. The source study covers the main techniques and representative live paths, not every room, boss, song or effect. No repository changed.

**Recommendation:** Start with the phone-to-sheet flow. It tells us whether the owner can actually make and save a hero before we spend time polishing the walk.