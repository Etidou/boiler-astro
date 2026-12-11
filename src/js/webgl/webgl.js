import { createWebgl, webgl } from './core/GL.js'
import particlesPlugin from './plugins/particles/particlesPlugin.js'

import Scene from './components/Scene.js'

export default createWebgl({
    shaderChunks: import.meta.glob('./shaders/chunks/*.glsl', { eager: true }),

    setup() {
        const { $renderer } = webgl
        $renderer.setup({ antialias: true, alpha: true })
        particlesPlugin(webgl)
    },

    async preload() {
        const { $assets } = webgl
        const l = (id, opts) => $assets.load(id, opts)
        await Promise.all([
            l('bird-sprites', { type: 'spritesheet', srgb: false, nearest: true }),
        ])
        webgl.particles.init('bird-sprites')
    },

    // The runtime resizes and compiles every scene right after start()
    start() {
        const { $scenes } = webgl

        $scenes.main = new Scene()
        $scenes.main.init()
        webgl.particles.addTo($scenes.main.base)
    },

    update() {
        const { $scenes } = webgl
        const scene = $scenes.main
        if (!scene) return
        scene.update()
        webgl.particles.update()
    },

    render() {
        const { $scenes } = webgl
        const scene = $scenes.main
        if (!scene) return
        scene.render()
    }
})
