extends SceneTree
## Every low poly person in res://people opens after Godot's own import: bones, size, and every move really move it.
## tests/person_godot.test.mjs makes the files and runs this in a project of its own.


func _initialize() -> void:
	var bad := 0
	var count := 0
	for file in DirAccess.get_files_at("res://people"):
		if not file.ends_with(".glb"):
			continue
		count += 1
		var one: Node3D = load("res://people/" + file).instantiate()
		root.add_child(one)
		await process_frame # the player finds its bones only once the scene runs
		var wrong := check(one)
		if wrong != "":
			printerr("%s: %s" % [file, wrong])
			bad += 1
		one.free()
	print("LOW POLY: %s, %d people" % ["PASS" if bad == 0 and count > 0 else "FAIL", count])
	quit(0 if bad == 0 and count > 0 else 1)


func check(one: Node3D) -> String:
	var bones: Skeleton3D = one.find_children("*", "Skeleton3D", true, false)[0]
	var player: AnimationPlayer = one.find_children("*", "AnimationPlayer", true, false)[0]
	if bones.get_bone_count() != 37:
		return "%d bones" % bones.get_bone_count()
	if one.find_children("*", "MeshInstance3D", true, false).is_empty():
		return "nothing to see"
	for move: String in ["idle", "walk", "strike", "guard", "jab", "cross", "kick", "block", "hit"]:
		if not player.has_animation(move):
			return "no %s, only %s" % [move, player.get_animation_list()]
		var loops := player.get_animation(move).loop_mode != Animation.LOOP_NONE
		if loops != (move in ["idle", "walk", "guard"]):
			return "%s goes round: %s" % [move, loops]
		var lowest := INF # the lower foot, at each moment: a person who stands has one near the ground
		var highest := -INF
		var hand_from := Vector3.INF
		var far := 0.0
		player.play(move)
		for i in 12:
			player.seek(player.get_animation(move).length * i / 12.0, true)
			var feet := minf(at(bones, "foot_l").y, at(bones, "foot_r").y)
			lowest = minf(lowest, feet)
			highest = maxf(highest, feet)
			var hand := at(bones, "hand_r")
			if hand_from == Vector3.INF:
				hand_from = hand
			far = maxf(far, hand.distance_to(hand_from))
			if at(bones, "head").y < at(bones, "hips").y:
				return "%s: the head is under the hips" % move
		if lowest < -0.02 or highest > 0.2:
			return "%s: the lower ankle goes from %.2f to %.2f m" % [move, lowest, highest]
		var least: float = { "idle": 0.0001, "walk": 0.035, "strike": 0.13 }.get(move, 0.0001) * bones.get_bone_global_rest(bones.find_bone("head")).origin.y # a child takes smaller steps
		if far < least:
			return "%s: the hand goes only %.4f m" % [move, far]
	return ""


func at(bones: Skeleton3D, bone: String) -> Vector3:
	return bones.get_bone_global_pose(bones.find_bone(bone)).origin
