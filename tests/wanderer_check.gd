extends SceneTree
# Run by tests/wanderer_godot.test.mjs inside an empty project that holds him.glb: says what Godot kept.

func _initialize() -> void:
	var packed: PackedScene = load("res://him.glb")
	if packed == null:
		print("FAIL: him.glb did not load")
		quit(1)
		return
	var him := packed.instantiate()
	root.add_child(him)
	var bones: Skeleton3D = him.find_children("*", "Skeleton3D", true, false)[0]
	var player: AnimationPlayer = him.find_children("*", "AnimationPlayer", true, false)[0]
	var body: MeshInstance3D = him.find_children("*", "MeshInstance3D", true, false)[0]
	var material: BaseMaterial3D = body.mesh.surface_get_material(0)
	await process_frame
	var loops := []
	for m in ["stand", "walk", "strike", "hit"]:
		if player.has_animation(m) and player.get_animation(m).loop_mode == Animation.LOOP_LINEAR:
			loops.append(m)
	var foot := bones.find_bone("foot_l")
	var hem := bones.find_bone("coat_115_3")
	var hips := bones.find_bone("hips")
	var feet := []
	var hems := []
	player.play("walk")
	for i in 11:
		player.seek(0.1 * i, true)
		await process_frame
		feet.append(bones.get_bone_global_pose(foot).origin.z)
		hems.append(bones.get_bone_global_pose(hem).origin.z - bones.get_bone_global_pose(hips).origin.z)
	print("RESULT ", JSON.stringify({"bones": bones.get_bone_count(), "moves": Array(player.get_animation_list()), "loops": loops, "step": feet.max() - feet.min(), "hem": hems.max() - hems.min(), "triangles": body.mesh.surface_get_array_index_len(0) / 3, "picture": material.albedo_texture != null}))
	quit(0)
