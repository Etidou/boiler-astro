// Base SpriteState, framework agnostic

const DEFAULT_FPS = 60;
const NOOP = () => { };

export default class SpriteState {
	constructor({
		atlas,
		id,
		group,
		sequence,
		loop,
		autoplay,
		standBy,
		frame,
		onPause,
		onStart,
		onUpdate,
		onEnd,
		onEndOnce,
		onEndLoop,
		fps = DEFAULT_FPS,
		category,
		parent,
		isReverse,
		timeElapsed = 0,
	}) {
		this.frames = [];
		this.onUpdate = onUpdate || NOOP;
		this.onPause = onPause || NOOP;
		this.onStart = onStart || NOOP;
		this.onEndOnce = onEndOnce || NOOP;
		this.onEnd = onEnd || NOOP;
		this.onEndLoop = onEndLoop || NOOP;
		this.id = id !== undefined ? id : group + '/' + sequence;
		this.group = '';
		this.sequence = '';
		this.parent = parent || null;
		this.standBy = !!standBy;
		this.isReverse = !!isReverse;

		this.loop = !!loop;
		this.autoplay = !!autoplay;

		this.frame = frame || 0;
		this.frameCount = 0;


		// get frameDuration from fps
		this.frameDuration = 1000 / fps;

		this.isFlipped = false;

		this.timeElapsed = timeElapsed; // frameDuration; //  Math.random() * 60;
		this.currentFrameIndex = 0;
		this.paused = false;
		this.ended = false;
		this.category = category || 'atlas';
		this.atlas = atlas;
		if (atlas) {
			this.setAtlas(atlas);
			(group || sequence) && this.change({
				id: this.id,
				frameDuration: this.frameDuration,
				autoplay: this.autoplay,
				loop: this.loop,
				frame: this.frame,
			});
		}
	}

	flipX(isFlipped) {
		this.isFlipped = isFlipped;
	}

	setAtlas(atlas) {
		if (!atlas) return;
		this.sprites = atlas.sprites || atlas;
	}

	swap(id) {
		this.change({
			id,
			frame: this.currentFrameIndex,
			frameDuration: this.frameDuration,
			autoplay: this.autoplay,
			loop: this.loop,
		});
	}

	change({
		id = 'circle',
		group,
		sequence,
		frame,
		frameDuration,
		timeElapsed = 0,
		fps,
		autoplay,
		loop,
	}) {
		if (!this.sprites?.[ id ] || !this.atlas) {
			if (__DEBUG__ && this.atlas) console.warn('Sprite not found', id);
			return;
		}

		// setup id / group / state
		if (id !== undefined) {
			this.id = id;
			const splitted = this.id.split('/');
			this.sequence = splitted.pop();
			this.group = splitted.join('/');
		} else if (sequence !== undefined) {
			if (group !== undefined) this.group = group;
			this.sequence = sequence;
			this.id = this.group + '/' + this.sequence;
		}

		//	reset current sprite
		this.frames = this.sprites[ this.id ];
		this.frameCount = this.frames.length;
		this.currentFrameIndex = Math.min(frame || 0, this.frameCount - 1);
		this.frame = this.frames[ this.currentFrameIndex ];

		this.loop = !!loop;
		this.autoplay = !!autoplay;

		if (fps != null) this.frameDuration = 1000 / fps;
		else if (frameDuration != null) this.frameDuration = frameDuration;

		this.timeElapsed = timeElapsed;

		this.paused = !this.autoplay;

		if (this.frameCount < 2) this.end();
		else this.ended = false;
		this.onUpdate(this.frame);
	}

	end(remainingTime = 0) {
		this.ended = true;
		this.onEndOnce(this.frame, remainingTime);
		this.onEndOnce = NOOP;
		this.onEnd(this.frame, remainingTime);
	}

	play() {
		if (this.standBy) return;
		this.onStart(this.frame);
		this.paused = false;
		this.isReverse = false;
		this.ended = false;
	}

	playBackwards() {
		this.paused = false;
		this.isReverse = true;
		this.ended = false;
	}

	reset() {
		if (this.standBy) return;
		this.ended = false;
		this.paused = false;
		this.currentFrameIndex = 0;
	}

	resetFrame() {
		this.currentFrameIndex = 0;
		this.frame = this.frames[ this.currentFrameIndex ];
	}

	pause() {
		this.onPause(this.frame);
		this.paused = true;
	}

	nextFrame(remainingTime) {
		let nextFrameIndex = this.currentFrameIndex + 1;
		if (nextFrameIndex >= this.frameCount) {
			if (this.loop) {
				this.onEndLoop && this.onEndLoop(this.parent);
				nextFrameIndex = 0;
			} else {
				this.end(remainingTime);
				return true;
			}
		}

		if (nextFrameIndex === this.currentFrameIndex) return;
		this.currentFrameIndex = nextFrameIndex;
		this.frame = this.frames[ this.currentFrameIndex ];
		if (!this.loop && nextFrameIndex + 1 >= this.frameCount) {
			this.end(remainingTime);
			return true;
		}
	}

	previousFrame(remainingTime) {
		let nextFrameIndex = this.currentFrameIndex - 1;
		if (nextFrameIndex < 0) {
			if (this.loop) nextFrameIndex = this.frameCount - 1;
			else {
				this.end(remainingTime);
				return true;
			}
		}

		if (nextFrameIndex === this.currentFrameIndex) return;
		this.currentFrameIndex = nextFrameIndex;
		this.frame = this.frames[ this.currentFrameIndex ];
		if (!this.loop && nextFrameIndex - 1 < 0) {
			this.end(remainingTime);
			return true;
		}
	}

	setFrame(frame) {
		frame = Math.max(0, Math.min(frame, this.frameCount - 1));
		if (frame === this.currentFrameIndex) return;

		this.currentFrameIndex = frame;
		this.frame = this.frames[ this.currentFrameIndex ];
		if (this.loop) return;

		if (this.isReverse && frame === 0) this.end(0);
		else if (!this.isReverse && frame === (this.frameCount - 1)) this.end(0);
	}

	update(dt) {
		if (this.ended || this.paused) return;
		this.timeElapsed += dt;

		if (this.timeElapsed >= this.frameDuration) {
			let remainingTime = this.timeElapsed;
			const frames = Math.floor(this.timeElapsed / this.frameDuration);
			this.timeElapsed = this.timeElapsed - frames * this.frameDuration;
			for (let i = 0; i < frames; i++) {
				remainingTime -= this.frameDuration;
				const ended = this.isReverse
					? this.previousFrame(remainingTime)
					: this.nextFrame(remainingTime);
				if (ended) break;
			}
		}
	}

	destroy() {
		this.sprites = this.frames = this.frame = this.onUpdate = null;
	}
}
