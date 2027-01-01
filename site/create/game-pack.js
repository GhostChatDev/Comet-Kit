// A small game as a Godot 4 project: main.tscn with a node for every thing, main.gd, and the files the makers made.
import { zipBytes } from "../zip.js";
import { gameScript } from "./game-gd.js";
import { lightOf, ringOf, RINGS } from "./game-world.js";

const bytes = (text) => new TextEncoder().encode(text), n = (v) => String(Number(v.toFixed(4)) + 0), words = (v) => JSON.stringify(String(v));
const colour = (hex) => `Color(${[1, 3, 5].map((i) => n(parseInt(hex.slice(i, i + 2), 16) / 255)).join(", ")}, 1)`;
/** A table as a scene file writes it: turned about the upright, scaled, and moved. */
function table({ turn = 0, scale = 1, at = [0, 0, 0] }) { const a = (turn * Math.PI) / 180, c = Math.cos(a) * scale, s = Math.sin(a) * scale; return `Transform3D(${[c, 0, s, 0, scale, 0, -s, 0, c, ...at].map(n).join(", ")})`; }
/** The sun stands `up` degrees high, `round` degrees round, and shines down. */
function sunlight(up, round) { const a = (-up * Math.PI) / 180, b = (round * Math.PI) / 180, [c, s, d, e] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)]; return `Transform3D(${[d, e * s, e * c, 0, c, -s, -e, d * s, d * c, 0, 12, 0].map(n).join(", ")})`; }

/** world: { name, ground, mood, top, placed: [{ name, file, role, at, turn, scale, half, middle }], rings: [{ file, size }], music, sounds: [{ file, when }], walk, run }. files: Map of name -> bytes. Gives every file of the project. */
export function gameFiles(world, files) {
  const ids = new Map(), nodes = [], id = (file, type) => { if (!ids.has(file)) ids.set(file, { id: `f${ids.size + 1}`, type }); return `ExtResource("${ids.get(file).id}")`; };
  const [sun, strong, up, round, around, soft] = lightOf(world.mood, world.ground), taken = new Set(), called = (name) => { const plain = name.replace(/[^a-z0-9]+/gi, " ").trim().split(" ").map((w) => w[0]?.toUpperCase() + w.slice(1)).join("") || "Thing"; let own = plain; for (let i = 2; taken.has(own); i += 1) own = `${plain}${i}`; taken.add(own); return own; };
  const model = (one, parent) => `[node name="Model" parent="${parent}" instance=${id(one.file, "PackedScene")}]\ntransform = ${table({ scale: one.scale, at: one.middle.map((v) => -v * one.scale) })}\n`;
  nodes.push(`[node name="Sky" type="Node3D" parent="."]\n`);
  world.rings.forEach((ring, i) => { const r = ringOf(i, ring.size); nodes.push(`[node name="${RINGS.names[i]}" type="MeshInstance3D" parent="Sky"]\nmetadata/picture = ${id(ring.file, "Texture2D")}\nmetadata/radius = ${n(r.radius)}\nmetadata/high = ${n(r.high)}\nmetadata/low = ${n(r.low)}\n`); });
  nodes.push(`[node name="Things" type="Node3D" parent="."]\n`);
  for (const one of world.placed) {
    const player = one.role === "player", name = player ? "Player" : called(one.name);
    nodes.push(`[node name="${name}" type="Node3D" parent="${player ? "." : "Things"}"]\ntransform = ${table({ turn: one.turn, at: [one.at[0], 0, one.at[1]] })}\nmetadata/role = ${words(one.role)}\nmetadata/half = Vector2(${one.half.map(n).join(", ")})\n`, model(one, player ? "Player" : `Things/${name}`));
  }
  const audio = (name, parent, file, more = "") => `[node name="${name}" type="AudioStreamPlayer" parent="${parent}"]\nstream = ${id(file, "AudioStream")}\n${more}`;
  nodes.push(`[node name="Music" type="Node" parent="."]\n`); if (world.music) nodes.push(audio("Song", "Music", world.music, "volume_db = -8.0\n"));
  nodes.push(`[node name="Sounds" type="Node" parent="."]\n`); for (const one of world.sounds) nodes.push(audio(called(one.name), "Sounds", one.file, `metadata/when = ${words(one.when)}\n`));
  const scene = `[gd_scene load_steps=${ids.size + 5} format=3]

[ext_resource type="Script" path="res://main.gd" id="main"]
${[...ids].map(([file, { id: own, type }]) => `[ext_resource type="${type}" path="res://${file}" id="${own}"]`).join("\n")}

[sub_resource type="StandardMaterial3D" id="grass"]
albedo_color = ${colour(world.ground)}
roughness = 1.0

[sub_resource type="PlaneMesh" id="floor"]
material = SubResource("grass")
size = Vector2(240, 240)

[sub_resource type="Environment" id="air"]
background_mode = 1
background_color = ${colour(world.top)}
ambient_light_source = 2
ambient_light_color = ${colour(around)}
ambient_light_energy = ${soft}

[node name="Main" type="Node3D"]
script = ExtResource("main")

[node name="Air" type="WorldEnvironment" parent="."]
environment = SubResource("air")

[node name="Sun" type="DirectionalLight3D" parent="."]
transform = ${sunlight(up, round)}
light_color = ${colour(sun)}
light_energy = ${strong}
shadow_enabled = true
shadow_bias = 0.06
shadow_normal_bias = 2.5
directional_shadow_max_distance = 45.0

[node name="Camera" type="Camera3D" parent="."]
fov = 50.0
far = 400.0

[node name="Ground" type="MeshInstance3D" parent="."]
mesh = SubResource("floor")

${nodes.join("\n")}
[node name="Screen" type="CanvasLayer" parent="."]

[node name="Buttons" type="HBoxContainer" parent="Screen"]
anchor_top = 1.0
anchor_bottom = 1.0
offset_left = 16.0
offset_top = -72.0
offset_right = 260.0
offset_bottom = -16.0
`;
  const project = `config_version=5\n\n[application]\n\nconfig/name=${words(world.name)}\nrun/main_scene="res://main.tscn"\n\n[display]\n\nwindow/size/viewport_width=1280\nwindow/size/viewport_height=720\nwindow/stretch/mode="canvas_items"\nwindow/stretch/aspect="expand"\n\n[rendering]\n\nrenderer/rendering_method="gl_compatibility"\nrenderer/rendering_method.mobile="gl_compatibility"\n`;
  return new Map([["project.godot", bytes(project)], ["main.tscn", bytes(scene)], ["main.gd", bytes(gameScript({ name: world.name.replace(/[\r\n]/g, " "), walk: world.walk, run: world.run }))], ...files]);
}
/** What the scene asks for and the project does not hold, and what it holds and nobody asks for. */
export function loose(files) {
  const text = (name) => new TextDecoder().decode(files.get(name)), asked = new Set([...`${text("main.tscn")}${text("project.godot")}`.matchAll(/res:\/\/([^"]+)"/g)].map((m) => m[1]));
  return { missing: [...asked].filter((f) => !files.has(f)), unused: [...files.keys()].filter((f) => f !== "project.godot" && !asked.has(f)) };
}
export const gameZip = (folder, files) => zipBytes([...files].map(([name, data]) => ({ name: `${folder}/${name}`, bytes: data })));
