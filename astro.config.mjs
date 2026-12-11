import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { defineConfig } from 'astro/config';
import baluchonIntegration from './integrations/baluchon/baluchonIntegration.js';
import vitePluginEnvironment from './integrations/environment.js';
import vitePluginIfdef from './integrations/vite-plugin-ifdef.js';
import vitePluginGLSL from './integrations/vite-plugin-glsl.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(root, 'src');

// A bare 'sass/...' path resolves to the sass npm package: inject absolute file URLs.
const sassBase = file => pathToFileURL(path.join(src, 'sass/base', file)).href;

// The mode comes from the --mode flag of the npm scripts (dev / prod / preprod).
export default defineConfig({
    output: 'static',
    server: { host: true },
    // The toolbar sits on top of the canvas and adds its own listeners.
    devToolbar: { enabled: false },
    integrations: [baluchonIntegration()],
    vite: {
        assetsInclude: ['**/*.gltf', '**/*.glb', '**/*.hdr', '**/*.ktx2'],
        build: {
            sourcemap: true,
        },
        css: {
            preprocessorOptions: {
                scss: {
                    additionalData: `
                        @use '${sassBase('_designs-tokens.scss')}' as *;
                        @use '${sassBase('_mixins-breakpoints.scss')}' as *;
                        @use '${sassBase('_mixins-fluid.scss')}' as *;
                    `,
                },
            },
        },
        resolve: {
            alias: {
                '@fonts': path.join(src, 'fonts'),
                '@materials': path.join(src, 'materials'),
                '@utils': path.join(src, 'js/utils'),
            },
        },
        // The worker bundle does not inherit the main plugins. Baluchon stays out:
        // the page imports the manifest and sends it to the worker.
        worker: {
            format: 'es',
            plugins: () => [vitePluginIfdef(), vitePluginGLSL()],
        },
        plugins: [vitePluginEnvironment(), vitePluginIfdef(), vitePluginGLSL()],
    },
});
