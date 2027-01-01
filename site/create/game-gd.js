// main.gd of a small game: somebody walks, animals hop about, people turn to you, the sky goes round and the song plays. Everything that stands there is a node of main.tscn.
import { FROM, LOOK_AT, RINGS } from "./game-world.js";
import { SCENE } from "./game-gd-scene.js";
import { WORLD } from "./game-rules.js";

const vec = (v) => `Vector3(${v.map((n) => n.toFixed(3)).join(", ")})`;
export const gameScript = ({ name, walk, run }) => `extends Node3D
## ${name}. Arrows, WASD, a stick or a held finger walk; Shift runs; Space jumps; X or a tap strikes.
## Every thing is a node under "Things": move it, turn it or take it away in the editor.

const WALK := ${walk.toFixed(2)}  # metres a second, from the model's own steps
const RUN := ${run.toFixed(2)}
const FROM := ${vec(FROM)}  # where the camera stands, seen from the player
const EDGE := ${WORLD.toFixed(1)}  # the world ends here
const KEYS := {KEY_SPACE: "jump", KEY_X: "strike"}
const HOLD := 180  # ms a finger rests before the player walks to it; a shorter touch strikes
const ROUND := 0.35  # how much room the player needs

var player: Node3D
var moves: AnimationPlayer
var clip := ""
var held_since := -1
var finger := Vector2.ZERO
var animals: Array[Dictionary] = []
var eye := Vector3.ZERO  # where the camera looks when nobody is steered

@onready var camera: Camera3D = $Camera
@onready var sky: Node3D = $Sky


func _ready() -> void:
	player = get_node_or_null("Player")
	if player:
		var found := player.find_children("*", "AnimationPlayer", true, false)
		moves = found[0] if found.size() else null
		if moves:
			moves.animation_finished.connect(func(_name: StringName) -> void: _play("idle"))
	for one: Node3D in $Things.get_children():
		if one.get_meta("role", "") == "animal":
			animals.append({"node": one, "home": one.position, "to": one.position, "wait": randf_range(1.0, 4.0)})
		for other: AnimationPlayer in one.find_children("*", "AnimationPlayer", true, false):
			if other.has_animation("idle"):
				other.play("idle")
				other.seek(randf() * other.current_animation_length)
	_rings()
	_grass()
	for song: AudioStreamPlayer in $Music.get_children():
		_forever(song)
	_sound("start")
	_buttons()
	_play("idle")
	_look()


${SCENE}

func _sound(when: String) -> void:
	for one: AudioStreamPlayer in $Sounds.get_children():
		if one.get_meta("when", "") == when:
			one.play()


## How far \`at\` is inside the box of a thing, and the way out of it; nothing when it is free.
func _out_of(one: Node3D, at: Vector3, room: float) -> Vector3:
	var half: Vector2 = one.get_meta("half", Vector2(0.5, 0.5))
	var own := (at - one.position).rotated(Vector3.UP, -one.rotation.y)
	var x := half.x + room - absf(own.x)
	var z := half.y + room - absf(own.z)
	if x <= 0.0 or z <= 0.0:
		return Vector3.ZERO
	var way := Vector3(x * signf(own.x), 0.0, 0.0) if x < z else Vector3(0.0, 0.0, z * signf(own.z))
	return way.rotated(Vector3.UP, one.rotation.y)


func _free(at: Vector3, room: float, but: Node3D) -> bool:
	for one: Node3D in $Things.get_children():
		if one != but and _out_of(one, at, room) != Vector3.ZERO:
			return false
	return true


func _play(next: String) -> void:
	if moves and moves.has_animation(next):
		clip = next
		moves.play(next, 0.12)


func act(move: String) -> void:
	if moves and moves.has_animation(move) and clip in ["idle", "walk", "run"]:
		_play(move)
		_sound(move)


## Buttons for a phone; a key does the same.
func _buttons() -> void:
	for move: String in ["jump", "strike"]:
		if moves and moves.has_animation(move):
			var button := Button.new()
			button.text = move.capitalize()
			button.focus_mode = Control.FOCUS_NONE
			button.custom_minimum_size = Vector2(112, 56)
			button.pressed.connect(act.bind(move))
			$Screen/Buttons.add_child(button)


func _process(delta: float) -> void:
	if player and (clip in ["idle", "walk", "run", "jump"] or not moves):
		var way := _way()
		var next := "idle"
		if way != Vector3.ZERO:
			var fast := Input.is_key_pressed(KEY_SHIFT) and moves and moves.has_animation("run")
			next = "run" if fast else "walk"
			player.rotation.y = lerp_angle(player.rotation.y, atan2(way.x, way.z), minf(1.0, delta * 12.0))
			_step(way * (RUN if fast else WALK) * delta)
		if clip != "jump" and next != clip:
			_play(next)
	elif not player:
		eye = (eye + _way() * 4.0 * delta).limit_length(EDGE)
	_animals(delta)
	_look()


func _step(by: Vector3) -> void:
	player.position += by
	for one: Node3D in $Things.get_children():
		player.position += _out_of(one, player.position, ROUND)
	player.position = player.position.limit_length(EDGE)


## Where the player wants to go, along the floor.
func _way() -> Vector3:
	var stick := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
	stick += Vector2(int(Input.is_physical_key_pressed(KEY_D)) - int(Input.is_physical_key_pressed(KEY_A)),
			int(Input.is_physical_key_pressed(KEY_S)) - int(Input.is_physical_key_pressed(KEY_W)))
	var way := Vector3(stick.x, 0.0, stick.y)
	if held_since >= 0 and Time.get_ticks_msec() - held_since > HOLD:
		var point: Variant = Plane(Vector3.UP, 0.0).intersects_ray(camera.project_ray_origin(finger), camera.project_ray_normal(finger))
		var here := player.position if player else eye
		if point != null and (point - here).length() > 0.25:
			way = point - here
	return Vector3(way.x, 0.0, way.z).normalized()


## An animal stands, then hops a few steps to a free spot near its home. People turn to the player.
func _animals(delta: float) -> void:
	for one in animals:
		var node: Node3D = one["node"]
		one["wait"] -= delta
		var far: Vector3 = one["to"] - node.position
		far.y = 0.0
		if far.length() > 0.05:
			node.rotation.y = lerp_angle(node.rotation.y, atan2(far.x, far.z), minf(1.0, delta * 4.0))
			var next := node.position + far.normalized() * 0.8 * delta
			next.y = absf(sin(Time.get_ticks_msec() * 0.009)) * 0.07
			if player and (next - player.position).length() < 1.2:
				one["to"] = node.position
			else:
				node.position = next
		else:
			node.position.y = move_toward(node.position.y, 0.0, delta * 0.5)
			if one["wait"] < 0.0:
				one["wait"] = randf_range(3.0, 8.0)
				var to: Vector3 = one["home"] + Vector3(randf_range(-2.0, 2.0), 0.0, randf_range(-1.5, 1.5))
				if _clear_way(node, to):
					one["to"] = to
	for one: Node3D in $Things.get_children():
		if player and one.get_meta("role", "") == "person" and (player.position - one.position).length() < 4.0:
			var way := player.position - one.position
			one.rotation.y = lerp_angle(one.rotation.y, atan2(way.x, way.z), minf(1.0, delta * 3.0))


func _clear_way(node: Node3D, to: Vector3) -> bool:
	var half: Vector2 = node.get_meta("half", Vector2(0.5, 0.5))
	for i in range(1, 6):
		if not _free(node.position.lerp(to, i / 5.0), half.length(), node):
			return false
	return to.length() < EDGE


func _look() -> void:
	var at := player.position if player else eye
	camera.position = at + FROM
	camera.look_at(at + Vector3(0.0, ${LOOK_AT.toFixed(2)}, 0.0))
	sky.position = Vector3(at.x, 0.0, at.z)


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo and KEYS.has(event.keycode):
		act(KEYS[event.keycode])
	elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:  # a finger too
		if event.pressed:
			held_since = Time.get_ticks_msec()
			finger = event.position
		else:
			if held_since >= 0 and Time.get_ticks_msec() - held_since <= HOLD:
				act("strike")
			held_since = -1
	elif event is InputEventMouseMotion and held_since >= 0:
		finger = event.position
`;
