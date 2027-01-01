extends SceneTree
## Every person's sheets play in Godot: all rows, all pictures, feet on one spot.
##   godot --headless --path . --script res://tests/test_people_sheets.gd [-- res://folder]

const SPRITE := preload("res://sheet_sprite.gd")
const VIEWS := ["down", "down_left", "left", "up_left", "up", "up_right", "right", "down_right"]
const BASE := ["idle", "walk", "strike"]
const MORE := ["run", "jump", "hurt", "fall", "cheer", "action"]


func _initialize() -> void:
	var args := OS.get_cmdline_user_args()
	var folder: String = args[0] if args.size() else "res://pixel/people/sprites-new"
	var bad := 0
	var count := 0
	for file in DirAccess.get_files_at(folder):
		if not file.ends_with(".json") or file == "index.json": # the list of names is no sheet
			continue
		count += 1
		var path := folder + "/" + file.get_basename()
		var one := SPRITE.new()
		root.add_child(one)
		if not one.load_sheet(path + ".png", path + ".json"):
			printerr("%s: %s" % [file, one.load_error])
			bad += 1
			one.free()
			continue
		for view: String in VIEWS:
			for clip: String in (MORE if file.ends_with("_more.json") else BASE):
				if not one.play_row(view, clip):
					printerr("%s has no %s %s" % [file, view, clip])
					bad += 1
					continue
				for i in one.sprite_frames.get_frame_count(one.animation):
					var piece: AtlasTexture = one.sprite_frames.get_frame_texture(one.animation, i)
					if not Rect2(Vector2.ZERO, piece.atlas.get_size()).encloses(piece.region) or piece.get_image().is_invisible():
						printerr("%s %s %s: picture %d is empty" % [file, view, clip, i])
						bad += 1
		one.free()
	print("PEOPLE SHEETS: %s, %d sheets" % ["PASS" if bad == 0 and count > 0 else "FAIL", count])
	quit(0 if bad == 0 and count > 0 else 1)
