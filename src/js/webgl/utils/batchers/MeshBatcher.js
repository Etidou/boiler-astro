import {
	DynamicDrawUsage,
	InstancedBufferGeometry,
	InterleavedBufferAttribute,
	Object3D,
	PlaneGeometry,
	StaticDrawUsage,
	Mesh,
	MeshBasicMaterial,
	InstancedInterleavedBuffer,
	Matrix4,
	Vector3,
} from 'three';

import { pack3NormToFloat } from '../../../utils/math/pack.js';
import BatchedInstanceBase from './instance/mesh/BatchedInstanceBase.js';
import BaseComponent from '../../core/BaseComponent.js';

const arr = [];
const BLUEPRINT = new PlaneGeometry();
const T_OBJ = new Object3D();
const vec3a = new Vector3();
const vec3b = new Vector3();
const projScreenMatrix = new Matrix4();
T_OBJ.matrixAutoUpdate = false;

const DEFAULT_INSTANCE_ATTRIBUTES = {
	instancePos: { size: 3 },
	instanceQt: { size: 4 },
	instanceScl: { size: 3 },
	instanceColor: { size: 1 },
	instanceAlpha: { size: 1 }
};

const ATTR_CALLBACKS = [ 'setX', 'setXY', 'setXYZ', 'setXYZW' ];

export default class MeshBatcher extends BaseComponent {
	// Global properties
	base = null;
	isMeshBatcher = true;
	isDisposed = false;
	needsUpdate = false;

	// Instance management
	layers = [];
	maxCount = 200;
	activeCount = 0;
	attributes = {};

	// Mesh definition
	geometry = null;
	material = null;
	materialParams = null;

	init() {
		const props = this.props;
		// Globally register the batcher
		if (props.name) MeshBatcher.registerBatcher(props.name, this);

		//  Global properties
		this.maxCount = props.maxCount ?? props.count ?? this.maxCount;
		this.updateAttributes = this.updateAttributes.bind(this);
		this.instanceData = [];
		this.aliveInstances = new Set();
		this.deadInstances = new Set();
		this.released = [];

		this.sortFunc = props.sort ?? false;
		this.customSort = props.customSort ?? null;
		this.needsSort = false;

		this.initGeometry();
		this.initMaterial();
		this.initAttributes();

		// Init base mesh
		this.base = new Mesh(this.geometry, this.material);
		this.base.matrixAutoUpdate = false;
		if (props.renderOrder) this.base.renderOrder = props.renderOrder; 0;
		this.base.frustumCulled = !!props.frustumCulled;

		this.initInstances();

		// Debug - will be used to count the number of active sprites
		/// #if __DEBUG__
		/// #code this.prevCount = 0
		/// #code globalThis.debugWebglBatchInstanceCount = 0
		/// #endif

		this.bindAttributes();
	}



	// A dynamic batcher rewrites its instances every frame. A static one only when needsUpdate is set.
	setDynamic(dynamic = true) {
		this.dynamic = !!dynamic;
		this.buffer.setUsage(dynamic ? DynamicDrawUsage : StaticDrawUsage);
		this.needsUpdate = true;
	}


	// Override this method in specific batchers
	initGeometry() {
		const props = this.props;

		// Init geometry + instanced attributes
		this.geometry = new InstancedBufferGeometry();
		this.geometry.index = props.geometry?.index ?? BLUEPRINT.index;
		this.geometry.attributes.position = props.geometry?.attributes.position ?? BLUEPRINT.attributes.position;
		this.geometry.attributes.normal = props.geometry?.attributes.normal ?? BLUEPRINT.attributes.normal;
		this.geometry.attributes.uv = props.geometry?.attributes.uv ?? BLUEPRINT.attributes.uv;
	}


	// Override this method in specific batchers
	initMaterial() {
		const props = this.props;

		this.materialParams = Object.assign({}, props.materialParams || {});

		if (props.material && props.material.isBatchedMaterial) {
			this.material = props.material;
		} else if (props.material) {
			this.material = new props.material(this.materialParams || {});
		} else {
			this.material = new MeshBasicMaterial({
				transparent: true,
				...this.materialParams,
			});
		}

		this.material = toBatchedMaterial(this.material);
	}



	initAttributes() {
		for (const name in DEFAULT_INSTANCE_ATTRIBUTES) {
			const i = DEFAULT_INSTANCE_ATTRIBUTES[ name ];
			this.addAttribute(name, i.size);
		}
	}



	initInstances() {
		this.instanceData = Array(this.maxCount).fill().map(() => {
			const instance = new BatchedInstanceBase({ batcher: this });
			this.deadInstances.add(instance);
			return instance;
		});
	}



	bindAttributes() {
		// Compute stride
		this.stride = 0;

		for (const name in this.attributes) {
			// Remove the attribute if it already exists
			if (name in this.geometry.attributes) {
				this.geometry.deleteAttribute(name);
			}

			this.stride += this.attributes[ name ].size;
		}

		this.array = new Float32Array(this.maxCount * this.stride);
		!this.buffer && (this.buffer = new InstancedInterleavedBuffer(this.array, this.stride));
		this.buffer.array = this.array;
		this.buffer.count = this.array.length / this.stride;

		this.setDynamic(this.props.dynamic ?? true);

		// Add interleaved attributes to the geometry
		let i = 0;
		for (const name in this.attributes) {
			const obj = this.attributes[ name ];
			if (obj.attr) {
				obj.attr.data = null;
				obj.attr = null;
			}
			const attr = obj.attr = new InterleavedBufferAttribute(this.buffer, obj.size, i, obj.normalized);
			obj.fn = obj.attr[ ATTR_CALLBACKS[ obj.size - 1 ] ].bind(obj.attr);
			this.geometry.setAttribute(name, attr);

			i += obj.size;
		}
	}



	addAttribute(name, size, normalized = false) {
		if (name in this.attributes) {
			console.warn(`Attribute "${ name }" already exists`);
			return;
		}

		this.attributes[ name ] = {
			size,
			attr: null,
			normalized
		};
	}



	removeAttribute(name) {
		if (name in this.geometry.attributes) {
			this.geometry.deleteAttribute(name);
		}

		if (name in this.attributes) {
			this.attributes[ name ].attr && (
				this.attributes[ name ].attr.data = null,
				this.attributes[ name ].attr = null
			);

			delete this.attributes[ name ];
		}
	}



	// Populate the attribute with the data from a BatchMeshInstance
	updateAttributes(i) {
		// Do not update the instance if it's not visible
		if (!i || !i.isAlive || !i.visible || i.alpha < 0.001) return;

		i.update();

		const {
			instancePos,
			instanceQt,
			instanceScl,
			instanceColor,
			instanceAlpha,
		} = this.attributes;

		const parent = i.worldParent;

		let position = i.position;
		let quaternion = i.quaternion;
		let scale = i.scale;

		const index = this.activeCount++;
		const color = i.color;


		if (parent) {
			T_OBJ.matrix.compose(position, quaternion, scale);
			T_OBJ.applyMatrix4(parent.matrixWorld);

			position = T_OBJ.position;
			quaternion = T_OBJ.quaternion;
			scale = T_OBJ.scale;
		}
		instancePos?.fn(index, position.x, position.y, position.z);
		instanceQt?.fn(index, quaternion.x, quaternion.y, quaternion.z, quaternion.w);
		instanceScl?.fn(index, scale.x, scale.y, scale.z);
		instanceColor?.fn(index, pack3NormToFloat(color.r, color.g, color.b));
		instanceAlpha?.fn(index, i.alpha);
	}



	get({ count = 1, ...props } = {}, instances = []) {
		const maxInstanceToGet = Math.min(this.deadInstances.size, count);


		/// #if __DEBUG__
		if (maxInstanceToGet === 0) {
			console.warn(`No more instances available in the batcher "${ this.props.name }"`);

			return null;
		}
		/// #endif

		for (let i = 0; i < maxInstanceToGet; i++) {
			const [ instance ] = this.deadInstances;

			instance.isAlive = true;

			instance.setValues(props);
			instances.push(instance);
			this.aliveInstances.add(instance);
			this.deadInstances.delete(instance);
		}

		this.needsUpdate = true;

		return instances.length === 1 ? instances[ 0 ] : instances;
	}



	release(instance) {
		this.aliveInstances.delete(instance);
		this.released.push(instance);
		instance.isAlive = false;
		this.needsUpdate = true;
	}


	addInstance(instance) {
		this.aliveInstances.add(instance);
		this.needsUpdate = true;
	}


	removeInstance(instance) {
		this.aliveInstances.delete(instance);
		this.needsUpdate = true;
	}



	// Batchers aren't added to the scene tree — they're updated manually every
	// frame by the owning plugin (see webgl/plugins/particles/particlesPlugin.js),
	// same pattern used for meshbatcher's mesh (this.base).
	updateBatcher() {
		if (!this.buffer || (!this.dynamic && !this.needsUpdate)) return;
		this.needsUpdate = false;
		const needsSort = this.needsSort;
		const prevCount = this.activeCount;

		for (const instance of this.released) {
			this.deadInstances.add(instance);
		}

		this.released.length = 0;
		this.activeCount = 0;

		arr.length = 0;
		for (const inst of this.aliveInstances) arr.push(inst);

		// Sort the instances
		if (this.needsSort) {
			this.needsSort = false;

			const cam = this.props.camera;

			if (cam) {
				projScreenMatrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);

				if (this.sortFunc) {
					if (this.customSort) {
						this.customSort(arr);
					} else {
						arr.sort(this.sort.bind(this));
					}
				}

				// Clear the set before adding the sorted instances
				this.aliveInstances.clear();
			}
		}

		for (let i = 0; i < arr.length; i++) {
			const instance = arr[ i ];

			needsSort && this.aliveInstances.add(instance);

			if (instance.isAlive) {
				this.updateAttributes(instance);
			}
		}


		// Set the number of instance to draw
		this.geometry.instanceCount = this.activeCount;

		// Upload only the live instances: a full upload sends maxCount * stride floats every frame
		if (this.activeCount > 0 || prevCount > 0) {
			this.buffer.clearUpdateRanges();
			this.buffer.addUpdateRange(0, this.activeCount * this.stride);
			this.buffer.needsUpdate = true;
		}

		// Do not render the batcher if there is no active instances
		this.base.visible = this.activeCount > 0;

		// Debug - Update the global number of active instances
		/// #if __DEBUG__
		/// #code globalThis.debugWebglBatchInstanceCount += this.activeCount - this.prevCount
		/// #code this.prevCount = this.activeCount
		/// #endif
	}



	update() {
		if (this.customUpdateWatcher) return;

		this.updateBatcher();
	}


	sort(a, b) {
		const zA = vec3a.copy(a.position).applyMatrix4(projScreenMatrix);
		const zB = vec3b.copy(b.position).applyMatrix4(projScreenMatrix);

		return zA.z - zB.z;
	}



	dispose(opts = {}) {
		if (this.isDisposed) return;
		if (this.geometry) {
			for (const name in this.attributes) {
				this.removeAttribute(name);
			}

			this.geometry.dispose();
		}

		if (opts.material && this.material) this.material.dispose();

		this.isDisposed = true;
		this.geometry = null;
	}



	destroy() {
		// Unregister the batcher
		MeshBatcher.unregisterBatcher(this.props.name, this);
		this.material = this.geometry = this.buffer = this.array = this.attributes = null;
		this.layers.length = 0;
		super.destroy();
	}
}

MeshBatcher.batchers = {};

MeshBatcher.unregisterBatcher = function (name, batcher) {
	if (MeshBatcher.batchers[ name ] !== batcher) return;
	MeshBatcher.batchers[ name ] = null;
};

MeshBatcher.registerBatcher = function (name, batcher) {
	/// #if __DEBUG__
	if (MeshBatcher.batchers[ name ] != null) {
		console.warn(`A batcher named "${ name }" already exists`);
		return;
	}
	/// #endif
	MeshBatcher.batchers[ name ] = batcher;
};


export function toBatchedMaterial(material) {
	if (material.isBatchedMaterial) return material;

	material.isBatchedMaterial = true;
	material.transparent = true;

	material.onBeforeCompile = (shader) => {
		if (!shader.defines) shader.defines = {};
		shader.defines.USE_MESHBATCHER = '';
		shader.defines.USE_INSTANCING = '';

		shader.vertexShader = shader.vertexShader.replace('#include <common>', /*glsl*/`
			#include <common>
			#include <conditionals>
			#include <float_packing>
			#include <get_instance_matrix>
			#include <meshbatcher_pars_vertex>
		`);

		shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', /*glsl*/`
			#include <uv_vertex>
			#include <meshbatcher_vertex>
		`);

		shader.fragmentShader = shader.fragmentShader.replace('#include <uv_pars_fragment>', /*glsl*/`
			#include <uv_pars_fragment>
			#include <meshbatcher_pars_fragment>
		`);

		shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', /*glsl*/`
			#include <color_fragment>
			#include <meshbatcher_fragment>
		`);


		/// #if __DEBUG__
		// Add exception for normal material only on debug mode
		if (shader.shaderID === 'normal') {
			shader.fragmentShader = shader.fragmentShader.replace('}', `
				#ifdef USE_MESHBATCHER

					gl_FragColor *= vInstanceColor;

				#endif

				}
			`);
		}
		/// #endif
	};

	return material;
}
