import {
	Matrix4,
	Object3D,
	Quaternion,
	Vector3,
} from 'three';

import MeshBatcher from './MeshBatcher.js';
import { pack3NormToFloat } from '../../../utils/math/pack.js';
import BatchedSpriteMaterial from './material/BatchedSpriteMaterial/BatchedSpriteMaterial.js';
import BatchedSpriteBase from './instance/sprite/BatchedSpriteBase.js';
import { webgl } from '../../core/GL.js';

const QT_IDENTITY = new Quaternion();
const T_OBJ = new Object3D();
const T_VEC3 = new Vector3();
const T_MAT4 = new Matrix4();
T_OBJ.matrixAutoUpdate = false;

const STR_TYPE = 'string';

export default class SpriteBatcher extends MeshBatcher {
	// Global properties
	isSpriteBatcher = true;

	// Instance management
	zStep = 0.1;
	currentZStep = 0;

	// Flag for attributes
	useFx = false;
	useVec3Fx = false;
	useFloatFx = false;


	init() {
		const props = this.props;

		this.zStep = this.props.zStep ?? this.zStep;
		this.useFx = !!props.useFloatFx || !!props.useVec3Fx;
		this.useVec3Fx = this.useFx && !!props.useVec3Fx;
		this.useFloatFx = this.useFx && !this.useVec3Fx;

		super.init();

		this.sortFunc = props.sort ?? true;
		this.needsSort = true;

		// Debug - will be used to count the number of active sprites
		/// #if __DEBUG__
		/// #code this.prevCount = 0
		/// #code globalThis.debugWebglSpriteCount = 0
		/// #endif
	}




	initGeometry() {
		super.initGeometry();

		this.geometry.deleteAttribute('normal');
	}



	initMaterial() {
		const props = this.props;

		this.atlas = typeof props.atlas === STR_TYPE
			? webgl.$assets?.spritesheets?.[ props.atlas ]
			: props.atlas;

		this.materialParams = Object.assign({}, props.materialParams, {
			atlas: this.atlas,
			useFx: this.useFx,
			useVec3Fx: this.useVec3Fx,
			useFloatFx: this.useFloatFx
		});

		if (props.material && props.material.isBatchedMaterial) {
			this.material = props.material;
		} else if (props.material) {
			this.material = new props.material(this.materialParams || {});
		} else {
			this.material = new BatchedSpriteMaterial(this.materialParams);
		}

		if (!this.material.atlas) {
			this.material.atlas = this.atlas;
		}
	}



	initAttributes() {
		super.initAttributes();

		this.removeAttribute('instanceAlpha');
		this.removeAttribute('instanceScl');

		this.addAttribute('texCoords', 4);
		this.addAttribute('meshCoords', 4);
		this.addAttribute('spriteAlphaFlashBillboard', 1);

		if (this.useFx) this.addAttribute('spriteFx', 1);
	}


	initInstances() {
		this.instanceData = Array(this.maxCount).fill().map(() => {
			const instance = new BatchedSpriteBase({ batcher: this });
			this.deadInstances.add(instance);
			return instance;
		});
	}

	updateBatcher() {
		if (!this.dynamic && !this.needsUpdate) return;
		super.updateBatcher();

		// Debug - Update the global number of active instances
		/// #if __DEBUG__
		/// #code globalThis.debugWebglSpriteCount += this.activeCount - this.prevCount
		/// #code this.prevCount = this.activeCount
		/// #endif
	}

	// Populate the attribute with the data from a BatchMeshInstance
	updateAttributes(i) {
		// Do not update the instance if it's not visible
		if (!i || !i.isAlive || !i.visible || i.alpha < 0.001) return;

		i.update();

		const {
			instancePos,
			instanceQt,
			instanceColor,
			texCoords,
			meshCoords,
			spriteFx,
			spriteAlphaFlashBillboard,
		} = this.attributes;

		const parent = i.worldParent;

		let position = i.position;
		let quaternion = i.quaternion;
		let scale = i.scale;


		const color = i.color;
		const frame = i.sprite?.frame;
		const isBillboard = i.billboard > 0;
		const index = this.activeCount++;

		if (i.useEuler && !isBillboard) i.quaternion.setFromEuler(i.rotation);

		let tC = frame?.texCoords;
		let mC = frame?.meshCoords;

		// If a parent is set, apply its transform to the sprite
		if (parent) {
			const tQt = isBillboard ? QT_IDENTITY : quaternion;
			const tScale = T_VEC3.set(scale.x, scale.y, 1);

			T_OBJ.matrix.compose(position, tQt, tScale);


			T_OBJ.applyMatrix4(T_MAT4.copy(parent.matrixWorld));

			position = T_OBJ.position;
			quaternion = T_OBJ.quaternion;
			scale = T_OBJ.scale;
		}


		// Position attribute
		instancePos?.fn(
			index,
			position.x,
			position.y,
			position.z
		);

		// Quaternion attribute
		instanceQt?.fn(
			index,
			i.billboard > 0 ? i.angle : quaternion.x,
			quaternion.y,
			quaternion.z,
			quaternion.w
		);


		// Color attribute
		instanceColor?.fn(index, pack3NormToFloat(color.r, color.g, color.b));

		tC ??= defaultTextureCoords;
		mC ??= defaultMeshCoords;

		// Atlas data
		texCoords?.fn(
			index,
			i.sprite.isFlipped ? tC[ 2 ] + tC[ 0 ] : tC[ 0 ],
			tC[ 1 ],
			i.sprite.isFlipped ? -tC[ 2 ] : tC[ 2 ],
			tC[ 3 ]
		);

		meshCoords?.fn(
			index,
			mC[ 0 ] * scale.x,
			mC[ 1 ] * scale.y,
			mC[ 2 ] * scale.x,
			mC[ 3 ] * scale.y,
		);


		// Flash, alpha and billboard attribute
		const packedAFB = pack3NormToFloat(i.alpha, i.flash, +isBillboard);
		spriteAlphaFlashBillboard?.fn(index, packedAFB);


		// Fx attribute
		spriteFx?.fn(index, i.fx);
	}

	sort(a, b) {
		return a.renderOrder - b.renderOrder;
	}



	dispose(opts = {}) {
		if (this.isDisposed) return;
		if (opts.texture && this.material?.atlas) this.material.atlas.dispose();
		super.dispose(opts);
	}
}

const defaultTextureCoords = [ 0, 0, 1, 1 ];
const defaultMeshCoords = [ 0, 0, 1, 1 ];
