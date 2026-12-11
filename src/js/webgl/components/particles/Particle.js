import { Vector2, Color, Euler, Quaternion, Object3D, Vector3 } from 'three';

import { webgl } from '../../core/GL.js';
import { clamp, lerp, map } from '../../../utils/math/maths.js';
import { bezier } from '../../../utils/math/bezier.js';
import SpriteInstance from '../Sprites/SpriteInstance.js';

const tQt = new Quaternion();
const ALMOSTZERO = 1 / Number.MAX_SAFE_INTEGER;
const noob = {};
const dummy = new Object3D();

export default class Particle extends SpriteInstance {
	constructor(props) {
		props.useEuler = true;
		super(props);

		// Remove from batcher
		if (this.batcher) this.batcher.removeInstance(this);

		this.spriteId = null;
		this.spriteFrame = 0;
		this.spriteFrameDuration = 50;
		this.spriteLoop = false;
		this.spriteAutoplay = false;
		this.rotation = new Euler();
		this.delay = 0;
		this.duration = 0;
		this.age = 0;
		this.progress = 0;
		this.onProgress = null;
		this.onComplete = null;
		this.onEnd = null;

		this.angVelocity = 0;
		this.angVelocityDrag = 0;

		this.velocity = new Vector3();
		this.velocityDrag = new Vector3();
		this.velocityDragMult = new Vector3();
		this.useVelocityDragMult = false;
		this.scaleWithVel = false;

		this.gravity = new Vector3();

		this.scaleFrom = new Vector2();
		this.scaleTo = new Vector2();
		this.colorFrom = new Color();
		this.colorTo = new Color();
		this.alphaFrom = 1;
		this.alphaTo = 1;

		this.alive = false;
		this.killable = false;

		this.progressEase = bezier();
		this.scaleEase = bezier();
		this.alphaEase = bezier();
		this.colorEase = bezier();

		this.scaleVelEase = bezier([ 0, 1., 0.5, 1 ]);
	}

	reset() {
		if (this.alive && this.onRelease) this.onRelease();

		if (this.preset && this.preset.particleReleased) {
			this.preset.particleReleased(this, this.presetOptions);
		}

		this.parent = null;
		this.preset = noob;
		this.spriteId = null;
		this.spriteFrame = 0;
		this.spriteFrameDuration = 50;
		this.spriteLoop = false;
		this.spriteAutoplay = false;

		this.billboard = false;

		this.angle = 0;
		this.quaternion.copy(tQt);
		this.rotation.set(0, 0, 0);
		this.position.setScalar(0);
		this.scale.setScalar(1);
		this.fx = 0;

		this.delay = 0;
		this.duration = 1000;
		this.age = 0;
		this.progress = 0;
		this.onProgress = null;
		this.onComplete = null;
		this.onRelease = null;

		this.angVelocity = 0;
		this.angVelocityDrag = 0;

		this.velocity.setScalar(0);
		this.velocityDrag.setScalar(0);
		this.useVelocityDragMult = false;
		this.scaleWithVel = false;
		this.scaleInOut = false;

		this.gravity.setScalar(0);

		this.scaleFrom.setScalar(1);
		this.scaleTo.setScalar(1);
		// this.colorFrom.setRGB(255, 255, 255, 'srgb-linear');
		// this.colorTo.setRGB(255, 255, 255, 'srgb-linear');
		this.alphaFrom = 1;
		this.alphaTo = 1;
		this.alphaInOut = false;

		this.progressEase = bezier();
		this.scaleEase = bezier();
		this.alphaEase = bezier();
		this.colorEase = bezier();

		this.scaleVelEase = bezier([ .7, 0.3, .2, 0.2 ]);
	}

	emit(batcher, preset, presetOptions, index) {
		this.reset();

		this.batcher = batcher;
		this.spriteId =
		this.killable = false;
		this.alive = true;
		this.index = index;
		this.billboard = presetOptions.billboard ?? false;
		this.spriteParent = presetOptions.parent;

		this.preset = preset ?? noob;
		this.presetOptions = presetOptions ?? noob;

		this.zIndex = presetOptions.zIndex ?? 0;

		if (this.preset.particleEmitted) {
			this.preset.particleEmitted(this, this.presetOptions);
		}

		this.sprite.setAtlas(this.batcher.atlas);

		this.sprite.change({
			id: this.spriteId,
			frame: this.spriteFrame,
			frameDuration: this.spriteFrameDuration,
			loop: this.spriteLoop,
			autoplay: this.spriteAutoplay
		});

		this.batcher.addInstance(this);
		this.sprite.update(1);
		this.update(0);
	}

	kill() {
		if (this.killable && this.preset.particleKilled) {
			this.preset.particleKilled(this, this.presetOptions);
		}

		if (this.killable && this.onComplete) this.onComplete();
		if (this.batcher) {
			this.batcher.removeInstance(this);
			this.batcher = null;
		}
		this.reset();
		this.progress = 1;
		this.alive = false;
		this.killable = false;
	}

	update() {
		if (!this.alive || this.killable) return;

		if (this.progress >= 1) return this.killable = true;

		const { $time } = webgl;
		const { stableDt } = $time;
		let dt = stableDt;

		if (this.delay > 0) {
			this.delay -= dt;
			if (this.delay > 0) {
				this.alpha = 0;
				this.scale.setScalar(ALMOSTZERO);
				return;
			} else {
				dt = Math.max(0, dt + this.delay);
			}
		}

		super.update(dt);

		const timeAdjuster = $time.dt / 1000;

		this.age += dt;
		this.progress = this.progressEase(clamp(this.age / this.duration, 0, 1));

		if (this.preset.particleUpdate) {
			this.preset.particleUpdate(this, this.presetOptions);
		} else {
			// Update velocity
			if (this.useVelocityDragMult) {
				this.velocity.multiply(this.velocityDrag);
				if (this.velocity.lengthSq < 0.0001) this.velocity.setScalar(0);
			} else {
				if (this.velocity.x) {
					const signX = Math.sign(this.velocity.x);
					this.velocity.x -= signX * this.velocityDrag.x * timeAdjuster;
					if (Math.sign(this.velocity.x) !== signX) this.velocity.x = 0;
				}

				if (this.velocity.y) {
					const signY = Math.sign(this.velocity.y);
					this.velocity.y -= signY * this.velocityDrag.y * timeAdjuster;
					if (Math.sign(this.velocity.y) !== signY) this.velocity.y = 0;
				}

				if (this.velocity.z) {
					const signZ = Math.sign(this.velocity.z);
					this.velocity.z -= signZ * this.velocityDrag.z * timeAdjuster;
					if (Math.sign(this.velocity.z) !== signZ) this.velocity.z = 0;
				}
			}

			this.velocity.addScaledVector(this.gravity, timeAdjuster);

			// Update angular velocity
			if (this.angVelocity) {
				const angSign = Math.sign(this.angVelocity);
				this.angVelocity -= angSign * this.angVelocityDrag * timeAdjuster;
				if (Math.sign(this.angVelocity) !== angSign) this.angVelocity = 0;
			}

			// Update position
			this.position.x += this.velocity.x * timeAdjuster;
			this.position.y += this.velocity.y * timeAdjuster;
			this.position.z += this.velocity.z * timeAdjuster;

			// Update rotation

			if (this.billboard) {
				this.angle += this.angVelocity * timeAdjuster;
				if (this.angleTo) {
					this.angle = lerp(this.angleFrom, this.angleTo, this.progress);
				}
			} else {
				this.rotation.z += this.angVelocity * timeAdjuster;
			}


			// Update scale
			if (this.scaleWithVel) {
				this.scale
					.copy(this.scaleFrom)
					.lerp(this.scaleTo, this.scaleVelEase(this.progress));
			} else if (this.scaleInOut) {
				this.scale
					.copy(this.scaleFrom)
					.lerp(this.scaleTo, 1. - ((Math.sin(this.scaleEase(this.progress) * Math.PI))));
			} else {
				this.scale
					.copy(this.scaleFrom)
					.lerp(this.scaleTo, this.scaleEase(this.progress));
			}

			// Update color
			this.color
				.copy(this.colorFrom)
				.lerp(this.colorTo, this.colorEase(this.progress));

			if (this.alphaInOut) {
				this.alpha = lerp(
					this.alphaFrom,
					this.alphaTo,
					1. - ((Math.sin(this.alphaEase(this.progress) * Math.PI)))
				);
			} else {
				this.alpha = lerp(
					this.alphaFrom,
					this.alphaTo,
					this.alphaEase(this.progress)
				);
			}
		}

		if (this.preset.particleUpdated) {
			this.preset.particleUpdated(this, this.presetOptions);
		}

		// onProgress callback
		if (this.onProgress) this.onProgress(this, this.progress);
	}
}
