import { BoxGeometry, Mesh, MeshNormalMaterial, PlaneGeometry, Vector2, Vector3 } from 'three'

import BaseScene from '../core/BaseScene.js'
import BaseCamera from '../core/BaseCamera.js'
import { webgl } from '../core/GL.js'
import PlaneMaterial from '@materials/PlaneMaterial.js'
import SpriteInstance from './Sprites/SpriteInstance.js'
import { DEFAULT_BIRD_PALETTE_FX } from './particles/birdPalette.js'

export default class Scene extends BaseScene {

    init() {
        super.init()

        this.camera = new BaseCamera()
        this.camera.base.position.set(0, 0, 3)
        this.camera.base.lookAt(0, 0, 0)

        this.cube = new Mesh(new BoxGeometry(), new MeshNormalMaterial())
        // this.addObject3D(this.cube)

        this.planeMaterial = new PlaneMaterial()
        this.plane = new Mesh(new PlaneGeometry(0.5, 0.5), this.planeMaterial)
        this.plane.position.x = 0
        this.plane.position.z = 0.9
        this.addObject3D(this.plane)

        this.bird = new SpriteInstance({
            batcher: 'normal',
            sprite: 'bird',
            loop: true,
            autoplay: true,
            fps: 12,
            billboard: true,
            position: new Vector3(-1, 0, 0.9),
            scale: new Vector2(2, 2),
            fx: DEFAULT_BIRD_PALETTE_FX,
        })
    }


    update() {
        // this.cube.rotation.x += 0.005
        // this.cube.rotation.y += 0.005
        this.planeMaterial.uniforms.uTime.value = webgl.$time.elapsed / 1000
    }


    render() {
        const renderer = webgl.$renderer.instance
        if (!renderer || !this.camera) return
        renderer.render(this.base, this.camera.base)
    }


    resize() {
        if (this.camera) this.camera.resize()
    }

}
