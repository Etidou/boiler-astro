import {
    TextureLoader,
    ImageBitmapLoader,
    Texture,
    RepeatWrapping,
    SRGBColorSpace,
    LinearFilter,
    NearestFilter,
} from 'three'

import loadGLTF from './loadGLTF.js'
import loadHDR from './loadHDR.js'
import loadKTX2 from './loadKTX2.js'
import loadAtlas from './loadAtlas.js'

// A worker has no Image element, so it decodes through createImageBitmap.
// An ImageBitmap ignores texture.flipY: the flip is chosen when the bitmap is decoded.
const IS_WORKER = typeof document === 'undefined'
const textureLoader = IS_WORKER ? null : new TextureLoader()
const bitmapLoaders = {}

function getBitmapLoader(flipY) {
    const key = flipY ? 'flip' : 'none'
    if (bitmapLoaders[key]) return bitmapLoaders[key]
    const loader = new ImageBitmapLoader()
    loader.setOptions({ imageOrientation: flipY ? 'flipY' : 'from-image', premultiplyAlpha: 'none' })
    return bitmapLoaders[key] = loader
}

function loadImageTexture(url, flipY) {
    return new Promise((resolve, reject) => {
        if (!IS_WORKER) {
            textureLoader.load(url, resolve, undefined, reject)
            return
        }
        getBitmapLoader(flipY).load(url, bitmap => {
            const tex = new Texture(bitmap)
            tex.flipY = false
            resolve(tex)
        }, undefined, reject)
    })
}

const EXT_TYPE = {
    glb: 'gltf', gltf: 'gltf',
    hdr: 'hdr', exr: 'hdr',
    ktx2: 'ktx2', basis: 'ktx2',
    json: 'json',
    buf: 'buffer', bin: 'buffer',
}


// baseUrl is absolute: manifest urls and loader paths resolve against it in both threads
export default function assetsPlugin(webgl, baseUrl) {
    const textures = {}
    const objects = {}
    const buffers = {}
    const jsons = {}
    const spritesheets = {}

    const _pending = {}
    let _manifest = null


    loadGLTF.initDRACOLoader(new URL('loader/draco/', baseUrl).href)
    loadKTX2.setTranscoderPath(new URL('loader/basis/', baseUrl).href)


    function resolveEntry(id) {
        if (!_manifest) return null
        const source = _manifest[id]
        if (!source) return null

        if (source.files) {
            const keys = Object.keys(source.files)
            if (!keys.length) return null
            const key = source.type === 'texturePacker'
                ? keys.find(k => k !== 'atlas.json') ?? keys[0]
                : keys[0]
            const entry = source.files[key]
            if (Array.isArray(entry)) return entry[0]?.url ?? entry[0] ?? null
            return entry?.url ?? entry ?? null
        }

        if (Array.isArray(source)) return source[0]?.url ?? source[0] ?? null
        return source?.url ?? source ?? null
    }


    // texturePacker sources hash the atlas image and its JSON independently,
    // so the JSON url can't be guessed from the texture url — look it up.
    function resolveAtlasEntry(id) {
        const entry = _manifest?.[id]?.files?.['atlas.json']
        if (Array.isArray(entry)) return entry[0]?.url ?? entry[0] ?? null
        return entry?.url ?? entry ?? null
    }


    function detectType(id, url, opts) {
        if (opts.type) return opts.type
        if (_manifest?.[id]?.type === 'texturePacker') return 'spritesheet'
        const ext = url.split('.').pop().split('?')[0].toLowerCase()
        return EXT_TYPE[ext] ?? 'texture'
    }


    async function textureTask({ id, url, opts }) {
        if (url.endsWith('.ktx2') || url.endsWith('.basis')) return ktx2Task({ id, url, opts })

        const tex = await loadImageTexture(url, opts.flipY ?? true)
        applyTextureOpts(tex, IS_WORKER ? { ...opts, flipY: undefined } : opts)
        textures[id] = tex
        return tex
    }

    async function ktx2Task({ id, url, opts }) {
        const tex = await loadKTX2(url)
        applyTextureOpts(tex, opts)
        textures[id] = tex
        return tex
    }

    async function gltfTask({ id, url }) {
        const gltf = await loadGLTF(url)
        objects[id] = gltf
        return gltf
    }

    async function hdrTask({ id, url }) {
        const tex = await loadHDR(url)
        textures[id] = tex
        return tex
    }

    async function jsonTask({ id, url }) {
        const res = await fetch(url)
        const data = await res.json()
        jsons[id] = data
        return data
    }

    async function bufferTask({ id, url }) {
        const res = await fetch(url)
        const buf = await res.arrayBuffer()
        buffers[id] = buf
        return buf
    }

    async function spritesheetTask({ id, url, jsonUrl, opts }) {
        const texId = 'spritesheet-' + id
        const resolvedJsonUrl = jsonUrl ?? url.replace(/\.[^.]+$/, '.json')

        const [json] = await Promise.all([
            jsonTask({ id: texId + '-json', url: resolvedJsonUrl }),
            textureTask({ id: texId, url, opts: { ...opts, flipY: false } }),
        ])

        const atlas = loadAtlas(json)
        atlas.texture = textures[texId]
        spritesheets[id] = atlas
        textures[id] = textures[texId]

        return atlas
    }

    const tasks = {
        gltf: gltfTask,
        hdr: hdrTask,
        ktx2: ktx2Task,
        json: jsonTask,
        buffer: bufferTask,
        texture: textureTask,
        spritesheet: spritesheetTask,
    }


    async function execLoad(id, opts = {}) {
        const url = new URL(resolveEntry(id) ?? id, baseUrl).href
        const storeId = opts.id ?? id.split('/').pop().replace(/\.[^.]+$/, '')
        const type = detectType(id, url, opts)
        const task = tasks[type] ?? tasks.texture
        const atlasUrl = type === 'spritesheet' ? resolveAtlasEntry(id) : null
        const jsonUrl = atlasUrl ? new URL(atlasUrl, baseUrl).href : null

        return task({ id: storeId, url, jsonUrl, opts })
    }


    function applyTextureOpts(tex, opts = {}) {
        if (opts.srgb) tex.colorSpace = SRGBColorSpace
        if (opts.linear) tex.minFilter = tex.magFilter = LinearFilter
        if (opts.nearest) tex.minFilter = tex.magFilter = NearestFilter
        if (opts.repeat) tex.wrapS = tex.wrapT = RepeatWrapping
        if (opts.flipY !== undefined) tex.flipY = opts.flipY
        tex.needsUpdate = true
    }


    webgl.$assets = {
        textures,
        objects,
        buffers,
        jsons,
        spritesheets,

        get: {
            texture: id => textures[id],
            object: id => objects[id],
            buffer: id => buffers[id],
            json: id => jsons[id],
            spritesheet: id => spritesheets[id],
        },

        load(id, opts = {}) {
            const key = opts.id ?? id
            if (_pending[key]) return _pending[key]
            return _pending[key] = execLoad(id, opts)
        },

        setManifest(manifest) {
            _manifest = manifest
        },
    }
}
