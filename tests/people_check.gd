extends SceneTree
# Run by tests/people_godot.test.mjs inside an empty project that holds person.glb.
# Says what Godot kept: bones, live sliders, moves, how far a blink and a step really move things.

func _initialize() -> void:
	var packed: PackedScene = load("res://person.glb")
	if packed == null:
		print("FAIL: person.glb did not load")
		quit(1)
		return
	var person := packed.instantiate()
	root.add_child(person)
	var bones: Skeleton3D = person.find_children("*", "Skeleton3D", true, false)[0]
	var player: AnimationPlayer = person.find_children("*", "AnimationPlayer", true, false)[0]
	var shapes := {}
	var triangles := 0
	var pictures := 0
	for node in person.find_children("*", "MeshInstance3D", true, false):
		for i in node.get_blend_shape_count():
			shapes[String(node.mesh.get_blend_shape_name(i))] = true
		for s in node.mesh.get_surface_count():
			triangles += node.mesh.surface_get_array_index_len(s) / 3
			var material: BaseMaterial3D = node.mesh.surface_get_material(s)
			if material.albedo_texture != null:
				pictures += 1
	var foot := bones.find_bone("foot_l")
	await process_frame
	player.play("walk")
	player.seek(0.02, true)
	await process_frame
	var from := bones.get_bone_global_pose(foot).origin
	player.seek(0.5, true)
	await process_frame
	var step := (bones.get_bone_global_pose(foot).origin - from).length()
	player.play("idle")
	player.seek(1.72, true)
	var head: MeshInstance3D = person.find_children("head", "MeshInstance3D", true, false)[0]
	var blink := head.get_blend_shape_value(head.find_blend_shape_by_name("blink"))
	var names := shapes.keys()
	names.sort()
	print("RESULT ", JSON.stringify({"bones": bones.get_bone_count(), "loops": player.get_animation("walk").loop_mode == Animation.LOOP_LINEAR and player.get_animation("strike").loop_mode == Animation.LOOP_NONE, "moves": Array(player.get_animation_list()), "shapes": names, "triangles": triangles, "pictures": pictures, "step": step, "blink": blink}))
	quit(0)
