// The door to the crusher (crusher/, a program in Rust): a heavy 3D figure in, a light one for a phone game out. It runs only on a computer that has the
// finished program; anywhere else this says so. The crusher compares the light figure with the heavy one; the triangles are counted here once more.
import { folder } from "./kit.js";
import { sizeOf, worldOf } from "./solid-facts.js";

const FIELDS = ["kind", "figure", "triangles", "skin", "maxMb"], inNode = typeof document === "undefined" && typeof process !== "undefined";
const count = (glb) => sizeOf(worldOf(glb)).triangles, tidy = (v) => Number(v.toFixed(2));

export async function make(recipe) {
  const { kind, figure: file, ...more } = recipe ?? {}, odd = Object.keys(recipe ?? {}).filter((k) => !FIELDS.includes(k));
  if (kind !== "crusher" || typeof file !== "string" || !/\.glb$/i.test(file)) return { problem: 'this begins with "kind": "crusher" and "figure": the plain name of a GLB, such as "hero.glb"' };
  const sentence = `In my Comet Kit folder, read crusher/README.md, build the crusher if it is not there (it needs Rust; ask me before you install anything), then make ${file} light with it${more.triangles ? `, about ${more.triangles} triangles` : ""}${more.maxMb ? `, at most ${more.maxMb} MB` : ""}, tell me which of its checks failed, and show me the picture of before and after.`;
  if (!inNode) return { problem: "The crusher is a program for your own computer; a browser can not run it, so nothing was made. Paste this sentence into the AI app there:", sentence };
  const [{ runCrushTool }, fs, path] = await Promise.all([import("../../mcp/tools_crush.mjs"), import("node:fs"), import("node:path")]), out = folder.out ?? process.env.COMET_KIT_OUT ?? "comet-kit-output", saved = {};
  const asked = Object.fromEntries(Object.entries(more).filter(([k, v]) => FIELDS.includes(k) && v !== undefined)), got = await runCrushTool({ figure: file, ...asked }, path.resolve(out), "light", (name, bytes) => { saved[name] = new Uint8Array(bytes); return { path: name }; }, false);
  if (got.problem) return /not built on this computer/.test(got.problem) ? { problem: `${got.problem} Nothing was made.`, sentence } : { problem: got.problem };
  const said = JSON.parse(got.text), light = saved[said.glbPath], old = new Uint8Array(fs.readFileSync(path.resolve(out, file))), name = file.replace(/\.glb$/i, ""), before = count(old), size = sizeOf(worldOf(light));
  const held = (what) => said.passed.some((line) => line.startsWith(`${what}:`)) || undefined; // not in the crusher's answer: not measured, so never green
  const facts = { "triangles before": before, triangles: size.triangles, "fewer triangles": size.triangles < before, "megabytes before": tidy(old.length / 1e6), megabytes: tidy(light.length / 1e6), "outline stays": held("outline"), "colours stay": held("colours"), "no cracks": held("no cracks"), "words not understood": odd.length };
  return { facts, size: `${size.triangles} triangles instead of ${before}, ${facts.megabytes} MB instead of ${facts["megabytes before"]}`, triangles: size.triangles, warnings: odd.map((k) => `"${k}" is no field here`), show: { kind: "model", glb: light },
    files: { GLB: [`${name}-light.glb`, light], Web: [`${name}-web.glb`, saved[said.webGlbPath]], PNG: [`${name}-before-after.png`, saved[said.previewPngPath]] }, find: (fact) => (Object.hasOwn(facts, fact) ? facts[fact] : undefined) };
}
export const guide = async () => `You make a heavy 3D figure light enough for a phone game. Reply with JSON only: {"kind": "crusher", "figure": "hero.glb"}.
- figure: the plain name of a GLB that lies in the person's output folder. Never a path, never a name you made up: ask for it when none was said.
- triangles: how many to aim for, 100 to 200000. Leave it out when nothing was said; then about half of them go, hands and head keep most of theirs.
- skin: the widest skin picture in dots: 256, 512, 1024 or 2048 (2048 when left out).
- maxMb: the largest file, 0.1 to 20 (1 when left out).
It keeps bones and moves. It does not take see-through paint, colours that sit on the points, or parts that move without one skin on bones; then it says so and nothing is saved.
A result that fails a check is never saved. Look at face and hands in the picture of before and after.`;
export const factWords = "triangles, triangles before, fewer triangles (true or false), megabytes, megabytes before, outline stays, colours stay, no cracks (true or false, compared with the heavy figure from eight sides)";
