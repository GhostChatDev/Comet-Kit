extends SceneTree
# Run by tests/lowpoly_godot.test.mjs inside an empty project that holds person.glb.
# Says what Godot kept: bones, moves, triangles and how far a step really moves a boot.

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
	var triangles := 0
	var height := 0.0
	for node in person.find_children("*", "MeshInstance3D", true, false):
		height = maxf(height, node.mesh.get_aabb().end.y)
		for s in node.mesh.get_surface_count():
			var indexed: int = node.mesh.surface_get_array_index_len(s)
			triangles += (indexed if indexed > 0 else node.mesh.surface_get_array_len(s)) / 3
	var boot := bones.find_bone("boot_l")
	await process_frame
	player.play("walk")
	player.seek(0.02, true)
	await process_frame
	var from := bones.get_bone_global_pose(boot).origin
	player.seek(0.5, true)
	await process_frame
	var step := (bones.get_bone_global_pose(boot).origin - from).length()
	print("RESULT ", JSON.stringify({"bones": bones.get_bone_count(), "moves": Array(player.get_animation_list()), "triangles": triangles, "height": height, "step": step, "loops": player.get_animation("walk").loop_mode == Animation.LOOP_LINEAR and player.get_animation("strike").loop_mode == Animation.LOOP_NONE}))
	quit(0)
