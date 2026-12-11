import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'

const hdrLoader = new HDRLoader()

export default async function loadHDR(url) {
    return new Promise((resolve, reject) => {
        hdrLoader.load(url, resolve, undefined, reject)
    })
}

loadHDR.loader = {
    name: 'hdr',
    extensions: ['.hdr'],
}
