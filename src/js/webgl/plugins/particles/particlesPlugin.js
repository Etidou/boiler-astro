import { AdditiveBlending, NormalBlending, Vector3 } from 'three'

import { webgl } from '../../core/GL.js'
import SpriteBatcher from '../../utils/batchers/SpriteBatcher.js'
import ParticleEmitter from '../../components/particles/ParticleEmitter.js'
import SpriteInstance from '../../components/Sprites/SpriteInstance.js'
import { randomBirdPalette, BIRD_BASE_HUES_UNIFORM } from '../../components/particles/birdPalette.js'

const presetModules = import.meta.glob('../../components/particles/particlePresets/*.js', { eager: true })

let initialized = false
const batchers = {}
let emitter = null


// Creates the shared sprite batchers + particle pool, and auto-registers
// every preset under components/particles/particlePresets/. Must run after
// the target spritesheet has been loaded (webgl.$assets.spritesheets[atlasId]).
function init(atlasId = 'bird-sprites') {
    if (initialized) return
    initialized = true

    const atlas = webgl.$assets.spritesheets[atlasId]
    const renderOrder = webgl.$store?.renderOrder?.sprites ?? 1

    const specs = {
        normal:          { count: 200,  blending: NormalBlending,   depthTest: true,  depthWrite: false },
        emissive:        { count: 2000, blending: AdditiveBlending, depthTest: true,  depthWrite: false },
        noDepthEmissive: { count: 200,  blending: AdditiveBlending, depthTest: false, depthWrite: false },
        noDepth:         { count: 200,  blending: NormalBlending,   depthTest: false, depthWrite: false },
    }

    for (const name in specs) {
        const { count, blending, depthTest, depthWrite } = specs[name]
        const batcher = new SpriteBatcher({
            atlas,
            count,
            renderOrder,
            useVec3Fx: true,
            materialParams: {
                blending, depthTest, depthWrite, usePaletteRecolor: true,
                uniforms: { uBaseHues: BIRD_BASE_HUES_UNIFORM },
            },
        })
        batcher.triggerInit()
        batchers[name] = batcher
    }

    emitter = new ParticleEmitter({ batchers, count: 3000 })

    for (const path in presetModules) {
        const name = path.split('/').pop().replace(/\.js$/, '')
        const preset = presetModules[path]
        emitter.registerPreset(name, preset.default ?? preset)
    }

    /// #if __DEBUG__
    createDebugGUI()
    /// #endif
}


/// #if __DEBUG__
// Approximates what the recolor shader converges each zone towards (s=1, l=0.5) so a
// hue roll can be eyeballed as an actual color swatch in the console instead of a raw
// degree number. Not pixel-perfect — the real result also depends on that pixel's
// original chroma/lightness — but close enough to judge if a roll reads vivid or dull.
function hueToHex(hue) {
    const h = hue * 6
    const x = 1 - Math.abs((h % 2) - 1)

    let rgb
    if (h < 1) rgb = [ 1, x, 0 ]
    else if (h < 2) rgb = [ x, 1, 0 ]
    else if (h < 3) rgb = [ 0, 1, x ]
    else if (h < 4) rgb = [ 0, x, 1 ]
    else if (h < 5) rgb = [ x, 0, 1 ]
    else rgb = [ 1, 0, x ]

    return '#' + rgb.map(c => Math.round(c * 255).toString(16).padStart(2, '0')).join('')
}


// Random position within the camera's visible frustum at depth `z`, instead of a fixed
// +/-2/+/-1 range that only happened to fit the frustum at whatever aspect ratio this was
// tuned on — narrower viewports (portrait/mobile) clip a chunk of that range off-screen.
// MARGIN shrinks the usable area a bit to leave room for the sprite's own size.
const RANDOM_POSITION_MARGIN = 0.7

function randomVisiblePosition(z) {
    const camera = webgl.$scenes?.main?.camera?.base

    if (!camera) return new Vector3((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 2, z)

    const distance = camera.position.z - z
    const halfHeight = distance * Math.tan((camera.fov * Math.PI / 180) / 2) * RANDOM_POSITION_MARGIN
    const halfWidth = halfHeight * camera.aspect

    return new Vector3((Math.random() * 2 - 1) * halfWidth, (Math.random() * 2 - 1) * halfHeight, z)
}


function createDebugGUI() {
    const gui = webgl.$gui
    if (!gui) return

    const folder = gui.addFolder({ title: 'Particles', expanded: false })

    folder.addButton({ title: 'Emit burst' }).on('click', () => {
        emit('burst', {
            batcherID: 'emissive',
            amount: 15,
            position: new Vector3(-1, 0, 0.9),
            scale: 0.5,
            speed: 3,
        })
    })

    folder.addButton({ title: 'Random bird' }).on('click', () => {
        const { hues, fx } = randomBirdPalette()
        const zones = [ 'wing', 'body', 'beakLegs' ].map((name, i) => ({ name, hex: hueToHex(hues[ i ]) }))

        console.log(
            zones.map(z => `%c ${z.name} ${z.hex} `).join(' '),
            ...zones.map(z => `background:${z.hex};color:#000;border-radius:3px;padding:1px 4px`)
        )

        new SpriteInstance({
            batcher: 'normal',
            id: 'bird',
            autoplay: true,
            loop: true,
            fps: 12,
            billboard: true,
            position: randomVisiblePosition(0.9),
            scale: 2,
            fx,
        })
    })
}
/// #endif


function emit(presetName, presetOptions = {}) {
    if (!emitter) return
    emitter.emit(presetName, presetOptions, presetOptions.batcherID || 'default')
}


function update() {
    if (!emitter) return
    for (const name in batchers) batchers[name].update()
    emitter.update()
}


// Reparent all batcher meshes under a scene Object3D.
function addTo(object) {
    for (const name in batchers) {
        const mesh = batchers[name].base
        object.add(mesh)
        mesh.matrixAutoUpdate = false
        mesh.updateMatrixWorld()
    }
}


function removeFromParent() {
    for (const name in batchers) batchers[name].base.removeFromParent()
    if (emitter) emitter.killAll()
}


export default function particlesPlugin(webglInstance) {
    webglInstance.particles = { init, emit, update, addTo, removeFromParent, batchers }
}
