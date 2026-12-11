import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'

let ktxLoader = null
let transcoderPath = ''

function getLoader() {
    if (ktxLoader) return ktxLoader
    ktxLoader = new KTX2Loader()
    ktxLoader.setTranscoderPath(transcoderPath)
    return ktxLoader
}

export default async function loadKTX2(url) {
    return new Promise((resolve, reject) => {
        getLoader().load(url, resolve, undefined, reject)
    })
}

// Absolute path: a worker resolves a relative one against its own script
loadKTX2.setTranscoderPath = (path) => { transcoderPath = path }
loadKTX2.detectSupport = (renderer) => getLoader().detectSupport(renderer)

loadKTX2.loader = {
    name: 'ktx2',
    extensions: ['.ktx2', '.basis'],
}
