extends RefCounted
## The lit way to draw a stack, for a strip whose JSON names a light strip.
##
## All slices of a stack are one mesh and a shader turns it, so a turning stack costs one
## draw and no work per slice. sprite_stack.gd makes one of these when it loads such a strip.

const SHADER := preload("lit_stack.gdshader")
const LAYERS := 2        # how often each slice is drawn: more is smoother
const HOURS := [         # hour, then the tint: the same table as site/lit.js
	[0.0, Color(0.4, 0.46, 0.78)], [5.0, Color(0.46, 0.5, 0.8)], [7.0, Color(1, 0.86, 0.76)], [9.0, Color(1, 1, 1)],
	[17.0, Color(1, 1, 1)], [19.0, Color(1, 0.78, 0.62)], [21.0, Color(0.46, 0.5, 0.8)], [24.0, Color(0.4, 0.46, 0.78)],
]

static var _meshes := {}  # stacks of one size share their mesh

var body := ShaderMaterial.new()
var ground := ShaderMaterial.new()
var shadow: Node2D = null
var _owner: Node2D
var _size: Vector3i
var _spots: Array         # for each frame, where light falls on the ground at night
var _frame := 0


static func day_tint(hour: float) -> Color:
	## White by day, warm at the edges of the day, blue at night. Hours from 0 to 24.
	var h := fposmod(hour, 24.0)
	for i in range(1, HOURS.size()):
		if HOURS[i][0] > h:
			var part: float = (h - HOURS[i - 1][0]) / (HOURS[i][0] - HOURS[i - 1][0])
			return (HOURS[i - 1][1] as Color).lerp(HOURS[i][1], part)
	return HOURS[0][1]


func _init(node: Node2D, sides: Texture2D, size: Vector3i, squash: float, spacing: float, spots: Array = []) -> void:
	_owner = node
	_size = size
	_spots = spots.map(_sound_spots)
	for mat: ShaderMaterial in [body, ground]:
		mat.shader = SHADER
		mat.set_shader_parameter("sides", sides)
		mat.set_shader_parameter("pitch", Vector2(squash, spacing))
	ground.set_shader_parameter("ground_shadow", true)
	node.material = body
	shadow = Node2D.new()
	shadow.name = "Shadow"
	shadow.show_behind_parent = true
	shadow.material = ground
	shadow.draw.connect(_draw_shadow)
	node.add_child(shadow, false, Node.INTERNAL_MODE_FRONT)


func release() -> void:
	## Take the light away again, so that the node can load an old strip.
	if _owner.material == body:
		_owner.material = null
	shadow.queue_free()


func update(turn: float, grow: float, frame: int, tint: Color) -> void:
	for mat: ShaderMaterial in [body, ground]:
		mat.set_shader_parameter("turn", turn)
		mat.set_shader_parameter("grow", grow)
		mat.set_shader_parameter("cut", Vector4(_size.x, _size.y, _size.z, frame))
		mat.set_shader_parameter("tint", Vector3(tint.r, tint.g, tint.b))
	_frame = frame


func draw_body(strip: Texture2D, grow: float, outline: bool) -> void:
	_owner.draw_mesh(_mesh("body" if outline else "bare"), strip)
	_fence(_owner, grow)


func _draw_shadow() -> void:
	shadow.draw_mesh(_mesh("shadow"), null)
	if _frame < _spots.size() and not (_spots[_frame] as Array).is_empty():
		shadow.draw_mesh(_patches(_spots[_frame]), null)
	_fence(shadow, ground.get_shader_parameter("grow"))


func _fence(item: CanvasItem, grow: float) -> void:
	## The shader moves the corners, so tell Godot how far the picture can really reach.
	var wide := (Vector2(_size.x, _size.y).length() * 0.5 + _size.z * 0.2 + 40.0) * grow
	var tall := _size.z * maxf((body.get_shader_parameter("pitch") as Vector2).y, 0.0) * grow
	RenderingServer.canvas_item_set_custom_rect(item.get_canvas_item(), true, Rect2(-wide, -wide - tall, wide * 2.0, wide * 2.0 + tall))


func _mesh(kind: String) -> ArrayMesh:
	var key := "%s %s" % [kind, _size]
	if not _meshes.has(key):
		_meshes[key] = _build(kind)
	return _meshes[key]


func _build(kind: String) -> ArrayMesh:
	var corners := PackedVector2Array()
	var marks := PackedVector2Array()
	var plain := PackedColorArray()       # clear: not a patch of light
	var order := PackedInt32Array()
	var half := Vector2(_size.x, _size.y) * 0.5
	var add := func(slice: float, way: int) -> void:
		var first := corners.size()
		for corner: Vector2 in [Vector2(-1, -1), Vector2(1, -1), Vector2(1, 1), Vector2(-1, 1)]:
			corners.append(corner * half)
			marks.append(Vector2(slice, way))
			plain.append(Color(0, 0, 0, 0))
		for i: int in [0, 1, 2, 0, 2, 3]:
			order.append(first + i)
	if kind == "shadow":
		add.call(0.0, 0)
	else:
		for way: int in ([1, 2, 3, 4, 0] if kind == "body" else [0]):   # the outline lies under the body
			for k in _size.z * LAYERS:
				add.call(float(k) / LAYERS, way)
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = corners
	arrays[Mesh.ARRAY_TEX_UV] = marks
	arrays[Mesh.ARRAY_COLOR] = plain
	arrays[Mesh.ARRAY_INDEX] = order
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	return mesh


static func _sound_spots(spots: Variant) -> Array:
	## The patches of one frame that can be drawn: a broken one is left out, once, not an error for every picture.
	if not spots is Array:
		return []
	return spots.filter(func(spot: Variant) -> bool:
		if not spot is Dictionary or not spot.get("colour") is Array or spot["colour"].size() < 3:
			return false
		return ([spot.get("x"), spot.get("y"), spot.get("r")] + spot["colour"]).all(func(v: Variant) -> bool: return v is float or v is int))


func _patches(spots: Array) -> ArrayMesh:
	## One quad for each patch of light. A patch is told from the shadow by its colour.
	var key := str(spots)
	if _meshes.has(key):
		return _meshes[key]
	var tool := SurfaceTool.new()
	tool.begin(Mesh.PRIMITIVE_TRIANGLES)
	for spot: Dictionary in spots:
		var rgb: Array = spot["colour"]
		for i: int in [0, 1, 2, 0, 2, 3]:
			var corner: Vector2 = [Vector2(-1, -1), Vector2(1, -1), Vector2(1, 1), Vector2(-1, 1)][i]
			tool.set_color(Color8(int(rgb[0]), int(rgb[1]), int(rgb[2])))
			tool.set_uv(corner)
			tool.add_vertex(Vector3(spot["x"] + corner.x * spot["r"], spot["y"] + corner.y * spot["r"], 0))
	_meshes[key] = tool.commit()
	return _meshes[key]
