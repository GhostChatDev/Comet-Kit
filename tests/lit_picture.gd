extends SceneTree
## Draws lit strips in Godot for tests/test_same_look.py and saves the picture:
##   godot --path . --rendering-driver opengl3 --script res://tests/lit_picture.gd -- jobs.json
## jobs.json: {"out": png, "width", "height", "back": "#rrggbb", "things": [{"strip", "x", "y", "turn", "scale", "frame", "tint"}]}

func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	var job: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(OS.get_cmdline_user_args()[0]))
	var view := SubViewport.new()
	view.size = Vector2i(job["width"], job["height"])
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(view)
	var back := ColorRect.new()
	back.color = Color(job["back"])
	back.size = view.size
	view.add_child(back)
	for thing: Dictionary in job["things"]:
		var stack := Node2D.new()
		stack.set_script(load("res://sprite_stack.gd"))
		stack.strip_path = thing["strip"]
		stack.meta_path = (thing["strip"] as String).get_basename() + ".json"
		stack.spin = false
		stack.position = Vector2(thing["x"], thing["y"])
		stack.pixel_scale = int(thing["scale"])
		view.add_child(stack)
		stack.turn = float(thing["turn"])
		stack.frame = int(thing.get("frame", 0))
		var tint: Array = thing.get("tint", [1, 1, 1])
		stack.tint = Color(tint[0], tint[1], tint[2])
		stack.queue_redraw()
	for i in 3:
		await process_frame
	await RenderingServer.frame_post_draw
	view.get_texture().get_image().save_png(job["out"])
	quit(0)
