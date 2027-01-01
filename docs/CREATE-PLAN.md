# The plan for site/create.html

One page, one box: type an idea, get a finished thing. Written down on 2027-01-01. Keep "Where it stands" true after every step.

## The owner's first message, word for word

> Goal: one page, site/create.html, that works like Tripo: type an idea, get a finished 3D thing. Branch of its own, small pull requests, tests first. Use the makers we already have, build no second ones.
>
> THE SCREEN
> - Middle: the 3D thing, turn it with a finger.
> - Bottom: one box with two tabs, "Prompt" and "Code", and a button to add a picture.
> - Left: everything made so far, with a small picture. One tap goes back to an older version.
> - Right: the plan with green and red lines, size, triangles, and Download: GLB, STL, STEP, Godot.
> - On the phone: the thing on top, the box below, the rest behind one button.
>
> PROMPT TAB
> 1. The agent reads the idea and picks the way: part (mech), person (likeness, people, bones), thing (3D recipe), pixel, sound. It says in one line which way and why.
> 2. Plan -> recipe -> make -> measure -> look -> correct, at most 3 tries.
> 3. Next sentence changes the same thing: "longer hair", "hole 6 mm". Everything else stays.
> 4. If Comet Kit can't make it well, say so, and offer the way through a picture and the 3D tools on the owner's Mac. Never show a poor shape as finished.
>
> CODE TAB
> - Shows the recipe the agent wrote. The person can change it and press Run.
> - Prompt and Code are the same thing: a change in one shows in the other.
> - Also JavaScript for free shapes. Run it in a closed worker: no network, no keys, no page, 20 seconds, then stopped.
>
> WHERE THE AI COMES FROM
> - The person's own OpenRouter key, kept only in this tab, never saved, never logged, sent only to openrouter.ai. Show the cost of every thing made, and a limit the person sets. Check first that the browser can call it directly.
> - Without a key: the ready examples, the Code tab and copy and paste still work.
> - The same steps through MCP, so Claude and Ghost Code get the same result.
> - No accounts and no server of ours.
>
> EXAMPLES: 12 good ideas as pictures, one tap makes them.
>
> STOP after the first working round: one part and one person from a sentence, each changed by a second sentence. Show me a video, phone and computer, the cost of each, and what came out badly. Go on only after my yes.

## The owner's second message, word for word

> ADD: the one box works for EVERY tool in Comet Kit, not only 3D. The person never picks a tool; the agent does. Show small buttons under the box only as a shortcut: 3D, Person, Part, House and things, Pixel, Background, Sound, Song, Game pack.
>
> ONE LIST OF TOOLS
> Make one file, tools-list, that the page, MCP and studio.mjs all read. Each tool says: name, what it is for, 3 example sentences, its guide, its checks, what files it gives, and where it runs: browser, or computer (Python, Blender, Rust). A test goes red when a maker in the repo is missing from the list. So a new tool shows up everywhere by itself.
>
> CONNECT ALL OF THESE
> - 3D thing, photo to 3D, smooth 3D, low poly and detailed 3D
> - People: likeness, people, new face, low-poly, clay, block and voxel heroes, workshop
> - Bones and moves: idle, walk, strike and the rest
> - Machine parts (exact)
> - Houses and things in all twelve looks, and the places
> - Pixel art, sprite studio, 4 and 8 direction sheets, sprite strips
> - 2D backgrounds in layers with particles
> - Painted people with the brush
> - Sound effects, songs, chiptune, game music
> - Crusher: make a heavy model light
> - Farm and game pack for Godot
>
> WHAT "RIGHT" MEANS, measured by code
> - Pixel: size, number of colours, frames, empty background
> - Background: the edges join without a seam, every layer is there
> - Sound and song: length, loudness, no click at the loop
> - People and heroes: height, hands, clothes named, no skin through cloth, moves work
> - Things: size, stands on the floor, nothing floats
> - Crusher: triangles, outline and colour against the original
> - Pack: opens in Godot without an error
> What code can't judge (is it pretty?) the agent looks at, and says it is only its opinion.
>
> SEVERAL THINGS FROM ONE SENTENCE
> "A small farm game: a farmer who walks, a barn, a cow, a sky at sunset, and a song" -> the agent makes a list, makes each with its own tool in ONE style and one set of colours, and puts them in one Godot pack. Show each as soon as it is ready. One that fails doesn't stop the others.
>
> TOOLS THAT NEED A COMPUTER (Python, Blender, Rust)
> The page says so plainly and gives the one sentence to paste into the AI app on the computer. Never pretend it ran.
>
> ORDER, each one its own pull request, and STOP after each group to show me:
> 1. The list + 3D thing, part, pixel, sound
> 2. People, moves, painted people
> 3. Backgrounds, songs, sprite sheets
> 4. Houses and things, crusher
> 5. The farm game from one sentence

## How the two messages are read together

The first asks to stop after one part and one person. The second puts people into group 2. So group 1 is the list, the 3D thing, the part, pixel and sound, and one low poly person is joined early to show a person as well. Then we stop and show. The rest of the people stay in group 2.

## Where it stands

Finished:
- Machine parts are exact, with tools to inspect, measure, change one thing, compare and fit (branches `claude/exact-parts`, `claude/part-tools`).
- New in the part tools: `library` (standard screws, nuts, washers, bearings), `can_it_be_made` (print, mill, sheet metal) and `open_step`. `claude/exact-parts` is an open pull request; the part tools are only local.
- Low poly people from a recipe (`make_person`), merged into this branch.
- Checked: a browser may call OpenRouter directly.

- Groups 1 to 4 are merged and on the website since 2027-01-01.
- Group 1: the one list `site/tools-list.js` with its test, the steps, the page with Prompt and Code, the closed room, the history, 12 examples, the key with cost and limit, copy and paste, `list_tools` and `check_plan` for an AI app and the terminal.
- Tested: `tests/tools_list.test.mjs`, `create_steps.test.mjs`, `create_examples.test.mjs`, `create_browser.test.mjs` (390 and 1280 wide, with a made-up AI). The Godot files of a thing, a part, a pixel picture and a sound open in Godot without an error.

- Group 2: heroes in all looks with 25 moves and a pace for each, detailed people, painted people also as pixel art, the low poly person with four more moves (jump, hurt, fall, cheer) and a Godot pack, and "Paint on them", which carries a painted person to the page with the brush. Sixteen examples.
- What is measured on people is the finished file: height, both hands, every move moves, the feet on the floor, the share of the walk in which a foot goes with the ground (85 % at least), for detailed people no skin through the cloth while standing.
- Tested: `tests/create_hero.test.mjs`, `create_people.test.mjs`, `create_people_browser.test.mjs`. A clay hero, a block hero, a detailed and a low poly person opened in Godot without an error and their move buttons worked.

- Group 3: songs, direction sheets from 4 or 8 sides and strips for any angle, the 32 pixel people of the Sprite Studio in new colours, and backgrounds in seven layers. Twenty examples.
- What is measured: of a song its length, the tempo that is heard in the waves, silence, loudness and the jump where the loop begins again; of a sheet every direction, empty pictures, pictures cut off at the rim; of a background every layer, a whole sky and the edge, compared with every other column of the same layer.
- The measure of the edge was tried on 36 backgrounds (252 layers) and the same ones cut wrongly in five places: all 180 wrong ones were found.
- Tested: `tests/create_song_sheet.test.mjs`, `create_background.test.mjs`, `create_media_browser.test.mjs`. In Godot 4.7.2 opened without an error: a looping song, the windmill from 4 sides, the barn from 8, the cart as a strip, the green chef with nine moves, the forest by day and the seaside by night.

- After group 3, and group 4 (the owner said yes to all of it on 2027-01-01):
  - **Colours that do not spill.** Every dot of a sprite sheet now knows its colour *and* the place it belongs to (head, body, arms, legs, feet, held, cape, skirt, belt). A new apron leaves the boots of the same leather alone. All 64 sheets of the 32 people were drawn again on 2027-01-01 and compared: the same picture, dot for dot; only five people look different since, at the boots. A jacket has most of its points round the neck and was first taken for a hat (chef, officer), and the seat of the trousers for a piece of the shirt (a real AI saw a white shirt end in white pants); `placeOf` in `tools/sprites/body.js` now weighs the whole trunk.
  - **Trousers stay in the boots.** The real AI made an officer's boots brown, and black blocks showed on them: the trousers were wider than the boot round them. The firefighter, the farmhand, the swordsman and everybody made from a recipe with high boots had it too. Now `tuck` in `site/facet/modern-wear.js` ends the cloth inside the boot, and `tests/facet_boots.test.mjs` measures it on seven people.
  - **What the sprite wishes cost with a real AI** (2027-01-01, a Sonnet answering by hand, prices as the page counts them): the chef with a red hat and a dark blue jacket $0.024, then green shoes $0.022; the officer with a white shirt and black trousers $0.023. An unknown colour name is now answered with what is there ("legs" has navy.legs).
  - **Python in the page.** The page loads Python (Pyodide 314.0.8, MPL-2.0) from its official address, the one `site/build-worker.js` already used; nothing of it lies in the project. It runs in a worker that never sees the key. A painted sunset in the mountains took 9.9 seconds over the real network; 14 layers made this way were the same, dot for dot, as those of the Mac's own Python. Without the network the page says so and gives the sentence.
  - **Houses, things and places.** Twenty things in the toy and the low poly look and six places in low poly open at once, in any colours and any height. What a person designs anew, and the other nine looks, need Blender: in the terminal and the AI app it really runs, also with the plain Blender app, and a browser gives the sentence. Measured from the finished file: size, triangles, stands on the floor, floating pieces; in a place every single thing against the ground below it.
  - **The crusher.** In the terminal and the AI app it runs when the program is there; the page gives the sentence and asks the AI no second time.
- Tested: `tests/create_house.test.mjs`, `create_crusher.test.mjs`, `create_house_browser.test.mjs`, `create_python_browser.test.mjs`. With `COMET_BLENDER` set to the Blender app the first one really builds.
- Found on the way and mended: Godot 4.7.2 ignores colours that sit on the points of a file, so every thing saved from `site/things.html` stood there white. Saved files now carry their colours as a small picture. The viewer of the page put all 44 things of a farm on one spot. A bush and a campfire stood a little in the floor, a palm a little above it.
- Felt, crayon, paint brush and paper craft were pale in Godot too: 4.7.2 asks for the colours on the points before it reads them, and its light renderer shows them too dark. Now each colour is a paint of its own with the same grain (`site/create/grain.js`, `things/grain.py`): exact in felt, crayon and paper (at most 42 paints), in the paint brush look the closest shades are joined until 48 are left. All twelve looks of the bed were looked at in two renderers on 2027-01-01. Test: `tests/thing_colours_godot.test.mjs`.
- Opened in Godot 4.7.2 without an error and looked at: the cottage with a blue roof, the door (its move is there), the farm, the snow village, a chair in low poly and in felt.
- A real Sonnet tried group 4 on 2027-01-01 (reckoned as below): a low poly well 3 m high 0.016 dollars, its roof in dark red 0.015; a snow village with a snowman 0.017; a wooden wheelbarrow with a red wheel 0.017; a clay market stall 0.014, for which the page gave the sentence, and whose recipe Blender then built here with 9 of 9 lines right; a dragon for the crusher 0.0025 for the sentence. Found and mended: a place without a word about its look got nothing, for the guide said toy; and the wheelbarrow was called right although no line asked about the red wheel.
- The screen, as the owner asked on 2027-01-01: on the empty stage our logo flies (`site/create/comet.js`, `site/create-comet.css`), the ready ideas are one row below it, and while something is made a number runs from 0 to 100 with "Comet is generating your prompt". The number is an estimate by steps: it never goes back, and it says 100 only when the thing is there and every line is right. Test: `tests/create_comet.test.mjs`.

- Group 5, the small game from one sentence (the owner said yes to building it on 2027-01-01), on the branch `claude/looks-and-group-5` and only local:
  - The AI first writes a list, then each thing is made by its own tool, with its own plan and its own checks, in one style (low poly or toy) and one set of colours. Each is shown as soon as it is ready. One that fails is named and the others go on; the game is then called "not finished".
  - All of them stand in one world: nothing stands in something else, the player walks with keys or a held finger, jumps and strikes, animals hop about, people turn to the player, the sky goes round in three layers, the song loops. The page and Godot use the same numbers; the ground of the same farm has nearly the same colour in both.
  - A second sentence makes only what it touches: change one thing, add, take away, move, another ground.
  - Measured: everything asked for is in it, each thing finished by its own checks, one style, one set of colours, nothing in something else, every file of the project is there and used, and on a computer with Godot that it opens without an error.
  - For an AI app and the terminal: `make_game`. A ready "Small farm game" stands among the ideas and works without an AI.
- Tested: `tests/create_game.test.mjs` (with `GODOT` it opens the project, and a project with a slip is found), `tests/create_game_browser.test.mjs`. Two games were looked at in Godot 4.7.2: the farm at sunset and a toy winter camp.
- A real Sonnet made the owner's farm sentence on 2027-01-01 (reckoned as below): ten questions, 0.065 dollars, eight things, 14 of 14 lines right, opened in Godot without an error. "Make it night, paint the barn blue, add a small dog, and take the fence away": four questions, 0.031 dollars, and only the barn, the sky and the dog were made. The AI did not see pictures in this trial. Found and mended: the farmer could not jump; the makers did not hear how tall a thing stands and where an animal looks; after "make it night" the older wish for a sunset still counted, so the game was called "not finished" (now what was said last counts); white things vanished on snow under full light.

Open:
- The owner looks at group 5 and says yes or no. Nothing of it goes online before that.
- The crusher was never run on the owner's Mac: Rust is not there. Its door is tested with a stand-in; the program itself by `crusher/check.sh` in GitHub's checks.
- A model file carries no light: a night market is lit as by day, and the page says so.
- Nothing can be put on a ready house or taken off it; only colours and height change.
- No pixel person can get other clothes, and the painted person, who can, has one direction only.
- The edge tests that compare files byte for byte (`models`, `whole_parts`, one in `test_safe_ground.py`) are red on the owner's Mac, on `main` too; the ready models come out the same from the old and the new code there.
- Nobody can judge a song by code alone: the page says "nobody listened yet".
- A paid answer through OpenRouter with a real key was never tried. The trials below used a real Sonnet that got the page's exact questions another way.
- The flat 2D game, the picture and the bust are named, not joined.
- The small game: nobody can win or lose yet, nothing can be picked up, and there is one world without a way out. An animal without bones hops, it does not walk.
- A browser can not open Godot, so the line "it opens in Godot without an error" stays "not measured" on the page; the terminal and the AI app measure it when Godot is there.
- People: in throw and pick up of a hero something may still dip up to 10 cm under the floor; the page names the move. A held thing touches the outer side of the hand, it is not inside the fist. Detailed people are women only, with three haircuts, two outfits and three moves. What was painted by hand stays on the painted page and does not come back.
- From the parts plan: the drawing with dimensions (PDF and DXF).
- The full test suites for the part tools and the low poly people have not run since their last changes.
- No STEP file of ours was ever opened in another CAD program.

## What we learned

- **OpenRouter:** a browser's preflight to `https://openrouter.ai/api/v1/chat/completions` from another origin got status 204, `access-control-allow-origin: *`, and `Authorization` among the allowed headers. No server of ours is needed. A real paid answer has not been tried: that needs the owner's key.
- **Price:** the public list `https://openrouter.ai/api/v1/models` needs no key. On 2027-01-01, per million tokens in and out: `anthropic/claude-sonnet-5.6` 2 and 10 dollars, `anthropic/claude-haiku-5.5` 0.1 and 0.5, `anthropic/claude-opus-5.6` 4 and 20. Read prices live, they change.
- **Two calls, not one:** first a short call that picks the tool, then the guide of that one tool. All guides in every call would cost more with every tool we add.
- **Exact engine:** its code builds functions while it runs (`Function(` stands in its files), so a strict content rule on the page may block it. Test the page with the rule switched on.
- **Ready to use again:** `site/things-view.js` shows any GLB of ours, `site/library-view.js` a person who moves, `site/pack.js` makes the Godot pack for things, parts, pixel art and sound. It does not take a low poly person yet.
- **Screws:** a neck exactly as wide as its thread breaks the net ("Not manifold"), in every length tried. A neck 1.5 to 2 % thinner works, and real ones are thinner too.
- **Thin samples:** the shaft clamp's thinnest wall went from 0.5 to 1.5 mm, the bearing block's from 0.707 to 2.236 mm. A test now keeps every sample at 1.2 mm or more.
- **An example needs its file:** the example of a tool that opens a file can not run in an empty folder, so `open_step` with nothing asked lists the STEP files there.
- **Floating pieces:** of our 64 ready 3D things, four have pieces in the air: tractor 2, campfire 5, balloon 1, steam engine 2. Some are meant (sparks). Not changed.
- **A trial with a real AI finds what tests do not.** Found and mended on 2027-01-01: a guessed plan line forced an open hook into a closed ring; after a second sentence the old fault was forgotten and the page said "Finished"; an answer that was no clear yes counted as a yes; the sound guide asked for a sword; a pixel movement was shown to the AI as one still frame.
- **Said and guessed are two things:** a line the person said can not be changed by the AI. A guessed line may be guessed anew.
- **Loudness can not be planned:** the sound maker makes every sound equally loud, so "soft" can only be a softer kind of rain.
- **Group 2, found by a real AI on 2027-01-01 and mended:** the guide named a viking the word reader did not know; a realistic man came out as a woman while every line said "right" (now `body` is a fact and the chooser knows); "walk slower" gave the AI no present speed; a dip under the floor did not name the move; "a wizard hat" could not be told from any other hat (now `hat of`); a hero with full hands did not seem to wave (now he greets with his sword); a viking was measured with a "bow" and no helmet (now `wears.js` knows what each hero has on); in the throw a fork went 44 cm through the floor (now 6).
- **Group 3, found by a real AI on 2027-01-01 and mended:** the hunter was called right with "a red hood" he does not wear, because the colour red was set (now `cast-wears.js` knows what each of the 32 wears, and a line that promises more turns red, whatever fact it leans on); a green scarf and the night of a sheet were not checked (now `scarf colour`, `has scarf` and `hour`); after a wish that needs Python the old result looked like the answer (now the page says it is the one from before). Found in Godot: a thing without moves did not turn.
- **The tempo of a song can be heard by code:** in nine songs of every style it came out within 0.1 beats a minute.
- **What the tools lack:** the low poly person has no rolling pin, and hair ends at "long" (over the shoulders). The page says "Not finished" or "Nothing was changed" then.
- **What it costs, an estimate:** a real Sonnet answered the page's exact questions, the tokens were reckoned from the length of the texts and multiplied with the price above. The hook 0.023 dollars, its change 0.022; the baker 0.014, longer hair 0.013; the mailbox 0.013, green 0.012; the slime 0.036, blue 0.015; the rain 0.005. Group 2, the same way: a clay viking with a blue shield 0.015, "let him wave, and walk slower" 0.014; a pirate who dances 0.012, a wizard hat for him 0.010; a painted old fisherman 0.022, as pixel art 0.011. A realistic tired man 0.015, and the page said "Not finished": no tool of ours makes him. Group 3: calm farm music 0.006, faster 0.004; the sea 0.012, "at sunset" 0.004 for the answer that it needs Python; a snowman from 8 sides 0.022, from 4 and at night 0.021; the smith with a blue apron 0.022, a red shirt 0.021; a hunter with a red hood 0.010 for the honest no.
