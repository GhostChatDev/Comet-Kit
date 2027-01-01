// The one list of everything Comet Kit can make. The create page, the MCP server and studio.mjs all read it, and
// tests/tools_list.test.mjs goes red when a maker of the repository is missing here.
// checks: what code must find true every time, as lines of a plan (create/facts.js). joined: there is a door to it in create/makers.js; with runs "computer" it opens only there, and the page gives a sentence for it.
const COMPUTER = "computer";
const line = (says, fact, want) => ({ says, fact, want });

const HERO = [line("the feet stand on the floor", "stands on the floor", true), line("it turns on the spot", "turns on the spot", true), line("two hands", "hands", 2), line("every move moves", "moves that stand still", 0), line("the feet do not slide in the walk", "walk holds the ground", [85, 100]), line("every word was understood", "words not understood", 0)];

export const SHORTCUTS = ["3D", "Person", "Part", "House and things", "Pixel", "Background", "Sound", "Song", "Game pack"];
export const TOOLS = [
  { id: "thing", shortcut: "3D", name: "3D thing", for: "a prop, building, vehicle, animal or toy of simple shapes in flat colours, to turn, print or put in a game", joined: true, runs: "browser",
    examples: ["a small lighthouse with a red roof", "a wooden treasure chest", "a toy tractor"], guide: "thing", gives: ["GLB", "STL", "Godot"], page: "3d.html", mcp: ["make_3d"], makers: ["site/3d.html"],
    checks: [line("it stands on the floor", "stands on the floor", true), line("nothing floats", "floating pieces", 0)] },
  { id: "person", shortcut: "Person", name: "Low poly person", for: "a low poly 3D man, woman or child (flat planes, not realistic, no mood in the face) in clothes, with hair, hat and things in the hands, who stands, walks, strikes, jumps, falls or cheers", joined: true, runs: "browser",
    examples: ["an old fisherman in a yellow coat", "a girl with a red scarf and a lantern", "a strong smith with a hammer"], guide: "person", gives: ["GLB", "Godot"], page: "library.html", mcp: ["make_person"], makers: ["site/library.html"],
    checks: [line("the feet stand on the floor", "stands on the floor", true), line("two hands", "hands", 2), line("every move moves", "moves that stand still", 0), line("every word of the recipe was understood", "words not understood", 0)] },
  { id: "part", shortcut: "Part", name: "Machine part", for: "an exact part in millimetres: bracket, hook, gear, screw, housing, clamp, with true round holes", joined: true, runs: "browser",
    examples: ["a wall hook for a 25 mm broom handle", "a plate 60 x 30 x 5 with two 5.5 mm holes", "a gear with 20 teeth, module 2"], guide: "part", gives: ["STEP", "STL", "GLB", "Godot"], page: "parts.html", mcp: ["make_part"], makers: ["mech/GUIDE.md", "site/parts.html", "tools/make_part.mjs"],
    checks: [line("one body, nothing loose", "pieces", 1), line("made by the exact maker", "exact", true)] },
  { id: "pixel", shortcut: "Pixel", name: "Pixel art", for: "small 2D pictures of pixels: an item, icon, creature or tile, also with several frames that move", joined: true, runs: "browser",
    examples: ["a red potion, 32 x 32", "a coin that spins in 6 frames", "a grass tile, 16 x 16"], guide: "pixel", gives: ["PNG", "JSON", "Godot"], page: "pixel.html", mcp: ["make_pixel"], makers: ["pixel/GUIDE.md", "site/pixel.html"],
    checks: [line("something is drawn in every frame", "empty frames", 0), line("the background is empty, or it is a tile", "background is right", true)] },
  { id: "sound", shortcut: "Sound", name: "Sound effect", for: "a short sound: sword, coin, door, steps, rain, laser, button, explosion", joined: true, runs: "browser",
    examples: ["a heavy rusty sword", "a bright coin", "two seconds of soft rain"], guide: "sound", gives: ["WAV", "Godot"], page: "audio/index.html", mcp: ["make_sound"], makers: ["audio/index.html", "audio/pick.html"],
    checks: [line("it can be heard", "can be heard", true), line("it is not too loud for the file", "too loud", false), line("no click at the start or the end", "click at the ends", false)] },
  { id: "song", shortcut: "Song", joined: true, name: "Song", for: "music for a game without voices: synthwave, outrun, dreamwave, chiptune, jazz, retro, calm or boss music, 4 to 120 seconds, also as a loop", runs: "browser",
    examples: ["a dark night drive, 24 seconds", "a happy chiptune loop", "calm music for a farm"], guide: "sound", gives: ["WAV", "Godot"], page: "audio/index.html", mcp: ["make_song"], makers: ["audio/templates.html"],
    checks: [line("no click at the ends or where a loop begins again", "click", false), line("it can be heard", "can be heard", true), line("it is not too loud", "too loud", false), line("the beat is heard at the tempo of the recipe", "tempo is kept", true), line("no long hole in it", "longest silence", [0, 1.5])] },
  { id: "background", shortcut: "Background", joined: true, name: "2D background", for: "a wide game background in seven layers that scroll past each other: meadow, forest, mountains, desert, seaside, town, snow, underwater or space, by day, sunset or night, with falling leaves, snow or sparks", runs: "browser",
    needs: "Python for other moods and looks than the ready ones; the page brings it along", examples: ["a forest by day with falling leaves", "a seaside at sunset", "a snowy night, like cut paper"], guide: "backdrop/GUIDE.md", gives: ["PNG", "JSON", "Godot"], page: "backgrounds.html", mcp: [], terminal: "python3 backdrop/make.py", makers: ["backdrop/GUIDE.md", "backdrop/make.py", "site/backgrounds.html"],
    checks: [line("every layer is there", "missing layers", 0), line("no layer is empty", "empty layers", 0), line("the edges join without a seam", "layers with a seam", 0), line("the sky has no hole", "sky without holes", true), line("what is near moves faster", "near moves faster than far", true), line("every word was understood", "words not understood", 0)] },
  { id: "house", shortcut: "House and things", joined: true, name: "Houses and things", for: "ready game things in any colours, toy or low poly: cottage, shop, well, door, fence, chair, table, bed, lamp, shelf, tree, pine, palm, bush, rock, tent, campfire, boat, snowman, mushroom; whole small places (farm, beach, camp, snow village, night market, mushroom glade); and things in the clay, felt, paper, candy or crayon look. For any other single thing take the 3D thing", runs: "browser",
    needs: "Blender for your own things and for other looks than toy and low poly", examples: ["a cottage with a blue roof", "a low poly pine tree", "a small farm place"], guide: "things/GUIDE.md", gives: ["GLB", "Godot"], page: "things.html", mcp: [], terminal: "python3 things/make.py", makers: ["things/GUIDE.md", "things/make.py", "site/things.html"],
    checks: [line("it stands on the floor", "stands on the floor", true), line("nothing floats", "floating pieces", 0), line("every word was understood", "words not understood", 0)] },
  { id: "pack", shortcut: "Game pack", name: "Game pack", for: "several things, sounds and pictures together as one Godot project", runs: "browser",
    examples: ["a barn, a cart and a coin sound", "three potions and a button sound", "a small farm game"], guide: "thing", gives: ["Godot"], page: "studio.html", mcp: ["make_pack"], makers: ["site/studio.html"],
    checks: [line("it opens in Godot without an error", "Godot errors", 0)] },
  { id: "picture", name: "Photo to 3D", for: "a 3D model from a picture of a simple thing or a figure", runs: "browser",
    examples: ["make this mug in 3D", "turn my drawing into a figure", "this toy, seen from three sides"], guide: "photo", gives: ["GLB", "STL"], page: "photo3d.html", mcp: ["make_from_picture"], makers: ["photo/GUIDE.md", "photo/make.mjs", "site/photo3d.html"], checks: [line("its outline fits the picture", "outline fits", true)] },
  { id: "hero", name: "Hero in blocks, voxels or clay", for: "a stocky game hero (knight, wizard, ninja, robot, pirate, viking and others) in blocks, voxels, clay, bricks or more styles, with 25 moves", joined: true, runs: "browser",
    examples: ["a knight in blocks with a blue cape", "a pirate in clay", "a voxel wizard with a pointed hat"], guide: "clay/GUIDE.md", gives: ["GLB", "Godot"], page: "make.html", mcp: ["make_hero", "change_hero"], makers: ["clay/GUIDE.md", "site/make.html", "site/make.js", "site/workshop.html"], checks: HERO },
  { id: "people", name: "Detailed person", for: "a fine, realistic young woman with soft skin and real cloth; never a man, a child or an old face; only three haircuts (bob, tail, crop) and two outfits, no hats and no tools", joined: true, runs: "browser",
    examples: ["a realistic strong woman with a silver bob", "a slim ranger with soft skin", "a tired courier, realistic"], guide: null, gives: ["GLB", "Godot"], page: "people.html", mcp: [], makers: ["site/people.html", "site/newface.html"],
    checks: [line("the feet stand on the floor", "stands on the floor", true), line("it turns on the spot", "turns on the spot", true), line("two hands", "hands", 2), line("no skin comes through the cloth", "skin through cloth", 0), line("every move moves", "moves that stand still", 0), line("the feet do not slide in the walk", "walk holds the ground", [85, 100]), line("every word of the recipe was understood", "words not understood", 0)] },
  { id: "moves", name: "A hero with one special move", for: "a game hero shown in a move: run, jump, wave, dance, kick, punch, throw, sneak, cheer and more, also slower or faster", joined: true, runs: "browser",
    examples: ["let the knight wave", "a ninja with a slow walk", "a viking who strikes from above"], guide: null, gives: ["GLB", "Godot"], page: "character.html", mcp: ["make_hero"], makers: ["site/character.html"], checks: HERO },
  { id: "painted", name: "Painted person", for: "a flat 2D person painted like in a picture book, also old, with a beard, hat or tool, seen from the side, with six moves; can be painted on by hand, also as pixel art", joined: true, runs: "browser",
    examples: ["a painted baker", "a painted hunter with a green hood", "a painted smith with a hammer"], guide: null, gives: ["PNG", "JSON"], page: "painted.html", mcp: [], makers: ["site/painted.html"],
    checks: [line("two hands", "hands", 2), line("every move moves", "moves that stand still", 0), line("the feet do not slide in the walk", "walk holds the ground", [85, 100]), line("every word of the recipe was understood", "words not understood", 0)] },
  { id: "bust", name: "Detailed 3D bust", for: "a fine head and shoulders with many small details", runs: "browser",
    examples: ["a knight's bust", "an old king", "a guard with a helmet"], guide: null, gives: ["GLB"], page: "detailed-3d.html", mcp: [], makers: ["site/detailed-3d.html"], checks: [line("it is closed", "open edges", 0)] },
  { id: "sprites", joined: true, name: "Sprite people", for: "pixel art people 192 dots tall for a 2D game, nine moves in eight directions: one of 32 ready people (knight, wizard, smith, chef, hunter, robot ...) in new colours; no clothes can be put on or taken off, so for somebody with clothes of their own take the painted person, who can be pixel art too", runs: "browser",
    examples: ["the chef in green as a sprite sheet", "a pixel hunter in red, eight directions", "all sprite moves of the smith"], guide: "sprites", gives: ["PNG", "JSON", "PNG 2", "JSON 2", "Godot"], page: "sprite-studio.html", mcp: [], makers: ["site/sprite-studio.html"],
    checks: [line("eight directions", "directions", 8), line("every move from every side", "missing directions", 0), line("no empty picture", "empty frames", 0), line("nothing is cut off", "cut at the edge", 0), line("every word was understood", "words not understood", 0)] },
  { id: "sheet", joined: true, name: "Direction sheets and strips", for: "a 3D thing as a sprite for a 2D game, seen from 4 or 8 sides, or as a strip that turns to any angle", runs: "browser",
    examples: ["the barn from 8 sides", "a cart as a strip", "the tree from 4 sides"], guide: "sheet", gives: ["PNG", "Light", "JSON", "Godot"], page: "pixel.html", mcp: ["make_sprite", "make_sheet"], makers: ["site/build.html"],
    checks: [line("every direction is there", "missing directions", 0), line("no empty picture", "empty frames", 0), line("nothing is cut off", "cut at the edge", 0), line("every word was understood", "words not understood", 0)] },
  { id: "crusher", joined: true, name: "Crusher", for: "makes a heavy 3D model light enough for a phone game", runs: COMPUTER, needs: "Rust",
    examples: ["make hero.glb light", "crush this model for a web page", "a light version for a phone"], guide: "crusher/README.md", gives: ["GLB", "Web", "PNG"], page: null, mcp: ["crush"], makers: ["crusher/Cargo.toml"], checks: [line("its outline stays", "outline stays", true), line("its colours stay", "colours stay", true), line("fewer triangles than before", "fewer triangles", true), line("every word was understood", "words not understood", 0)] },
];
/** Files that look like a maker and are none, each with its reason. */
export const NOT_MAKERS = {
  "site/index.html": "the start page", "site/start.html": "sends old links to the start page", "site/create.html": "the box that uses this list", "site/gallery.html": "shows ready things", "site/models.html": "shows ready models",
  "site/farm.html": "a scene of ready things", "site/myfarm.html": "a game with ready things", "site/phaser.html": "shows a strip in another engine", "site/sprites.html": "shows ready strips",
  "site/wanderer.html": "shows one ready figure",
  "tools/make_gif.mjs": "films ready things for the documents", "tools/make_models.mjs": "writes the ready models again", "tools/make_site.py": "puts the web pages together", "tools/make_test_photos.py": "pictures for the tests",
};

export const toolOf = (id) => TOOLS.find((tool) => tool.id === id) ?? null;
/** The one sentence for the AI app on the person's own computer. */
export const computerSentence = (tool, idea) => `In my Comet Kit folder, read ${tool.guide ?? "AGENTS.md"}, then make this with the tool "${tool.name}" (it needs ${tool.needs ?? "my computer"}), check it, and show me pictures from all sides: ${idea}`;
/** The list as an AI reads it before it picks: one short line each. */
export const listForAI = () => TOOLS.map((t) => `- ${t.id}: ${t.for}. Like "${t.examples[0]}".${t.runs === COMPUTER ? ` Runs on a computer (${t.needs}).` : t.joined ? "" : ` Has its own page.`}`).join("\n");
