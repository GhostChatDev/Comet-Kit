// main.gd of the 3D walk scene that Make saves: the model on a floor, a camera behind it.

/** `walk` and `run` in metres a second, as the model's own steps go, so the feet do not slide. */
export const sceneScript = ({ walk, run }) => `extends Node3D
## Your hero in 3D. Arrows, WASD, a stick or a held finger walk; Shift or R1 runs.
## Space jumps, X or a tap strikes, Z dashes, H is hurt, V wins.
## To use the hero in your own game, copy hero.glb; this script shows how to play its moves.

const WALK := ${walk.toFixed(2)}  # metres a second, from the model's own steps
const RUN := ${run.toFixed(2)}
const DASH := 6.0
const KEYS := {KEY_SPACE: "jump", KEY_X: "strike", KEY_Z: "dash", KEY_H: "hurt", KEY_V: "win"}
const BUTTONS := {JOY_BUTTON_A: "jump", JOY_BUTTON_X: "strike", JOY_BUTTON_B: "dash", JOY_BUTTON_Y: "win"}
const HOLD := 180  # ms a finger rests before the hero walks to it; a shorter touch strikes
const EDGE := 9.0  # the floor ends here
const FROM := Vector3(0.0, 2.6, 4.2)  # where the camera stands, seen from the hero

var hero: Node3D
var moves: AnimationPlayer
var camera: Camera3D
var clip := "idle"
var once := {}  # move -> true when it plays one time
var held_since := -1
var finger := Vector2.ZERO


func _ready() -> void:
\t_world()
\thero = load("res://hero.glb").instantiate()
\tadd_child(hero)
\tmoves = hero.find_children("*", "AnimationPlayer", true, false)[0]
\tfor name: String in moves.get_animation_list():
\t\tonce[name] = moves.get_animation(name).loop_mode == Animation.LOOP_NONE
\tmoves.animation_finished.connect(func(_name: StringName) -> void: _play("idle"))
\t_buttons()
\t_play("idle")
\t_look()


func _world() -> void:
\tvar sky := Environment.new()
\tsky.background_mode = Environment.BG_COLOR
\tsky.background_color = Color("#bcd3ea")
\tsky.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
\tsky.ambient_light_color = Color.WHITE
\tsky.ambient_light_energy = 0.35
\tvar holder := WorldEnvironment.new()
\tholder.environment = sky
\tadd_child(holder)
\tvar sun := DirectionalLight3D.new()
\tsun.rotation_degrees = Vector3(-50.0, 35.0, 0.0)
\tsun.shadow_enabled = true
\tsun.light_energy = 0.7
\tadd_child(sun)
\t# A floor of squares, so you can see the hero move.
\tfor x in range(-10, 10):
\t\tfor z in range(-10, 10):
\t\t\tvar tile := MeshInstance3D.new()
\t\t\tvar plane := PlaneMesh.new()
\t\t\tplane.size = Vector2.ONE
\t\t\tvar paint := StandardMaterial3D.new()
\t\t\tpaint.albedo_color = Color("#628a4c") if (x + z) % 2 == 0 else Color("#577d43")
\t\t\tplane.material = paint
\t\t\ttile.mesh = plane
\t\t\ttile.position = Vector3(x + 0.5, 0.0, z + 0.5)
\t\t\tadd_child(tile)
\tcamera = Camera3D.new()
\tcamera.fov = 50.0
\tadd_child(camera)
\tvar help := Label.new()
\thelp.text = "Arrows or WASD: walk   Shift: run   Space: jump   X: strike   Z: dash   H: hurt   V: win"
\thelp.position = Vector2(16, 16)
\tadd_child(help)


func _play(next: String) -> void:
\tclip = next
\tmoves.play(next, 0.12)  # a short blend, so one move flows into the next


func act(move: String) -> void:
\tif moves.has_animation(move) and not once.get(clip, false):
\t\t_play(move)


## Arrows, a stick or WASD.
func _keys() -> Vector2:
\tvar way := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
\tvar wasd := Vector2(int(Input.is_physical_key_pressed(KEY_D)) - int(Input.is_physical_key_pressed(KEY_A)),
\t\t\tint(Input.is_physical_key_pressed(KEY_S)) - int(Input.is_physical_key_pressed(KEY_W)))
\treturn (way + wasd).limit_length(1.0)


func _running() -> bool:
\tvar pads := Input.get_connected_joypads()
\tif pads.is_empty():
\t\tpads = [0]
\treturn moves.has_animation("run") and (Input.is_key_pressed(KEY_SHIFT) or pads.any(func(pad: int) -> bool: return Input.is_joy_button_pressed(pad, JOY_BUTTON_RIGHT_SHOULDER)))


## Buttons for a phone; a key or a gamepad does the same.
func _buttons() -> void:
\tvar row := HBoxContainer.new()
\trow.position = Vector2(16, get_viewport().get_visible_rect().size.y - 64)
\tadd_child(row)
\tfor move: String in ["jump", "strike", "dash", "hurt", "win"]:
\t\tif not moves.has_animation(move):  # a person may have fewer moves
\t\t\tcontinue
\t\tvar button := Button.new()
\t\tbutton.text = move.capitalize()
\t\tbutton.focus_mode = Control.FOCUS_NONE  # Space stays "jump"
\t\tbutton.custom_minimum_size = Vector2(96, 48)
\t\tbutton.pressed.connect(act.bind(move))
\t\trow.add_child(button)


func _process(delta: float) -> void:
\tif clip == "dash":
\t\tvar at := moves.current_animation_position / moves.current_animation_length
\t\tif at > 0.25 and at < 0.7:
\t\t\t_step(hero.basis.z, DASH * delta)
\telif clip == "jump":
\t\tvar way := _way()
\t\tif way != Vector3.ZERO:  # steer while in the air
\t\t\thero.rotation.y = atan2(way.x, way.z)
\t\t\t_step(way, WALK * delta)
\telif not once.get(clip, false):
\t\tvar way := _way()
\t\tvar next := "idle"
\t\tif way != Vector3.ZERO:
\t\t\tnext = "run" if _running() else "walk"
\t\t\thero.rotation.y = atan2(way.x, way.z)  # the model looks to +z
\t\t\t_step(way, (RUN if next == "run" else WALK) * delta)
\t\tif next != clip:
\t\t\t_play(next)
\t_look()


## Where the player wants to go, along the floor.
func _way() -> Vector3:
\tvar stick := _keys()
\tvar way := Vector3(stick.x, 0.0, stick.y)
\tif held_since >= 0 and Time.get_ticks_msec() - held_since > HOLD:
\t\tvar floor_point: Variant = Plane(Vector3.UP, 0.0).intersects_ray(camera.project_ray_origin(finger), camera.project_ray_normal(finger))
\t\tif floor_point != null:
\t\t\tvar to: Vector3 = floor_point - hero.position
\t\t\tway = to if to.length() > 0.2 else Vector3.ZERO
\treturn way.normalized()


func _step(way: Vector3, far: float) -> void:
\tvar at := hero.position + way * far
\thero.position = Vector3(clampf(at.x, -EDGE, EDGE), 0.0, clampf(at.z, -EDGE, EDGE))


func _look() -> void:
\tcamera.position = hero.position + FROM
\tcamera.look_at(hero.position + Vector3(0.0, 0.8, 0.0))


func _unhandled_input(event: InputEvent) -> void:
\tif event is InputEventKey and event.pressed and not event.echo and KEYS.has(event.keycode):
\t\tact(KEYS[event.keycode])
\telif event is InputEventJoypadButton and event.pressed and BUTTONS.has(event.button_index):
\t\tact(BUTTONS[event.button_index])
\telif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:  # a finger too
\t\tif event.pressed:
\t\t\theld_since = Time.get_ticks_msec()
\t\t\tfinger = event.position
\t\telse:
\t\t\tif held_since >= 0 and Time.get_ticks_msec() - held_since <= HOLD:
\t\t\t\tact("strike")
\t\t\theld_since = -1
\telif event is InputEventMouseMotion and held_since >= 0:
\t\tfinger = event.position
`;
