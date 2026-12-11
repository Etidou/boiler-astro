# boiler-astro

Astro 7 + three.js boilerplate. The scene renders in an OffscreenCanvas worker, assets go
through baluchon (KTX2 and TexturePacker), and shaders hot reload without a page reload.

## Requirements

- Node `>=22.23.4` (`nvm use` reads `.nvmrc`).
- `basisu` and `texturepacker` on the `PATH`, only to add or change a baluchon source. The
  generated files in `src/.baluchon-gen/` are committed.

## Install

```sh
npm i
npm run dev
```

The Draco and Basis transcoders live in `public/loader/`. After a three upgrade, copy them
again from `node_modules/three/examples/jsm/libs/`.

## Scripts

| Script | Mode | Debug pane |
| --- | --- | --- |
| `npm run dev` | `dev` (`localDevelopment`) | yes |
| `npm run build` | `prod` (`production`) | no |
| `npm run build:preprod` | `preprod` | no |
| `npm run preview` | serves `dist/` | as built |

Set `PUBLIC_FORCE_DEBUG=true` in a `.env` file to show the debug pane in a build.

## Layout

```text
astro.config.mjs            Astro and Vite config, plugin wiring
integrations/
  environment.js            --mode to build defines
  vite-plugin-ifdef.js      /// #if blocks
  vite-plugin-glsl.js       shader imports and ?hotshader
  baluchon/                 asset pipeline (dev middleware + build copy)
public/                     static files, copied as is
src/
  pages/index.astro         a route
  layouts/BaseLayout.astro  head, preloader markup, script entry
  js/main.js                App: managers, preloader, WebglHost
  js/webgl/                 render side (runs in the worker)
  materials/                shader materials
  sass/                     styles, tokens and mixins
  baluchon.js               baluchon sources
```

## Add a page

Create `src/pages/about.astro`:

```astro
---
import BaseLayout from '../layouts/BaseLayout.astro';
---

<BaseLayout title="About">
  <h1>About</h1>
</BaseLayout>
```

Each page loads the full App and its own WebGL context. A page without the scene needs
its own layout.

## Baluchon

Declare a source in `src/baluchon.js`. The key is the name the runtime reads.

```js
import { basis, btp, copy } from './js/utils/build/baluchon.js'

export default {
    'bird-sprites': btp('bird-sprites/sprites'),
    'chroma': basis('textures/chroma.png', { hq: true }),
}
```

- `basis(glob, { hq, mipmaps, flipY })`: compress to KTX2 with `basisu`.
- `tp(folder)`: run the `.tps` project in that folder.
- `btp(folder)`: `tp` plus KTX2 compression of the atlas.
- `copy`, `img`, `gltf`, `audio`, `resize`: copy the file as is for now.

Output names are content hashes, so an unchanged file is never processed twice. In dev the
files are served from `/b/`. The build copies them to `dist/b/` and writes
`dist/baluchon.manifest.json`.

## Shaders

```js
import vs from './PlaneMaterial.vert?hotshader';
import fs from './PlaneMaterial.frag?hotshader';

vs.use(material);
fs.use(material);
```

An edit to the file updates the material in the worker, without a page reload. A plain
import (`./file.glsl`) gives the source string. Shaders are minified in a build.

## Conditional compilation

```js
/// #if __DEBUG__
/// #code import Stats from 'stats.js'
/// #endif
```

Defines: `__DEBUG__`, `__LOCAL_DEVELOPMENT__`, `__ENVIRONMENT__`. Blocks are removed at build
time. Only `.js` files are read: keep directives out of `.astro` files.

## Worker

The scene runs in a worker when the browser supports OffscreenCanvas WebGL2. Add `?worker=0`
to the URL to force the main thread. Render code never touches `window` or `document`.

## Deploy

Netlify builds `npm run build` and publishes `dist/`. First time: `npm run deploy`.

- Work on the `dev` branch.
- A push to `preprod` deploys the live version, built with `npm run build:preprod`. Set
  `preprod` as the production branch in the Netlify site settings.
