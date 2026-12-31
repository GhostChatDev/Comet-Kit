shader_type canvas_item;
render_mode unshaded;
// The last step, on the finished picture of the figure (a transparent SubViewport): brush strokes
// that each carry one colour, laid along the forms, and the dark line round it all in the figure's
// own colour, darkened. Where a stroke would wipe out something small, as an eye, it is left away.

uniform float stroke = 11.0;      // how wide a stroke is, in dots
uniform float cover = 0.85;       // how strongly strokes cover what is under them
uniform float keep = 0.13;        // how different a small thing must be to be left alone
uniform float line = 2.6;         // the outline, in dots
uniform vec3 ink : source_color = vec3(0.13, 0.07, 0.10);
uniform float hold = 0.0;         // change it to paint all strokes anew, a few times a second

float hash(vec2 p) {
	p = fract(p * vec2(123.34, 345.45));
	p += dot(p, p + 34.345);
	return fract(p.x * p.y);
}
float grey(vec3 c) { return dot(c, vec3(0.3, 0.59, 0.11)); }

vec4 strokes(sampler2D pic, vec2 dot_at, vec2 size, vec4 under, float wide, float seed) {
	vec2 cell = dot_at / wide;
	float top = -1.0;
	vec4 best = under;
	for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
		vec2 id = floor(cell) + vec2(float(i), float(j));
		float a = hash(id + seed), b = hash(id + seed + 11.7), c = hash(id + seed + 29.3);
		vec2 mid = (id + vec2(0.5) + (vec2(a, b) - 0.5) * 0.9) * wide;
		vec4 own = texture(pic, mid / size);
		if (own.a < 0.6 || c < top) continue;
		// Along the form: across the way in which light changes most.
		vec2 e = vec2(wide * 0.7, 0.0);
		vec2 g = vec2(grey(texture(pic, (mid + e.xy) / size).rgb) - grey(texture(pic, (mid - e.xy) / size).rgb), grey(texture(pic, (mid + e.yx) / size).rgb) - grey(texture(pic, (mid - e.yx) / size).rgb));
		vec2 way = length(g) > 0.02 ? normalize(vec2(-g.y, g.x)) : normalize(vec2(0.35 + a * 0.5, 1.0));
		float turn = (b - 0.5) * 0.7;
		way = vec2(cos(turn) * way.x - sin(turn) * way.y, sin(turn) * way.x + cos(turn) * way.y);
		vec2 d = dot_at - mid;
		float x = dot(d, vec2(-way.y, way.x)) / wide, y = dot(d, way) / wide;
		float hair = hash(vec2(floor(x * 8.0), a * 77.0));
		if (abs(x) > 0.52 || abs(y) > 1.15 + 0.55 * hair) continue;
		top = c;
		best = vec4(own.rgb * (1.0 + 0.07 * (a - 0.5) + 0.06 * (hair - 0.5)), 1.0);
	}
	return best;
}

void fragment() {
	vec2 size = 1.0 / TEXTURE_PIXEL_SIZE, at = UV * size;
	vec4 under = texture(TEXTURE, UV), col = under;
	if (under.a > 0.5) {
		for (int k = 0; k < 2; k++) {
			vec4 s = strokes(TEXTURE, at, size, col, stroke * (k == 0 ? 1.0 : 0.55), hold * 13.7 + float(k) * 51.0);
			float far = distance(s.rgb, under.rgb);
			col.rgb = mix(col.rgb, s.rgb, cover * (1.0 - smoothstep(keep * 0.6, keep, far)));
		}
	} else {
		// The line: thicker and thinner along its way, like one drawn by hand.
		float r = line * (0.7 + 0.6 * hash(floor(at / 38.0) + hold)), most = 0.0;
		vec3 near = vec3(0.0);
		for (int k = 0; k < 16; k++) {
			float a = float(k) * 0.3927;
			vec4 q = texture(TEXTURE, (at + vec2(cos(a), sin(a)) * r) / size);
			most = max(most, q.a);
			near += q.rgb * q.a / 16.0;
		}
		col = vec4(mix(ink, near * 0.45, 0.35), max(under.a, smoothstep(0.35, 0.75, most)));
	}
	COLOR = col;
}
