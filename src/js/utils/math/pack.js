// Pack 3 float from 0..1 to a float
export function pack3NormToFloat(x, y, z) {
	const packedInt = (x * 255 << 16) | (y * 255 << 8) | (z * 255);
	return packedInt / (1 << 24);
}

// Unpack a float to 4 int8 from 0..255
export function unpackFloatToInt8(packedInt) {
	const x = packedInt & 0xff;
	const y = (packedInt >> 8) & 0xff;
	const z = (packedInt >> 16) & 0xff;
	const w = (packedInt >> 24) & 0xff;
	return [ x, y, z, w ];
}
