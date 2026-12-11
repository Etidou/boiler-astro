// Cubic-bezier easing factory (https://github.com/gre/bezier-easing, MIT) with named presets.

const NEWTON_ITERATIONS = 4;
const NEWTON_MIN_SLOPE = 0.001;
const SUBDIVISION_PRECISION = 0.0000001;
const SUBDIVISION_MAX_ITERATIONS = 10;

const kSplineTableSize = 11;
const kSampleStepSize = 1.0 / (kSplineTableSize - 1.0);

function A(aA1, aA2) { return 1.0 - 3.0 * aA2 + 3.0 * aA1; }
function B(aA1, aA2) { return 3.0 * aA2 - 6.0 * aA1; }
function C(aA1) { return 3.0 * aA1; }

function calcBezier(aT, aA1, aA2) {
	return ((A(aA1, aA2) * aT + B(aA1, aA2)) * aT + C(aA1)) * aT;
}

function getSlope(aT, aA1, aA2) {
	return 3.0 * A(aA1, aA2) * aT * aT + 2.0 * B(aA1, aA2) * aT + C(aA1);
}

function binarySubdivide(aX, aA, aB, mX1, mX2) {
	let currentX, currentT, i = 0;
	do {
		currentT = aA + (aB - aA) / 2.0;
		currentX = calcBezier(currentT, mX1, mX2) - aX;
		if (currentX > 0.0) aB = currentT;
		else aA = currentT;
	} while (Math.abs(currentX) > SUBDIVISION_PRECISION && ++i < SUBDIVISION_MAX_ITERATIONS);
	return currentT;
}

function newtonRaphsonIterate(aX, aGuessT, mX1, mX2) {
	for (let i = 0; i < NEWTON_ITERATIONS; ++i) {
		const currentSlope = getSlope(aGuessT, mX1, mX2);
		if (currentSlope === 0.0) return aGuessT;
		const currentX = calcBezier(aGuessT, mX1, mX2) - aX;
		aGuessT -= currentX / currentSlope;
	}
	return aGuessT;
}

function linearEasing(x) { return x; }

export function createBezierEasing(mX1, mY1, mX2, mY2) {
	if (!(0 <= mX1 && mX1 <= 1 && 0 <= mX2 && mX2 <= 1)) {
		throw new Error('bezier x values must be in [0, 1] range');
	}

	if (mX1 === mY1 && mX2 === mY2) return linearEasing;

	const sampleValues = new Float32Array(kSplineTableSize);
	for (let i = 0; i < kSplineTableSize; ++i) {
		sampleValues[i] = calcBezier(i * kSampleStepSize, mX1, mX2);
	}

	function getTForX(aX) {
		let intervalStart = 0.0;
		let currentSample = 1;
		const lastSample = kSplineTableSize - 1;

		for (; currentSample !== lastSample && sampleValues[currentSample] <= aX; ++currentSample) {
			intervalStart += kSampleStepSize;
		}
		--currentSample;

		const dist = (aX - sampleValues[currentSample])
			/ (sampleValues[currentSample + 1] - sampleValues[currentSample]);
		const guessForT = intervalStart + dist * kSampleStepSize;

		const initialSlope = getSlope(guessForT, mX1, mX2);
		if (initialSlope >= NEWTON_MIN_SLOPE) return newtonRaphsonIterate(aX, guessForT, mX1, mX2);
		if (initialSlope === 0.0) return guessForT;
		return binarySubdivide(aX, intervalStart, intervalStart + kSampleStepSize, mX1, mX2);
	}

	return function bezierEasing(x) {
		if (x === 0 || x === 1) return x;
		return calcBezier(getTForX(x), mY1, mY2);
	};
}

export const easings = {
	linear: [0.250, 0.250, 0.750, 0.750],
	inSine: [0.470, 0.000, 0.745, 0.715],
	outSine: [0.390, 0.575, 0.565, 1.000],
	inOutSine: [0.445, 0.050, 0.550, 0.950],
	inQuad: [0.550, 0.085, 0.680, 0.530],
	outQuad: [0.250, 0.460, 0.450, 0.940],
	inOutQuad: [0.455, 0.030, 0.515, 0.955],
	inCubic: [0.550, 0.055, 0.675, 0.190],
	outCubic: [0.215, 0.610, 0.355, 1.000],
	inOutCubic: [0.645, 0.045, 0.355, 1.000],
	inQuart: [0.895, 0.030, 0.685, 0.220],
	outQuart: [0.165, 0.840, 0.440, 1.000],
	inOutQuart: [0.770, 0.000, 0.175, 1.000],
	inQuint: [0.755, 0.050, 0.855, 0.060],
	outQuint: [0.230, 1.000, 0.320, 1.000],
	inOutQuint: [0.860, 0.000, 0.070, 1.000],
	inExpo: [0.950, 0.050, 0.795, 0.035],
	outExpo: [0.190, 1.000, 0.220, 1.000],
	inOutExpo: [1.000, 0.000, 0.000, 1.000],
	inCirc: [0.600, 0.040, 0.980, 0.335],
	outCirc: [0.075, 0.820, 0.165, 1.000],
	inOutCirc: [0.785, 0.135, 0.150, 0.860],
	outSwift: [0.55, 0, 0.1, 1],
	snap2: [0, 0.975, 0, 1],
	bounce: [.18, .89, .34, 1.76],
	bounce2: [0.865, -0.005, 0, 1.47],
	bounce3: [0.865, -0.005, 0, 1.64],
	bounce4: [0, 1.49, 0.105, 0.94],
	hardBounce: [0.070, 1.525, 0.360, 0.935],
	longKeyframe: [.49, .05, .32, 1.04],
	elastic: [0, .49, .205, 1],
};

const cache = new Map();
const linearEase = v => v;

export function bezier(a, b, c, d) {
	if (a == null) a = 'linear';

	if (Array.isArray(a)) {
		if (a.length === 4) [a, b, c, d] = a;
		else a = 'linear';
	}

	if (typeof a === 'string') {
		if (a === 'linear') return linearEase;
		const preset = easings[a];
		if (!preset) return linearEase;
		[a, b, c, d] = preset;
	}

	const cacheKey = a + ',' + b + ',' + c + ',' + d;
	if (cache.has(cacheKey)) return cache.get(cacheKey);
	const easing = createBezierEasing(a, b, c, d);
	cache.set(cacheKey, easing);
	return easing;
}
