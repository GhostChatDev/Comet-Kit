// The natural voices in Node, for the AI tool and the terminal: the files are fetched once, checked, and kept in the cache folder of this computer.
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { fetched, FILES, STORE } from "./natural/files.mjs";
import { naturalVoice } from "./natural/model.mjs";

export const folder = () => process.env.COMET_KIT_VOICES || path.join(process.env.XDG_CACHE_HOME || path.join(os.homedir(), ".cache"), STORE);
const whole = (name, bytes) => bytes.length === FILES[name][0] && createHash("sha256").update(bytes).digest("hex") === FILES[name][1];
async function file(name) {
  const to = path.join(folder(), name);
  if (fs.existsSync(to)) { const kept = new Uint8Array(fs.readFileSync(to)); if (whole(name, kept)) return kept; }
  const bytes = await fetched(name), part = `${to}.${process.pid}.part`;
  fs.mkdirSync(folder(), { recursive: true, mode: 0o700 });
  try { fs.writeFileSync(part, bytes); fs.renameSync(part, to); } finally { fs.rmSync(part, { force: true }); }
  return bytes;
}
let there;
export const natural = () => (there ??= (async () => {
  const [, , wasm] = await Promise.all(["ort-api.mjs", "ort.mjs", "ort.wasm"].map(file)), ort = await import(pathToFileURL(path.join(folder(), "ort-api.mjs")).href);
  Object.assign(ort.env.wasm, { numThreads: 1, wasmPaths: { mjs: pathToFileURL(path.join(folder(), "ort.mjs")).href }, wasmBinary: wasm });
  return naturalVoice(ort, file);
})().catch((e) => { there = undefined; throw e; }));
