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


func load_sheet(png_path: String, json_path: String) -> bool:
	load_error = ""
	var meta: Variant = JSON.parse_string(FileAccess.get_file_as_string(json_path)) if FileAccess.file_exists(json_path) else null
	if typeof(meta) != TYPE_DICTIONARY or not meta.has("cell") or not meta.has("rows"):
		load_error = "no sheet JSON at %s" % json_path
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
		for i in int(row["frames"]):
			var piece := AtlasTexture.new()
			piece.atlas = texture
			piece.region = Rect2(Vector2(i * cell.x, row["y"]), cell)
			frames.add_frame(animation, piece)
	sprite_frames = frames
	offset = -Vector2(meta["pivot"][0], meta["pivot"][1])   # the node sits where the thing stands
	animation = frames.get_animation_names()[0]
	return true


func play_row(view: Variant = null, clip: Variant = null) -> bool:
	var wanted := row_name(view, clip)
	if sprite_frames == null or not sprite_frames.has_animation(wanted):
		return false
	play(wanted)
	return true
