shader_type canvas_item;
render_mode unshaded;
// Draws a whole lit stack in one go. site/lit-pixels.js does the same sums on the web page:
// change both or neither (tests/test_light.py compares the numbers).

uniform sampler2D sides : filter_nearest, repeat_disable; // the light strip, see light.py
uniform vec4 cut = vec4(1.0);          // slice width, slice length, slice count, frame
uniform vec2 pitch = vec2(0.62, 0.86); // squash, spacing
uniform float turn = 0.0;
uniform float grow = 4.0;              // pixel scale
uniform vec3 tint = vec3(1.0);
uniform bool ground_shadow = false;    // true on the mesh that is only the shadow

const float BASE = 0.8;
const float SIDE = 0.24;
const float TOP = 0.22;
const float HEIGHT = 0.06;
const vec2 LIGHT_FROM = vec2(-0.94, -0.34);
const float OUTLINE = 0.5;
const float OUTLINE_SHADE = 0.34;
const float SHADOW = 0.3;
const float GLOW = 2.0;
const float PATCH = 0.5;
const vec3 SHADOW_COLOUR = vec3(18.0, 16.0, 38.0);
const vec2 SHADOW_MOVE = vec2(0.16, 0.05);

varying vec2 at;                       // where in the strip, in pixels
varying flat float height;             // 0 at the ground slice, 1 at the top one
varying flat float dark;               // 1 for the outline, or for a patch of light on the ground
varying vec2 beam;                     // where in that patch, -1 to 1
varying flat vec3 shine;               // and its colour

// How much a window glows: not at all by day, fully at night.
float night() {
	return min(1.0, (1.0 - min(tint.r, min(tint.g, tint.b))) * GLOW);
}

// Each corner of the mesh: VERTEX is measured from the middle of its slice, UV.x is the
// slice (a half is the second layer), UV.y is 0 for the body or 1 to 4 for the outline.
void vertex() {
	float slice = floor(UV.x + 0.001);
	at = vec2(slice * cut.x, cut.w * cut.y) + VERTEX + cut.xy * 0.5;
	height = slice / max(1.0, cut.z - 1.0);
	dark = UV.y > 0.5 ? 1.0 : 0.0;
	vec2 spun = vec2(VERTEX.x * cos(turn) - VERTEX.y * sin(turn), VERTEX.x * sin(turn) + VERTEX.y * cos(turn));
	vec2 spot = vec2(spun.x, spun.y * pitch.x) * grow;
	beam = UV;
	shine = COLOR.rgb;
	if (ground_shadow && COLOR.a > 0.5) {
		dark = 1.0;
	} else if (ground_shadow) {
		dark = 0.0;
		spot += SHADOW_MOVE * cut.z * grow;
	} else {
		spot.y -= floor(UV.x * pitch.y * grow + 0.5);
	}
	float o = max(1.0, floor(OUTLINE * grow + 0.5));
	int way = ground_shadow ? 0 : int(UV.y + 0.5);
	if (way == 1) spot.x -= o;
	if (way == 2) spot.x += o;
	if (way == 3) spot.y -= o;
	if (way == 4) spot.y += o;
	VERTEX = spot;
}

void fragment() {
	ivec2 cell = ivec2(floor(at));
	if (ground_shadow && dark > 0.5) {
		float fade = max(0.0, 1.0 - length(beam));
		COLOR = vec4(shine, fade * fade * PATCH * night());
	} else if (ground_shadow) {
		float foot = texelFetch(sides, ivec2(cell.x + int(cut.x * cut.z), cell.y), 0).r;
		COLOR = vec4(SHADOW_COLOUR / 255.0, foot > 0.5 ? SHADOW : 0.0);
	} else {
		vec4 own = texelFetch(TEXTURE, cell, 0);
		if (own.a < 0.5) discard;
		vec3 side = texelFetch(sides, cell, 0).rgb * 255.0;
		float glow = side.b < 0.5 && dark < 0.5 ? night() : 0.0;
		vec3 open = (side - 128.0) / 127.0;
		if (side.b < 0.5) open.z = 0.0;
		vec2 facing = vec2(open.x * cos(turn) - open.y * sin(turn), open.x * sin(turn) + open.y * cos(turn));
		float size = length(open.xy);
		if (size > 0.25 && size < 0.75) { // open on two sides: take the one that faces us
			facing *= facing.y < 0.0 ? -2.0 : 2.0;
		}
		float bright = BASE + SIDE * dot(facing, LIGHT_FROM) + TOP * open.z + HEIGHT * height;
		COLOR = vec4(min(own.rgb * max(mix(bright, OUTLINE_SHADE, dark) * tint, vec3(glow)), vec3(1.0)), 1.0);
	}
}
