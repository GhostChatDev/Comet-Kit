// Pictures of a smooth recipe: front, three quarters, side and back in one row, or the face big.
//   node tools/smooth_picture.mjs recipe.json out.png [--face] [--triangles 20000]
import fs from "node:fs";
import { createRequire } from "node:module";
import { makeMeshes } from "../site/smooth/skin.js";
import { addPictures } from "../site/smooth/dress.js";
import { png } from "../site/smooth/png.js";
import { stage } from "./smooth_stage.mjs";

const [recipeFile, outFile, ...rest] = process.argv.slice(2);
if (!recipeFile || !outFile) {
  console.log("Use: node tools/smooth_picture.mjs recipe.json out.png [--face] [--triangles 20000]");
  process.exit(1);
}
const face = rest.includes("--face");
const limit = rest.includes("--triangles") ? Number(rest[rest.indexOf("--triangles") + 1]) : 20000;
const recipe = JSON.parse(fs.readFileSync(recipeFile, "utf8"));
const start = performance.now();
const made = makeMeshes(recipe, { triangles: limit });
console.log(`${made.triangles} triangles in ${((performance.now() - start) / 1000).toFixed(2)} s`);

const pack = (list) => Buffer.from(list.buffer, list.byteOffset, list.byteLength).toString("base64");
const pictured = addPictures(recipe, made);
console.log(`pictures after ${((performance.now() - start) / 1000).toFixed(2)} s in all`);
const url = async (rgb, size) => `data:image/png;base64,${Buffer.from(await png(rgb, size, size)).toString("base64")}`;
const shared = pictured.size ? { map: await url(pictured.colour, pictured.size), normalMap: await url(pictured.normal, pictured.size) } : {};
const meshes = [];
for (const m of pictured.meshes) {
  const textured = m.material.textured;
  meshes.push({
    name: m.name, look: m.look, positions: pack(m.positions), normals: pack(m.normals), indices: pack(m.indices),
    colours: textured ? undefined : m.colours && pack(m.colours), uv: m.uv && pack(m.uv), tangents: textured ? pack(m.tangents) : undefined,
    ...(textured ? shared : {}), ...(m.picture ? { map: await url(m.picture.rgb, m.picture.size) } : {}),
  });
}

const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.log(e.message));
  const vendor = fs.readFileSync(new URL("../site/vendor/three/three.bundle.min.js", import.meta.url));
  await page.route("http://smooth.local/**", (route) => (route.request().url().endsWith("three.js")
    ? route.fulfill({ contentType: "text/javascript", body: vendor })
    : route.fulfill({ contentType: "text/html", body: "<!doctype html><body style='margin:0'>" })));
  await page.goto("http://smooth.local/");
  const drawn = await page.evaluate(stage, { meshes, face });
  fs.writeFileSync(outFile, Buffer.from(drawn.split(",")[1], "base64"));
  console.log(outFile);
} finally {
  await browser.close();
}
