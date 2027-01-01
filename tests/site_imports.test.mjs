// Every import of the published site must lead to a file that is published too: the site
// has another folder layout than the repository.   node --test tests/site_imports.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const site = path.join(root, "dist", "site");

test("the pages for parts and pixel art, and what they import, resolve inside the site", () => {
  execFileSync("python3", [path.join(root, "tools", "make_site.py")], { stdio: "pipe" });
  const seen = new Set(), missing = [];
  const walk = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    const text = fs.readFileSync(file, "utf8");
    // Only the static imports: cad/ finds its engine by trying two layouts at run time.
    for (const [, target] of text.matchAll(/^\s*(?:import|export)\b[^"'\n]*?from\s+["'](\.[^"']+)["']/gm)) {
      const next = path.resolve(path.dirname(file), target);
      if (next.startsWith(site) && fs.existsSync(next)) walk(next);
      else missing.push(`${path.relative(site, file)} imports ${target}`);
    }
  };
  for (const entry of ["create.js", "parts.js", "pixel.js", "3d.js", "viewer.js", "farm.js", "gallery.js", "recipe-change.js", "studio.js", "workshop.js", "models.js", "audio/render.mjs", "audio/templates.mjs"]) walk(path.join(site, entry));
  assert.deepEqual(missing, []);
  assert.ok(seen.size > 25, `walked ${seen.size} files`);
});
