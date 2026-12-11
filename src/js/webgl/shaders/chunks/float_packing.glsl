const float unpackInvX = 1.0 / 255.0;

vec3 unpackFloatToVec3(float v) {
  return vec3(fract(v), fract(v * 256.0), fract(v * 65536.0));
}

// if v is < 0.01, return 0, if v > 0.99, return 1, else return v
float clampUnpackedFloat(float v) {
	float topClamped = when_gt(v, 0.99);
	return topClamped + (1. - topClamped) * when_gt(v, 0.01) * v;
}

// if v is < lim, return 0, if v > 1 - lim, return 1, else return v
float clampUnpackedFloat(float v, float lim) {
	float topClamped = when_gt(v, 1. - lim);
	return topClamped + (1. - topClamped) * when_gt(v, lim) * v;
}
