// The door to Comet Crusher (mcp/tools_crush.mjs). The crusher itself is tested by crusher/check.sh; here a small stand-in plays it.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { callTool } from "../mcp/server.mjs";

const CHECKS = (ok) => [{ name: "outline", ok: true, words: "99.00% or more" }, { name: "no cracks", ok, words: "0.50% at 192 dots tall" }];
const SAID = (ok) => JSON.stringify({ passed: ok, steps: ["1. took away 2 loose bits"], files: ["light", "web"].map((k) => ({ file: `hero-${k}${ok ? "" : ".NOT-READY"}.glb`, passed: ok, notCheckedHere: "Godot", checks: CHECKS(ok) })) });

/** A folder with a figure, and a stand-in program whose body is `body`. */
function set(t, body) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "comet-crush-test-"));
  t.after(() => { delete process.env.COMET_CRUSHER; delete process.env.COMET_KIT_TIMEOUT_MS; fs.rmSync(dir, { recursive: true, force: true }); });
  const out = path.join(dir, "out"), program = path.join(dir, "stand-in");
  fs.mkdirSync(out);
  fs.writeFileSync(path.join(out, "hero.glb"), Buffer.alloc(2000000));
  fs.writeFileSync(program, `#!${process.execPath}\nconst fs = require("fs"), [figure, work, ...more] = process.argv.slice(2);\n${body}`, { mode: 0o755 });
  process.env.COMET_CRUSHER = program;
  const ctx = { outDir: out, project: path.join(dir, "game"), counter: 1 };
  return { dir, out, files: () => fs.readdirSync(out).sort(), crush: async (args) => { const a = await callTool("crush", args, ctx); return { bad: Boolean(a.isError), text: a.content[0].text, image: a.content[1] }; } };
}
const GOOD = `for (const k of ["light.glb", "web.glb", "before-after.png"]) fs.writeFileSync(work + "/hero-" + k, k + " " + more.join(" "));\nconsole.log(${JSON.stringify(SAID(true))});`;

test("a figure that passes is saved twice with its picture and its measures", async (t) => {
  const { crush, files } = set(t, GOOD);
  const a = await crush({ figure: "hero.glb", triangles: 3000, skin: 1024, maxMb: 0.5 });
  assert.equal(a.bad, false, a.text);
  const said = JSON.parse(a.text);
  assert.equal(fs.readFileSync(said.glbPath, "utf8"), "light.glb --json --pictures --triangles 3000 --skin 1024 --max-mb 0.5");
  assert.match(fs.readFileSync(said.webGlbPath, "utf8"), /^web\.glb/);
  assert.equal(said.megabytes.before, 2);
  assert.ok(a.image.data && said.passed.length === 2 && said.steps.length === 1 && said.notChecked === "Godot");
  assert.equal(files().length, 4, "the figure itself stays");
});

/** The stand-in for a figure in parts: `faults` are the checks that fail, with their words. */
const parts = (faults) => {
  const files = ["", "-web"].map((k) => ({ file: `hero-middle${k}${faults.length ? ".NOT-READY" : ""}.glb`, passed: !faults.length, notCheckedHere: "Godot", checks: [{ name: "outline", ok: true, words: "99.25%" }, ...faults.map(([name, words]) => ({ name, ok: false, words }))] }));
  return `if (figure !== "parts" || more[0] !== "middle") { console.error("called as " + process.argv.slice(2)); process.exit(2); }
    const out = more.length && process.argv[4];
    for (const f of ${JSON.stringify(files.map((f) => f.file))}) fs.writeFileSync(out + "/" + f, process.argv.slice(5).join(" "));
    fs.writeFileSync(out + "/hero-middle-before-after.png", "p");
    console.log(${JSON.stringify(JSON.stringify({ passed: !faults.length, steps: ["middle: 14857 triangles"], files }))}); process.exit(${faults.length ? 1 : 0});`;
};
const inParts = (t, faults) => { const s = set(t, ""); fs.writeFileSync(process.env.COMET_CRUSHER, `#!${process.execPath}\nconst fs = require("fs"), [figure, , , ...more] = process.argv.slice(2);\n${parts(faults)}`, { mode: 0o755 }); return s; };

test("with a size the figure is crushed part by part", async (t) => {
  const { crush, files } = inParts(t, []);
  const a = await crush({ figure: "hero.glb", size: "middle" });
  assert.equal(a.bad, false, a.text);
  const said = JSON.parse(a.text);
  assert.equal(fs.readFileSync(said.glbPath, "utf8"), "middle --json --pictures");
  assert.match(said.glbPath, /-middle\.glb$/);
  assert.match(said.webGlbPath, /-middle-web\.glb$/);
  assert.ok(said.ready === true && said.size === "middle" && said.notGood === undefined && a.image.data);
  assert.equal(files().length, 4);
});

test("a few single dots are saved, but never called ready", async (t) => {
  const { crush } = inParts(t, [["no specks", "2 dark specks in all 16 pictures"], ["no patches", "1 patches of a wrong colour"]]);
  const a = await crush({ figure: "hero.glb", size: "middle" });
  assert.equal(a.bad, false, a.text);
  const said = JSON.parse(a.text);
  assert.equal(said.ready, false);
  assert.deepEqual(said.notGood, ["no specks (2 dark specks in all 16 pictures)", "no patches (1 patches of a wrong colour)"]);
  assert.deepEqual(said.passed, ["outline: 99.25%"]);
  assert.match(said.note, /^Not ready/);
});

test("into a game it tells the dots of the plain file, else of the worse of the two", async (t) => {
  const s = inParts(t, [["no specks", "4 dark specks"]]);
  const program = fs.readFileSync(process.env.COMET_CRUSHER, "utf8");
  fs.writeFileSync(process.env.COMET_CRUSHER, program.replace("4 dark specks", "6 dark specks")); // the first file is the plain one
  assert.deepEqual(JSON.parse((await s.crush({ figure: "hero.glb", size: "middle" })).text).notGood, ["no specks (6 dark specks)"]);
  fs.mkdirSync(path.join(s.dir, "game"));
  fs.writeFileSync(path.join(s.dir, "game", "project.godot"), "");
  fs.writeFileSync(process.env.COMET_CRUSHER, program.replace(/4 dark specks(?!.*4 dark specks)/s, "6 dark specks"));
  const said = JSON.parse((await s.crush({ figure: "hero.glb", size: "middle", into: "art", as: "hero" })).text);
  assert.deepEqual(said.notGood, ["no specks (4 dark specks)"]);
  assert.ok(said.webGlbPath === undefined && fs.existsSync(path.join(s.dir, "game", "art", "hero.glb")));
});

test("many dots, or any other fault beside a few, mean that nothing is saved", async (t) => {
  for (const [faults, words] of [
    [[["no specks", "9 dark specks"]], /no specks \(9 dark specks\)\.$/],
    [[["no patches", "4 patches"]], /no patches/],
    [[["no specks", "1 dark specks"], ["five fingers", "4 and 5"]], /^NOT READY, nothing was saved: five fingers \(4 and 5\)\.$/],
    [[["no skin through clothes", "1 dots in the worst frame"]], /no skin through clothes/],
  ]) {
    const { crush, files } = inParts(t, faults);
    const a = await crush({ figure: "hero.glb", size: "middle" });
    assert.ok(a.bad && words.test(a.text), a.text);
    assert.deepEqual(files(), ["hero.glb"]);
  }
});

test("a size is one of three and stands alone; a lump is sent the other way", async (t) => {
  const { crush } = set(t, 'console.error("this figure is one lump"); process.exit(2);');
  assert.match((await crush({ figure: "hero.glb", size: "huge" })).text, /hero, middle or phone/);
  assert.match((await crush({ figure: "hero.glb", size: "phone", triangles: 3000 })).text, /leave out triangles/);
  assert.match((await crush({ figure: "hero.glb", size: "phone" })).text, /one lump; without "size" it is taken as one lump\.$/);
});

test("into a game goes only the plain file, for Godot cannot read the web one", async (t) => {
  const { crush, dir, files } = set(t, GOOD);
  fs.mkdirSync(path.join(dir, "game"));
  fs.writeFileSync(path.join(dir, "game", "project.godot"), "");
  const a = await crush({ figure: "hero.glb", into: "art", as: "hero" });
  assert.equal(a.bad, false, a.text);
  assert.deepEqual(JSON.parse(a.text).res, ["res://art/hero.glb"]);
  assert.deepEqual(fs.readdirSync(path.join(dir, "game", "art")), ["hero.glb"]);
  assert.deepEqual(files(), ["hero-preview.png", "hero.glb"]);
});

test("a figure that fails a check is never saved, and the answer says which check", async (t) => {
  const { crush, files } = set(t, `console.log(${JSON.stringify(SAID(false))}); process.exit(1);`);
  const a = await crush({ figure: "hero.glb" });
  assert.ok(a.bad);
  assert.equal(a.text, "NOT READY, nothing was saved: no cracks (0.50% at 192 dots tall).");
  assert.deepEqual(files(), ["hero.glb"]);
});

test("a refusal, a crash and a program that hangs each end in one sentence", async (t) => {
  for (const [body, words] of [
    ['console.error("the figure has see-through paint"); process.exit(2);', /was not crushed: the figure has see-through paint\.$/],
    ["process.exit(101);", /stopped in the middle/],
    ["setInterval(() => {}, 1000);", /took too long and was stopped/],
  ]) {
    const { crush, files } = set(t, body);
    if (body.startsWith("setInterval")) process.env.COMET_KIT_TIMEOUT_MS = "2000"; // only the one that hangs has to wait for it
    const a = await crush({ figure: "hero.glb" });
    assert.ok(a.bad && words.test(a.text), a.text);
    assert.deepEqual(files(), ["hero.glb"]);
  }
});

test("a name is never a way out of the folder, and a wrong number is a sentence", async (t) => {
  const { crush, out, dir } = set(t, GOOD);
  fs.writeFileSync(path.join(dir, "secret.glb"), "x");
  fs.symlinkSync(path.join(dir, "secret.glb"), path.join(out, "link.glb"));
  for (const figure of ["../secret.glb", path.join(dir, "secret.glb"), "--json.glb", "hero.png", 7]) assert.match((await crush({ figure })).text, /plain name of a GLB/);
  assert.match((await crush({ figure: "link.glb" })).text, /not a plain file/);
  assert.match((await crush({ figure: "nobody.glb" })).text, /There is no figure nobody\.glb/);
  for (const more of [{ triangles: 3.5 }, { skin: 999 }, { maxMb: 0 }]) assert.ok((await crush({ figure: "hero.glb", ...more })).bad);
});

test("without the program it says so and builds nothing; without a figure it lists what is there", async (t) => {
  const { crush, files } = set(t, GOOD);
  assert.deepEqual(JSON.parse((await crush({})).text), { crusher: "there", figures: ["hero.glb"] });
  process.env.COMET_CRUSHER = "/nowhere/crush";
  assert.match((await crush({ figure: "hero.glb" })).text, /not built on this computer, and it is never built by itself/);
  assert.match(JSON.parse((await crush({})).text).crusher, /not built/);
  assert.deepEqual(files(), ["hero.glb"]);
});
