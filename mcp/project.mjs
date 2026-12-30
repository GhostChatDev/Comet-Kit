// Writing into the game's Godot project (--project): where a file may go, and which files there are ours.
// Nothing leaves the project, and only a file Comet Kit wrote itself (same sha256 as recorded) is replaced.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";

const RECORDS = ".comet-kit"; // one small file per made file: its sha256
const FOLDER = /^[A-Za-z0-9_][A-Za-z0-9_ -]*(\.[A-Za-z0-9_ -]+)*$/; // no leading dot, so never .godot, .git or ..
const NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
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

/** A place for one call: stage() takes the files, commit() writes all of them or none. */
function openPlace(project, into, as) {
  if (!project) throw new Error('Start with --project FOLDER (the game\'s Godot project) to use "into" and "as".');
  if (typeof into !== "string" || typeof as !== "string") throw new Error('Give both "into" (a folder in the game, such as art) and "as" (a plain name).');
  const parts = into.replace(/^res:\/\//, "").replace(/\/$/, "").split("/");
  if (!parts.every((p) => FOLDER.test(p))) throw new Error('"into" is a folder inside the game, such as art or art/foes.');
  if (!NAME.test(as) || as.endsWith("-preview")) throw new Error('"as" is a plain name of letters, numbers, - and _, such as frog (not ending in -preview).');
  if (!fs.existsSync(path.join(project, "project.godot"))) throw new Error(`There is no Godot project at ${project} (no project.godot); make the game first.`);
  const root = fs.realpathSync(project);
  inside(root, parts);
  const staged = new Map();
  const res = (file) => `res://${[...parts, file].join("/")}`;
  return {
    name: as,
    res,
    stage(file, bytes) {
      staged.set(file, bytes);
      return { path: path.join(root, ...parts, file), size: bytes.length };
    },
    commit() {
      const folder = inside(root, parts), records = inside(root, [RECORDS]);
      const record = (file) => path.join(records, encodeURIComponent([...parts, file].join("/")));
      for (const file of staged.keys()) {
        const target = path.join(folder, file), stat = seen(target);
        if (!stat) continue;
        const ours = stat.isFile() && seen(record(file))?.isFile() && fs.readFileSync(record(file), "utf8") === sha(fs.readFileSync(target));
        if (!ours) throw new Error(`${res(file)} is your own, a link out, or was changed since Comet Kit made it, so it is kept and nothing was written; give another "as" name.`);
      }
      const put = (target, bytes) => { // beside it first, then renamed: never half a file, never through a link
        const tmp = `${target}.tmp-${process.pid}-${Math.random().toString(36).slice(2)}`;
        fs.writeFileSync(tmp, bytes, { flag: "wx" });
        fs.renameSync(tmp, target);
      };
      fs.mkdirSync(folder, { recursive: true });
      fs.mkdirSync(records, { recursive: true });
      put(path.join(records, ".gdignore"), "");
      for (const [file, bytes] of staged) {
        put(path.join(folder, file), bytes);
        put(record(file), sha(bytes));
      }
      return [...staged.keys()].map(res);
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
