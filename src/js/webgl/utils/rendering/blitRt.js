import { webgl } from '../../core/GL.js';
import { Vector4 } from 'three';

const TVEC4a = new Vector4();
const TVEC4b = new Vector4();

const COLOR_BUFFER_BIT = 0x00004000;
const DEPTH_BUFFER_BIT = 0x00000100;

export function blitRt(
	srcRt,
	dstRt,
	srcCoords,
	dstCoords,
	color = true,
	depth = false
) {
	const renderer = webgl.$renderer.instance;
	const properties = renderer.properties;
	const gl = renderer.getContext();
	const currentFbo = properties.get(renderer.getRenderTarget()).__webglFramebuffer;

	const srcFbo = properties.get(srcRt).__webglFramebuffer;
	const dstFbo = properties.get(dstRt).__webglFramebuffer;

	if (!srcFbo || !dstFbo) return;

	if (!srcCoords) srcCoords = TVEC4a.set(0, 0, srcRt.width, srcRt.height);
	if (!dstCoords) dstCoords = TVEC4b.set(0, 0, dstRt.width, dstRt.height);

	gl.bindFramebuffer(gl.READ_FRAMEBUFFER, srcFbo);
	if (currentFbo !== dstFbo) gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dstFbo);

	const bufferBitMask = (color * COLOR_BUFFER_BIT) | (depth * DEPTH_BUFFER_BIT);

	gl.blitFramebuffer(
		srcCoords.x, srcCoords.y, srcCoords.z, srcCoords.w,
		dstCoords.x, dstCoords.y, dstCoords.z, dstCoords.w,
		bufferBitMask, gl.NEAREST
	);

	if (currentFbo !== dstFbo) {
		gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, currentFbo);
	}
}
