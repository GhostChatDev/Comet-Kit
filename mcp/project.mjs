// Writing into the game's Godot project (--project): where a file may go, and which files there are ours.
// Nothing leaves the project, and only a file Comet Kit wrote itself (a sha256 it recorded) is replaced.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";

const RECORDS = ".comet-kit"; // one small file per made file: its sha256, then its path
const FOLDER = /^[A-Za-z0-9_][A-Za-z0-9_ -]*(\.[A-Za-z0-9_ -]+)*$/; // no leading dot, so never .godot, .git or ..
const NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const DEVICE = /^(con|prn|aux|nul|com[1-9]|lpt[1-9]) *(\.|$)/i; // Windows cannot hold a file or folder so named
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const seen = (file) => { try { return fs.lstatSync(file); } catch (err) { if (err.code === "ENOENT") return null; throw err; } };

/** The folder `parts` under `root`, after checking that no link on the way leads out. */
function inside(root, parts) {
  let at = root;
  for (const part of parts) {
    at = path.join(at, part);
    const stat = seen(at);
    if (!stat) continue;
    let real;
    try { real = fs.realpathSync(at); } catch { real = ""; }
    if (!real.startsWith(root + path.sep) || !fs.statSync(real).isDirectory()) {
      throw new Error(`"into" goes through ${part}, which is a file or a link out of the project.`);
    }
  }
  return at;
}

const nap = () => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);

/** One writer at a time, in this process or another. A lock left by a stopped call is taken after 10 seconds. */
function locked(lock, work) {
  for (;;) {
    try { fs.mkdirSync(lock); break; } catch (err) { if (err.code !== "EEXIST") throw err; }
    const held = seen(lock);
    if (held && Date.now() - held.mtimeMs > 10000) fs.rmSync(lock, { recursive: true, force: true });
    else nap();
  }
  try { return work(); } finally { fs.rmSync(lock, { recursive: true, force: true }); }
}

/** A place for one call: stage() takes the files; commit() writes none if one of them is not ours to replace. */
function openPlace(project, into, as) {
  if (!project) throw new Error('Start with --project FOLDER (the game\'s Godot project) to use "into" and "as".');
  if (typeof into !== "string" || typeof as !== "string") throw new Error('Give both "into" (a folder in the game, such as art) and "as" (a plain name).');
  const parts = into.replace(/^res:\/\//, "").replace(/\/$/, "").split("/");
  if (!parts.every((p) => FOLDER.test(p) && !p.endsWith(" "))) throw new Error('"into" is a folder inside the game, in English letters, numbers, - and _, such as art or art/foes; no name may end in a space.');
  if (!NAME.test(as) || as.endsWith("-preview")) throw new Error('"as" is a plain name of English letters, numbers, - and _, such as frog (not ending in -preview).');
  const device = [...parts, as].find((p) => DEVICE.test(p));
  if (device) throw new Error(`Windows keeps the name "${device}" for itself; choose another for "into" or "as".`);
  if (!fs.existsSync(path.join(project, "project.godot"))) throw new Error(`There is no Godot project at ${project} (no project.godot); make the game first.`);
  const root = fs.realpathSync(project);
  inside(root, parts);
  const staged = new Map();
  const res = (file) => `res://${[...parts, file].join("/")}`;
  return {
    name: as,
    res,
    /** A file of this game that stands in "into", or null. */
    read(file) {
      const at = path.join(inside(root, parts), file);
      return seen(at)?.isFile() ? fs.readFileSync(at, "utf8") : null;
    },
    stage(file, bytes) {
      staged.set(file, bytes);
      return { path: path.join(root, ...parts, file), size: bytes.length };
    },
    commit() {
      const folder = inside(root, parts), records = inside(root, [RECORDS]);
      const rel = (file) => [...parts, file].join("/");
      const record = (file) => path.join(records, sha(rel(file))); // short, however deep the file is
      const put = (target, bytes) => { // beside it first, then renamed: never half a file, never through a link
        const tmp = `${target}.tmp-${process.pid}-${Math.random().toString(36).slice(2)}`;
        fs.writeFileSync(tmp, bytes, { flag: "wx" });
        fs.renameSync(tmp, target);
      };
      fs.mkdirSync(records, { recursive: true });
      put(path.join(records, ".gdignore"), "");
      return locked(path.join(records, "lock"), () => {
        const old = new Map(); // the sha256 of each file that is there now, all of them ours
        for (const file of staged.keys()) {
          const target = path.join(folder, file), stat = seen(target);
          if (!stat) continue;
          const now = stat.isFile() && seen(record(file))?.isFile() && sha(fs.readFileSync(target));
          if (!now || !fs.readFileSync(record(file), "utf8").split("\n").includes(now)) throw new Error(`${res(file)} is your own, a link out, or was changed since Comet Kit made it, so it is kept and nothing was written; give another "as" name.`);
          old.set(file, now);
        }
        fs.mkdirSync(folder, { recursive: true });
        for (const [file, bytes] of staged) {
          // The record holds the old and the new sha256 before the file changes, so a call stopped here can be run again.
          const note = (...shas) => put(record(file), [...shas, rel(file)].join("\n"));
          note(...(old.has(file) ? [old.get(file)] : []), sha(bytes));
          put(path.join(folder, file), bytes);
          note(sha(bytes));
        }
        return [...staged.keys()].map(res);
      });
    },
  };
}

/** Runs a make_* call that has "into" or "as": `run(args, ctx)` with the files staged, then written. */
export async function intoProject({ into, as, ...args }, ctx, run) {
  try {
    const place = openPlace(ctx.project, into, as);
    const answer = await run(args, { ...ctx, place });
    if (answer.isError) return answer;
    const res = place.commit();
    const [text, ...rest] = answer.content;
    return { content: [{ ...text, text: JSON.stringify({ ...JSON.parse(text.text), res }) }, ...rest] };
  } catch (err) { // our own sentences, said as they are
    return { content: [{ type: "text", text: err.message }], isError: true };
  }
}
