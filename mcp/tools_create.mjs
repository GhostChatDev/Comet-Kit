// The steps of the create page for an AI app and the terminal: which tool for an idea, and a plan held against the finished thing by the same code.
import { computerSentence, TOOLS, toolOf } from "../site/tools-list.js";
import { sayLine } from "../site/create/facts.js";
import { joined, makeAndMeasure } from "../site/create/makers.js";
import { stepsFor } from "../site/create/agent.js";
import { folder } from "../site/create/kit.js";

const spec = (name, description, properties, required) => ({ name, description, inputSchema: { type: "object", properties, required, additionalProperties: false } });
export const createSpecs = [
  spec("list_tools", "Everything Comet Kit can make: what each tool is for, examples, files, where it runs. Start here with an idea, choose the tool yourself, and do not ask the person. With a tool named you get its steps: how to write the plan and the recipe. Example: {\"tool\":\"part\"}",
    { tool: { type: "string", enum: TOOLS.map((t) => t.id), description: "Leave it out for the whole list" } }, []),
  spec("check_plan", "Build a recipe and hold every line of your plan against the finished thing. Numbers come from its shape. Correct what is wrong, at most 3 tries, then tell the person what is right and what is not; never call a wrong line done. Example: {\"tool\":\"sound\",\"recipe\":{\"kind\":\"coin\",\"length\":0.7},\"plan\":[{\"says\":\"0.7 seconds\",\"fact\":\"length\",\"want\":0.7}]}",
    { tool: { type: "string", enum: joined, description: "Which tool the recipe is for" }, recipe: { type: "object", description: "The recipe" }, plan: { type: "array", items: { type: "object" }, description: "Lines { says, fact, want, give?, guessed? }; list_tools with the tool names its facts" } }, ["tool", "recipe"]),
  spec("make_game", "Build a small 3D game from one recipe that holds every thing in it, and save it as a Godot project (ZIP). Get the steps with list_tools {\"tool\":\"pack\"}. Example: {\"recipe\":{\"kind\":\"game\",\"name\":\"Meadow\",\"things\":[{\"name\":\"tree\",\"role\":\"thing\",\"tool\":\"house\",\"recipe\":{\"kind\":\"house\",\"of\":\"tree\",\"look\":\"low\"}}]}}",
    { recipe: { type: "object", description: "The recipe of the game" }, plan: { type: "array", items: { type: "object" }, description: "Lines { says, fact, want }, as in check_plan" } }, ["recipe"]),
];

/** { text } or { problem }; null when it is another tool. */
export async function runCreateTool(name, args, outDir = null, write = null) {
  if (name === "list_tools") {
    if (args.tool === undefined) return { text: JSON.stringify({ tools: TOOLS.map(({ id, name: title, for: use, examples, gives, runs, needs, mcp, checks }) => ({ id, name: title, for: use, examples, gives, runs, ...(needs ? { needs } : {}), use: mcp.length ? mcp : undefined, check_plan: joined.includes(id), right: checks.map((c) => c.says) })) }) };
    const tool = toolOf(args.tool);
    if (!tool) return { problem: `There is no tool "${args.tool}"; they are ${TOOLS.map((t) => t.id).join(", ")}.` };
    if (joined.includes(tool.id)) return { text: `${await stepsFor(tool.id)}\n\nHere you do not answer with the JSON: pass tool, plan and recipe to check_plan, mend what is wrong, then ${tool.mcp.length ? `make the files with ${tool.mcp.join(" or ")}` : tool.terminal ? `make the files with: ${tool.terminal}` : "give the person the recipe for the Code tab of site/create.html, which saves the files"}.` };
    return { text: `${tool.name}: ${tool.for}. ${tool.runs === "computer" ? computerSentence(tool, "what the person asked for") : `Use ${tool.mcp.join(" or ") || `its page, site/${tool.page}`}.`} check_plan does not know this one yet: say so, and look at it yourself.` };
  }
  if (name !== "check_plan" && name !== "make_game") return null;
  folder.out = outDir;
  const made = await makeAndMeasure(name === "make_game" ? "pack" : args.tool, args.recipe, args.plan);
  if (made.problem) return made;
  const wrong = made.lines.filter((l) => l.ok === false).length, open = made.lines.filter((l) => l.ok === null).length;
  const file = name === "make_game" && write ? write(made.files.Godot[0], await made.files.Godot[1]()) : null;
  return { text: JSON.stringify({ finished: !wrong, ...(file ? { zipPath: file.path, sizeBytes: file.size, openWith: "unzip, then open the folder as a project in Godot 4.4 or newer" } : {}), right: made.lines.length - wrong - open, wrong, notMeasured: open, lines: made.lines.map((l) => ({ line: sayLine(l), ok: l.ok })), size: made.size, triangles: made.triangles, notes: [...(made.warnings ?? []), ...made.planProblems] }) };
}
