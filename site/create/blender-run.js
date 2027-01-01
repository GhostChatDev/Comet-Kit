// Runs the makers of things/ on this computer: with Blender as a Python module, or else with the plain Blender app. Only in Node; a page never loads this.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const KIT = fileURLToPath(new URL("../../", import.meta.url)), APPS = ["/Applications/Blender.app/Contents/MacOS/Blender", "blender"];
const run = (program, words) => new Promise((done) => { const child = spawn(program, words, { cwd: KIT, stdio: ["ignore", "pipe", "pipe"], timeout: 170000, killSignal: "SIGKILL" }); let said = ""; for (const pipe of [child.stdout, child.stderr]) pipe.on("data", (d) => { said += d; }); child.on("error", () => done({ code: null, said })); child.on("close", (code) => done({ code, said })); });

/** { glb } or { problem } or null when there is no Blender. kind: "thing" or "place". */
export async function runBlender(kind, recipe, look) {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "comet-blender-")), file = path.join(out, `own.${kind}.json`), script = path.join(KIT, "things", kind === "place" ? "place.py" : "make.py"), words = [file, "--look", look, "--out", out, "--json", "--points", ...(kind === "place" ? ["--model"] : [])];
  try {
    fs.writeFileSync(file, JSON.stringify(recipe));
    const tries = [[process.env.COMET_PYTHON || "python3", [script, ...words]], ...(process.env.COMET_BLENDER ? [process.env.COMET_BLENDER] : APPS).map((app) => [app, ["-b", "--factory-startup", "--python-exit-code", "1", "-P", script, "--", ...words]])];
    for (const [program, all] of tries) {
      const { code, said } = await run(program, all), glb = fs.readdirSync(out).find((f) => f.endsWith(".glb"));
      if (glb) return { glb: new Uint8Array(fs.readFileSync(path.join(out, glb))) };
      if (code === null || code === 3) continue; // not here, or Python without Blender
      const why = said.split("\n").map((l) => l.trim()).filter((l) => l && !/^(Blender |Warning|Read |Info|Traceback|File )/.test(l)); return { problem: why[0]?.replace(/^.*own\.(thing|place)\.json: /, "") || "Blender stopped without a word" };
    }
    return null;
  } finally { fs.rmSync(out, { recursive: true, force: true }); }
}
