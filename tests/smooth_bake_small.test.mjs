// Small whole triangles (round eyes and mouths) must not be laid flat from the side.
import test from "node:test";
import assert from "node:assert/strict";
import { makeMeshes } from "../site/smooth/skin.js";
import { addPictures } from "../site/smooth/dress.js";
import fs from "node:fs";

test("every triangle gets its fair piece of the picture", () => {
  const recipe = JSON.parse(fs.readFileSync(new URL("../site/smooth/samples/knight.json", import.meta.url), "utf8"));
  const shown = addPictures(recipe, makeMeshes(recipe));
  const m = shown.meshes.find((x) => x.name === "body"), p = m.positions, uv = m.uv;
  const shares = [];
  for (let f = 0; f < m.indices.length; f += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => m.indices[f + k]);
    const u = [0, 1, 2].map((i) => p[b * 3 + i] - p[a * 3 + i]), v = [0, 1, 2].map((i) => p[c * 3 + i] - p[a * 3 + i]);
    const area = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
    const flat = Math.abs((uv[b * 2] - uv[a * 2]) * (uv[c * 2 + 1] - uv[a * 2 + 1]) - (uv[c * 2] - uv[a * 2]) * (uv[b * 2 + 1] - uv[a * 2 + 1])) / 2;
    const longest = Math.max(Math.hypot(...u), Math.hypot(...v));
    if (area > longest * longest * 0.08 && area > 1e-6) shares.push(flat / area);
  }
  shares.sort((x, y) => x - y);
  const usual = shares[shares.length >> 1];
  assert.ok(shares[Math.floor(shares.length * 0.005)] > usual * 0.08, `${shares[Math.floor(shares.length * 0.005)] / usual}`);
});
