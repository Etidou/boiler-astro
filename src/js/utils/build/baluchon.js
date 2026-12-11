/* eslint-disable no-unused-vars */

// Shortcut functions that mirror @mm56/baluchon/config shortcuts.
// These produce config objects read by the baluchon build tool.
// No runtime effect — build config only.

const ALIASES = { tp: 'texturePacker', ktx: 'basis' }

function shortcut(name) {
    const processor = ALIASES[name] ?? name
    return (input, opts) => {
        if (!input && !opts) return processor
        return { input, processor, ...(opts ?? {}) }
    }
}


export const tp = shortcut('tp')       // → texturePacker (basis/ktx2 compression)
export const gltf = shortcut('gltf')   // → draco compression
export const copy = shortcut('copy')   // → plain copy
export const img = shortcut('img')     // → image processing
export const audio = shortcut('audio') // → audio encoding
export const basis = shortcut('basis') // → basis/ktx2 direct
export const resize = (input, opts) => ({
    input,
    processor: 'resize',
    ...(opts ?? {})
})

// Convenience: baked tp with basis preset + hq mipmaps
export const btp = (f, o = {}, b = {}) =>
    tp(f, { ...o, basis: { hq: true, mipmaps: true, flipY: true, ...b } })
