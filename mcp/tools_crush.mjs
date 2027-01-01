// A heavy 3D figure -> a light one for phone games: crush. The work is done by the Rust program in crusher/ (see crusher/README.md).
// This door never builds or installs anything: without the finished program it says so.
// Two ways: as one lump, or with `size` part by part, for a figure that still has its parts.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { workerData } from "node:worker_threads";

const FIGURE = /^[\p{L}\p{N}_][\p{L}\p{N}_ .()-]{0,100}\.glb$/iu;
const MOST = 100 * 1024 * 1024, WAIT = 170000, PARTS_WAIT = 870000; // a little less than the server waits for this tool, so the program never stays behind
const SIZES = ["hero", "middle", "phone"];
// A few single dots hardly show, and the owner took figures that have them (2027-01-01). They are saved, but never called
// ready. The same numbers stand in crusher/tests/parts.rs. Every other check that fails still means: nothing is saved.
const DOTS = { "no specks": 8, "no patches": 3 };
const onlyDots = (c) => parseInt(c.words, 10) <= (DOTS[c.name] ?? -1);
const BUILT = fileURLToPath(new URL(`../crusher/target/release/crush${process.platform === "win32" ? ".exe" : ""}`, import.meta.url));
const program = () => process.env.COMET_CRUSHER || BUILT;
const isFile = (file) => { try { return fs.statSync(file).isFile(); } catch { return false; } };

export const crushSpecs = [
  { name: "crush", description: "Turn a heavy 3D figure (GLB, for example from a picture-to-3D tool) into a light one for phone games: fewer triangles, a new skin of at most 2048 x 2048 without cracks, under 1 MB, bones and moves kept. You get a plain GLB for Godot and everywhere, a packed GLB for web pages only, and a picture of before (top) and after from eight sides: look at it. The finished files are opened again and measured; a figure that fails a check is not saved, and the answer says why. The person first puts the figure into the output folder; pass its plain name, such as {\"figure\":\"hero.glb\"}. When the figure still has its parts (own paints for face, hair, hands, clothes and shoes, and bones), pass \"size\": \"middle\" is the usual one (about 15,000 triangles), \"hero\" is for close to the camera (20,000), \"phone\" for weak phones or many figures at once (9,000). Then each part is crushed on its own, which looks far better and takes about 4 minutes. If a few dark dots are left, the answer says \"ready\": false and names them: tell the person. Without a figure it says whether the crusher is there and which figures are in the folder. Example: {}",
    inputSchema: { type: "object", properties: {
      figure: { type: "string", description: "Plain name of the GLB in the output folder, such as hero.glb" },
      size: { type: "string", enum: SIZES, description: "Crush part by part, in this size; only for a figure that still has its parts. Not together with triangles, skin or maxMb" },
      triangles: { type: "integer", minimum: 100, maximum: 200000, description: "How many triangles to aim for; by itself it takes half, and more when a check asks for it" },
      skin: { type: "integer", enum: [256, 512, 1024, 2048], description: "Widest skin picture in dots (default 2048)" },
      maxMb: { type: "number", minimum: 0.1, maximum: 20, description: "Largest file in MB (default 1)" },
    }, additionalProperties: false } },
];

/** What is wrong with the input, in one sentence, or "". */
function wrong({ figure, size, triangles, skin, maxMb }) {
  if (figure !== undefined && (typeof figure !== "string" || !FIGURE.test(figure))) return '"figure" is the plain name of a GLB in the output folder, such as hero.glb.';
  if (size !== undefined && !SIZES.includes(size)) return '"size" is hero, middle or phone.';
  if (size !== undefined && [triangles, skin, maxMb].some((v) => v !== undefined)) return '"size" already says how light the figure gets; leave out triangles, skin and maxMb.';
  if (triangles !== undefined && !(Number.isInteger(triangles) && triangles >= 100 && triangles <= 200000)) return '"triangles" is a whole number from 100 to 200000.';
  if (skin !== undefined && ![256, 512, 1024, 2048].includes(skin)) return '"skin" is 256, 512, 1024 or 2048.';
  if (maxMb !== undefined && !(typeof maxMb === "number" && maxMb >= 0.1 && maxMb <= 20)) return '"maxMb" is a number from 0.1 to 20.';
  return "";
}

/** How long the program may take: three quarters of what is left of this call, so that there is time to stop it and to say so. Loading the tools counts too. */
const patience = (most) => Math.round(Math.min(most, workerData?.until ? Math.max(100, Math.max((workerData.until - Date.now()) * 0.75, workerData.until - Date.now() - 10000)) : most));

/** Runs the program without a shell: { code, out, err }; code is null when it was stopped or did not start. */
function start(words, most) {
  return new Promise((done) => {
    const child = spawn(program(), words, { stdio: ["ignore", "pipe", "pipe"], timeout: patience(most), killSignal: "SIGKILL" });
    let out = "", err = "";
    child.stdout.on("data", (d) => { out += d; });
    child.stderr.on("data", (d) => { err += d; });
    child.on("error", (e) => done({ code: null, out, err: `The crusher did not start (${e.code}).` }));
    child.on("close", (code) => done({ code, out, err }));
  });
}

/** { text, image } or { problem }. `write(fileName, bytes)` saves into the output folder, or the game when `inGame`. */
export async function runCrushTool(args, outDir, base, write, inGame) {
  const bad = wrong(args);
  if (bad) return { problem: bad };
  const there = isFile(program());
  if (args.figure === undefined) {
    const figures = fs.existsSync(outDir) ? fs.readdirSync(outDir).filter((f) => FIGURE.test(f)) : [];
    return { text: JSON.stringify({ crusher: there ? "there" : "not built on this computer; see crusher/README.md", figures }) };
  }
  const full = path.join(outDir, args.figure);
  let info;
  try { info = fs.lstatSync(full); } catch { return { problem: `There is no figure ${args.figure} in the output folder; put it into ${outDir} first.` }; }
  if (!info.isFile()) return { problem: `${args.figure} is not a plain file.` };
  if (info.size > MOST) return { problem: "The figure is over 100 MB; that is too heavy even for the crusher." };
  if (!there) return { problem: "Comet Crusher is not built on this computer, and it is never built by itself; crusher/README.md says how, or COMET_CRUSHER names a finished program." };

  const work = fs.mkdtempSync(path.join(os.tmpdir(), "comet-crush-"));
  try {
    const { size } = args, words = size ? ["parts", full, work, size, "--json", "--pictures"] : [full, work, "--json", "--pictures"];
    for (const [key, word] of [["triangles", "--triangles"], ["skin", "--skin"], ["maxMb", "--max-mb"]]) if (args[key] !== undefined) words.push(word, String(args[key]));
    const ran = await start(words, size ? PARTS_WAIT : WAIT);
    if (ran.code === null) return { problem: ran.err || "The crusher took too long and was stopped; nothing was saved." };
    if (ran.code === 2) return { problem: `The figure was not crushed: ${ran.err.trim()}${size ? '; without "size" it is taken as one lump' : ""}.` };
    let said;
    try { said = JSON.parse(ran.out); } catch { return { problem: "The crusher stopped in the middle of its work; the file may be broken, and nothing was saved." }; }
    const failed = said.files.flatMap((f) => f.checks).filter((c) => !c.ok);
    const dots = size ? failed.filter(onlyDots) : [], bad = failed.filter((c) => !dots.includes(c));
    // What is told: of the plain file when only that one goes into a game, else of the worse of the two.
    const many = (c) => parseInt(c.words, 10);
    const told = dots.filter((c) => (inGame ? said.files[0].checks.includes(c) : dots.every((d) => d.name !== c.name || many(d) <= many(c))));
    const name = (list) => [...new Map(list.map((c) => [c.name, `${c.name} (${c.words})`])).values()];
    if (bad.length || (!dots.length && (ran.code !== 0 || !said.passed))) return { problem: `NOT READY, nothing was saved: ${name(bad).join("; ") || "a check failed"}.` };
    const [light, web] = said.files.map((f) => fs.readFileSync(path.join(work, f.file)));
    const picture = fs.readFileSync(path.join(work, `${path.parse(args.figure).name}${size ? `-${size}` : ""}-before-after.png`));
    return { image: picture, text: JSON.stringify({
      glbPath: write(inGame ? `${base}.glb` : `${base}-${size ?? "light"}.glb`, light).path,
      // Godot cannot read the packed file, so it never goes into a game.
      ...(inGame ? {} : { webGlbPath: write(`${base}${size ? `-${size}` : ""}-web.glb`, web).path }),
      previewPngPath: write(`${base}-preview.png`, picture).path,
      megabytes: { before: +(info.size / 1e6).toFixed(2), plain: +(light.length / 1e6).toFixed(2), ...(inGame ? {} : { web: +(web.length / 1e6).toFixed(2) }) },
      ...(size ? { size, ready: !dots.length, ...(dots.length ? { notGood: name(told) } : {}) } : {}),
      steps: said.steps, passed: said.files[0].checks.filter((c) => c.ok).map((c) => `${c.name}: ${c.words}`), notChecked: said.files[0].notCheckedHere,
      note: `${dots.length ? "Not ready: single dark dots are left, see notGood; say so to the person. " : ""}The preview shows before on top, then the plain and the web figure: look at face and hands. ${inGame ? "The web file was left out: Godot cannot read it." : "glbPath is for Godot and everywhere; webGlbPath is only for web pages (three.js with its MeshoptDecoder), Godot cannot read it."}`,
    }) };
  } finally { fs.rmSync(work, { recursive: true, force: true }); }
}
