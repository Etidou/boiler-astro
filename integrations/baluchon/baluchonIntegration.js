import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cp, readFile, writeFile } from 'node:fs/promises';
import vitePluginBaluchon, {
    GEN_DIR,
    MANIFEST_NAME,
    SUPERMANIFEST,
    buildManifest,
} from './vitePluginBaluchon.js';

// Astro runs a server build, then a client build. A file emitted by the Vite plugin can land
// in the server output, so the processed files are copied here once the build is done.
// The plugin buildStart has already written the supermanifest: no second texturepacker run.
export default function baluchonIntegration() {
    let base = '/';

    return {
        name: 'baluchon',
        hooks: {
            'astro:config:setup'({ config, updateConfig }) {
                base = config.base.endsWith('/') ? config.base : `${config.base}/`;
                updateConfig({ vite: { plugins: [vitePluginBaluchon()] } });
            },

            async 'astro:build:done'({ dir, logger }) {
                const outDir = fileURLToPath(dir);
                const index = JSON.parse(await readFile(SUPERMANIFEST, 'utf8'));

                await cp(path.join(GEN_DIR, 'b'), path.join(outDir, 'b'), { recursive: true });
                await writeFile(
                    path.join(outDir, MANIFEST_NAME),
                    JSON.stringify(buildManifest(index, base), null, 2),
                );

                logger.info(`copied ${Object.keys(index).length} sources to ${outDir}b/`);
            },
        },
    };
}
