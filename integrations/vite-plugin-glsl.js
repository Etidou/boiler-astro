import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

const TYPES = {
    '.glsl': 'fragmentShader',
    '.frag': 'fragmentShader',
    '.fs': 'fragmentShader',
    '.vert': 'vertexShader',
    '.vs': 'vertexShader',
};

const EXTS = Object.keys(TYPES).reduce((p, v) => (p[v] = true, p), {});

export default function vitePluginGLSL() {
    const hsPath = path.resolve(__dirname, '../src/js/utils/hotShader.js');

    // Shader files imported with ?hotshader. Their edits go to the page as a custom event,
    // because the render worker has no HMR client and Vite would reload the whole page.
    const hotFiles = new Set();

    return {
        name: 'vite-plugin-glsl',
        transform: async (src, id) => {
            const split = id.split('?');
            const ext = path.extname(split[0]);

            if (!EXTS[ext]) return;

            const params = new URLSearchParams(split[1]);
            const isHot = params.has('hotshader') || params.has('hotShader');
            let code = src;

            // Simple minification in production
            if (process.env.NODE_ENV === 'production') {
                code = code.trim()
                    .replace(/\r/g, '')
                    .replace(/[ \t]*\/\/.*\n/g, '') // remove //
                    .replace(/[ \t]*\/\*[\s\S]*?\*\//g, '') // remove /* */
                    .replace(/\n{2,}/g, '\n') // \n+ to \n
                    .replace(/\t/g, ''); // remove \t
            }

            if (isHot) {
                const type = TYPES[ext];
                hotFiles.add(split[0]);
                code = [
                    `import hotShader from ${JSON.stringify(hsPath)};`,
                    `const shader = ${JSON.stringify(code)};`,
                    `export default hotShader(shader, "${type}", ${JSON.stringify(hotId(split[0]))});`,
                ].join('\n');
            } else {
                code = `export default ${JSON.stringify(code)};`;
            }

            return {
                code,
                map: null
            };
        },

        // Runs once per Vite environment. Only the browser one has a socket to the page.
        async hotUpdate({ file, read }) {
            if (!hotFiles.has(file)) return;
            if (this.environment.name !== 'client') return [];

            this.environment.hot.send({
                type: 'custom',
                event: 'hotshader:update',
                data: { id: hotId(file), code: await read() },
            });

            return [];
        }
    };
}


function hotId(file) {
    return path.relative(process.cwd(), file);
}
