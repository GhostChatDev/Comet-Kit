# Comet Kit MCP: let your AI make 3D things, sprites and sounds on your computer

`comet-kit` is a small local server that connects an AI app (Claude Desktop, Claude Code, Cursor, VS Code) to Comet Kit's own makers. You type a sentence, the AI writes a recipe, and our code checks it and makes the file on your computer.

What it can make:
- Machine parts in millimetres (brackets, spacers, gears, boxes) as `.step` for CAD programs and machine shops, plus `.stl` and `.glb`, with size, weight and print warnings.
- 2D pixel art: items, icons, ground tiles and characters with walk frames, and 4 or 8 direction sprite sheets of any 3D thing.
- Printable 3D models as `.stl` (one solid in millimetres) and `.glb` (with colours), plus a preview picture.
- Sprite strips as `.png` with the matching `.json` metadata our sprite viewer reads.
- Game sound effects, synthwave and chiptune songs as 44.1 kHz stereo 16-bit `.wav` files.

Your files stay on your computer. Nothing is uploaded. There are no accounts and no network calls inside the server. You only need Node 22 installed; you do not run `npm install`.

## 1. Set up once (2 minutes)

1. Check Node is 22 or newer. Open a terminal and run `node -v`. It must print `v22...` or higher. If not, install the LTS version from https://nodejs.org.
2. Find the full path to this repository folder on your computer. For example `/Users/paul/ghost-budget-sprite-kit` (macOS/Linux) or `C:\Users\Paul\ghost-budget-sprite-kit` (Windows). Use the full path, never `~`.
3. Pick the ONE folder where generated files should go, for example `/Users/paul/comet-kit-files`. The server creates it if it does not exist. If you leave `--out` off, files go to a `comet-kit-output` folder next to where the AI app was started.

In the examples below, replace `/FULL/PATH/TO/ghost-budget-sprite-kit` and `/PATH/TO/comet-kit-files` with your two real paths. Keep forward slashes `/` in the JSON blocks, even on Windows (`C:/Users/Paul/...` works).

## 2. Add it to your AI app

### Claude Code

One command in the terminal:

```bash
claude mcp add comet-kit -- node /FULL/PATH/TO/ghost-budget-sprite-kit/mcp/server.mjs --out /PATH/TO/comet-kit-files
```

Or save this as `.mcp.json` in your project folder:

```json
{
  "mcpServers": {
    "comet-kit": {
      "command": "node",
      "args": ["/FULL/PATH/TO/ghost-budget-sprite-kit/mcp/server.mjs", "--out", "/PATH/TO/comet-kit-files"]
    }
  }
}
```

### Claude Desktop

Open Claude Desktop, then Settings -> Developer -> Edit Config. That opens the config file:
- macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Windows: `%APPDATA%\Claude\claude_desktop_config.json`

Add `comet-kit` inside `mcpServers` (keep any other servers already there):

```json
{
  "mcpServers": {
    "comet-kit": {
      "command": "node",
      "args": ["/FULL/PATH/TO/ghost-budget-sprite-kit/mcp/server.mjs", "--out", "/PATH/TO/comet-kit-files"]
    }
  }
}
```

Save the file and quit Claude Desktop fully (Cmd+Q on Mac, right-click tray icon -> Quit on Windows), then open it again.

### Cursor

Open Settings -> Cursor Settings -> Tools & MCP -> New MCP Server, or edit `~/.cursor/mcp.json` (project override: `.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "comet-kit": {
      "command": "node",
      "args": ["/FULL/PATH/TO/ghost-budget-sprite-kit/mcp/server.mjs", "--out", "/PATH/TO/comet-kit-files"]
    }
  }
}
```

Make sure the switch next to `comet-kit` is on.

### VS Code

Create a file called `.vscode/mcp.json` in your project folder (or run the command `MCP: Open User Configuration` from the Command Palette for all projects):

```json
{
  "servers": {
    "comet-kit": {
      "type": "stdio",
      "command": "node",
      "args": ["/FULL/PATH/TO/ghost-budget-sprite-kit/mcp/server.mjs", "--out", "/PATH/TO/comet-kit-files"]
    }
  }
}
```

Save, then click Start above the server in the file (or run `MCP: List Servers` from the Command Palette and start `comet-kit`). Open Copilot Chat in Agent mode and check that the 14 tools are ticked.

## 3. What the 14 tools do

| Tool | What it makes | Files saved |
|---|---|---|
| `list_templates` | Shows the 14 3D, 50 made-from-words, 24 sound and 8 song templates | none |
| `get_template` | Gives one template's recipe and full prompt (works with 3D, sound and song ids) | none |
| `check_recipe` | Checks a recipe before making it; returns one sentence on mistakes | none |
| `get_guide` | The recipe rules and how to make a thing look good | none |
| `look` | Shows the AI its thing from all sides, lit, by day or night | none |
| `change_part` | Changes one named part and leaves the rest | none |
| `make_3d` | Smooth printable model from a 3D recipe | `.stl`, `.glb`, preview `.png` |
| `make_sprite` | Sprite strip from a 3D/sprite recipe, with every frame and its light | strip `.png`, light `.png`, `.json`, preview |
| `make_part` | Machine part in millimetres from a part recipe | `.step`, `.stl`, `.glb`, preview `.png` |
| `make_pixel` | 2D pixel art from a pixel recipe | sheet `.png`, `.json` |
| `make_sheet` | A 3D thing seen from 4 or 8 directions | sheet `.png`, `.json` |
| `make_pack` | Several of any kind in one ZIP that opens as a Godot project | `.zip` |
| `make_sound` | Sound effect from a sound recipe | `.wav` |
| `make_song` | Synthwave or chiptune song or seamless loop (4-45 seconds) | `.wav` |

For 3D recipes in `list_templates` or `get_template`, `group` is `"3d"`, and each entry has `id`, `name`, `group`, `prompt` and `recipe` (the full 3D recipe object you can pass straight to `make_3d` or `make_sprite`).

A good AI works in a loop: it writes a recipe, checks it, looks at the picture, changes the weak part and looks again. If yours stops after the first try, say: "look at it from all sides and make it better".

Safety rules built in: the AI can never pick a file path (everything lands inside your chosen folder), input size is capped at 64 KB, and every call runs in a separate worker that is stopped after 30 seconds.

## 4. Ten example sentences to try

1. "Using comet-kit, make a small red wooden barn 3D model at 8 cm tall and give me the STL and GLB paths."
2. "Use comet-kit to list the 3D templates, then make the lighthouse at 10 cm height."
3. "Make a sprite strip of a round grey stone well with blue water using comet-kit."
4. "Give me a rusty heavy sword sound using comet-kit."
5. "Make a laser gun zap with comet-kit, medium pitch, and save the WAV."
6. "Use comet-kit's footstep template with surface wood to make a wooden footstep WAV."
7. "Make me a night drive synthwave song, 24 seconds, dark mood, 110 BPM with comet-kit."
8. "Use comet-kit to make a seamless synthwave loop, 16 seconds, neon mood, 100 BPM."
9. "Make a boss fight synthwave song at 116 BPM for 30 seconds with comet-kit."
10. "Make a magic heal sound and a win fanfare with comet-kit, using two different seeds."

## 5. If it doesn't work

- **Red or disconnected in your AI app:** check that `node -v` prints v22 or higher. Some desktop apps on macOS do not see Homebrew's `node`; use the full path to node in `"command"` (find it with `which node`, e.g. `/opt/homebrew/bin/node`).
- **You edited the config and nothing changed:** fully quit and reopen Claude Desktop. Closing only the window is not enough.
- **"Cannot find module" or path errors:** you left `/FULL/PATH/TO/...` in the config, or used `~`. Paste the full real folder path. In JSON strings on Windows, use `/` or double backslashes `\\`.
- **You cannot find the files:** they are in the `--out` folder you chose, not on your Desktop. Ask your AI: "what exact file path did comet-kit return?"
- **You ran `node mcp/server.mjs` yourself and see nothing on screen:** that is normal. MCP servers speak over stdio (invisible messages), so they sit quietly until an AI app talks to them. Press Ctrl+C to stop.
- **Want to see it work live with buttons?** Run `npx @modelcontextprotocol/inspector node mcp/server.mjs` in the repository folder, open the local URL it prints, connect, and try the tools by hand.
- **An AI recipe failed:** the server answers with one plain sentence saying what is wrong (for example a colour or length limit). It does not crash, so you can just say "fix it and try again" or paste that sentence back to the AI.
