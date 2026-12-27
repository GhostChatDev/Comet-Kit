extends Node2D
## A small farm that turns, built from art/farm.json: the same layout as site/farm.js.
## Drag or press left and right to turn it. The slider sets the time of day.

const STACK := preload("res://sprite_stack.gd")
const LIT := preload("res://lit_stack.gd")
const PITCH := 0.62

@export var layout_path := "res://art/farm.json"
@export var pixel_scale := 2
@export var turn_speed := 0.25
@export var hour := 12.0

var turn := deg_to_rad(20.0)
var scene := {}
var stacks: Array[Node2D] = []
var ground := Node2D.new()
var world := Node2D.new()


func _ready() -> void:
	scene = JSON.parse_string(FileAccess.get_file_as_string(layout_path))
	ground.z_index = -2       # the shadows lie at -1, on the grass and under every thing
	ground.draw.connect(_draw_ground)
	world.y_sort_enabled = true
	add_child(ground)
	add_child(world)
	for thing: Dictionary in scene["things"]:
		var stack := STACK.new()
		stack.strip_path = "res://art/%s_strip.png" % thing["thing"]
		stack.meta_path = "res://art/%s_strip.json" % thing["thing"]
		stack.pixel_scale = pixel_scale
		stack.spin = false
		stack.handle_input = false
		stack.shadow_z = -1
		world.add_child(stack)
		if thing.has("state"):
			stack.show_state(thing["state"])
		elif not stack.clips.is_empty():
			stack.play(stack.clips.keys()[0])
		stacks.append(stack)
	var slider := get_node_or_null("ui/hour") as HSlider
	if slider != null:
		slider.value = hour
		slider.value_changed.connect(func(value: float) -> void: hour = value)
	place()


func placed(x: float, y: float) -> Vector2:
	## A point of the farm on the screen, from the middle of the farm.
	var spun := Vector2(x, y).rotated(turn)
	return Vector2(spun.x, spun.y * PITCH) * pixel_scale


func place() -> void:
	var tint: Color = LIT.day_tint(hour)
	for i in stacks.size():
		var thing: Dictionary = scene["things"][i]
		stacks[i].position = placed(thing["x"], thing["y"]).round()
		stacks[i].turn = turn + deg_to_rad(thing["turn"])
		stacks[i].tint = tint
		stacks[i].queue_redraw()
	RenderingServer.set_default_clear_color(Color8(143, 190, 205) * tint)
	ground.queue_redraw()


func _process(delta: float) -> void:
	turn += delta * (turn_speed + Input.get_axis("ui_left", "ui_right"))
	place()


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventScreenDrag:
		turn += (event as InputEventScreenDrag).relative.x * 0.008
	elif event is InputEventMouseMotion and event.button_mask & MOUSE_BUTTON_MASK_LEFT and event.device != InputEvent.DEVICE_ID_EMULATION:
		turn += (event as InputEventMouseMotion).relative.x * 0.008


func _draw_ground() -> void:
	var tint: Color = LIT.day_tint(hour)
	for piece: Dictionary in scene["ground"]:
		var b: Array = piece["box"]
		var points := PackedVector2Array()
		for corner: Vector2 in [Vector2(b[0], b[1]), Vector2(b[0] + b[2], b[1]), Vector2(b[0] + b[2], b[1] + b[3]), Vector2(b[0], b[1] + b[3])]:
			points.append(placed(corner.x, corner.y) + Vector2(0, -float(piece.get("z", 0)) * pixel_scale))
		ground.draw_colored_polygon(points, Color(piece["colour"]) * tint)
