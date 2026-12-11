import vs from './PlaneMaterial.vert?hotshader';
import fs from './PlaneMaterial.frag?hotshader';

import { ShaderMaterial } from 'three';

export default class PlaneMaterial extends ShaderMaterial {
	constructor(params = {}) {
		super();

		this.uniforms = {
			uTime: { value: params.uTime || 0 },
		};

		this.type = 'PlaneMaterial';
		this.isShaderMaterial = true;

		vs.use(this);
		fs.use(this);
	}
}
