extends SceneTree
## The painted look keeps the body, its bones and its picture, and adds a line that throws no shadow.
var failed := 0


func ok(good: bool, what: String) -> void:
	print("ok   " if good else "FAIL ", what)
	failed += 0 if good else 1


func _init() -> void:
	var body := Node3D.new()
	var one := MeshInstance3D.new()
	one.name = "face"
	var box := BoxMesh.new()
	var skin := StandardMaterial3D.new()
	skin.resource_name = "skin 0"
	skin.albedo_texture = ImageTexture.create_from_image(Image.create(4, 4, false, Image.FORMAT_RGBA8))
	box.material = skin
	one.mesh = box
	one.position = Vector3(1, 2, 3)
	body.add_child(one)
	var hair := MeshInstance3D.new()
	hair.name = "locks"
	var ball := SphereMesh.new()
	var plain := StandardMaterial3D.new()
	plain.resource_name = "hair 1"
	plain.albedo_color = Color.RED
	ball.material = plain
	hair.mesh = ball
	body.add_child(hair)
	var points: PackedVector3Array = box.surface_get_arrays(0)[Mesh.ARRAY_VERTEX]
	PaintedLook.dress(body, {"strokes": 18.0}, 2.0)
	var paint := one.get_surface_override_material(0) as ShaderMaterial
	ok(paint.shader == PaintedLook.PAINT and paint.get_shader_parameter("skin") == skin.albedo_texture, "the painted skin is kept")
	ok(paint.get_shader_parameter("strokes") == 18.0, "a wish for the look is used")
	ok(paint.get_shader_parameter("cast") == 0.0, "no shadow of others falls on a face")
	ok((hair.get_surface_override_material(0) as ShaderMaterial).get_shader_parameter("plain") == Color.RED, "a plain colour is kept")
	var a := one.mesh.surface_get_arrays(0)
	ok(a[Mesh.ARRAY_VERTEX] == points and (a[Mesh.ARRAY_CUSTOM0] as PackedFloat32Array).size() == points.size() * 4, "the body is the same and remembers its rest")
	var line := body.get_node_or_null("face_line") as MeshInstance3D
	ok(line != null and line.cast_shadow == GeometryInstance3D.SHADOW_CASTING_SETTING_OFF and line.position == one.position, "the line is there and throws no shadow")
	var wide := func(m: MeshInstance3D) -> float: return (m.get_surface_override_material(0) as ShaderMaterial).get_shader_parameter("wide")
	ok(wide.call(line) == 2.0 and wide.call(body.get_node("locks_line")) < 2.0, "hair has a finer line")
	body.free()
	print("PAINTED: ", "PASS" if failed == 0 else "FAIL")
	quit(failed)
