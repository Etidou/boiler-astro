---
summary: The runtime awaits renderer.compileAsync on every scene after start(), then draws one frame to upload textures. The loop starts only after that, so no material compiles synchronously during the visible animation.
tags: [webgl, performance]
---

# Every program compiles with compileAsync before the first frame

A material compiles synchronously on its first draw. Cartier counted 103 sync compiles that froze
a cold load for 7.8 s. With a warm-up the ready time went from 9.9 s to 4.2 s.

`createWebglRuntime` calls `config.start()`, then `renderer.compileAsync(scene.base,
scene.camera.base)` on each entry of `webgl.$scenes`, then one update and render to upload the
textures. `checkShaderErrors` is off outside `__DEBUG__`, because the check makes each compile
synchronous.

✅ A scene that must be warm before the preloader leaves goes in `webgl.$scenes` with `base` and `camera.base` set in `start()`.
⛔ Do not create a material after `ready` without `compileAsync` on it first.
