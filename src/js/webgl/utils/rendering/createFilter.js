import { webgl } from '../../core/GL.js';

import { RawShaderMaterial, ShaderMaterial, Mesh, Camera, GLSL3 } from 'three';

import {
	bigTriangleGeometry,
	bigTriangleVertexShader,
	bigTriangleVertexShaderGLSL3,
	bigTriangleGeometry3D,
	bigTriangleVertexShader3D
} from './bigTriangle.js';

const presets = {
	raw: {
		Class: RawShaderMaterial,
		vertexShader: bigTriangleVertexShader,
		geometry: bigTriangleGeometry,
		screen: null
	},
	normal: {
		Class: ShaderMaterial,
		vertexShader: bigTriangleVertexShader3D,
		geometry: bigTriangleGeometry3D,
		screen: null
	},
};

const cam = new Camera();

const defaultFragment = (
	'precision highp float;'
	+ 'varying vec2 vUv;'
	+ 'void main(){gl_FragColor=vec4(vUv,0.,1.);}'
);

const defaultFragmentGLSL3 = (
	'precision highp float;'
	+ 'in vec2 vUv;'
	+ 'out vec4 fragColor;'
	+ 'void main(){fragColor=vec4(vUv,0.,1.);}'
);


export default function createFilter({
	useRawShader = true,
	vertexShader,
	fragmentShader,
	renderer,
	glsl3 = false,
	...materialOpts
} = {}) {
	renderer = renderer ?? webgl.$renderer.instance;

	const preset = useRawShader ? presets.raw : presets.normal;

	let defFragment = defaultFragment;
	let defVertex = preset.vertexShader;
	if (glsl3 && useRawShader) {
		defFragment = defaultFragmentGLSL3;
		defVertex = bigTriangleVertexShaderGLSL3;
	}

	const material = new preset.Class(Object.assign({}, {
		vertexShader: defVertex,
		fragmentShader: defFragment,
		depthTest: false,
		depthWrite: false,
		transparent: true
	}, materialOpts));

	if (glsl3) material.glslVersion = GLSL3;

	if (vertexShader) {
		if (vertexShader.use) vertexShader.use(material);
		else material.vertexShader = vertexShader;
	}

	if (fragmentShader) {
		if (fragmentShader.use) fragmentShader.use(material);
		else material.fragmentShader = fragmentShader;
	}

	let screen = preset.screen;
	if (!screen) {
		screen = preset.screen = new Mesh(preset.geometry, material);
		screen.frustumCulled = false;
		screen.matrixAutoUpdate = false;
		screen.matrixWorldAutoUpdate = false;
	}

	return {
		cam,
		screen,
		material,
		uniforms: material.uniforms,
		u: material.uniforms,

		render() {
			const prevSort = renderer.sortObjects;
			const prevShadowMap = renderer.shadowMap.enabled;
			const prevAutoClear = renderer.autoClear;
			renderer.sortObjects = false;
			renderer.shadowMap.enabled = false;
			renderer.autoClear = false;
			screen.material = material;
			renderer.render(screen, cam);
			renderer.sortObjects = prevSort;
			renderer.shadowMap.enabled = prevShadowMap;
			renderer.autoClear = prevAutoClear;
		}
	};
}
