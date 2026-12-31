shader_type spatial;
render_mode ambient_light_disabled, specular_disabled, cull_back;
// A painting that moves: the painted skin, light in two tones, and brush strokes on top.
// Every stroke takes the light as one dab, so the edge between light and shade is made of strokes.
// CUSTOM0 is where the point was before the bones moved it: the strokes stick to the body.

uniform sampler2D skin : source_color, filter_linear_mipmap;
uniform vec4 plain : source_color = vec4(1.0); // for pieces without a picture
uniform bool pictured = false;
uniform float cut = 0.0;                        // alpha under this is not there
uniform vec3 shade : source_color = vec3(0.60, 0.66, 0.88); // the cool side: what it does to a colour
uniform vec3 glow : source_color = vec3(1.0, 0.97, 0.90);   // the warm side
uniform float cast = 1.0;                       // how much of the shadows others throw is taken; 0 on a face
uniform float edge = 0.30;                      // where light turns to shade, 0 to 1
uniform float ragged = 0.34;                    // how much strokes differ about it
uniform float strokes = 26.0;                   // strokes in a metre, across
uniform float bold = 1.0;                       // how strongly strokes show in the colour
uniform float flow = 1.0;                       // 1: strokes run down the form, 0: every way
uniform float again = 0.0;                      // times a second the strokes are painted anew; 0 never

varying vec3 rest;
varying vec3 rest_normal;
varying float dab;                              // -1 to 1, one value for each stroke

void vertex() {
	rest = CUSTOM0.xyz;
	rest_normal = CUSTOM1.xyz;
}

float hash(vec2 p) {
	p = fract(p * vec2(123.34, 345.45));
	p += dot(p, p + 34.345);
	return fract(p.x * p.y);
}

// One layer of strokes on a flat: x a value of the stroke, y how far from its rim, z its bristles.
vec3 layer(vec2 p, float size, float seed) {
	vec2 cell = p * size * vec2(1.0, 0.30);
	vec3 best = vec3(0.0, -1.0, 0.0);
	float top = -1.0;
	for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
		vec2 id = floor(cell) + vec2(float(i), float(j));
		float a = hash(id + seed), b = hash(id + seed + 17.3), c = hash(id + seed + 41.7);
		vec2 d = cell - id - vec2(0.5) - vec2(a - 0.5, b - 0.5) * 0.8;
		d /= vec2(1.0, 0.30);                            // back to a true shape before it is turned
		float lean = (c - 0.5) * mix(3.1, 0.9, flow);
		d = vec2(cos(lean) * d.x - sin(lean) * d.y, sin(lean) * d.x + cos(lean) * d.y);
		float hair = hash(vec2(floor(d.x * 9.0), a * 91.0));  // bristles: the ends of a stroke are torn
		float rim = min(0.78 - abs(d.x), 2.15 + 0.7 * hair - abs(d.y));
		if (rim > 0.0 && c > top) {
			top = c;
			best = vec3(a * 2.0 - 1.0, rim, hair);
		}
	}
	return best;
}

vec3 painted(vec3 p, vec3 n, float size, float seed) {
	vec3 w = abs(n);
	if (w.x > w.y && w.x > w.z) return layer(p.zy, size, seed);
	if (w.y > w.z) return layer(p.xz, size, seed + 5.0);
	return layer(p.xy, size, seed + 9.0);
}

void fragment() {
	vec4 col = plain;
	if (pictured) col *= texture(skin, UV, 0.6);
	if (col.a < cut) discard;
	float seed = again > 0.0 ? floor(TIME * again) * 7.13 : 0.0;
	vec3 wide = painted(rest, rest_normal, strokes, seed), thin = painted(rest + 0.37, rest_normal, strokes * 2.3, seed + 3.0);
	dab = wide.x * 0.72 + thin.x * 0.28;
	// Every stroke has a colour a little its own: lighter or darker, warmer or cooler.
	float value = 1.0 + bold * (0.075 * dab + 0.05 * (wide.z - 0.5) + 0.04 * (thin.z - 0.5));
	vec3 warm = vec3(1.0 + 0.035 * bold * thin.x, 1.0, 1.0 - 0.045 * bold * thin.x);
	ALBEDO = clamp(col.rgb * value * warm, vec3(0.0), vec3(1.0));
	EMISSION = ALBEDO * shade;                       // the shade is a colour of its own, never black
	ROUGHNESS = 1.0;
}

void light() {
	float lit = dot(NORMAL, LIGHT) * 0.5 + 0.5;
	lit *= mix(1.0, mix(0.45, 1.0, ATTENUATION), cast);
	float on = smoothstep(-0.012, 0.012, lit - (0.5 + edge * 0.5) - dab * ragged * 0.28);
	DIFFUSE_LIGHT += (glow - shade) * on * LIGHT_COLOR / PI;
}
