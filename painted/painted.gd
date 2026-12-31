class_name PaintedLook
extends RefCounted
## Makes a 3D body look like a painting that moves:
##   3D body + painted skin + bones + light in two tones + dark outline + brush strokes on top.
##
##   PaintedLook.dress(body)                          everything below it
##   PaintedLook.dress(body, {"strokes": 18.0})       wider strokes; the names are the uniforms of painted.gdshader
## It needs one DirectionalLight3D. Pictures and moves of the body stay as they are.

const PAINT: Shader = preload("painted.gdshader")
const LINE: Shader = preload("line.gdshader")

## How wide the line is round each kind of piece, by the beginning of its material's name. Fine things get a
## fine line or none: a line as wide as a curl would swallow the curl.
const LINES: Dictionary = {"hair": 0.7, "beard": 0.0, "brow": 0.0, "lash": 0.0, "eye": 0.0}


const FACE: Dictionary = {"cast": 0.0, "edge": -0.12, "ragged": 0.16, "bold": 0.35}


static func dress(body: Node, look: Dictionary = {}, line: float = 2.2) -> void:
	for node: Node in body.find_children("*", "MeshInstance3D", true, false) + ([body] if body is MeshInstance3D else []):
		var one := node as MeshInstance3D
		if one.mesh == null:
			continue
		one.mesh = _with_rest(one.mesh)
		# The line is a body of its own on the same bones: it must not throw a shadow over the first.
		var ink := MeshInstance3D.new()
		ink.name = one.name + "_line"
		ink.mesh = one.mesh
		ink.skin = one.skin
		ink.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		one.add_sibling(ink)
		ink.transform = one.transform
		ink.skeleton = one.skeleton
		for i in one.mesh.get_surface_count():
			var was := one.mesh.surface_get_material(i)
			one.set_surface_override_material(i, _paint(was, look, one.name.to_lower().begins_with("face") or was != null and (was.resource_name.begins_with("skin") or was.resource_name.begins_with("eye"))))
			ink.set_surface_override_material(i, _line(was, line))


## What painted and line shader both want to know of the material that was there.
static func _known(was: Material) -> Dictionary:
	var values := {}
	if was is BaseMaterial3D:
		var base := was as BaseMaterial3D
		values = {"plain": base.albedo_color, "pictured": base.albedo_texture != null, "skin": base.albedo_texture}
		if base.transparency == BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR:
			values.cut = base.alpha_scissor_threshold
	return values


static func _paint(was: Material, look: Dictionary, face: bool) -> ShaderMaterial:
	var paint := ShaderMaterial.new()
	paint.shader = PAINT
	var values := _known(was)
	for what: String in values:
		paint.set_shader_parameter(what, values[what])
	for what: String in look:
		paint.set_shader_parameter(what, look[what])
	if face:                                             # a face stays clear: hardly any shade, and no strokes over a look
		for what: String in FACE:
			paint.set_shader_parameter(what, FACE[what])
	return paint


static func _line(was: Material, wide: float) -> ShaderMaterial:
	var ink := ShaderMaterial.new()
	ink.shader = LINE
	var values := _known(was)
	for what: String in LINES:
		if was != null and was.resource_name.begins_with(what):
			wide *= LINES[what]
	ink.set_shader_parameter("wide", wide)
	for what: String in ["pictured", "skin", "cut"]:
		if values.has(what):
			ink.set_shader_parameter(what, values[what])
	return ink


## The same mesh, and every point remembers where it stood before the bones moved it.
static func _with_rest(mesh: Mesh) -> ArrayMesh:
	var out := ArrayMesh.new()
	for i in mesh.get_surface_count():
		var a := mesh.surface_get_arrays(i)
		var points: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
		var normals: PackedVector3Array = a[Mesh.ARRAY_NORMAL]
		var rest := PackedFloat32Array()
		var way := PackedFloat32Array()
		rest.resize(points.size() * 4)
		way.resize(points.size() * 4)
		for v in points.size():
			for k in 3:
				rest[v * 4 + k] = points[v][k]
				way[v * 4 + k] = normals[v][k]
		a[Mesh.ARRAY_CUSTOM0] = rest
		a[Mesh.ARRAY_CUSTOM1] = way
		var flags := (Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT) | (Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM1_SHIFT)
		out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a, [], {}, flags)
		out.surface_set_material(i, mesh.surface_get_material(i))
	return out
