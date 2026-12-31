// A person from a sentence, as one GLB with bones, idle, walk and strike.
//   node tools/make_person.mjs "a tall old man with a white beard and a red jacket" out.glb [--size 1024] [--flat]
// --flat: plain colours and no pictures, a small file for games with a cartoon look (Remi's towns).
import fs from "node:fs";
import { personFromText, personFile } from "../site/smooth/sculpt/person-file.js";
import { PEOPLE } from "../site/smooth/sculpt/body-people.js";

const words = process.argv.slice(2).filter((w) => w !== "--flat"), flat = process.argv.includes("--flat"), at = words.indexOf("--size"), size = at < 0 ? (flat ? 256 : 1024) : Number(words.splice(at, 2)[1]);
const [text, out] = words;
if (!text || !out || !(size >= 64 && size <= 2048)) { console.error('Use: node tools/make_person.mjs "a young woman with red hair" out.glb [--size 1024] [--flat]'); process.exit(1); }
const one = PEOPLE.find((p) => p.name.toLowerCase() === text.toLowerCase());
const made = one ? await personFile(one, { size, flat }) : await personFromText(text, { size, flat });
fs.writeFileSync(out, made.file);
console.log(`${out}: ${(made.file.length / 1e6).toFixed(1)} MB, ${Math.round(made.meshes.reduce((s, m) => s + m.indices.length / 3, 0))} triangles, ${made.bones.length} bones, moves ${made.moves.map((m) => m.name).join(" and ")}`);
if (made.understood) console.log(`Understood: ${made.understood.join(", ") || "nothing"}.${made.unknown.length ? ` Not understood: ${made.unknown.join(", ")}.` : ""}`);
