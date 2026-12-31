#!/usr/bin/env node
// The same tools as mcp/server.mjs, one plain command at a time, for coding agents that have a terminal and no MCP (Ghost Code first).
//   node studio.mjs                              the tools in short
//   node studio.mjs help TOOL                    one tool, its inputs and an example
//   node studio.mjs TOOL '{"json": 1}'           run it
//   node studio.mjs TOOL @args.json              a long or many-quoted input from a file
//   node studio.mjs TOOL ... --out FOLDER        where the files go (else comet-kit-output here)
//   node studio.mjs TOOL ... --project FOLDER    the game's Godot project, for "into" and "as"
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { callTool, firstCounter, parseOutDir, parseProject } from "./mcp/server.mjs";
import { buildToolSpecs, writeInOut } from "./mcp/tools.mjs";

const MOST = 5500; // letters: Ghost Code reads about 6,000 of a command's output
const TOOLS = buildToolSpecs();
const SELF = fileURLToPath(import.meta.url);
// Single quotes: a shell expands nothing inside them, so any folder name can be pasted.
const HERE = path.resolve("studio.mjs") === SELF ? "studio.mjs" : `'${SELF.replaceAll("'", `'\\''`)}'`;

const words = process.argv.slice(2);
/** Takes "--flag VALUE" or "--flag=VALUE" out of the words. */
function take(flag) {
  const at = words.findIndex((w) => w === flag || w.startsWith(`${flag}=`));
  if (at < 0) return undefined;
  const [word] = words.splice(at, 1);
  return word === flag ? words.splice(at, 1)[0] ?? "" : word.slice(flag.length + 1);
}
const given = take("--out"), game = take("--project");
const [name, input, ...more] = words;
const ctx = { outDir: parseOutDir(given ? ["--out", given] : []), project: parseProject(game ? ["--project", game] : []), counter: firstCounter() };

/** Prints an answer; a long one is cut at a line end and saved whole in the out folder. */
function say(text, code = 0) {
  if (text.length > MOST) {
    let whole = text; // one long line of JSON is opened up, so that it can be cut between lines
    try { whole = JSON.stringify(JSON.parse(text), null, 1); } catch { /* plain words */ }
    const file = writeInOut(ctx, `${name}-answer-${++ctx.counter}.txt`, Buffer.from(whole)).path;
    const end = whole.lastIndexOf("\n", MOST);
    text = `${whole.slice(0, end > 0 ? end : MOST)}\n... the rest is in ${file}`;
  }
  process.stdout.write(`${text}\n`);
  process.exitCode = code;
}

function argsOf(raw) {
  if (raw === undefined) return {};
  let text = raw;
  if (raw.startsWith("@")) {
    try { text = fs.readFileSync(raw.slice(1), "utf8"); } catch { throw new Error(`There is no file to read at ${raw.slice(1)}.`); }
  }
  let got;
  try { got = JSON.parse(text); } catch { throw new Error(`This is not JSON. Put it in a file and write: ${name} @args.json`); }
  if (!got || typeof got !== "object" || Array.isArray(got)) throw new Error('The input is one JSON object, like {"id": "barn"}.');
  return got;
}

function helpOf(tool) {
  const inputs = Object.entries(tool.inputSchema.properties).map(([key, rule]) => {
    const need = tool.inputSchema.required?.includes(key) ? "needed" : "may be left out";
    const values = rule.enum ? `one of ${rule.enum.join(", ")}` : rule.type;
    return `  ${key}: ${values}, ${need}${rule.description ? `. ${rule.description}` : ""}`;
  });
  const [about, example] = tool.description.split(" Example: ");
  return [`${tool.name}: ${about}`, "Inputs:", ...inputs, "Try:", `node ${HERE} ${tool.name} '${example}'`].join("\n");
}

async function run(tool) {
  const answer = await callTool(tool.name, argsOf(input), ctx);
  const lines = answer.content.filter((c) => c.type === "text").map((c) => c.text);
  for (const image of answer.content.filter((c) => c.type === "image")) {
    if (lines.join("").includes('"previewPngPath"')) continue; // that picture is a file already
    lines.push(`Picture: ${writeInOut(ctx, `${tool.name}-picture-${++ctx.counter}.png`, Buffer.from(image.data, "base64")).path}`);
  }
  say(lines.join("\n"), answer.isError ? 1 : 0);
}

const wanted = name === "help" ? input : name;
const tool = TOOLS.find((t) => t.name === wanted);
if (!name || (name === "help" && !input)) {
  say(["Comet Kit makes 3D things, sprites, pixel art, machine parts and sounds from recipes, and moving heroes from plain words. Begin with: get_guide, or make_hero",
    ...TOOLS.map((t) => `- ${t.name}: ${t.description.split(/(?<=\.)\s/)[0]}`),
    `Run: node ${HERE} TOOL '{json}' (or @args.json). Inputs and an example: node ${HERE} help TOOL`].join("\n"));
} else if (!tool) say(`There is no tool ${JSON.stringify(wanted)}; there are: ${TOOLS.map((t) => t.name).join(", ")}.`, 1);
else if (name === "help") say(helpOf(tool));
else if (given === "" || game === "") say(`${given === "" ? "--out" : "--project"} needs a folder after it.`, 1);
else if (more.length) say("Too many words: the JSON stands between single quotes, or in a file as @args.json.", 1);
else {
  try { await run(tool); } catch (err) { say(err.message, 1); }
}
