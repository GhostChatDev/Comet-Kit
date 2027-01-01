// A sprite character as a small Godot 4 game: arrows walk, Shift runs, Space strikes.
import { zipBytes } from "./zip.js";

const GAME = (name, more) => `extends Node2D
## Arrows or WASD walk, Shift runs, Space strikes${more ? ", J jumps, E does the job, C cheers" : ""}.

const VIEWS := ["right", "down_right", "down", "down_left", "left", "up_left", "up", "up_right"]
var view := "down"
var busy := false
var sheets := {}
var shown: AnimatedSprite2D


func _ready() -> void:
	for file: String in ${more ? '["base", "more"]' : '["base"]'}:
		var one: AnimatedSprite2D = preload("res://sheet_sprite.gd").new()
		add_child(one)
		if not one.load_sheet("res://${name}_%s.png" % file, "res://${name}_%s.json" % file):
			push_error(one.load_error)
			return
		one.visible = false
		one.scale = Vector2(2, 2)
		one.animation_finished.connect(func() -> void: busy = false)
		for row: Dictionary in one.rows:
			sheets[row["clip"]] = one
			one.sprite_frames.set_animation_loop("%s %s" % [row["view"], row["clip"]], row["clip"] in ["idle", "walk", "run"])
	position = get_viewport_rect().size * Vector2(0.5, 0.75)
	show_move("idle")


func show_move(clip: String) -> void:
	if not sheets.has(clip):
		return
	for one: AnimatedSprite2D in get_children():
		one.visible = one == sheets[clip]
	shown = sheets[clip]
	shown.play_row(view, clip)


func _process(delta: float) -> void:
	if busy or shown == null:
		return
	for pair: Array in [[KEY_SPACE, "strike"], [KEY_J, "jump"], [KEY_E, "action"], [KEY_C, "cheer"]]:
		if Input.is_physical_key_pressed(pair[0]) and sheets.has(pair[1]):
			busy = true
			show_move(pair[1])
			return
	var way := Vector2(
		float(Input.is_physical_key_pressed(KEY_RIGHT) or Input.is_physical_key_pressed(KEY_D)) - float(Input.is_physical_key_pressed(KEY_LEFT) or Input.is_physical_key_pressed(KEY_A)),
		float(Input.is_physical_key_pressed(KEY_DOWN) or Input.is_physical_key_pressed(KEY_S)) - float(Input.is_physical_key_pressed(KEY_UP) or Input.is_physical_key_pressed(KEY_W)))
	if way == Vector2.ZERO:
		show_move("idle")
		return
	view = VIEWS[wrapi(roundi(way.angle() / (PI / 4.0)), 0, 8)]
	var fast := Input.is_physical_key_pressed(KEY_SHIFT) and sheets.has("run")
	show_move("run" if fast else "walk")
	var pace: float = shown.pace(view, "run" if fast else "walk") * shown.scale.x
	position = (position + way.normalized() * (pace if pace > 0.0 else 220.0) * delta).clamp(Vector2.ZERO, get_viewport_rect().size)
`;
const PROJECT = (title) => `config_version=5

[application]
config/name="${title}"
run/main_scene="res://main.tscn"
config/features=PackedStringArray("4.4")

[display]
window/size/viewport_width=1280
window/size/viewport_height=720

[rendering]
textures/canvas_textures/default_texture_filter=0
renderer/rendering_method="gl_compatibility"
environment/defaults/default_clear_color=Color(0.33, 0.45, 0.36, 1)
`;
const SCENE = `[gd_scene load_steps=2 format=3]

[ext_resource type="Script" path="res://main.gd" id="1"]

[node name="Main" type="Node2D"]
script = ExtResource("1")
`;

/** sheets: { base: { png, json }, more?: … } as bytes, player: the text of sheet_sprite.gd -> a ZIP. */
export function packOf(name, sheets, player) {
  const text = (t) => new TextEncoder().encode(t), title = name[0].toUpperCase() + name.slice(1);
  return zipBytes([
    { name: `${name}/project.godot`, bytes: text(PROJECT(title)) }, { name: `${name}/main.tscn`, bytes: text(SCENE) }, { name: `${name}/main.gd`, bytes: text(GAME(name, Boolean(sheets.more))) }, { name: `${name}/sheet_sprite.gd`, bytes: text(player) },
    { name: `${name}/READ-ME.txt`, bytes: text(`Open this folder in Godot 4 and press Play.\nArrows walk, Shift runs, Space strikes${sheets.more ? ", J jumps, E does the job, C cheers" : ""}.\n`) },
    ...Object.entries(sheets).flatMap(([part, { png, json }]) => [{ name: `${name}/${name}_${part}.png`, bytes: png }, { name: `${name}/${name}_${part}.json`, bytes: text(json) }]),
  ]);
}
