// The ready templates: a short list of all of them, and one of them with its recipe.
import { allTemplates } from "./templates3d.mjs";

const GROUPS = ["3d", "words", "sound", "music"];

export const templateSpecs = [
  { name: "list_templates", description: "List the 14 3D, 50 made-from-words, 24 sound and 8 synthwave song templates, one short line each: id | name | group. get_template gives the recipe. Example: {\"group\":\"3d\"}", inputSchema: { type: "object", properties: { group: { type: "string", enum: GROUPS, description: "Optional filter" } }, additionalProperties: false } },
  { name: "get_template", description: "Get one ready template by id (3D, sound or song) with its recipe and full AI prompt. Example: {\"id\":\"barn\"}", inputSchema: { type: "object", properties: { id: { type: "string", description: "Template id from list_templates" } }, required: ["id"], additionalProperties: false } },
];

/** { text } or { problem }. */
export function runTemplateTool(name, args) {
  const all = allTemplates();
  if (name === "list_templates") {
    if (args.group !== undefined && !GROUPS.includes(args.group)) return { problem: `There is no group ${JSON.stringify(args.group)}; the groups are ${GROUPS.join(", ")}.` };
    const list = args.group ? all.filter((t) => t.kindGroup === args.group) : all;
    // Short lines: with their recipes the templates would fill an AI's memory.
    return { text: [`${list.length} templates (id, name, group). get_template gives the recipe of one.`, ...list.map((t) => `${t.id} | ${t.name} | ${t.kindGroup}`)].join("\n") };
  }
  const t = all.find((x) => x.id === args.id);
  if (!t) return { problem: `Unknown template "${String(args.id)}"; call list_templates to see the ${all.length} valid ids.` };
  return { text: JSON.stringify({ id: t.id, name: t.name, group: t.kindGroup, prompt: t.prompt, recipe: t.recipe }) };
}
