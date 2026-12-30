extends Node2D
## Shows everything in pack.json: turning things, playing sprite sheets, part pictures and
## buttons for the sounds. Copy kit/ and items/ into your own game and use them the same way.

const STACK := preload("res://kit/sprite_stack.gd")
const SHEET := preload("res://kit/sheet_sprite.gd")
const CELL := Vector2(240, 210)
const COLUMNS := 4

var shown := 0
var failed := 0


func _ready() -> void:
	RenderingServer.set_default_clear_color(Color("#86ab5c"))
	var pack: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://pack.json"))
	for item: Dictionary in pack["items"]:
		var corner := Vector2(shown % COLUMNS, shown / COLUMNS) * CELL
		if add_item(item, "res://%s/" % item["folder"], corner):
			var label := Label.new()
			label.text = "%s (%s)" % [item["name"], item.get("note", item["kind"])]
			label.position = corner + Vector2(8, CELL.y - 28)
			label.size = Vector2(CELL.x - 16, 24)
			label.clip_text = true
			add_child(label)
		else:
			failed += 1
		shown += 1


func add_item(item: Dictionary, folder: String, corner: Vector2) -> bool:
	var foot := corner + Vector2(CELL.x / 2, CELL.y - 60)
	match item["kind"]:
		"thing":
			var stack := STACK.new()
			stack.strip_path = folder + item["strip"]
			stack.meta_path = folder + item["meta"]
			stack.handle_input = false
			stack.position = foot
			stack.pixel_scale = 2
			add_child(stack)
			if not stack.states.is_empty():
				stack.show_state(stack.states.keys()[-1])   # a crop shows itself ripe
			return stack.loaded
		"pixel", "hero":
			var sprite := SHEET.new()
			if not sprite.load_sheet(folder + item["strip"], folder + item["meta"]):
				return false
			sprite.position = foot
			sprite.scale = Vector2.ONE * (4.0 if item["kind"] == "pixel" else 1.5)
			add_child(sprite)
			sprite.play()
			return true
		"part":
			var image := Image.new()
			if image.load_png_from_buffer(FileAccess.get_file_as_bytes(folder + item["picture"])) != OK:
				return false
			var picture := Sprite2D.new()
			picture.texture = ImageTexture.create_from_image(image)
			picture.centered = false
			picture.scale = Vector2.ONE * ((CELL.y - 40) / image.get_height())
			picture.position = corner + Vector2((CELL.x - image.get_width() * picture.scale.x) / 2, 4)
			add_child(picture)
			return true
		"sound", "song":
			var stream := AudioStreamWAV.load_from_buffer(FileAccess.get_file_as_bytes(folder + item["sound"]))
			if stream == null:
				return false
			if item.get("loop", false):
				stream.loop_mode = AudioStreamWAV.LOOP_FORWARD
				stream.loop_end = int(stream.get_length() * stream.mix_rate)
			var player := AudioStreamPlayer.new()
			player.stream = stream
			add_child(player)
			var button := Button.new()
			button.text = "Play %s" % item["name"]
			button.position = corner + Vector2(40, 70)
			button.custom_minimum_size = Vector2(160, 48)
			button.pressed.connect(player.play)
			add_child(button)
			return true
	return false
