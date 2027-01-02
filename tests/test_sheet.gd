extends SceneTree
## Godot reads a sheet and its JSON:  godot --headless --path . --script res://tests/test_sheet.gd

const SPRITE := preload("res://sheet_sprite.gd")


func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	var folder := OS.get_user_data_dir() + "/sheet_test"
	DirAccess.make_dir_recursive_absolute(folder)
	var image := Image.create(16, 16, false, Image.FORMAT_RGBA8)
	image.fill(Color.RED)
	image.save_png(folder + "/a.png")
	var file := FileAccess.open(folder + "/a.json", FileAccess.WRITE)
	file.store_string(JSON.stringify({"cell": [8, 8], "pivot": [4, 7], "rows": [
		{"view": "down", "clip": "walk", "y": 0, "frames": 2, "fps": 6},
		{"view": "left", "clip": "walk", "y": 8, "frames": 2, "fps": 6, "ticks": [30, 10], "stride": 20}]}))
	file.close()
	var bad := 0
	var hero := SPRITE.new()
	root.add_child(hero)
	if not hero.load_sheet(folder + "/a.png", folder + "/a.json"):
		bad += 1
	if not hero.play_row("left", "walk") or hero.play_row("up", "walk"):
		bad += 1
	if hero.sprite_frames.get_frame_count("left walk") != 2 or hero.offset != Vector2(-4, -7):
		bad += 1
	if (hero.sprite_frames.get_frame_texture("left walk", 1) as AtlasTexture).region != Rect2(8, 8, 8, 8):
		bad += 1
	# A picture stands as many steps of 1/60 s as the sheet says; without that, all alike.
	for i in 2:
		if not is_equal_approx(hero.sprite_frames.get_frame_duration("left walk", i) / 6.0, [0.5, 1.0 / 6.0][i]) or hero.sprite_frames.get_frame_duration("down walk", i) != 1.0:
			bad += 1
	if not is_equal_approx(hero.pace("left", "walk"), 30.0) or hero.pace("down", "walk") != 0.0:
		bad += 1
	var lost := SPRITE.new()
	if SPRITE.row_name(null, null) != "default" or lost.load_sheet("res://nothing.png", "res://nothing.json"):
		bad += 1
	lost.free()
	hero.free()
	bad += _once_and_broken(folder)
	print("SHEET: %s" % ["PASS" if bad == 0 else "FAIL"])
	quit(0 if bad == 0 else 1)


## A row with "loop": false is played once, and a broken JSON is a sentence in load_error, not a script error.
func _once_and_broken(folder: String) -> int:
	var bad := 0
	var row := {"view": "down", "clip": "hit", "y": 0, "frames": 2, "fps": 6}
	var good := {"cell": [8, 8], "pivot": [4, 7], "rows": [row.merged({"loop": false}), row.merged({"clip": "walk"}, true)]}
	var one := SPRITE.new()
	root.add_child(one)
	if not _write(folder, good) or not one.load_sheet(folder + "/a.png", folder + "/b.json"):
		bad += 1
	elif one.sprite_frames.get_animation_loop("down hit") or not one.sprite_frames.get_animation_loop("down walk"):
		bad += 1
	var without := row.duplicate()
	without.erase("fps")
	for broken: Variant in [{"cell": [8, 8], "rows": [row]}, good.merged({"rows": []}, true), good.merged({"rows": null}, true), good.merged({"cell": null}, true),
			good.merged({"rows": [without]}, true), good.merged({"rows": [row, row]}, true), good.merged({"rows": [null]}, true), good.merged({"travel": null}, true),
			good.merged({"rows": [row.merged({"ticks": null})]}, true)]:
		if not _write(folder, broken) or one.load_sheet(folder + "/a.png", folder + "/b.json") or one.load_error == "":
			printerr("taken: ", broken)
			bad += 1
	one.free()
	return bad


func _write(folder: String, what: Variant) -> bool:
	var file := FileAccess.open(folder + "/b.json", FileAccess.WRITE)
	return file != null and file.store_string(JSON.stringify(what))
