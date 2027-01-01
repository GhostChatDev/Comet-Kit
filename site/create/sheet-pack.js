// A direction sheet as a small Godot project: the thing turns by itself, the arrow keys turn it by hand.
import { kitText } from "./kit.js";
import { zipBytes } from "../zip.js";

const inRepo = /\/site\/create\//.test(new URL(import.meta.url).pathname);
/** Our player for sheets, sheet_sprite.gd; the published site keeps it under godot/. */
export const playerText = () => kitText(inRepo ? "sheet_sprite.gd" : "godot/sheet_sprite.gd");
const MAIN = (name) => `extends Node2D
## Turns by itself. Left and right turn it by hand, up changes the move.

const ROUND := ["down", "down_left", "left", "up_left", "up", "up_right", "right", "down_right"]
var thing: AnimatedSprite2D
var views: Array = []
var clips: Array = []
var at := 0
var clip := 0
var wait := 0.0


func _ready() -> void:
	thing = preload("res://sheet_sprite.gd").new()
	add_child(thing)
	if not thing.load_sheet("res://${name}.png", "res://${name}.json"):
		push_error(thing.load_error)
		return
	for row: Dictionary in thing.rows:
		var called: String = row["clip"] if row.get("clip") else ""
		if not clips.has(called):
			clips.append(called)
	for view: String in ROUND:
		if thing.rows.any(func(row: Dictionary) -> bool: return row["view"] == view):
			views.append(view)
	thing.scale = Vector2(2, 2)
	position = get_viewport_rect().size * Vector2(0.5, 0.7)
	turn(0)


func turn(by: int) -> void:
	at = wrapi(at + by, 0, views.size())
	var called: Variant = clips[clip] if clips[clip] != "" else null
	if not thing.play_row(views[at], called):
		push_error("no row for %s" % views[at])
	wait = 0.8


func _process(delta: float) -> void:
	wait -= delta
	if wait <= 0.0 and not views.is_empty():
		turn(1)


func _unhandled_key_input(event: InputEvent) -> void:
	if not event.is_pressed():
		return
	if event.is_action("ui_right"):
		turn(1)
	elif event.is_action("ui_left"):
		turn(-1)
	elif event.is_action("ui_up"):
		clip = wrapi(clip + 1, 0, clips.size())
		turn(0)
`;
export async function sheetZip({ png, json, name }) {
  const text = (t) => new TextEncoder().encode(t), put = (file, bytes) => ({ name: `${name}/${file}`, bytes });
  return zipBytes([put("project.godot", text(`config_version=5\n\n[application]\n\nconfig/name="${name}"\nrun/main_scene="res://main.tscn"\n\n[rendering]\n\ntextures/canvas_textures/default_texture_filter=0\nrenderer/rendering_method="gl_compatibility"\n`)),
    put("main.tscn", text('[gd_scene load_steps=2 format=3]\n\n[ext_resource type="Script" path="res://main.gd" id="1"]\n\n[node name="Main" type="Node2D"]\nscript = ExtResource("1")\n')), put("main.gd", text(MAIN(name))), put("sheet_sprite.gd", text(await playerText())), put(`${name}.png`, png), put(`${name}.json`, text(json))]);
}
