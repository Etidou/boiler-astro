---
summary: The project shaders are GLSL ShaderMaterial plus onBeforeCompile patches. WebGPURenderer needs TSL node materials, so a switch means a rewrite of every material for a gain that only shows when draw submission is the bottleneck.
tags: [webgl, performance]
---

# WebGPU is rejected, the boilerplate stays on three WebGLRenderer

`WebGPURenderer` does not run GLSL `ShaderMaterial`, even on its WebGL2 backend. The batchers,
the shader chunks and the `onBeforeCompile` patches would need a rewrite in TSL.

Cartier measured WebGPU at 2.69 ms against 3.48 ms on WebGL2, on a custom engine without three.
The portfolio rejected WebGPU because its cost is fragment math, the same in both APIs.

⛔ Do not propose `three/webgpu` or TSL for the boilerplate without a measured frame that is CPU bound on draw submission.
