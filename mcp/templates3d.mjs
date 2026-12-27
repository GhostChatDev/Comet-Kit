// Loads the 14 3D/sprite templates from templates/ folders plus the 32 sound/music templates.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { TEMPLATES } from "../audio/templates.mjs";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function threeDTemplates() {
  const base = path.join(ROOT_DIR, "templates");
  const out = [];
  for (const entry of fs.readdirSync(base, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const recipeFile = path.join(base, entry.name, "recipe.json");
    if (!fs.existsSync(recipeFile)) continue;
    const recipe = JSON.parse(fs.readFileSync(recipeFile, "utf8"));
    const promptFile = path.join(base, entry.name, "prompt.md");
    const prompt = fs.existsSync(promptFile)
      ? fs.readFileSync(promptFile, "utf8").trim()
      : `${recipe.name || entry.name} 3D model (${recipe.parts?.length || 0} parts, size ${(recipe.size || []).join("x")}).`;
    const pretty = entry.name.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    out.push({ id: entry.name, kindGroup: "3d", name: pretty, prompt, recipe });
  }
  return out.sort((a, b) => a.id.localeCompare(b.id));
}

/** The templates that were made from words (templates/wishes/): group "words". */
export function wishTemplates() {
  const base = path.join(ROOT_DIR, "templates");
  const file = path.join(base, "wishes", "index.json");
  if (!fs.existsSync(file)) return [];
  return JSON.parse(fs.readFileSync(file, "utf8")).templates.map((t) => ({
    id: t.name, kindGroup: "words", name: t.title, prompt: t.prompt,
    recipe: JSON.parse(fs.readFileSync(path.join(base, t.recipe), "utf8")),
  }));
}

export function allTemplates() {
  return [...threeDTemplates(), ...wishTemplates(), ...TEMPLATES];
}
