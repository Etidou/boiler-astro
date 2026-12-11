# TODO

What is left. One list, no fields and no ceremony. Delete a line when it is done.

## Work package 1: three 0.187 and the render worker

The code is in place. Nothing ran yet: install, transcoders and the checks below are open.

- [ ] `npm i`, then copy `node_modules/three/examples/jsm/libs/basis/*` to `public/loader/basis/`
      and `libs/draco/gltf/*` to `public/loader/draco/`. Check: the bird sprite KTX2 loads with
      no transcoder error in the console.
- [ ] Debug overlay shows the same fps, draw calls and programs in worker mode and with `?worker=0`.
- [ ] Edit `src/materials/PlaneMaterial.frag` in worker mode: the plane updates, the page does not reload.
- [ ] Chrome Performance: the main thread stays almost idle while the scene renders in worker mode.
- [ ] Cold load with the cache off: no compile long task after the preloader leaves.
- [ ] Safari and Firefox: the worker starts, or the inline fallback runs with no blank canvas.

## Work package 2: Astro port

The port is written. Nothing ran yet.

- [ ] `npm run dev`: preloader, then the scene. No console error from `virtual:baluchon`.
- [ ] `npm run build`: `dist/b/*` and `dist/baluchon.manifest.json` exist. No debug pane in
      `prod` or `preprod`.
- [ ] `astro preview`: the KTX2 files load from `/b/`, the worker starts.
- [ ] Netlify build: the `texturepacker` binary is missing there. Check that the build passes,
      or skip the texturePacker step when `.baluchon-gen` already holds the atlas.

## Later

- [ ] **FXAA as the last pass instead of MSAA** once a post-processing chain exists (cartier
      `post/PostPipeline.js`). MSAA cannot resolve into a half-float chain at a fair memory cost.
- [ ] Wire `webgl/utils/performance/GpuQuery.js` into the stats, or measure throughput the
      cartier way (`plugins/debug/frameBenchmark.js`).

## Simplification debt

- [ ] Drop the unused helpers: `webgl/utils/core/patchThree.js`, `utils/performance/raf.js`,
      the `webgl/utils/loadAtlas.js` duplicate, `webgl/utils/shader/defineTypes.js`.
- [ ] `src/js/webgl/utils/camera/*Controller.js` read `window` and `document`: they cannot
      run in the worker. Port them to `webgl.$viewport` inputs or drop them.
