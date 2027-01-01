// Opens a finished project in the Godot of this computer, without a window, and counts what Godot complains about. Only in Node; a page never loads this.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const run = (program, words) => new Promise((done) => { const child = spawn(program, words, { stdio: ["ignore", "pipe", "pipe"] }), clock = setTimeout(() => child.kill("SIGKILL"), 90000), end = (code) => { clearTimeout(clock); done({ code, said }); }; let said = ""; for (const pipe of [child.stdout, child.stderr]) pipe.on("data", (d) => { said += d; }); child.on("error", () => end("none")); child.on("close", end); });

/** { errors: [lines] }, or null when there is no Godot here. files: Map of name -> bytes. */
export async function godotSays(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "comet-game-")), godot = process.env.GODOT || "godot";
  try {
    for (const [name, data] of files) { const to = path.join(dir, name); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, data); }
    const first = await run(godot, ["--headless", "--path", dir, "--import"]); if (first.code === "none") return null;
    const then = await run(godot, ["--headless", "--path", dir, "--fixed-fps", "30", "--quit-after", "240", "--verbose"]), held = [...then.said.matchAll(/Resource still in use: (.*)/g)].map((m) => m[1]), errors = [...new Set(`${first.said}\n${then.said}`.split("\n").filter((l) => /^(SCRIPT |USER )?ERROR|Parse Error/.test(l.trim())).map((l) => l.trim()).filter((l) => !(held.length && held.every((h) => h.endsWith("(AudioStreamWAV)")) && /resources? still in use at exit/.test(l))))]; // a song that still plays when the program is closed is always reported by Godot 4, and is no slip of the game
    return { errors: then.code === 0 ? errors : [...errors, `Godot stopped with ${then.code}`] };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
