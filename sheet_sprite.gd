extends AnimatedSprite2D
## Plays a sprite sheet and its JSON, as pixel/sheet.mjs and pixel/from3d.mjs write them.
## Animations are named "view clip", "view", "clip" or "default".
##
##   var hero := preload("res://sheet_sprite.gd").new()
##   hero.load_sheet("res://hero.png", "res://hero.json")
##   hero.play_row("left", "walk")

var rows: Array = []
var load_error := ""
var travel: Array = []  # px to move after each picture, so walking feet do not slide


func _init() -> void:
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	centered = false


static func row_name(view: Variant, clip: Variant) -> String:
	var words := PackedStringArray()
	for word: Variant in [view, clip]:
		if word != null:
			words.append(str(word))
	return " ".join(words) if not words.is_empty() else "default"


static func _numbers(value: Variant, many: int) -> bool:
	return value is Array and value.size() >= many and value.all(func(one: Variant) -> bool: return one is float or one is int)


## What is wrong with the JSON of a sheet, in a few words; "" when it can be played.
static func _fault(meta: Dictionary) -> String:
	if not _numbers(meta["cell"], 2) or not _numbers(meta.get("pivot"), 2):
		return "\"cell\" and \"pivot\" are two numbers each"
	if not meta["rows"] is Array or meta["rows"].is_empty():
		return "\"rows\" is empty"
	var names := {}
	for row: Variant in meta["rows"]:
		if not row is Dictionary or not _numbers([row.get("y"), row.get("frames"), row.get("fps")], 3) or not row.get("ticks", []) is Array:
			return "each of \"rows\" needs the numbers \"y\", \"frames\" and \"fps\""
		var called := row_name(row.get("view"), row.get("clip"))
		if names.has(called):
			return "two rows are called \"%s\"" % called
		names[called] = true
	if not meta.get("travel", []) is Array:
		return "\"travel\" is a list"
	return ""


func load_sheet(png_path: String, json_path: String) -> bool:
	load_error = ""
	var meta: Variant = JSON.parse_string(FileAccess.get_file_as_string(json_path)) if FileAccess.file_exists(json_path) else null
	if typeof(meta) != TYPE_DICTIONARY or not meta.has("cell") or not meta.has("rows"):
		load_error = "no sheet JSON at %s" % json_path
		return false
	load_error = _fault(meta)
	if load_error != "":
		load_error = "%s: %s" % [json_path, load_error]
		return false
	var texture: Texture2D = null
	if ResourceLoader.exists(png_path) and FileAccess.file_exists(png_path + ".import"):
		texture = load(png_path)
	else:
		var image := Image.new()
		if image.load_png_from_buffer(FileAccess.get_file_as_bytes(png_path)) == OK:
			texture = ImageTexture.create_from_image(image)
	if texture == null:
		load_error = "no sheet picture at %s" % png_path
		return false
	var cell := Vector2(meta["cell"][0], meta["cell"][1])
	var frames := SpriteFrames.new()
	frames.remove_animation("default")
	rows = meta["rows"]
	travel = meta.get("travel", [])
	for row: Dictionary in rows:
		var animation := row_name(row.get("view"), row.get("clip"))
		frames.add_animation(animation)
		frames.set_animation_speed(animation, float(row["fps"]))
		frames.set_animation_loop(animation, row.get("loop", true) != false)  # a strike or a fall is played once
		var ticks: Array = row.get("ticks", [])  # how many steps of 1/60 s each picture stands; without it all stand alike
		for i in int(row["frames"]):
			var piece := AtlasTexture.new()
			piece.atlas = texture
			piece.region = Rect2(Vector2(i * cell.x, row["y"]), cell)
			frames.add_frame(animation, piece, float(ticks[i]) / 60.0 * float(row["fps"]) if i < ticks.size() else 1.0)
	sprite_frames = frames
	offset = -Vector2(meta["pivot"][0], meta["pivot"][1])   # the node sits where the thing stands
	animation = frames.get_animation_names()[0]
	return true


## What the sheet knows of a row, such as `stride` (px he goes in one round) or `hit` (the picture that strikes).
func fact(view: Variant, clip: Variant, what: String, otherwise: Variant = null) -> Variant:
	for row: Dictionary in rows:
		if row.get("view") == view and row.get("clip") == clip:
			return row.get(what, otherwise)
	return otherwise


## How fast he goes in px a second when his feet do not slide; 0 when the sheet does not say.
func pace(view: Variant, clip: Variant) -> float:
	var ticks: Array = fact(view, clip, "ticks", [])
	var all := 0.0
	for one: Variant in ticks:
		all += float(one)
	return float(fact(view, clip, "stride", 0.0)) * 60.0 / all if all > 0.0 else 0.0


func play_row(view: Variant = null, clip: Variant = null) -> bool:
	var wanted := row_name(view, clip)
	if sprite_frames == null or not sprite_frames.has_animation(wanted):
		return false
	play(wanted)
	return true
