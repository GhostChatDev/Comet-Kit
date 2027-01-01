extends SceneTree
## A sheet from site/painted.html walks in Godot (tests/painted_page.test.mjs makes the sheet and calls this):
##   godot --headless --path . --script res://tests/test_painted_sheet.gd -- sheet.png sheet.json

var bad: PackedStringArray = []


func _initialize() -> void:
	_run.call_deferred()


## Where the soles are in a picture: the columns of its lowest painted row, and that row counted from the ground.
func soles(hero: AnimatedSprite2D, image: Image, clip: String, i: int) -> Dictionary:
	var part: Rect2 = (hero.sprite_frames.get_frame_texture(clip, i) as AtlasTexture).region
	var cell := image.get_region(Rect2i(part))
	for y in range(cell.get_height() - 1, -1, -1):
		var columns := {}
		for x in cell.get_width():
			if cell.get_pixel(x, y).a > 0.5:
				columns[x + roundi(hero.offset.x)] = true
		if not columns.is_empty():
			return {"row": y + 1 + roundi(hero.offset.y), "columns": columns}
	return {"row": 99, "columns": {}}


func _run() -> void:
	var files := OS.get_cmdline_user_args()
	var hero: AnimatedSprite2D = preload("res://sheet_sprite.gd").new()
	root.add_child(hero)
	if files.size() < 2 or not hero.load_sheet(files[0], files[1]):
		bad.append("does not load: %s" % hero.load_error)
	else:
		var image := Image.load_from_file(files[0])
		for row: Dictionary in hero.rows:
			var clip: String = "right %s" % row["clip"]
			if not hero.play_row("right", row["clip"]) or not hero.is_playing() or hero.sprite_frames.get_frame_count(clip) != int(row["frames"]):
				bad.append("%s does not play" % clip)
			for i in int(row["frames"]):
				var feet := soles(hero, image, clip, i)
				if row["clip"] != "run" and feet["row"] != 0:
					bad.append("%s %d: soles at %d" % [clip, i, feet["row"]])
			if row["clip"] == "walk":
				walk(hero, image, clip, float(row["stride"]) / float(row["frames"]))
		# and time goes on: the pictures change by themselves
		hero.play_row("right", "walk")
		var seen := {}
		for n in 90:
			await process_frame
			seen[hero.frame] = true
		if seen.size() < 2:
			bad.append("the walk stands still")
	hero.free()
	print("PAINTED SHEET: %s" % ["PASS" if bad.is_empty() else "FAIL " + ", ".join(bad)])
	quit(0 if bad.is_empty() else 1)


## Moved on by its stride, a foot that is down stays where it is from one picture to the next.
func walk(hero: AnimatedSprite2D, image: Image, clip: String, step: float) -> void:
	var count := hero.sprite_frames.get_frame_count(clip)
	for i in count:
		var now: Dictionary = soles(hero, image, clip, i)["columns"]
		var then: Dictionary = soles(hero, image, clip, (i + 1) % count)["columns"]
		var held := 0
		for x: int in then:
			if now.has(x + roundi(step)):
				held += 1
		if held == 0:
			bad.append("%s %d: no foot stays down" % [clip, i])
