import { WebGLRenderer, SRGBColorSpace, Cache, ShaderChunk } from 'three'

import { TimeManager } from '../../utils/performance/TimeManager.js'
import QualityManager from '../../utils/performance/QualityManager.js'
import assetsPlugin from '../plugins/assets/assetsPlugin.js'
import loadKTX2 from '../plugins/assets/loadKTX2.js'

/// #if __DEBUG__
/// #code import { createGuiBridge } from '../../utils/debug/guiBridge.js'
/// #endif

/// #if __LOCAL_DEVELOPMENT__
/// #code import { applyHotShader } from '../../utils/hotShader.js'
/// #endif

// Everything under webgl/ runs in the render worker or, as a fallback, on the main thread.
// No window, document or localStorage here: the page sends its state through messages.

// Pixel ratio per quality level, VERYLOW to ULTRA
export const QUALITY_RATIOS = [0.5, 0.75, 1, 1.5, 2, 2]
const MAX_DPR = 2

// Caps the drawing buffer: a 1440p screen at dpr 2 would otherwise draw 14.7M pixels
const MAX_PIXEL_COUNT = 2560 * 1600

export const webgl = {
    $renderer: null,
    $time: null,
    $quality: null,
    $scenes: {},
    $assets: null,
    $gui: null,
    $emit: null,

    // Page state, written only by the 'inputs' message
    $viewport: {
        width: 1,
        height: 1,
        dpr: 1,
        visible: true,
        pointerX: 0,
        pointerY: 0,
        scrollY: 0,
        pressCount: 0,
    },
}

export function createWebgl(config) {
    return config
}




// One runtime for both threads. `post` sends a message to the page: self.postMessage in
// the worker, a direct call to the host on the main thread.
export function createWebglRuntime(config, post) {
    const time = new TimeManager()
    const viewport = webgl.$viewport
    let quality = null
    let isReady = false
    let needsResize = false

    webgl.$time = time
    webgl.$emit = (name, detail) => post({ type: 'event', name, detail })


    async function init(data) {
        const startTime = performance.now()
        Object.assign(viewport, data.inputs)

        Cache.enabled = true
        registerShaderChunks(config.shaderChunks)

        webgl.$renderer = createRendererWrapper(data.canvas, onContextLost)
        assetsPlugin(webgl, data.baseUrl)
        webgl.$assets.setManifest(data.manifest)

        /// #if __DEBUG__
        /// #code webgl.$gui = createGuiBridge(post)
        /// #endif

        config.setup?.()
        loadKTX2.detectSupport(webgl.$renderer.instance)

        quality = webgl.$quality = new QualityManager({
            time,
            savedQuality: data.savedQuality,
            onSave: level => post({ type: 'saveQuality', level }),
        })

        quality.onQualityChange = level => {
            resizeRenderer()
            post({ type: 'quality', level })
        }

        /// #if __DEBUG__
        /// #code quality.onFpsUpdate = postStats
        /// #endif

        await config.preload?.()
        config.start?.()
        resize()
        await warmUp()

        time.add(frame)
        isReady = true
        setVisible(viewport.visible)

        post({ type: 'ready', quality: quality.quality, startupMs: performance.now() - startTime })
    }



    // Compiles every program before the first visible frame. Without it each material
    // compiles synchronously on its first draw (cartier: 103 compiles froze a cold load 7.8s).
    async function warmUp() {
        const renderer = webgl.$renderer.instance
        const jobs = []

        for (const key in webgl.$scenes) {
            const scene = webgl.$scenes[key]
            if (scene?.base && scene.camera?.base) {
                jobs.push(renderer.compileAsync(scene.base, scene.camera.base))
            }
        }

        await Promise.all(jobs)

        // The first draw also uploads the textures and buffers
        config.update?.()
        config.render?.()
    }



    function frame() {
        const cpuStart = performance.now()

        if (needsResize) resize()

        config.update?.()
        config.render?.()

        quality.setCpuTime(performance.now() - cpuStart)
    }



    function getPixelRatio() {
        const { width, height, dpr } = viewport
        let ratio = Math.min(QUALITY_RATIOS[quality.quality] ?? 1, dpr, MAX_DPR)

        const count = width * height * ratio * ratio
        if (count > MAX_PIXEL_COUNT) ratio *= Math.sqrt(MAX_PIXEL_COUNT / count)

        return ratio
    }



    function resizeRenderer() {
        webgl.$renderer.resize(viewport.width, viewport.height, getPixelRatio())
    }



    function resize() {
        needsResize = false
        resizeRenderer()

        for (const key in webgl.$scenes) {
            webgl.$scenes[key]?.resize?.()
        }
    }



    function setVisible(visible) {
        quality?.setVisible(visible)
        if (!isReady) return

        if (visible) time.start()
        else time.stop()
    }



    function applyInputs(values) {
        const sizeChanged = ('width' in values && values.width !== viewport.width)
            || ('height' in values && values.height !== viewport.height)
            || ('dpr' in values && values.dpr !== viewport.dpr)

        Object.assign(viewport, values)

        // Applied at the start of the next frame, so a burst of resize events costs one resize
        if (sizeChanged) needsResize = true
        if ('visible' in values) setVisible(values.visible)
    }



    // No restore: a page without WebGL beats a page that flickers
    function onContextLost() {
        time.stop()
        post({ type: 'error', message: 'WebGL context lost' })
    }



    /// #if __DEBUG__
    function postStats(fps, average, level) {
        const info = webgl.$renderer.instance.info

        post({
            type: 'stats',
            fps,
            average,
            quality: level,
            refreshRate: quality.refreshRate,
            cpuTime: quality.cpuTime,
            calls: info.render.calls,
            geometries: info.memory.geometries,
            textures: info.memory.textures,
            programs: info.programs?.length ?? 0,
        })
    }
    /// #endif



    function handle(message) {
        switch (message.type) {
            case 'init':
                init(message).catch(error => {
                    post({ type: 'error', message: error?.stack ?? String(error) })
                })
                break

            case 'inputs':
                applyInputs(message.values)
                break

            case 'quality':
                if (message.force !== undefined) quality?.forceQuality(message.force)
                else quality?.hardReset()
                break

            /// #if __DEBUG__
            case 'guiEvent':
                webgl.$gui?.dispatch(message.id, message.value)
                break
            /// #endif

            /// #if __LOCAL_DEVELOPMENT__
            case 'hotShader':
                applyHotShader(message.id, message.code)
                break
            /// #endif
        }
    }


    return { handle }
}




function registerShaderChunks(chunks) {
    if (!chunks) return

    for (const [path, mod] of Object.entries(chunks)) {
        const id = path.split('/').pop().slice(0, -5)
        ShaderChunk[id] = mod.default ?? mod
    }
}




// canvas is an HTMLCanvasElement on the main thread, an OffscreenCanvas in the worker
function createRendererWrapper(canvas, onContextLost) {
    let _renderer = null
    let width = 0
    let height = 0
    let ratio = 0
    const resizeCallbacks = []

    function emitResize() {
        const w = _renderer.domElement.width
        const h = _renderer.domElement.height
        for (let i = 0; i < resizeCallbacks.length; i++) resizeCallbacks[i](w, h)
    }

    return {
        get instance() { return _renderer },
        get drawingBufferWidth() { return _renderer ? _renderer.domElement.width : 0 },
        get drawingBufferHeight() { return _renderer ? _renderer.domElement.height : 0 },

        setup(options = {}) {
            _renderer = new WebGLRenderer({
                canvas,
                powerPreference: 'high-performance',
                ...options
            })

            _renderer.outputColorSpace = SRGBColorSpace

            // The check reads each program status right after its link: every compile turns synchronous
            _renderer.debug.checkShaderErrors = __DEBUG__

            canvas.addEventListener('webglcontextlost', onContextLost)
        },

        // CSS sizes the canvas element, and an OffscreenCanvas has no style to write
        resize(w, h, r) {
            if (!_renderer) return
            if (w === width && h === height && r === ratio) return

            width = w
            height = h
            ratio = r
            _renderer.setDrawingBufferSize(w, h, r)
            emitResize()
        },

        onResize(fn) {
            resizeCallbacks.push(fn)
            return () => {
                const i = resizeCallbacks.indexOf(fn)
                if (~i) resizeCallbacks.splice(i, 1)
            }
        }
    }
}
