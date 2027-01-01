# Opens imported figures in Godot, plays every move, and draws them if there is a screen.
#   godot --path PROJECT --script godot_open.gd -- OUT.png a.glb b.glb     (--headless: no picture)
extends SceneTree

var bad := 0

func _init() -> void:
	run.call_deferred()

func all(node: Node, kind: String) -> Array:
	return node.find_children("*", kind, true, false)

func run() -> void:
	var args := OS.get_cmdline_user_args()
	var screen := DisplayServer.get_name() != "headless"
	var files := args.slice(1)
	get_root().size = Vector2i(360 * files.size(), 640)
	var world := Node3D.new()
	get_root().add_child(world)
	for i in files.size():
		var file := files[i]
		var packed := load("res://" + file) as PackedScene
		if packed == null:
			printerr(file, ": Godot could not open it")
			bad += 1
			continue
		var figure := packed.instantiate() as Node3D
		world.add_child(figure)
		figure.position.x = (i - (files.size() - 1) / 2.0) * 1.15
		var triangles := 0
		var skins: Array[String] = []
		for m: MeshInstance3D in all(figure, "MeshInstance3D"):
			for s in m.mesh.get_surface_count():
				var a := m.mesh.surface_get_arrays(s)
				triangles += (a[Mesh.ARRAY_INDEX] as PackedInt32Array).size() / 3 if a[Mesh.ARRAY_INDEX] != null else (a[Mesh.ARRAY_VERTEX] as PackedVector3Array).size() / 3
				var paint := m.get_active_material(s) as BaseMaterial3D
				if paint and paint.albedo_texture:
					skins.append("%dx%d" % [paint.albedo_texture.get_width(), paint.albedo_texture.get_height()])
		var bones := 0
		for b: Skeleton3D in all(figure, "Skeleton3D"):
			bones += b.get_bone_count()
		var moves: Array[String] = []
		for p: AnimationPlayer in all(figure, "AnimationPlayer"):
			for name in p.get_animation_list():
				moves.append(name)
				p.play(name)
				p.seek(p.current_animation_length / 2.0, true)
			if p.has_animation("walk"):
				p.play("walk")
				p.seek(p.current_animation_length * 0.25, true)
				p.pause()
		if triangles == 0 or skins.is_empty():
			printerr(file, ": no triangles or no skin in Godot")
			bad += 1
		print(JSON.stringify({"file": file, "triangles": triangles, "skins": skins, "bones": bones, "moves": moves}))
	if screen:
		var eye := Camera3D.new()
		eye.projection = Camera3D.PROJECTION_ORTHOGONAL
		eye.size = 2.0
		world.add_child(eye)
		eye.position = Vector3(0, 0.9, 5)
		eye.current = true
		var sun := DirectionalLight3D.new()
		world.add_child(sun)
		sun.rotation_degrees = Vector3(-35, 30, 0)
		var air := WorldEnvironment.new()
		air.environment = Environment.new()
		air.environment.background_mode = Environment.BG_COLOR
		air.environment.background_color = Color(0.87, 0.9, 0.93)
		air.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
		air.environment.ambient_light_color = Color.WHITE
		air.environment.ambient_light_energy = 0.6
		world.add_child(air)
		for k in 8:
			await process_frame
		await RenderingServer.frame_post_draw
		get_root().get_texture().get_image().save_png(args[0])
	quit(1 if bad > 0 else 0)
