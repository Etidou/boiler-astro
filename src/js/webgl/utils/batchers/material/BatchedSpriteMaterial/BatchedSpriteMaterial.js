import { AdditiveBlending, ShaderMaterial, UniformsLib, UniformsUtils } from 'three';

import batchedSPriteVS from './BatchedSpriteMaterial.vert';
import batchedSpriteFS from './BatchedSpriteMaterial.frag';

export default class BatchedSpriteMaterial extends ShaderMaterial {
	constructor({
		atlas = null,
		isSdf = false,
		useFx = false,
		useFloatFx = false,
		useVec3Fx = false,
		usePaletteRecolor = false,
		premultiplyAlpha = false,
		useVaryingPosition = false,
		fog = false,
		vertexShader = batchedSPriteVS,
		fragmentShader = batchedSpriteFS,
		transparent = true,
		uniforms = null,
		name = 'BatchedSpriteMaterial',
		...params
	} = {}) {
		params.transparent = transparent;
		params.name = name;
		params.uniforms = {
			...UniformsUtils.merge([ UniformsLib.fog ]),
			...(uniforms || {}),
			atlas: { value: null, type: 't' }
		};

		super(params);

		this.isBatchedSpriteMaterial = true;
		this.atlas = atlas;
		this.fog = !!fog;

		// Palette recolor reuses the vec3 fx channel to carry 3 target hues
		if (usePaletteRecolor) {
			useFx = true;
			useVec3Fx = true;
		}

		// Add sprites defines
		const def = this.defines = this.defines ?? {};
		const isAdditive = this.blending === AdditiveBlending;
		if (isAdditive) def.IS_ADDITIVE = true;
		if (premultiplyAlpha) def.USE_ALPHA_PREMULTIPLY = true;
		if (isSdf) def.IS_SDF = true;
		if (useFx) def.USE_FX = true;
		if (useFloatFx) def.USE_FLOAT_FX = true;
		else if (useVec3Fx) def.USE_VEC3_FX = true;
		if (useVaryingPosition) def.USE_VARYING_POSITION = true;
		if (usePaletteRecolor) def.USE_PALETTE_RECOLOR = true;

		if (vertexShader?.use) vertexShader.use(this);
		else if (vertexShader) this.vertexShader = vertexShader;
		if (fragmentShader?.use) fragmentShader.use(this);
		else if (fragmentShader) this.fragmentShader = fragmentShader;
	}

	get atlas() {
		return this.uniforms.atlas.value;
	}

	set atlas(v) {
		this.uniforms.atlas.value = v?.texture ?? v ?? null;
	}
}

