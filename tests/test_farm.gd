extends SceneTree
## The farm scene: every thing is lit and in its state, and it turns.
##   godot --headless --path . --script res://tests/test_farm.gd [-- picture.png turn hour]

func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	var farm: Node2D = load("res://farm.tscn").instantiate()
	farm.turn_speed = 0.0
	var args := OS.get_cmdline_user_args()
	if args.size() == 3:
		farm.turn = deg_to_rad(float(args[1]))
		farm.hour = float(args[2])
		farm.pixel_scale = 3
		farm.get_node("ui").hide()      # the picture shows the farm alone
	root.size = Vector2i(1360, 800)
	root.content_scale_mode = Window.CONTENT_SCALE_MODE_DISABLED
	root.add_child(farm)
	await process_frame
	await process_frame
	var bad := 0
	for stack: Node2D in farm.stacks:
		if not stack.loaded or stack.light == null:
			bad += 1
	var before: Vector2 = farm.stacks[0].position
	if args.size() == 3:
		await RenderingServer.frame_post_draw
		root.get_texture().get_image().save_png(args[0])
	farm.turn += 1.0
	farm.place()
	if farm.stacks.size() < 40 or farm.stacks[0].position == before:
		bad += 1
	print("FARM: %s (%d things)" % ["PASS" if bad == 0 else "FAIL", farm.stacks.size()])
	quit(0 if bad == 0 else 1)
