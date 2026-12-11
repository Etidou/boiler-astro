import { Vector3 } from 'three'
import { pack3NormToFloat } from '../../../utils/math/pack.js'

// Reference swatch for each of the bird-sprites atlas's 3 recolorable groups,
// picked with a color picker straight off chroma.png (the atlas's reference
// palette strip). If the source art changes, just re-pick a swatch here — no
// hue math required. Hue (what the shader actually needs) is derived below.
export const BIRD_BASE_COLORS = {
    wing: '#2626E1',     // wing highlight swatch
    body: '#5C1717',     // body shadow swatch
    beakLegs: '#FFCF00', // beak/legs swatch
}

function hexToHue(hex) {
    const n = parseInt(hex.slice(1), 16)
    const r = ((n >> 16) & 0xff) / 255
    const g = ((n >> 8) & 0xff) / 255
    const b = (n & 0xff) / 255

    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    const d = max - min
    if (d < 1e-5) return 0

    let h
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4

    h /= 6
    return h < 0 ? h + 1 : h
}

// Baseline hues (0-1) of the 3 groups, fed into the recolor shader as the
// uBaseHues uniform (see BatchedSpriteMaterial.frag) instead of being
// duplicated as GLSL consts. Derived from BIRD_BASE_COLORS — edit the colors
// above, not these.
export const BIRD_HUE_GROUPS = {
    wing: hexToHue(BIRD_BASE_COLORS.wing),
    body: hexToHue(BIRD_BASE_COLORS.body),
    beakLegs: hexToHue(BIRD_BASE_COLORS.beakLegs),
}

// Uniform value for BatchedSpriteMaterial's uBaseHues, in wing/body/beakLegs order
// to match the vFx channels packed by randomBirdPalette() below.
export const BIRD_BASE_HUES_UNIFORM = {
    value: new Vector3(BIRD_HUE_GROUPS.wing, BIRD_HUE_GROUPS.body, BIRD_HUE_GROUPS.beakLegs),
}


// Rolls a fully independent random target hue per group (wing, body, beakLegs)
// and packs them into the particle's fx channel, consumed by the
// palette-recolor shader. Returns the raw hues too so callers can log/display
// what got picked.
export function randomBirdPalette() {
    const hues = [ Math.random(), Math.random(), Math.random() ]
    return { hues, fx: pack3NormToFloat(...hues) }
}


// Target hues equal to the baseline hues produce a zero hue shift, i.e. the
// sprite's original colors. Use this wherever fx isn't explicitly randomized
// so untouched sprites don't get recolored towards hue 0 by accident.
export const DEFAULT_BIRD_PALETTE_FX = pack3NormToFloat(
    BIRD_HUE_GROUPS.wing,
    BIRD_HUE_GROUPS.body,
    BIRD_HUE_GROUPS.beakLegs
)
