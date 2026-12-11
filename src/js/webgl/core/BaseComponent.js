import { webgl } from './GL.js';

/// #if __DEBUG__
/// #code if (typeof globalThis.debugWebglComponentCount === 'undefined') globalThis.debugWebglComponentCount = 0;
/// #endif

const StringType = 'string';
const nameCounts = {};
let uid = 0;


export default class BaseComponent {
	constructor(props = {}) {
		this.isComponent = true;
		this.props = props;

		const m = this.usedMixins = [];
		m.dynamic = [];

		this.static = false;
		this.webgl = webgl;
		this.scene = null;
		this.parent = null;
		this.base = null;

		const c = this.children = [];
		c.dynamic = [];

		this.isInit = false;
		this.isDestroyed = false;
		this.uid = ++uid;

		if (!this.name) {
			if (this.props.name) {
				this.name = this.props.name;
			} else if (this.props.id) {
				this.name = this.props.id;
			} else {
				this.name = this.constructor.name;
				if (!nameCounts[ this.name ]) nameCounts[ this.name ] = 1;
				else ++nameCounts[ this.name ];
				if (nameCounts[ this.name ] > 1) this.name += '_' + (nameCounts[ this.name ] - 1);
			}
		}

		/// #if __DEBUG__
		/// #code this.guiItems = new Set();
		/// #code globalThis.debugWebglComponentCount++;
		/// #code this.log = (...args) => console.log('[GL.' + this.name + ']', ...args);
		/// #else
		this.log = () => {};
		/// #endif
	}


	triggerInit() {
		if (this.isInit) return;
		if (this.beforeInit) this.beforeInit();
		if (this.mixins) {
			const mixins = this.mixins;
			if (Array.isArray(mixins)) {
				for (let i = 0; i < mixins.length; i++) {
					let mixin = mixins[ i ];
					let opts;
					if (Array.isArray(mixin)) { opts = mixin[ 1 ]; mixin = mixin[ 0 ]; }
					this.useMixin(mixin, opts);
				}
			}
		}
		if (this.init) this.init();
		this.isInit = true;
		if (this.afterInit) this.afterInit();
		/// #if __DEBUG__
		/// #code if (this.devtools) this.devtools();
		/// #endif
	}


	bind(method) {
		this[ method ] = this[ method ].bind(this);
		return this[ method ];
	}


	useMixin(mixin, opts) {
		if (typeof mixin === StringType) {
			mixin = this.webgl.mixins?.[ mixin ];
			if (Array.isArray(mixin)) { opts = Object.assign({}, mixin[ 1 ], opts); mixin = mixin[ 0 ]; }
		}
		if (!mixin) return;
		(mixin.isMixin ? mixin : new mixin(opts ?? {})).use(this);
	}


	unuseMixin(mixin) {
		if (!mixin) return;
		mixin.unuse();
	}


	addObject3D(object) {
		if (this.base) this.base.add(object);
		return object;
	}


	removeObject3D(object) {
		if (this.base) this.base.remove(object);
		return null;
	}


	add(child, props = {}, mountTo) {
		if (!child) return;
		if (~this.children.indexOf(child)) return child;

		if (!child.isComponent) {
			child = new child(props);
		} else {
			props = child.props;
		}

		const currentParent = child.parent;
		if (currentParent) currentParent.remove(child);

		child.parent = this;

		if (this.scene) child.scene = this.scene;
		else if (this.isScene) child.scene = this;

		if (!child.isInit) child.triggerInit(props);

		if (!child.static) this.children.dynamic.push(child);
		this.children.push(child);

		if (child.base) {
			if (mountTo) mountTo.add(child.base);
			else if (this.base) this.base.add(child.base);
		}

		if (child.destroyed) { this.remove(child); return child; }

		if (this.isAttached) triggerAttached(this.scene, child);
		return child;
	}


	removeFromParent() {
		if (this.parent) this.parent.remove(this);
	}


	remove(child) {
		const index = this.children.indexOf(child);
		if (!~index) return;
		this.children.splice(index, 1);

		const dynIndex = this.children.dynamic.indexOf(child);
		if (~dynIndex) this.children.dynamic.splice(dynIndex, 1);

		child.parent = null;
		if (child.base) child.base.removeFromParent();
		triggerDetached(child);
		return null;
	}


	triggerUpdate() {
		if (!this.isInit) return;
		if (this.beforeUpdate) this.beforeUpdate();

		const mixins = this.usedMixins.dynamic;
		for (let i = 0, l = mixins.length; i < l; i++) {
			const mixin = mixins[ i ];
			if (mixin) mixin.update();
			if (this.isDestroyed) break;
			if (mixin.isDestroyed) { l--; i--; }
		}

		if (this.isDestroyed) return;
		if (this.update) this.update();

		if (this.isDestroyed) return;
		const children = this.children.dynamic;
		for (let i = 0, l = children.length; i < l; i++) {
			const child = children[ i ];
			if (child) child.triggerUpdate();
			if (!child) continue;
			if (child.isDestroyed) { l--; i--; }
		}

		if (this.isDestroyed) return;
		if (this.afterUpdate) this.afterUpdate();
	}


	destroy() {
		if (this.isDestroyed) return;
		if (this.beforeDestroy) this.beforeDestroy();

		for (let i = this.usedMixins.length - 1; i >= 0; i--) this.usedMixins[ i ].destroy();

		if (this.parent) this.parent.remove(this);

		for (let i = this.children.length - 1; i >= 0; i--) this.children[ i ].destroy();

		if (this.base) {
			for (let i = this.base.children.length - 1; i >= 0; i--) {
				this.base.remove(this.base.children[ i ]);
			}
			this.base.removeFromParent();
		}

		this.props = null;
		this.usedMixins = null;
		this.webgl = null;
		this.scene = null;
		this.parent = null;
		this.base = null;
		this.children = null;
		this.isDestroyed = true;

		/// #if __DEBUG__
		/// #code if (this.guiItems) {
		/// #code this.guiItems.forEach(v => v.dispose && v.dispose());
		/// #code this.guiItems.clear();
		/// #code this.guiItems = null;
		/// #code globalThis.debugWebglComponentCount--;
		/// #code }
		/// #endif
	}
}


BaseComponent.triggerAttached = triggerAttached;
function triggerAttached(scene, component) {
	const children = component.children;
	const mixins = component.usedMixins;
	if (component.isAttached) return;
	component.isAttached = true;
	component.scene = scene;
	if (component.attached) component.attached();
	for (let i = mixins.length - 1; i >= 0; i--) mixins[ i ].componentAttached(component);
	for (let i = children.length - 1; i >= 0; i--) triggerAttached(scene, children[ i ]);
}


BaseComponent.triggerDetached = triggerDetached;
function triggerDetached(component) {
	const children = component.children;
	const mixins = component.usedMixins;
	if (!component.isAttached) { component.scene = null; return; }
	for (let i = children.length - 1; i >= 0; i--) triggerDetached(children[ i ]);
	for (let i = mixins.length - 1; i >= 0; i--) mixins[ i ].componentDetached(component);
	component.isAttached = false;
	if (component.detached) component.detached();
	component.scene = null;
}
