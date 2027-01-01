// A model that stands still as a Godot 4 project: a floor, light and a camera you turn with a finger, the mouse or the arrow keys.
import { zipBytes } from "../zip.js";

const MAIN = ({ high, far, floor }) => `extends Node3D
## Your model in Godot. Drag or press the arrow keys to turn; the wheel goes nearer. Space plays its move, if it has one.
## For your own game copy model.glb and drag it into a scene.

const MIDDLE := Vector3(0.0, ${(high / 2).toFixed(3)}, 0.0)

var turn := Vector2(0.6, 0.35)
var far := ${far.toFixed(3)}
var moves: AnimationPlayer

@onready var camera: Camera3D = $Camera


func _ready() -> void:
	var found := $Model.find_children("*", "AnimationPlayer", true, false)
	moves = found[0] if found.size() else null
	$Floor.visible = ${floor}
	_colours_of_points()
	_look()


## Looks with a grain keep their colours on the points; Godot leaves those out unless it is told.
func _colours_of_points() -> void:
	for piece: MeshInstance3D in $Model.find_children("*", "MeshInstance3D", true, false):
		for i in piece.mesh.get_surface_count():
			var paint := piece.mesh.surface_get_material(i) as BaseMaterial3D
			if paint and piece.mesh.surface_get_arrays(i)[Mesh.ARRAY_COLOR] != null:
				paint.vertex_color_use_as_albedo = true


func _process(delta: float) -> void:
	var way := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
	if way != Vector2.ZERO:
		turn += way * delta * 1.5
		_look()


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and event.button_mask & MOUSE_BUTTON_MASK_LEFT:
		turn += Vector2(-event.relative.x, event.relative.y) * 0.008
	elif event is InputEventMouseButton and event.pressed and event.button_index in [MOUSE_BUTTON_WHEEL_UP, MOUSE_BUTTON_WHEEL_DOWN]:
		far *= 0.92 if event.button_index == MOUSE_BUTTON_WHEEL_UP else 1.08
	elif event.is_action_pressed("ui_accept") and moves:
		moves.play(moves.get_animation_list()[0])
	_look()


func _look() -> void:
	turn.y = clampf(turn.y, 0.05, 1.5)
	camera.position = MIDDLE + Vector3(sin(turn.x) * cos(turn.y), sin(turn.y), cos(turn.x) * cos(turn.y)) * far
	camera.look_at(MIDDLE)
`;
const SCENE = (wide) => `[gd_scene load_steps=6 format=3]

[ext_resource type="Script" path="res://main.gd" id="main"]
[ext_resource type="PackedScene" path="res://model.glb" id="model"]

[sub_resource type="Environment" id="air"]
background_mode = 1
background_color = Color(0.74, 0.83, 0.92, 1)
ambient_light_source = 2
ambient_light_color = Color(1, 1, 1, 1)
ambient_light_energy = 0.35

[sub_resource type="StandardMaterial3D" id="grass"]
albedo_color = Color(0.49, 0.62, 0.38, 1)

[sub_resource type="PlaneMesh" id="floor"]
size = Vector2(${wide}, ${wide})
material = SubResource("grass")

[node name="Main" type="Node3D"]
script = ExtResource("main")

[node name="Air" type="WorldEnvironment" parent="."]
environment = SubResource("air")

[node name="Sun" type="DirectionalLight3D" parent="."]
transform = Transform3D(0.819, -0.439, 0.369, 0, 0.643, 0.766, -0.574, -0.627, 0.527, 0, 5, 0)
light_energy = 0.35
shadow_enabled = true

[node name="Floor" type="MeshInstance3D" parent="."]
mesh = SubResource("floor")

[node name="Model" parent="." instance=ExtResource("model")]

[node name="Camera" type="Camera3D" parent="."]
fov = 40.0
far = 400.0
`;
/** size: { width, height, depth } in metres. floor: false when the model brings its own ground. */
export function modelZip({ name, glb, size, floor = true }) {
  const text = (t) => new TextEncoder().encode(t), put = (file, bytes) => ({ name: `${name}/${file}`, bytes }), wide = Math.hypot(size.width, size.height, size.depth);
  return zipBytes([put("project.godot", text(`config_version=5\n\n[application]\n\nconfig/name="${name}"\nrun/main_scene="res://main.tscn"\n\n[rendering]\n\nrenderer/rendering_method="gl_compatibility"\n`)),
    put("main.tscn", text(SCENE((wide * 3).toFixed(2)))), put("main.gd", text(MAIN({ high: size.height, far: wide * 1.5, floor }))), put("model.glb", glb)]);
}
