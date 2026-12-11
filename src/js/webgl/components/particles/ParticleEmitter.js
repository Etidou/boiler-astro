
import BaseComponent from '../../core/BaseComponent.js';
import Particle from './Particle.js';

const DEFAULTCOUNT = 150;
const presets = {};

let emittersCount = 0;
let particlesCount = 0;

export function getEmittersCount() {
	return emittersCount;
}

export function getParticlesCount() {
	return particlesCount;
}

export function registerPreset(presetName, preset) {
	if (!preset) preset = {};
	presets[ presetName ] = preset;
}

export default class ParticleEmitter extends BaseComponent {
	constructor(props) {
		super(props);
		if (props.batcher) props.batchers = { default: props.batcher };
		this.count = props.count || DEFAULTCOUNT;
		// console.log(this.count);
		this.dead = new Array(this.count).fill(0).map(() => new Particle({}));
		this.alive = [];
		this.killScratch = [];
		this.batchers = props.batchers || {};
		this.paused = false;
		emittersCount++;
	}

	emit(presetName, presetOptions = {}, batcherName) {
		if (typeof presetOptions === 'number') {
			presetOptions = { amount: presetOptions };
		}

		let amount = presetOptions.amount = presetOptions.amount || 1;
		const preset = presets[ presetName ];
		if (!preset) return;

		if (preset.beforeAlloc) {
			preset.beforeAlloc(presetOptions);
		}

		if (presetOptions.amount <= 0) return;
		if (presetOptions.amount) amount = presetOptions.amount;

		const batcher = this.batchers[ batcherName ] || this.batchers.default;

		const particles = this.alloc(amount);


		if (preset.beforeEmit) {
			preset.beforeEmit(presetOptions, particles);
		}

		for (let i = particles.length - 1; i >= 0; i--) {
			if (!particles[ i ].alive) particlesCount++;
			this.alive.push(particles[ i ]);
			particles[ i ].emit(batcher, preset, presetOptions, i);
		}
	}

	update(dt) {
		if (this.paused) return;
		const alive = this.alive;
		const killable = this.killScratch;
		killable.length = 0;

		// Compact in place: alive keeps its emit order, which alloc() needs to steal the oldest
		let write = 0;
		for (let i = 0, l = alive.length; i < l; i++) {
			const particle = alive[ i ];
			particle.update(dt);
			if (particle.killable) {
				killable.push(particle);
				this.dead.push(particle);
				particlesCount--;
			} else {
				alive[ write++ ] = particle;
			}
		}
		alive.length = write;

		for (let i = 0; i < killable.length; i++) {
			killable[ i ].kill();
		}
	}

	alloc(amount) {
		const dead = this.dead;
		const alive = this.alive;
		let newParticles = [];

		let needed = amount;
		if (dead.length > 0) newParticles = dead.splice(0, needed);
		needed -= newParticles.length;
		if (needed > 0) newParticles = newParticles.concat(alive.splice(0, needed));
		return newParticles;
	}

	killAll() {
		for (let i = this.alive.length - 1; i >= 0; i--) {
			this.alive[ i ].kill();
			// TODO: batch array instructions
			this.dead.push(this.alive[ i ]);
			this.alive.splice(i, 1);
			particlesCount--;
		}
	}

	registerPreset(presetName, preset) {
		registerPreset(presetName, preset);
	}
}
