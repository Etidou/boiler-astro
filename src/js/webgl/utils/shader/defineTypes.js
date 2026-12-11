import { Color } from 'three';

let c = new Color();
const float = v => (Number.isInteger(v) ? v + '.' : v) + '';
const floats = (...v) => v.map(float).join(',');
const vec2 = (x, y) => 'vec2(' + floats(x, y) + ')';
const vec3 = (x, y, z) => 'vec3(' + floats(x, y, z) + ')';
const vec4 = (x, y, z, w) => 'vec4(' + floats(x, y, z, w) + ')';
const color = (v, a) => {
	if (v.r) c.copy(v);
	else c.set(v);
	const r = c.r.toFixed(3);
	const g = c.g.toFixed(3);
	const b = c.b.toFixed(3);
	return a != null ? vec4(r, g, b, a) : vec3(r, g, b);
};

export const defineTypes = { float, floats, vec2, vec3, vec4, color };
