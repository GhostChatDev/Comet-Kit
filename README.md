# Comet Kit

Make characters and things for your game, in your browser. No account needed.

**[Open Comet Kit](https://ghostchatdev.github.io/Comet-Kit/)**

![Comet Kit](site/assets/home/share.jpg)

## What you can make

- **Characters**: 3D people and heroes you can change, pose and move
- **Things and places**: furniture, houses, farms and backgrounds
- **Pixel art**: items, tiles and walking figures
- **Machine parts**: files for CAD and 3D printing
- **Sounds and music**

Save your work as pictures, sprite sheets, 3D models or a Godot project.

## Requirements

- Python 3.12 or newer, and Godot 4.4.1 or newer. CI runs Godot 4.4.1 and 4.7.2.
- Node 22, from 22.15 up to but not including 23, for the web, MCP and Node tests. CI uses Node 22. Node 22.14 fails `tests/sprite_joints.test.mjs` because `registerHooks` is missing. On Node 24 the makers still run, but the GLB golden hashes in `tests/golden.json` no longer match.
- Optional: Blender as a Python module (`bpy`), only for the `things/` tests. Without it, 17 tests in `tests/test_things.py` are skipped, and CI does not install it.
- To open the site locally, run `python3 start.py`.

## Licence

Free to use, also for paid work. What you make is yours, and you may sell it.
You may not sell, rent or publish the studio itself, or offer it as your own tool.
The full text is in [LICENSE](LICENSE).

---
Built by [Ghost Code Dev](https://ghostchat.tech)
