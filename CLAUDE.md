# boiler-astro

Astro 7 (static output) + three (WebGLRenderer) boilerplate, ported from boiler-vite. The why
of each choice lives in `.agents/docs/decisions/` (`decision list`), what is left in
`.agents/docs/TODO.md`.

## Layout

- `src/pages/*.astro` are the routes. `src/layouts/BaseLayout.astro` holds the head, the
  preloader markup and the single `<script>` that imports `src/js/main.js`.
- Everything else under `src/` is plain JS, SCSS and assets, the same tree as boiler-vite.
- `integrations/` holds the Vite plugins and the baluchon integration, wired in
  `astro.config.mjs`.

## Render thread

- The scene runs in a worker through `src/js/webgl/host/WebglHost.js`, or inline when the
  browser cannot. `?worker=0` forces the inline mode.
- Vite has no HMR client in a worker. Shader hot reload goes around it: import a shader with
  `?hotshader` and call `.use(material)`, and `vite-plugin-glsl` sends each edit to the
  runtime through `WebglHost`. Any other render-side edit reloads the page.
- Code under `src/js/webgl/` and `src/materials/` never touches `window`, `document` or
  `localStorage`. Page state comes from `webgl.$viewport`. An event for the page goes out with
  `webgl.$emit(name, detail)`, and `host.on(name, fn)` receives it.
- A debug control on the render side goes through `webgl.$gui` (subset of the Tweakpane API,
  options must survive structured clone).
- A new plugin the render code needs goes in `vite.worker.plugins` of `astro.config.mjs` too.

## Modes and conditional compilation

- The npm scripts pass `--mode dev | prod | preprod`. `integrations/environment.js` maps it to
  `__DEBUG__`, `__LOCAL_DEVELOPMENT__`, `__ENVIRONMENT__` and `__PROJECT_TIMESTAMP__`.
- `integrations/vite-plugin-ifdef.js` strips `/// #if __DEBUG__` blocks at build time and
  uncomments `/// #code` lines when the condition holds. It reads `.js` files only: no
  directive in an `.astro` script. In dev it skips a worker entry, so `webglWorker.js` holds
  no directive.
- Astro exposes only `PUBLIC_*` env variables to the client.

## Baluchon

- `src/baluchon.js` lists the sources. The output goes to `src/.baluchon-gen/b/`, which is
  committed: a build without `basisu` reuses it.
- Dev serves `/b/*` from a middleware. The build copies the files and writes
  `baluchon.manifest.json` in `astro:build:done`, never with `emitFile`.
