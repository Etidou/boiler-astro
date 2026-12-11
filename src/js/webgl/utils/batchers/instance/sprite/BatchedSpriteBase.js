import { Vector2 } from 'three';

import { webgl } from '../../../../core/GL.js';
import BatchedInstanceBase from '../mesh/BatchedInstanceBase';
import SpriteState from '../../utils/SpriteState';
import { pack3NormToFloat } from '../../../../../utils/math/pack.js';

const EMPTY = {};
const UNDEFINED_STATE = 'undefined/undefined';

export default class BatchedSpriteBase extends BatchedInstanceBase {
	isBatchedSprite = true;


	constructor(props) {
		super(props);

		this.scale = new Vector2(1, 1);
		this.flash = props.flash ?? 0;
		this.fx = props.fx ?? 0;

		this.billboard = !!props.billboard;
		this.angle = props.angle ?? 0; // Used in billboard mode

		this.sprite = new SpriteState({
			parent: this,
			id: props.sprite || props.id,
			...props
		});

		this.batcher.atlas && this.sprite.setAtlas(this.batcher.atlas);

		this.visible && this.sprite.update(1);
	}


	setFxFromNorms(a = 0, b = 0, c = 0) {
		this.fx = pack3NormToFloat(a, b, c);
	}

	setValues({
		id = this.sprite.id,
		frame = this.sprite.currentFrameIndex,
		frameDuration = this.sprite.frameDuration,
		autoplay = this.sprite.autoplay,
		fps = this.sprite.fps,
		flash = this.flash,
		loop = this.sprite.loop,
		fx = this.fx,
		billboard = this.billboard,
		...props
	} = EMPTY) {
		super.setValues(props);

		id !== UNDEFINED_STATE && this.sprite.change({ id, frame, autoplay, fps, frameDuration, loop });
		this.flash = flash;
		this.fx = fx;
		this.billboard = billboard;
	}


	update() {
		if (!this.visible || this.alpha < 0.0001) return;
		const dt = webgl.$time.dt;
		this.sprite.update(dt);
	}


	destroy() {
		if (this.sprite) this.sprite.destroy();
		this.sprite = null;

		super.destroy();
	}
}

