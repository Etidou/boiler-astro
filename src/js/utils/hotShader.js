// Shader hot reload that also works in the render worker, where Vite has no HMR client.
// vite-plugin-glsl sends 'hotshader:update' over the dev socket, WebglHost forwards it as a
// 'hotShader' message, and the runtime calls applyHotShader().

const registry = new Map()

export default function hotShader(shader, type, id) {
    const obj = {
        shader,
        instances: import.meta.env.DEV ? new Set() : null,
        use,
        unuse(instance) { obj.instances?.delete(instance) },
        clear() { obj.instances?.clear() },
    }

    function use(el) {
        const instance = el.material || el
        instance[type] = obj.shader
        instance.needsUpdate = instance.uniformsNeedUpdate = true
        obj.instances?.add(instance)
        if (obj.instances && instance.onHotShaderUpdate) instance.onHotShaderUpdate(type, obj.shader)
        return instance
    }

    if (import.meta.env.DEV) registry.set(id, obj)

    return obj
}



export function applyHotShader(id, code) {
    const obj = registry.get(id)
    if (!obj) return

    obj.shader = code
    obj.instances.forEach(obj.use)
}
