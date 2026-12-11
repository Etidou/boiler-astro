import { Color, Euler, Quaternion, Vector3 } from 'three';

import MeshBatcher from '../../MeshBatcher';

const STR_TYPE = 'string';
const NUM_TYPE = 'number';
const EMPTY = {};

let uuid = 0;
export default class BatchedInstanceBase {
	isBatchedInstance = true;

	static STATES = {
		idle: 'idle',
		alive: 'alive',
		dead: 'dead',
	};

	constructor(props) {
		this.renderOrder = props.renderOrder | 0;
		this.uuid = uuid++;

		if (props.batcher) {
			const strBatcher = typeof props.batcher === STR_TYPE;
			this.batcher = strBatcher
				? MeshBatcher.batchers[ props.batcher ]
				: props.batcher;
			/// #if __DEBUG__
			/// #code if (!this.batcher && strBatcher)
			/// #code console.warn(`Batcher "${props.batcher}" not found`);
			/// #endif

			props.atlas = this.batcher.atlas;
		}
		this.state = this.constructor.STATES.idle;
		this.position = new Vector3();
		this.scale = new Vector3().setScalar(1);
		this.quaternion = new Quaternion();
		this.rotation = new Euler();
		this.color = new Color();

		this.alpha = props.alpha ?? 1;
		this.initialAlpha = this.alpha;
		this.renderOrder = props.renderOrder | 0;

		this.worldParent = props.parent ?? null;

		if (props.position) {
			this.position.copy(props.position);
		}

		if (props.color) {
			if (
				typeof props.color === NUM_TYPE ||
				typeof props.color === STR_TYPE
			) this.color.set(props.color);
			else this.color.copy(props.color);
		}

		if (props.scale) {
			if (typeof props.scale === NUM_TYPE) this.scale.setScalar(props.scale);
			else this.scale.copy(props.scale);
		}

		if (props.quaternion) {
			this.quaternion.copy(props.quaternion);
		}

		this.visible = props.visible ?? true;

		this.rotation._onChange(() => this.quaternion.setFromEuler(this.rotation, false));
		this.quaternion._onChange(() => this.rotation.setFromQuaternion(this.quaternion, undefined, false));
	}

	setValues({
		state = this.state,
		position = this.position,
		scale = this.scale,
		quaternion = this.quaternion,
		rotation = this.rotation,
		color = this.color,
		alpha = this.alpha,
		initialAlpha = this.initialAlpha,
		parent = this.worldParent,
		visible = this.visible,
		batcher = this.batcher,
		renderOrder = this.renderOrder,
	} = EMPTY) {
		this.state = state;
		position && this.position.copy(position);
		scale && ((typeof scale === NUM_TYPE) ? this.scale.setScalar(scale) : this.scale.copy(scale));
		quaternion && this.quaternion.copy(quaternion);
		rotation && this.rotation.copy(rotation);
		color && this.color.copy(color);

		if (position === null) {
			this.position.setScalar(0);
		}

		if (scale === null) {
			this.scale.setScalar(1);
		}

		if (quaternion === null) {
			this.quaternion.identity();
		}

		if (rotation === null) {
			this.rotation.set(0, 0, 0);
		}

		if (color === null) {
			this.color.set(0xffffff);
		}


		this.alpha = alpha;
		this.initialAlpha = initialAlpha;
		this.worldParent = parent;
		this.visible = visible;
		this.renderOrder = renderOrder;

		const strBatcher = typeof batcher === STR_TYPE;
		this.batcher = strBatcher
			? MeshBatcher.batchers[ batcher ]
			: batcher;

		/// #if __DEBUG__
		/// #code if (!this.batcher && strBatcher)
		/// #code console.warn(`Batcher "${batcher}" not found`);
		/// #endif
	}


	reset() {
		this.setValues({
			state: this.constructor.STATES.idle,
			position: null,
			quaternion: null,
			rotation: null,
			color: null,
			scale: null,
			alpha: 1,
			initialAlpha: 1,
			parent: null,
			visible: true,
			renderOrder: 0,
		});
	}


	update() {
		//
	}


	changeState(state = this.constructor.STATES.idle) {
		this.state = this.constructor.STATES[ state ];
	}


	release() {
		this.reset();
		this.batcher.release(this);
		this.isAlive = false;
	}


	destroy() {
		this.release();
		this.batcher = null;
		this.props = null;
		this.isAlive = false;
	}

	get isAlive() {
		return this.state === this.constructor.STATES.alive;
	}

	set isAlive(value) {
		this.state = value
			? this.constructor.STATES.alive
			: this.constructor.STATES.dead;
	}

	get isDead() {
		return this.state === this.constructor.STATES.dead;
	}
}

