import {
	Color,
	Quaternion,
	Vector2,
	Vector3,
	Vector4,
	Matrix4,
	Euler,
	MathUtils,
	Material
} from 'three';

let threePatched = false;


function poolify(Class, reset) {
	const pool = [];
	Class.get = function() {
		return pool.length ? pool.pop() : new Class();
	};
	Class.release = function(obj) {
		if (reset) reset(obj);
		pool.push(obj);
	};
	const proto = Class.prototype;
	proto.release = function() { Class.release(this); };
}


export function patchThree() {
	if (threePatched) return;
	addDamp();
	poolifyThreeClasses();
	patchMaterial();
	threePatched = true;
}


function patchMaterial() {
	Object.defineProperty(Material.prototype, 'onBeforeRenderCustom', {
		value: function onBeforeRender(renderer, scene, camera, geometry, object, group) {},
		writable: true
	});
	Object.defineProperty(Material.prototype, 'onAfterRenderCustom', {
		value: function onAfterRender(renderer, scene, camera, geometry, object, group) {},
		writable: true
	});
}


function poolifyThreeClasses() {
	poolify(Quaternion, quaternion => quaternion.set(0, 0, 0, 0));
	poolify(Color, color => color.setRGB(0, 0, 0));
	poolify(Vector2, vector => vector.setScalar(0));
	poolify(Vector3, vector => vector.setScalar(0));
	poolify(Vector4, vector => vector.setScalar(0));
	poolify(Euler, euler => euler.set(0, 0, 0, 'XYZ'));
	poolify(Matrix4);
}


function addDamp() {
	Object.defineProperty(Color.prototype, 'damp', {
		value: function damp(c, lambda, dt) {
			return this.lerp(c, 1 - Math.exp(-lambda * 0.05 * dt));
		}
	});

	Object.defineProperty(Vector2.prototype, 'damp', {
		value: function damp(v, lambda, dt) {
			return this.lerp(v, 1 - Math.exp(-lambda * 0.05 * dt));
		}
	});

	Object.defineProperty(Vector2.prototype, 'dampVectors', {
		value: function dampVectors(v1, v2, lambda, dt) {
			this.x = MathUtils.lerp(v1.x, v2.x, 1 - Math.exp(-lambda * 0.05 * dt));
			this.y = MathUtils.lerp(v1.y, v2.y, 1 - Math.exp(-lambda * 0.05 * dt));
			return this;
		}
	});

	Object.defineProperty(Vector3.prototype, 'damp', {
		value: function damp(v, lambda, dt) {
			return this.lerp(v, 1 - Math.exp(-lambda * 0.05 * dt));
		}
	});

	Object.defineProperty(Vector3.prototype, 'dampVectors', {
		value: function dampVectors(v1, v2, lambda, dt) {
			this.x = MathUtils.lerp(v1.x, v2.x, 1 - Math.exp(-lambda * 0.05 * dt));
			this.y = MathUtils.lerp(v1.y, v2.y, 1 - Math.exp(-lambda * 0.05 * dt));
			this.z = MathUtils.lerp(v1.z, v2.z, 1 - Math.exp(-lambda * 0.05 * dt));
			return this;
		}
	});

	Object.defineProperty(Vector4.prototype, 'damp', {
		value: function damp(v, lambda, dt) {
			return this.lerp(v, 1 - Math.exp(-lambda * 0.05 * dt));
		}
	});

	Object.defineProperty(Vector4.prototype, 'dampVectors', {
		value: function dampVectors(v1, v2, lambda, dt) {
			this.x = MathUtils.lerp(v1.x, v2.x, 1 - Math.exp(-lambda * 0.05 * dt));
			this.y = MathUtils.lerp(v1.y, v2.y, 1 - Math.exp(-lambda * 0.05 * dt));
			this.z = MathUtils.lerp(v1.z, v2.z, 1 - Math.exp(-lambda * 0.05 * dt));
			this.w = MathUtils.lerp(v1.w, v2.w, 1 - Math.exp(-lambda * 0.05 * dt));
			return this;
		}
	});

	Object.defineProperty(Quaternion.prototype, 'sdamp', {
		value: function sdamp(q, lambda, dt) {
			return this.slerp(q, 1 - Math.exp(-lambda * 0.05 * dt));
		}
	});
}


export function patchThreeRenderer(renderer) {
	if (!threePatched) patchThree();
	const renderLists = renderer.renderLists;
	if (renderLists._patched) return;
	renderLists._patched = true;
	const OGRenderListGet = renderLists.get;
	renderLists.get = function(scene, renderCallDepth) {
		const list = OGRenderListGet(scene, renderCallDepth);
		if (!list._patched) patchRenderList(list);
		return list;
	};
}


function patchRenderList(list) {
	list._patched = true;
	const OGPush = list.push;
	const OGUnshift = list.unshift;

	list.push = function push(object, geometry, material, groupOrder, z, group) {
		const forceOpaque = material.transparent && material.userData.forceOpaque;
		if (forceOpaque) material.transparent = false;
		OGPush(object, geometry, material, groupOrder, z, group);
		if (forceOpaque) material.transparent = true;
	};

	list.unshift = function push(object, geometry, material, groupOrder, z, group) {
		const forceOpaque = material.transparent && material.userData.forceOpaque;
		if (forceOpaque) material.transparent = false;
		OGUnshift(object, geometry, material, groupOrder, z, group);
		if (forceOpaque) material.transparent = true;
	};
}
