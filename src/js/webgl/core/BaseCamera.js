import { PerspectiveCamera } from 'three'

import { webgl } from './GL.js'

export default class BaseCamera {

    constructor(props = {}) {
        this.props = props
        this.isCamera = true
        this.cam = new PerspectiveCamera(55, getAspect(), 0.1, 100)
        this.base = this.cam
    }


    resize() {
        this.cam.aspect = getAspect()
        this.cam.updateProjectionMatrix()
    }

}


function getAspect() {
    const { width, height } = webgl.$viewport
    return height > 0 ? width / height : 1
}
