import { Color, Euler, Quaternion, Vector2, Vector3 } from 'three'

import { webgl } from '../../core/GL.js'
import SpriteState from '../../utils/batchers/utils/SpriteState.js'

// Single (non-pooled) animated/static sprite, drawn through a SpriteBatcher.
// Register with a batcher via `batcher: batcherInstance | 'name'` (looked up
// in webgl.particles.batchers), then this self-registers via addInstance().
export default class SpriteInstance {

    constructor(props = {}) {
        if (props.batcher) {
            this.batcher = typeof props.batcher === 'string'
                ? webgl.particles?.batchers[props.batcher]
                : props.batcher
            props.atlas = this.batcher?.atlas
        }

        this.isAlive = true
        this.visible = props.visible ?? true

        this.position = new Vector3()
        if (props.position) this.position.copy(props.position)

        this.scale = new Vector2(1, 1)
        if (props.scale) {
            if (typeof props.scale === 'number') this.scale.setScalar(props.scale)
            else this.scale.copy(props.scale)
        }

        this.quaternion = new Quaternion()
        if (props.quaternion) this.quaternion.copy(props.quaternion)

        this.useEuler = !!props.useEuler
        this.rotation = new Euler()

        this.color = new Color(0xffffff)
        if (props.color !== undefined) this.color.set(props.color)

        this.alpha = props.alpha ?? 1
        this.flash = props.flash ?? 0
        this.fx = props.fx ?? 0
        this.renderOrder = props.renderOrder ?? 0

        this.billboard = props.billboard ? 1 : 0
        this.angle = props.angle ?? 0

        this.worldParent = props.parent ?? null

        this.sprite = new SpriteState({ ...props, id: props.sprite ?? props.id })
        if (this.batcher?.atlas) this.sprite.setAtlas(this.batcher.atlas)
        this.sprite.change({
            id: props.sprite ?? props.id,
            frame: props.frame ?? 0,
            fps: props.fps,
            frameDuration: props.frameDuration,
            loop: props.loop,
            autoplay: props.autoplay,
        })

        if (this.batcher) this.batcher.addInstance(this)

        this.sprite.update(1)
    }


    update() {
        this.sprite.update(webgl.$time.stableDt)
    }


    destroy() {
        if (this.batcher) this.batcher.removeInstance(this)
        this.isAlive = false
        this.sprite.destroy()
    }

}
