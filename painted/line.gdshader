shader_type spatial;
render_mode unshaded, cull_front, shadows_disabled;
// The dark outline: the body once more, a little bigger, seen from inside. Its width changes along
// the body like a line drawn by hand, and stays the same on the screen near and far.

uniform vec4 ink : source_color = vec4(0.13, 0.07, 0.09, 1.0);
uniform float wide = 1.0;                       // thousandths of the picture's height
uniform sampler2D skin : source_color, filter_linear_mipmap;
uniform bool pictured = false;
uniform float cut = 0.0;

void vertex() {
	vec3 p = CUSTOM0.xyz * 9.0;
	float hand = 0.72 + 0.5 * sin(p.x * 1.7 + p.y * 2.3) * sin(p.y * 1.1 - p.z * 2.9 + 1.0);
	// A flat camera (orthogonal) sees everything as far. Some renderers count y downwards: abs().
	float far = PROJECTION_MATRIX[3][3] > 0.5 ? 1.0 : -(MODELVIEW_MATRIX * vec4(VERTEX, 1.0)).z;
	VERTEX += NORMAL * wide * hand * far * 0.001 * 2.0 / abs(PROJECTION_MATRIX[1][1]);
}

void fragment() {
	if (wide <= 0.0) discard;
	if (pictured && texture(skin, UV).a < cut) discard;
	ALBEDO = ink.rgb;
}
