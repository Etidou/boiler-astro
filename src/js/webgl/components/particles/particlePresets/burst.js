import { DEFAULT_BIRD_PALETTE_FX } from '../birdPalette.js';

// Minimal example preset — radial burst reusing whatever sprite id is passed
// (defaults to the 'bird' animation's first frame since that's the only
// spritesheet currently in this boilerplate).
export default {
    particleEmitted(particle, opts) {
        if (opts.position) particle.position.copy(opts.position);

        particle.spriteId = opts.sprite ?? 'bird';
        particle.spriteFrame = 0;
        particle.billboard = true;
        particle.duration = opts.duration ?? 600;
        particle.fx = opts.fx ?? DEFAULT_BIRD_PALETTE_FX;

        const scale = opts.scale ?? 0.3;
        particle.scaleFrom.setScalar(scale);
        particle.scaleTo.setScalar(scale * 1.6);

        particle.alphaFrom = 1;
        particle.alphaTo = 0;

        const angle = Math.random() * Math.PI * 2;
        const speed = opts.speed ?? 2;
        particle.velocity.set(Math.cos(angle) * speed, Math.sin(angle) * speed, 0);
        particle.velocityDrag.setScalar(speed * 2);
    },
};
