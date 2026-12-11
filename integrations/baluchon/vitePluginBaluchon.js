import path from 'node:path';
import { createHash } from 'node:crypto';
import { readFile, writeFile, copyFile, mkdir, stat } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { glob } from 'glob';
import { basisCompress } from './basisCompress.js';
import { runTexturePacker, combineAtlasJSON } from './texturePacker.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const ASSETS_DIR    = path.resolve(__dirname, '../../src');
const CONFIG_PATH   = path.join(ASSETS_DIR, 'baluchon.js');
export const GEN_DIR = path.join(ASSETS_DIR, '.baluchon-gen');
const CACHE_DIR     = path.join(ASSETS_DIR, '.baluchon-cache');
const B_DIR         = path.join(GEN_DIR, 'b');
const TMP_DIR       = path.join(CACHE_DIR, 'tmp');
export const SUPERMANIFEST = path.join(TMP_DIR, 'supermanifest.json');
export const MANIFEST_NAME = 'baluchon.manifest.json';

const VIRTUAL_ID  = 'virtual:baluchon';
const RESOLVED_ID = '\0virtual:baluchon';

const MIME = {
    png: 'image/png',   jpg: 'image/jpeg',  jpeg: 'image/jpeg',
    webp: 'image/webp', avif: 'image/avif', ktx2: 'image/ktx2',
    glb: 'model/gltf-binary', gltf: 'model/gltf+json',
    mp3: 'audio/mpeg',  ogg: 'audio/ogg',   mp4: 'video/mp4',
};


// ─── Sources ──────────────────────────────────────────────────────────────────

let _sourcesCache = null;
let _sourcesMtime = 0;

async function readSources() {
    const { mtimeMs } = await stat(CONFIG_PATH);
    if (_sourcesCache && mtimeMs <= _sourcesMtime) return _sourcesCache;

    const url = pathToFileURL(CONFIG_PATH).href + '?t=' + mtimeMs;
    const mod = await import(url);

    _sourcesCache = mod.default ?? {};
    _sourcesMtime = mtimeMs;
    return _sourcesCache;
}


// ─── Processing ───────────────────────────────────────────────────────────────

async function md5(fp) {
    const buf = await readFile(fp);
    return createHash('md5').update(buf).digest('hex');
}

// Compress one source file to .ktx2 via basisu, or copy it as-is. Output name
// IS the content hash of the (uncompressed) source: skip work if it's
// already there.
async function processFile(file, processor, sourceConfig) {
    const srcPath = path.join(ASSETS_DIR, file);
    const srcHash = (await md5(srcPath)).slice(0, 12);

    if (processor === 'basis') {
        const outName = `b/${srcHash}.ktx2`;
        const outPath = path.join(GEN_DIR, outName);

        try { await stat(outPath); return outName; }
        catch { /* not compressed yet */ }

        const tmpPath = path.join(TMP_DIR, `${srcHash}.ktx2`);
        await basisCompress({
            input: srcPath,
            output: tmpPath,
            hq: sourceConfig.hq,
            mipmaps: sourceConfig.mipmaps,
            flipY: sourceConfig.flipY,
        });
        await copyFile(tmpPath, outPath);
        return outName;
    }

    const ext = path.extname(file);
    const outName = `b/${srcHash}${ext}`;
    const outPath = path.join(GEN_DIR, outName);

    try { await stat(outPath); }
    catch { await copyFile(srcPath, outPath); }

    return outName;
}

// Run a texturepacker .tps project (source.input points at the folder
// containing the .tps file, first match wins), optionally basis-compressing
// the packed atlas image(s) when source.basis is set (this is what
// `tp`/`btp` shortcuts produce).
async function processTexturePackerSource(source) {
    const configFiles = await glob(`${source.input}/*.tps`, { cwd: ASSETS_DIR, nodir: true });
    if (!configFiles.length) return null;

    const configPath = path.join(ASSETS_DIR, configFiles[0]);
    // Force-publish: TexturePacker only reports its output paths on stdout
    // when it actually (re)writes them, and this call is memoized per dev
    // session/config change (never per request), so re-running it is cheap.
    const { imagePaths, jsonPaths } = await runTexturePacker(configPath, { force: true });
    if (!imagePaths.length || !jsonPaths.length) return null;

    const atlas = jsonPaths.length > 1
        ? await combineAtlasJSON(jsonPaths)
        : JSON.parse(await readFile(jsonPaths[0], 'utf8'));

    const files = {};

    for (const imagePath of imagePaths) {
        let finalPath = imagePath;
        let ext = path.extname(imagePath);

        if (source.basis) {
            const preHash = (await md5(imagePath)).slice(0, 12);
            finalPath = path.join(TMP_DIR, `${preHash}.ktx2`);
            ext = '.ktx2';
            await basisCompress({
                input: imagePath,
                output: finalPath,
                hq: source.basis.hq,
                mipmaps: source.basis.mipmaps,
                flipY: source.basis.flipY,
            });
        }

        const hash = (await md5(finalPath)).slice(0, 12);
        const outName = `b/${hash}${ext}`;
        const outPath = path.join(GEN_DIR, outName);

        try { await stat(outPath); }
        catch { await copyFile(finalPath, outPath); }

        files[path.relative(ASSETS_DIR, imagePath)] = outName;
    }

    const jsonStr = JSON.stringify(atlas);
    const jsonHash = createHash('md5').update(jsonStr).digest('hex').slice(0, 12);
    const jsonOutName = `b/${jsonHash}.json`;
    await writeFile(path.join(GEN_DIR, jsonOutName), jsonStr);
    files['atlas.json'] = jsonOutName;

    return { type: 'texturePacker', files };
}

// Process all sources → .baluchon-gen/b/ with content-hash filenames.
// Returns index in baluchon supermanifest format (relative paths):
//   { key: { type, files: { "original/path.ext": "b/hash.ext" } } }
export async function processAndIndex() {
    const sources = await readSources();
    const index = {};

    await mkdir(B_DIR, { recursive: true });
    await mkdir(TMP_DIR, { recursive: true });

    for (const [key, source] of Object.entries(sources)) {
        const { input, processor } = source ?? {};
        if (!input) continue;

        if (processor === 'texturePacker') {
            const entry = await processTexturePackerSource(source);
            if (entry) index[key] = entry;
            continue;
        }

        const files = await glob(input, { cwd: ASSETS_DIR, nodir: true });
        if (!files.length) continue;

        index[key] = { type: processor ?? 'copy', files: {} };

        for (const file of files) {
            index[key].files[file] = await processFile(file, processor, source);
        }
    }

    // Write disk supermanifest (mirrors real baluchon .baluchon-cache/tmp/ format)
    await writeFile(SUPERMANIFEST, JSON.stringify(index, null, 2));

    return index;
}

// Prefix all file paths in the index with urlBase for browser use
export function buildManifest(index, urlBase) {
    const manifest = {};
    for (const [key, source] of Object.entries(index)) {
        manifest[key] = {
            type: source.type,
            files: Object.fromEntries(
                Object.entries(source.files).map(([k, v]) => {
                    if (typeof v === 'string') return [k, urlBase + v];
                    if (Array.isArray(v))      return [k, [urlBase + v[0], ...v.slice(1)]];
                    return [k, v];
                })
            ),
        };
    }
    return manifest;
}


// ─── Plugin ───────────────────────────────────────────────────────────────────

export default function vitePluginBaluchon() {
    let base = '/';
    let serverOrigin = '';
    let _processPromise = null;

    return {
        name: 'vite-plugin-baluchon',

        resolveId(id) {
            if (id === VIRTUAL_ID) return RESOLVED_ID;
        },

        // Called whenever `import 'virtual:baluchon'` is evaluated.
        // Returns the manifest as an ES module: no HTTP fetch, no URL issues.
        async load(id) {
            if (id !== RESOLVED_ID) return;
            this.addWatchFile(CONFIG_PATH);

            _processPromise ??= processAndIndex();
            const index = await _processPromise;

            const urlBase = serverOrigin ? `${serverOrigin}/` : base;
            const manifest = buildManifest(index, urlBase);

            return `export default ${JSON.stringify(manifest)}`;
        },

        configResolved(config) {
            base = config.base ?? '/';
            if (!base.endsWith('/')) base += '/';
            if (config.command === 'serve') {
                serverOrigin = config.server?.origin ?? '';
            }
        },

        configureServer(server) {
            // Kick off processing early so it's ready by first request
            _processPromise ??= processAndIndex();

            // Invalidate virtual module + full-reload when baluchon.js changes
            server.watcher.add(CONFIG_PATH);
            server.watcher.on('change', async file => {
                if (file !== CONFIG_PATH) return;
                _sourcesCache = null;
                _processPromise = processAndIndex();

                const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
                if (mod) server.moduleGraph.invalidateModule(mod);
                server.ws.send({ type: 'full-reload' });
            });

            // Serve processed assets from .baluchon-gen/
            server.middlewares.use(async (req, res, next) => {
                const url = req.url?.split('?')[0];
                if (!url?.startsWith('/b/')) return next();

                const filePath = path.join(GEN_DIR, url);
                try {
                    const data = await readFile(filePath);
                    const ext  = path.extname(filePath).slice(1);
                    res.setHeader('Content-Type', MIME[ext] ?? 'application/octet-stream');
                    res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
                    res.setHeader('Access-Control-Allow-Origin', '*');
                    res.end(data);
                } catch { next(); }
            });
        },

        async buildStart() {
            _processPromise ??= processAndIndex();
            await _processPromise;
        },
    };
}
