---
summary: The boilerplate moves from a bare Vite config to Astro 7 in static output. The Vite plugins stay, the mode reaches them through the Vite config hooks, and baluchon copies its files in astro:build:done.
tags: [build, astro]
---

# Astro static output, baluchon as an integration, relative base dropped

Astro runs a server build and then a client build. A file emitted by `emitFile` in the
baluchon plugin can land in the server output. So the plugin only serves `/b/` in dev, and
`astro:build:done` copies `src/.baluchon-gen/b/` and writes `baluchon.manifest.json`.

`astro.config.mjs` is not a function of the mode. The `--mode` flag reaches the plugins
through the `config` and `configResolved` hooks, mapped in `integrations/environment.js`.

Astro does not support `base: './'`. The site serves from `/`, and `WebglHost.js` reads
`import.meta.env.BASE_URL`.

⛔ Do not emit build assets from a Vite plugin hook: copy them in `astro:build:done`.
⛔ Do not put `#if` directives in a `.astro` script: the ifdef plugin only reads `.js` files.
✅ Read the mode from the Vite hooks, never from `process.argv`.
