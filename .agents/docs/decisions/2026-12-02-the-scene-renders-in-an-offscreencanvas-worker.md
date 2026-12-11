---
summary: WebglHost moves the canvas to a worker when OffscreenCanvas WebGL2 and module workers exist. Otherwise, or with ?worker=0, it runs the same runtime inline on the main thread, through one message protocol.
tags: [webgl, performance, worker]
---

# The scene renders in an OffscreenCanvas worker with an inline fallback

The page thread keeps the DOM, Lenis, audio and input polling. The scene runs in a worker, so a
long task on the page does not drop a frame, and the shader cost does not block the page.
The portfolio measured the cost of the main-thread path: TBT 1990 ms on a Moto G profile.

`WebglHost.js` tests support before the transfer, because a canvas transfers only once. When the
test fails, or with `?worker=0`, it imports `GL.js` and `webgl.js` dynamically and runs the same
runtime on the main thread. Three then stays out of the main bundle in worker mode.

Both modes use one protocol. Page to render: `init`, `inputs`, `quality`, `guiEvent`. Render to
page: `ready`, `quality`, `saveQuality`, `stats`, `error`, `event`, `gui`.

⛔ No `window`, `document` or `localStorage` under `src/js/webgl/` and `src/materials/`. Page state arrives in `webgl.$viewport`.
⛔ No `/// #if` in `webglWorker.js`: in dev the ifdef plugin skips a worker entry.
✅ A new page input is a key of the flat `inputs` object, posted by `flush()` only when it changes.
✅ A URL sent to the render side is absolute: the worker resolves a relative URL against its own script.
✅ The `worker.plugins` list in `astro.config.mjs` (`vite.worker`) gets every plugin the render code needs.
