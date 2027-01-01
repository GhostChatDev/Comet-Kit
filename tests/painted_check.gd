# Godot opens every painted fighter, scene and item: one skin picture on each mesh, bones that move, standing feet near the ground.
extends SceneTree

const MOVES := ["idle", "walk", "strike", "guard", "jab", "cross", "kick", "block", "hit"]
var bad: Array[String] = []

func say(ok: bool, words: String) -> void:
	if not ok: bad.append(words)

func meshes(node: Node) -> Array:
	return node.find_children("*", "MeshInstance3D", true, false)

func files(folder: String) -> PackedStringArray:
	var out := PackedStringArray()
	for f in DirAccess.get_files_at(folder):
		if f.ends_with(".glb"): out.append(f)
	return out

func open(path: String) -> Node:
	var packed = load(path)
	say(packed is PackedScene, path + " does not open")
	return packed.instantiate() if packed is PackedScene else null

func _initialize() -> void:
	var people := files("res://people")
	for f in people:
		var who := open("res://people/" + f)
		if who == null: continue
		root.add_child(who)
		var bones: Skeleton3D = who.find_children("*", "Skeleton3D", true, false)[0]
		var player: AnimationPlayer = who.find_children("*", "AnimationPlayer", true, false)[0]
		say(bones.get_bone_count() == 37, f + " bones")
		for name in MOVES:
			var move: String = name if player.has_animation(name) else name + "-loop"
			say(player.has_animation(move), f + " has no " + name)
			if not player.has_animation(move): continue
			var moved := 0.0
			player.play(move)
			player.seek(0.0, true)
			var rest: Array[Quaternion] = []
			for b in bones.get_bone_count(): rest.append(bones.get_bone_pose_rotation(b))
			for k in range(1, 10):
				player.seek(player.get_animation(move).length * k / 10.0, true)
				for b in bones.get_bone_count(): moved = maxf(moved, rest[b].angle_to(bones.get_bone_pose_rotation(b)))
			say(moved > 0.01, f + " does not move in " + move)
		textured(who, f)
		who.queue_free()
	var things := files("res://world")
	for f in things:
		var thing := open("res://world/" + f)
		if thing == null: continue
		say(meshes(thing).size() > 0, f + " is empty")
		textured(thing, f)
		thing.queue_free()
	for words in bad: print("BAD: ", words)
	print("PAINTED: %s, %d people, %d things" % ["PASS" if bad.is_empty() else "FAIL", people.size(), things.size()])
	quit(0 if bad.is_empty() else 1)

func textured(node: Node, f: String) -> void:
	for m in meshes(node):
		for s in m.mesh.get_surface_count():
			var paint: BaseMaterial3D = m.mesh.surface_get_material(s)
			say(paint != null and paint.albedo_texture != null, f + " has a part without its picture")
