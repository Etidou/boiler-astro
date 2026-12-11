import { webgl } from '../../core/GL.js';

import {
	LinearFilter,
	NoColorSpace,
	RGBAFormat,
	SRGBColorSpace,
	WebGL3DRenderTarget,
	WebGLArrayRenderTarget,
	WebGLRenderTarget
} from 'three';

let defaultNameIndex = 1;


export default function createBuffer({
	format = RGBAFormat,
	name,
	depth = 1,
	stencil = null,
	width,
	height,
	scale = 1,
	srgb = false,
	depthBuffer = true,
	colorSpace = NoColorSpace,
	generateMipmaps = false,
	use3d = false,
	...opts
} = {}) {
	if (name == null) name = `RenderTarget.${ defaultNameIndex++ }`;

	let listeningDbs = false;
	let removeResizeListener = null;
	let isResizing = false;
	let rt;

	if (width && height) setSize(width, height);
	if (!width || !height) setScale(scale);

	if (typeof depth === 'boolean') {
		depthBuffer = depth;
		depth = 1;
	}

	if (srgb) colorSpace = SRGBColorSpace;

	if (depth > 1) {
		const RenderTargetClass = use3d ? WebGL3DRenderTarget : WebGLArrayRenderTarget;
		rt = new RenderTargetClass(width, height, depth, {
			minFilter: LinearFilter,
			magFilter: LinearFilter,
			format,
			colorSpace,
			depthBuffer: !!depthBuffer,
			stencilBuffer: !!(stencil ?? depthBuffer),
			...opts
		});
	} else {
		rt = new WebGLRenderTarget(width, height, {
			minFilter: LinearFilter,
			magFilter: LinearFilter,
			format,
			colorSpace,
			depthBuffer: !!depthBuffer,
			stencilBuffer: !!(stencil ?? depthBuffer),
			...opts
		});
	}

	rt.texture.generateMipmaps = !!generateMipmaps;

	const ogSetSize = rt.setSize.bind(rt);
	rt.setSize = setSize;
	rt.setScale = setScale;

	const ogDispose = rt.dispose.bind(rt);
	rt.dispose = dispose;

	rt.texture.name = name;

	/// #if __DEBUG__
	/// #code webgl.$fbo?.registerBuffer?.(name, rt);
	/// #endif

	rt.clone = () => {
		console.warn('clone() is disabled for RTs created with createBuffer()');
	};


	function setSize(w = 0, h = 0) {
		if (!h) h = w;
		if (w <= 0) return;
		width = w;
		height = h;
		unlistenResize();
		if (rt) updateSize();
	}

	function setScale(s = 0) {
		if (s <= 0) return;
		scale = s;
		listenResize();
		onResize(
			webgl.$renderer.drawingBufferWidth,
			webgl.$renderer.drawingBufferHeight
		);
	}

	function listenResize() {
		if (listeningDbs) return;
		listeningDbs = true;
		removeResizeListener = webgl.$renderer.onResize(onResize);
	}

	function unlistenResize() {
		if (!listeningDbs) return;
		listeningDbs = false;
		if (removeResizeListener) { removeResizeListener(); removeResizeListener = null; }
	}

	function updateSize() {
		if (rt.texture.width === width && rt.texture.height === height) return;
		isResizing = true;
		ogSetSize(width, height);
		if (rt.depthTexture) {
			rt.depthTexture.image.width = width;
			rt.depthTexture.image.height = height;
		}
		isResizing = false;
	}

	function onResize(w, h) {
		width = Math.floor(w * scale);
		height = Math.floor(h * scale);
		if (rt) updateSize();
	}

	function dispose() {
		ogDispose();
		if (isResizing) return;
		unlistenResize();
		/// #if __DEBUG__
		/// #code webgl.$fbo?.unregisterBuffer?.(rt);
		/// #endif
	}

	return rt;
}
