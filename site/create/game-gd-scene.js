// The part of main.gd (game-gd.js) that dresses the world: the sky on rings, the meadow, the song that goes on.
import { RINGS } from "./game-world.js";

export const SCENE = `## The sky and the hills are pictures on rings that go with the player.
func _rings() -> void:
	for ring: Node3D in sky.get_children():
		var radius: float = ring.get_meta("radius")
		var high: float = ring.get_meta("high")
		var low: float = ring.get_meta("low")
		var net := SurfaceTool.new()
		net.begin(Mesh.PRIMITIVE_TRIANGLES)
		for i in 64:
			for corner: Vector2i in [Vector2i(0, 0), Vector2i(1, 0), Vector2i(1, 1), Vector2i(0, 0), Vector2i(1, 1), Vector2i(0, 1)]:
				var a := TAU * (i + corner.x) / 64.0
				net.set_uv(Vector2((i + corner.x) * ${RINGS.times.toFixed(1)} / 64.0, 0.998 if corner.y == 0 else 0.002))
				net.add_vertex(Vector3(sin(a) * radius, low + high * corner.y, -cos(a) * radius))
		var paint := StandardMaterial3D.new()
		paint.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		paint.cull_mode = BaseMaterial3D.CULL_DISABLED
		paint.albedo_texture = ring.get_meta("picture")
		if ring.get_index() > 0:
			paint.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
			paint.render_priority = ring.get_index() - 10
		net.set_material(paint)
		(ring as MeshInstance3D).mesh = net.commit()
		(ring as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF


## Lighter and darker spots in the meadow, and little tufts, so that you see yourself walk.
func _grass() -> void:
	var ground := (($Ground.mesh as PlaneMesh).material as StandardMaterial3D).albedo_color
	var chance := RandomNumberGenerator.new()
	chance.seed = 7
	var disc := CylinderMesh.new()
	disc.top_radius = 1.0
	disc.bottom_radius = 1.0
	disc.height = 0.002
	disc.radial_segments = 9
	disc.rings = 1
	var blade := CylinderMesh.new()
	blade.top_radius = 0.0
	blade.bottom_radius = 0.035
	blade.height = 0.2
	blade.radial_segments = 3
	blade.rings = 1
	for dark: float in [0.06, -0.05]:
		var spots: Array[Transform3D] = []
		var tufts: Array[Transform3D] = []
		for i in 26:
			var wide := chance.randf_range(1.2, 4.0)
			spots.append(Transform3D(Basis(Vector3.UP, chance.randf() * TAU).scaled(Vector3(wide, 1.0, wide * 0.7)), Vector3(chance.randf_range(-30, 30), 0.004 + 0.0008 * (i + 26 * int(dark < 0.0)), chance.randf_range(-30, 30))))
		for i in 420:
			var at := Vector3(chance.randf_range(-26, 26), 0.05, chance.randf_range(-26, 26))
			if _free(at, 0.15, null):
				for lean: float in [-0.5, 0.0, 0.5]:  # three blades make a tuft
					tufts.append(Transform3D(Basis(Vector3.BACK, -lean).scaled(Vector3.ONE * chance.randf_range(0.6, 1.1)), at + Vector3(lean * 0.09, 0.0, 0.0)))
		_many(disc, ground.darkened(dark) if dark > 0.0 else ground.lightened(-dark), spots)
		_many(blade, ground.darkened(dark * 2.0 + 0.04) if dark > 0.0 else ground.lightened(-dark * 1.5), tufts)


## The same small shape in many spots, drawn at once.
func _many(shape: Mesh, colour: Color, spots: Array[Transform3D]) -> void:
	var paint := StandardMaterial3D.new()
	paint.albedo_color = colour
	paint.roughness = 1.0
	var many := MultiMesh.new()
	many.transform_format = MultiMesh.TRANSFORM_3D
	many.mesh = shape
	many.instance_count = spots.size()
	for i in spots.size():
		many.set_instance_transform(i, spots[i])
	var all := MultiMeshInstance3D.new()
	all.multimesh = many
	all.material_override = paint
	all.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(all)


func _forever(song: AudioStreamPlayer) -> void:
	var wave := song.stream as AudioStreamWAV
	if wave:
		wave.loop_mode = AudioStreamWAV.LOOP_FORWARD
		wave.loop_end = int(wave.get_length() * wave.mix_rate)
	song.play()
`;
