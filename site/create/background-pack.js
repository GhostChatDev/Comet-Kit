// The layers of a background as a Godot 4 project: one Parallax2D for each, and a camera that walks by itself or with the arrow keys.
import { zipBytes } from "../zip.js";

const MAIN = `extends Node2D
## The camera walks by itself; left and right steer it. Put your player between "near" and "grass".

@onready var camera: Camera2D = $Camera


func _process(delta: float) -> void:
	var way := Input.get_axis("ui_left", "ui_right")
	camera.position.x += (way * 600.0 if way != 0.0 else 120.0) * delta
`;
const scene = (layers, [w, h]) => `[gd_scene load_steps=${layers.length + 2} format=3]

[ext_resource type="Script" path="res://main.gd" id="main"]
${layers.map((l) => `[ext_resource type="Texture2D" path="res://${l.file}" id="${l.name}"]`).join("\n")}

[node name="Main" type="Node2D"]
script = ExtResource("main")
${layers.map((l) => `
[node name="${l.name}" type="Parallax2D" parent="."]
scroll_scale = Vector2(${l.scroll}, ${l.scroll})
repeat_size = Vector2(${w}, ${l.drift ? h : 0})
repeat_times = 3
${l.drift ? `autoscroll = Vector2(${l.drift[0]}, ${l.drift[1]})\n` : ""}
[node name="picture" type="Sprite2D" parent="${l.name}"]
texture = ExtResource("${l.name}")
centered = false
`).join("")}
[node name="Camera" type="Camera2D" parent="."]
position = Vector2(${w / 2}, ${h / 2})
`;
export function backgroundZip({ name, layers, size }) {
  const text = (t) => new TextEncoder().encode(t), put = (file, bytes) => ({ name: `${name}/${file}`, bytes });
  return zipBytes([put("project.godot", text(`config_version=5\n\n[application]\n\nconfig/name="${name}"\nrun/main_scene="res://main.tscn"\n\n[display]\n\nwindow/size/viewport_width=${size[0]}\nwindow/size/viewport_height=${size[1]}\nwindow/size/window_width_override=1280\nwindow/size/window_height_override=720\nwindow/stretch/mode="canvas_items"\n\n[rendering]\n\nrenderer/rendering_method="gl_compatibility"\n`)),
    put("main.tscn", text(scene(layers, size))), put("main.gd", text(MAIN)), ...layers.map((l) => put(l.file, l.bytes))]);
}
