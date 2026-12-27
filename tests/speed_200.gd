extends SceneTree
## Times 200 lit things that all turn at once:
##   godot --path . --rendering-driver opengl3 --script res://tests/speed_200.gd -- shed_strip.png

func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	var strip: String = OS.get_cmdline_user_args()[0]
	DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_DISABLED)
	for i in 200:
		var stack := Node2D.new()
		stack.set_script(load("res://sprite_stack.gd"))
		stack.strip_path = strip
		stack.meta_path = strip.get_basename() + ".json"
		stack.pixel_scale = 2
		stack.position = Vector2(30 + (i % 20) * 58, 60 + (i / 20) * 34)
		root.add_child(stack)
	for i in 5:
		await process_frame
	var times: Array[float] = []
	for i in 30:
		var start := Time.get_ticks_usec()
		await process_frame
		times.append((Time.get_ticks_usec() - start) / 1000.0)
	times.sort()
	print("godot: 200 things turning, %.1f ms a picture, slowest %.1f ms, %d draws, on %s" % [
		times[15], times[29], Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME),
		RenderingServer.get_video_adapter_name()])
	quit(0)
