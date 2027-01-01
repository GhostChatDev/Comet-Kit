// The looks with a grain (felt, crayon, paint, paper) keep their colours in Godot: one paint for each colour, none left on the points (site/create/grain.js, things/grain.py).
// GODOT=path also opens the files in Godot.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { joined, MOST } from "../site/create/grain.js";
import { withPalette } from "../site/create/palette.js";
import { finished } from "../site/create/retint.js";
import { readMoving } from "../site/create/moving-file.js";

const root = path.join(import.meta.dirname, ".."), things = path.join(root, "site", "things");
const grained = fs.readdirSync(things).filter((f) => /-(felt|crayon|paint|paper)\.glb$/.test(f));
const raw = (f) => new Uint8Array(fs.readFileSync(path.join(things, f)));
const gam = (v) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

/** Every triangle with a grain: [its three places and spots on the grain as one text, its colour 0..255], in the order of that text. */
function triangles(glb) {
  const f = readMoving(glb), out = [];
  for (const m of f.json.meshes) for (const p of m.primitives) {
    const paint = f.json.materials[p.material].pbrMetallicRoughness ?? {};
    if (paint.baseColorTexture === undefined || f.json.images[f.json.textures[paint.baseColorTexture.index].source].name === "colours") continue;
    const at = f.read(p.indices), v = f.read(p.attributes.POSITION), uv = f.read(p.attributes.TEXCOORD_0), c = p.attributes.COLOR_0 === undefined ? null : f.read(p.attributes.COLOR_0), w = c ? c.length / (v.length / 3) : 0, base = paint.baseColorFactor ?? [1, 1, 1];
    for (let t = 0; t < at.length; t += 3) {
      const three = [at[t], at[t + 1], at[t + 2]], rgb = [0, 1, 2].map((k) => (c ? three.reduce((s, i) => s + gam(c[i * w + k]), 0) / 3 : gam(base[k])));
      out.push([three.map((i) => `${v[i * 3]},${v[i * 3 + 1]},${v[i * 3 + 2]},${uv[i * 2]},${uv[i * 2 + 1]}`).join(";"), rgb]);
    }
  }
  return out.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1][0] - b[1][0] || a[1][1] - b[1][1]));
}
/** Same triangles, and how far their colours are off: { most, mean } of 255. */
function off(was, is, f) {
  assert.ok(was.length > 0, f); assert.equal(is.length, was.length, f); let most = 0, sum = 0;
  was.forEach(([where, rgb], i) => { assert.equal(is[i][0], where, `${f}: a triangle changed`); const d = Math.max(...rgb.map((v, k) => Math.abs(v - is[i][1][k]))); most = Math.max(most, d); sum += d; });
  return { most, mean: sum / was.length };
}
function clean(glb, f) {
  const { json } = readMoving(glb);
  for (const m of json.meshes) { assert.ok(m.primitives.length <= MOST + 4, `${f}: ${m.primitives.length} paints`); for (const p of m.primitives) assert.equal(p.attributes.COLOR_0, undefined, `${f}: colours left on the points`); }
}

test("every thing with a grain has its colours as paints, and not one triangle or spot of the grain changes", async () => {
  assert.ok(grained.length >= 40, String(grained.length));
  for (const f of grained) {
    const glb = raw(f), saved = await withPalette(glb), { most, mean } = off(triangles(glb), triangles(saved), f); clean(saved, f);
    if (f.includes("-paint")) assert.ok(mean < 4 && most < 30, `${f}: off by ${mean.toFixed(1)}, most ${most.toFixed(1)}`); else assert.ok(most < 1.5, `${f}: off by ${most.toFixed(2)}`);
  }
});

test("the closest colours are joined, and a big one pulls more than a small one", () => {
  const { left, own } = joined([[0, 0, 0, 30], [10, 0, 0, 10], [200, 0, 0, 1]], 2);
  assert.deepEqual(left, [[2.5, 0, 0, 40], [200, 0, 0, 1]]); assert.deepEqual(own, [0, 0, 1]);
});

test("the terminal writes the same", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "comet-grain-"));
  try {
    for (const f of ["chair-felt.glb", "cottage-paint.glb"]) {
      const copy = path.join(dir, f); fs.copyFileSync(path.join(things, f), copy);
      execFileSync("python3", ["-c", "import sys; sys.path.insert(0, 'things'); import palette; palette.into_picture(sys.argv[1])", copy], { cwd: root });
      const glb = new Uint8Array(fs.readFileSync(copy)); clean(glb, f);
      assert.ok(off(triangles(await withPalette(raw(f))), triangles(glb), f).most < 0.01, f);
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

const LOOK = `extends SceneTree
func _init():
	for f in DirAccess.get_files_at("res://"):
		if not f.ends_with(".glb"): continue
		var d := GLTFDocument.new(); var s := GLTFState.new(); var bad := d.append_from_file("res://" + f, s) != OK; var tints := 0
		var world := d.generate_scene(s)
		for n in world.find_children("*", "ImporterMeshInstance3D", true, false) + world.find_children("*", "MeshInstance3D", true, false):
			for i in n.mesh.get_surface_count():
				var paint = n.mesh.get_surface_material(i) if n.mesh is ImporterMesh else n.mesh.surface_get_material(i)
				var lists = n.mesh.get_surface_arrays(i) if n.mesh is ImporterMesh else n.mesh.surface_get_arrays(i)
				if lists[Mesh.ARRAY_COLOR] != null: bad = true
				if paint.albedo_texture and paint.albedo_color != Color.WHITE: tints += 1
		print("PALE " if bad or tints < 2 else "GOOD ", f)
		world.free()
	quit()
`;
test("Godot itself has the colours", { skip: !process.env.GODOT && "set GODOT to the Godot program" }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "comet-godot-"));
  try {
    fs.writeFileSync(path.join(dir, "project.godot"), "config_version=5\n"); fs.writeFileSync(path.join(dir, "look.gd"), LOOK);
    for (const f of grained) fs.writeFileSync(path.join(dir, f), await withPalette(finished(raw(f))));
    const said = execFileSync(process.env.GODOT, ["--headless", "--path", dir, "--script", "res://look.gd"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 120000 });
    assert.deepEqual(said.match(/PALE .*/g) ?? [], []); assert.equal((said.match(/GOOD /g) ?? []).length, grained.length);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
