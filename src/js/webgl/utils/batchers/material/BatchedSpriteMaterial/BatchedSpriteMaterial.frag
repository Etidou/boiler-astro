precision highp float;

uniform sampler2D atlas;

varying vec2 vUv;
varying vec4 vColor;
varying float vFlash;

#if defined(USE_FLOAT_FX)
varying float vFx;
#elif defined(USE_VEC3_FX)
varying vec3 vFx;
#endif

#include <common>
#include <dithering_pars_fragment>
#include <fog_pars_fragment>

const vec3 colorWhite = vec3(1.0);

#ifdef USE_PALETTE_RECOLOR
// Baseline hues (0-1) of the atlas's 3 recolorable groups, in the same order as
// the vFx channels (wing/body/beakLegs for the bird atlas). Pixels close to one
// of these get hue-shifted towards the matching vFx target hue; everything else
// (outline, eye, belly) is left untouched. Fed from JS (see BIRD_HUE_GROUPS in
// birdPalette.js) so there's a single source of truth instead of hand-synced copies.
uniform vec3 uBaseHues;
#define HUE_WING uBaseHues.x
#define HUE_BODY uBaseHues.y
#define HUE_BEAK_LEGS uBaseHues.z

const float RECOLOR_MIN_CHROMA = 0.12;
const float RECOLOR_CHROMA_FEATHER = 0.08;
const float RECOLOR_MIN_LIGHT = 0.05;
const float RECOLOR_MAX_LIGHT = 0.95;

// Pixels here aren't fully saturated to begin with, so hue rotation alone reads
// as muddy on some hues (olive/brown) — push saturation back up so randomized
// colors stay vivid. Lightness is left untouched: it carries the sprite's own
// highlight/shadow gradient (navy->blue on the wing, maroon->white on the body,
// etc.), and that gradient is what reads as "nuance" — flattening it towards a
// single mid-tone made every zone look like one flat blob instead of shaded art.
const float RECOLOR_SATURATION_BOOST = 0.7;

vec3 rgb2hsl(vec3 c) {
	float maxC = max(max(c.r, c.g), c.b);
	float minC = min(min(c.r, c.g), c.b);
	float l = (maxC + minC) * 0.5;
	float d = maxC - minC;

	if (d < 1e-5) return vec3(0.0, 0.0, l);

	float s = d / (1.0 - abs(2.0 * l - 1.0));
	float h;

	if (maxC == c.r) h = mod((c.g - c.b) / d, 6.0);
	else if (maxC == c.g) h = (c.b - c.r) / d + 2.0;
	else h = (c.r - c.g) / d + 4.0;

	return vec3(h / 6.0, s, l);
}

vec3 hsl2rgb(vec3 hsl) {
	float h = fract(hsl.x) * 6.0;
	float s = hsl.y;
	float l = hsl.z;

	float c = (1.0 - abs(2.0 * l - 1.0)) * s;
	float x = c * (1.0 - abs(mod(h, 2.0) - 1.0));
	float m = l - c * 0.5;

	vec3 rgb;
	if (h < 1.0) rgb = vec3(c, x, 0.0);
	else if (h < 2.0) rgb = vec3(x, c, 0.0);
	else if (h < 3.0) rgb = vec3(0.0, c, x);
	else if (h < 4.0) rgb = vec3(0.0, x, c);
	else if (h < 5.0) rgb = vec3(x, 0.0, c);
	else rgb = vec3(c, 0.0, x);

	return rgb + m;
}

float hueDelta(float a, float b) {
	float d = abs(a - b);
	return min(d, 1.0 - d);
}

vec3 paletteRecolor(vec3 texColor) {
	// Gate on raw chroma (max-min channel), not derived saturation: saturation
	// blows up numerically for near-black/near-gray pixels (division by a
	// near-zero denominator), which reads as high-saturation noise right where
	// anti-aliased edges blend into the black outline. Thin shapes like the
	// legs/beak have far more outline-adjacent edge pixels than the wing/body
	// blobs, so that noise showed up there as stray wrong-colored speckles.
	float maxC = max(max(texColor.r, texColor.g), texColor.b);
	float minC = min(min(texColor.r, texColor.g), texColor.b);
	float chroma = maxC - minC;

	float recolorAmount = smoothstep(RECOLOR_MIN_CHROMA, RECOLOR_MIN_CHROMA + RECOLOR_CHROMA_FEATHER, chroma);
	if (recolorAmount <= 0.0) return texColor;

	vec3 hsl = rgb2hsl(texColor);

	if (hsl.z < RECOLOR_MIN_LIGHT || hsl.z > RECOLOR_MAX_LIGHT) {
		return texColor;
	}

	float dWing = hueDelta(hsl.x, HUE_WING);
	float dBody = hueDelta(hsl.x, HUE_BODY);
	float dBeakLegs = hueDelta(hsl.x, HUE_BEAK_LEGS);

	float baseHue = HUE_WING;
	float targetHue = vFx.r;

	if (dBody < dWing && dBody < dBeakLegs) {
		baseHue = HUE_BODY;
		targetHue = vFx.g;
	} else if (dBeakLegs < dWing && dBeakLegs < dBody) {
		baseHue = HUE_BEAK_LEGS;
		targetHue = vFx.b;
	}

	hsl.x = fract(hsl.x + (targetHue - baseHue));
	hsl.y = clamp(mix(hsl.y, 1.0, RECOLOR_SATURATION_BOOST), 0.0, 1.0);

	return mix(texColor, hsl2rgb(hsl), recolorAmount);
}
#endif

void main() {
	vec2 uv = vUv;
	vec4 tex = texture2D(atlas, uv);

	#ifdef USE_PALETTE_RECOLOR
	tex.rgb = paletteRecolor(tex.rgb);
	#endif

	vec3 color = tex.rgb * vColor.rgb;
	float alpha = tex.a * vColor.a;

	color = mix(color, colorWhite, vFlash);

	#ifdef IS_SDF
		color = vColor.rgb;
		alpha *= smoothstep(0.5, 0.501, tex.r);
	#endif

	#ifdef USE_ALPHA_PREMULTIPLY
		color *= vColor.a;
	#endif

	gl_FragColor = vec4(color, alpha);

	#include <tonemapping_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}


