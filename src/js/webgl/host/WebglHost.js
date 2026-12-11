import baluchon from 'virtual:baluchon'

import { w } from '@utils/state/index.js'
import { QUALITY_NAMES, MAX_QUALITY } from '@utils/performance/QualityManager.js'

/// #if __DEBUG__
/// #code import { createGuiHost } from '@utils/debug/guiBridge.js'
/// #endif

// Main-thread side of the renderer. It moves the canvas to a worker when it can, or runs
// the same runtime inline, and feeds it the page state as one flat object of numbers.

const SAVED_QUALITY_KEY = 'webgl-quality'

// ?worker=0 keeps the renderer on the main thread, to compare the two modes
const FORCE_MAIN_THREAD = new URLSearchParams(location.search).get('worker') === '0'




// A canvas transfers only once: a worker that then fails to get a context leaves a blank page
function canRenderInWorker(canvas) {
    if (!canvas.transferControlToOffscreen || typeof OffscreenCanvas === 'undefined') return false

    // Module workers: Firefox before 114 has OffscreenCanvas but not { type: 'module' }
    let hasModuleWorker = false
    try {
        new Worker('blob://', { get type() { hasModuleWorker = true } }).terminate()
    } catch {}
    if (!hasModuleWorker) return false

    try {
        const gl = new OffscreenCanvas(1, 1).getContext('webgl2')
        if (!gl) return false
        gl.getExtension('WEBGL_lose_context')?.loseContext()
        return true
    } catch {
        return false
    }
}



function readSavedQuality() {
    try {
        const value = localStorage.getItem(SAVED_QUALITY_KEY)
        return value === null ? null : parseInt(value, 10)
    } catch {
        return null
    }
}



// Mirrors the QualityManager API that DebugManager and DeviceManager read
function createQualityProxy(send, savedQuality) {
    const level = Number.isInteger(savedQuality) ? savedQuality : MAX_QUALITY

    return {
        quality: level,
        fps: 0,
        fpsAverage: 0,
        refreshRate: 0,
        cpuTime: 0,
        gpuTime: 0,
        hasGpuTimer: false,

        fps$: w(0),
        quality$: w(level),
        cpuTime$: w(0),
        gpuTime$: w(0),
        refreshRate$: w(0),

        onQualityChange: null,
        onFpsUpdate: null,

        get qualityName() { return QUALITY_NAMES[this.quality] ?? 'UNKNOWN' },

        forceQuality(value) { send({ type: 'quality', force: value }) },
        hardReset() { send({ type: 'quality' }) },
    }
}




export default function createWebglHost({ canvas, time }) {
    const savedQuality = readSavedQuality()
    const listeners = {}
    const pending = []

    let worker = null
    let runtime = null
    let canvasRect = canvas.getBoundingClientRect()

    let resolveReady
    const ready = new Promise(resolve => { resolveReady = resolve })

    const quality = createQualityProxy(send, savedQuality)

    // Bound by DebugManager.createWebGLGUI, filled by the 'stats' message
    const rendererInfo = {
        info: {
            render: { calls: 0 },
            memory: { geometries: 0, textures: 0 },
            programs: { length: 0 },
        }
    }

    const inputs = {
        width: Math.max(1, canvasRect.width),
        height: Math.max(1, canvasRect.height),
        dpr: window.devicePixelRatio || 1,
        visible: !document.hidden,
        pointerX: 0,
        pointerY: 0,
        scrollY: window.scrollY,
        pressCount: 0,
    }

    let dirty = {}
    let hasDirty = false

    /// #if __DEBUG__
    window.__BALUCHON__ = baluchon
    const gui = window.DEV?.gui
    const handleGui = gui && !gui.disabled ? createGuiHost(send, gui.pages.webgl) : null
    /// #endif



    function send(message) {
        if (worker) worker.postMessage(message)
        else if (runtime) runtime.handle(message)
        else pending.push(message)
    }



    function setQuality(level) {
        if (level === quality.quality) return
        quality.quality = level
        quality.quality$.set(level)
        quality.onQualityChange?.(level)
    }



    function receive(message) {
        switch (message.type) {
            case 'ready':
                setQuality(message.quality)
                resolveReady(message)
                break

            case 'quality':
                setQuality(message.level)
                break

            case 'saveQuality':
                try { localStorage.setItem(SAVED_QUALITY_KEY, message.level) } catch {}
                break

            case 'stats':
                applyStats(message)
                break

            case 'event':
                listeners[message.name]?.forEach(fn => fn(message.detail))
                break

            // Never reject: the preloader must still leave
            case 'error':
                console.error('[webgl]', message.message)
                resolveReady(null)
                break

            /// #if __DEBUG__
            case 'gui':
                handleGui?.(message)
                break
            /// #endif
        }
    }



    function applyStats(stats) {
        quality.fps = stats.fps
        quality.fpsAverage = stats.average
        quality.refreshRate = stats.refreshRate
        quality.cpuTime = stats.cpuTime
        setQuality(stats.quality)

        rendererInfo.info.render.calls = stats.calls
        rendererInfo.info.memory.geometries = stats.geometries
        rendererInfo.info.memory.textures = stats.textures
        rendererInfo.info.programs.length = stats.programs

        quality.fps$.set(stats.fps)
        quality.cpuTime$.set(stats.cpuTime)
        quality.refreshRate$.set(stats.refreshRate)
        quality.onFpsUpdate?.(stats.fps, stats.average, stats.quality)
    }



    function createInitMessage(target) {
        return {
            type: 'init',
            canvas: target,
            inputs: { ...inputs },
            manifest: baluchon,
            baseUrl: new URL(import.meta.env.BASE_URL, document.baseURI).href,
            savedQuality,
        }
    }



    function startWorker() {
        const offscreen = canvas.transferControlToOffscreen()

        worker = new Worker(new URL('./webglWorker.js', import.meta.url), { type: 'module' })
        worker.onmessage = event => receive(event.data)
        worker.onerror = event => receive({ type: 'error', message: event.message })
        worker.postMessage(createInitMessage(offscreen), [offscreen])
    }



    // Three only enters the main bundle when the worker path cannot run
    async function startInline() {
        const [{ createWebglRuntime }, { default: config }] = await Promise.all([
            import('../core/GL.js'),
            import('../webgl.js'),
        ])

        runtime = createWebglRuntime(config, receive)
        runtime.handle(createInitMessage(canvas))

        for (let i = 0; i < pending.length; i++) runtime.handle(pending[i])
        pending.length = 0
    }



    // ─── inputs ────────────────────────────────────────────────────────────────

    function setInput(key, value) {
        if (inputs[key] === value) return
        inputs[key] = value
        dirty[key] = value
        hasDirty = true
    }



    // Posts once a frame, and only what changed
    function flush() {
        setInput('scrollY', window.scrollY)
        if (!hasDirty) return

        send({ type: 'inputs', values: dirty })
        dirty = {}
        hasDirty = false
    }



    // Layout is read on resize only, never once a frame
    function measure() {
        canvasRect = canvas.getBoundingClientRect()
        setInput('width', Math.max(1, canvasRect.width))
        setInput('height', Math.max(1, canvasRect.height))
        setInput('dpr', window.devicePixelRatio || 1)
    }



    function setPointer(clientX, clientY) {
        setInput('pointerX', ((clientX - canvasRect.left) / canvasRect.width) * 2 - 1)
        setInput('pointerY', -(((clientY - canvasRect.top) / canvasRect.height) * 2 - 1))
    }



    // Sent at once: the render loop must stop before the next frame, not at the next flush
    let isIntersecting = true

    function updateVisible() {
        setInput('visible', isIntersecting && !document.hidden)
        flush()
    }



    function listen() {
        // Capture, so a stopPropagation in the page cannot starve the scene
        const options = { passive: true, capture: true }

        new ResizeObserver(measure).observe(canvas)
        window.addEventListener('resize', measure)

        new IntersectionObserver(entries => {
            isIntersecting = entries[entries.length - 1].isIntersecting
            updateVisible()
        }).observe(canvas)
        document.addEventListener('visibilitychange', updateVisible)

        window.addEventListener('pointermove', e => setPointer(e.clientX, e.clientY), options)

        // pointercancel fires once the page scrolls under a finger, touchmove keeps going
        window.addEventListener('touchmove', e => {
            const touch = e.touches[0]
            if (touch) setPointer(touch.clientX, touch.clientY)
        }, options)

        // A counter loses no press between two frames
        window.addEventListener('pointerdown', () => setInput('pressCount', inputs.pressCount + 1), options)

        time.add(flush)

        if (import.meta.hot) {
            import.meta.hot.on('hotshader:update', data => send({ type: 'hotShader', ...data }))
        }
    }



    if (!FORCE_MAIN_THREAD && canRenderInWorker(canvas)) startWorker()
    else startInline()

    listen()


    return {
        ready,
        quality,
        rendererInfo,
        send,
        get isWorker() { return !!worker },

        on(name, fn) {
            (listeners[name] ??= []).push(fn)
        },
    }
}
