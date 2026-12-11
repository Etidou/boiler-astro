import { readFile } from 'node:fs/promises';
import { execFile } from './exec.js';

/**
 * Run a TexturePacker .tps project and parse the output paths it wrote.
 * @param {string} configPath - Absolute path to the .tps file.
 * @param {object} [opts]
 * @param {boolean} [opts.force=false] - Force republish even if unchanged.
 */
export async function runTexturePacker(configPath, { force = false } = {}) {
    const args = [configPath];
    if (force) args.push('--force-publish');

    const { stdout } = await execFile('texturepacker', args);

    const imagePaths = [...stdout.matchAll(/Writing sprite sheet to ([^\n\r]+)/gi)]
        .map(m => m[1]?.trim())
        .filter(Boolean);

    const jsonPaths = [...stdout.matchAll(/Writing ([^\n\r]+\.json)/gi)]
        .map(m => m[1]?.trim())
        .filter(Boolean);

    return { imagePaths, jsonPaths };
}

// Combine multiple TexturePacker JSON exports (multipack) into a single atlas,
// tagging each frame with which pack/image index it came from.
export async function combineAtlasJSON(jsonPaths) {
    const [base, ...rest] = await Promise.all(
        jsonPaths.map(async (filepath, i) => {
            const json = JSON.parse(await readFile(filepath, 'utf8'));
            for (const key in json.frames) json.frames[key].pack = i;
            return json;
        })
    );

    for (const json of rest) base.frames = [...base.frames, ...json.frames];

    return base;
}
