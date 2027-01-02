extends SceneTree
## Lit strips in Godot: they get light, old strips draw as before, a bad light strip only
## loses the light.  godot --headless --path . --script res://tests/test_lit.gd

const STACK := preload("res://sprite_stack.gd")
const LIT := preload("res://lit_stack.gd")
var failures := 0
var checks := 0


func ok(good: bool, text: String) -> void:
	checks += 1
	if not good:
		failures += 1
		printerr("FAIL: %s" % text)


func _initialize() -> void:
	_run.call_deferred()


func write_strip(folder: String, light_width: int) -> String:
	## A 2 x 2 x 3 block in two frames, written like recipe.py does.
	var strip := Image.create(6, 4, false, Image.FORMAT_RGBA8)
	strip.fill(Color("#aa2211"))
	strip.save_png(folder + "/block_strip.png")
	var sides := Image.create(light_width, 4, false, Image.FORMAT_RGBA8)
	sides.fill(Color8(128, 255, 128))
	sides.save_png(folder + "/block_strip_light.png")
	var file := FileAccess.open(folder + "/block_strip.json", FileAccess.WRITE)
	file.store_string(JSON.stringify({"count": 3, "slice_w": 2, "slice_h": 2, "frames": 2, "squash": 0.62,
		"spacing": 0.86, "light": "block_strip_light.png", "states": {"seed": 0, "ripe": 1}}))
	file.close()
	return folder + "/block_strip.png"


func stack_of(strip: String, lit: bool = true) -> Node2D:
	var stack := STACK.new()
	stack.strip_path = strip
	stack.meta_path = strip.get_basename() + ".json"
	stack.lit = lit
	stack.spin = false
	root.add_child(stack)
	return stack


func _run() -> void:
	var folder := OS.get_user_data_dir() + "/lit_test"
	DirAccess.make_dir_recursive_absolute(folder)
	var path := write_strip(folder, 8)
	var stack := stack_of(path)
	ok(stack.loaded and stack.light != null and stack.material != null, "a strip with a light strip is lit")
	ok(stack.show_state("ripe") and stack.frame == 1 and not stack.show_state("rotten"), "states pick their frame")
	stack.queue_redraw()
	await process_frame
	await process_frame
	ok(stack.draw_count > 0, "it draws")
	ok(stack.light.body.get_shader_parameter("cut") == Vector4(2, 2, 3, 1), "the shader knows size and frame")
	var plain := stack_of(path, false)
	ok(plain.loaded and plain.light == null and plain.material == null, "lit = false draws it the old way")
	var old := stack_of("res://art/rover_strip.png")
	ok(old.loaded and old.light == null and old.material == null and old.draw_plan(0.0).size() == 16, "an old strip draws as before")
	stack.strip_path = old.strip_path
	stack.meta_path = old.meta_path
	stack.load_strip()
	ok(stack.loaded and stack.light == null and stack.material == null, "a lit node can load an old strip")
	write_strip(folder, 6)
	var flat := stack_of(path)
	ok(flat.loaded and flat.light == null, "a light strip of the wrong size only costs the light")
	var good := {"x": 1, "y": 1, "r": 2, "colour": [255, 200, 90]}
	ok(LIT._sound_spots([good, null, {}, {"x": 1, "y": 1, "r": 3, "colour": null}, {"x": null, "y": 1, "r": 3, "colour": [1, 2, 3]}]) == [good] and LIT._sound_spots(null) == [],
		"only whole patches of light are drawn")
	var meta: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(folder + "/block_strip.json"))
	for key: String in ["count", "frames", "fps", "squash"]:
		var file := FileAccess.open(folder + "/broken.json", FileAccess.WRITE)
		file.store_string(JSON.stringify(meta.merged({key: null}, true)))
		file.close()
		flat.meta_path = folder + "/broken.json"
		flat.load_strip()
		ok(not flat.loaded and key in flat.load_error, "%s: null is told in load_error" % key)
	ok(LIT.day_tint(12.0) == Color.WHITE and LIT.day_tint(0.0).b > LIT.day_tint(0.0).r, "white at noon, blue at night")
	ok(LIT.day_tint(24.0).is_equal_approx(LIT.day_tint(0.0)), "the day closes")
	print("LIT: %s (%d checks, %d failed)" % ["PASS" if failures == 0 else "FAIL", checks, failures])
	quit(0 if failures == 0 else 1)
