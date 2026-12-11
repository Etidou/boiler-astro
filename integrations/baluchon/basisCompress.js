import { execFile } from './exec.js';

const DEFAULT_ARGS = ['-ktx2', '-mipmap', '-y_flip'];
const DEFAULT_HQ_ARGS = ['-ktx2', '-mipmap', '-y_flip', '-q', '255', '-comp_level', '3'];

/**
 * Compress a source image to .ktx2 via the basisu binary.
 * @param {object} params
 * @param {string} params.input - Source image path (png/jpg).
 * @param {string} params.output - Destination .ktx2 path.
 * @param {boolean} [params.hq=false] - Use the high-quality preset.
 * @param {boolean} [params.mipmaps=true]
 * @param {boolean} [params.flipY=true]
 */
export async function basisCompress({ input, output, hq = false, mipmaps = true, flipY = true }) {
    const args = [...(hq ? DEFAULT_HQ_ARGS : DEFAULT_ARGS)];

    if (!mipmaps) args.splice(args.indexOf('-mipmap'), 1);
    if (!flipY) args.splice(args.indexOf('-y_flip'), 1);

    await execFile('basisu', [...args, '-file', input, '-output_file', output]);

    return output;
}
