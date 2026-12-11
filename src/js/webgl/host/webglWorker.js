// Keep this entry free of #if directives: in dev the ifdef plugin skips a worker entry.
// Debug code lives in the modules it imports.
import { createWebglRuntime } from '../core/GL.js'
import webglConfig from '../webgl.js'

const runtime = createWebglRuntime(webglConfig, message => self.postMessage(message))

self.onmessage = event => runtime.handle(event.data)
