// Maps the --mode flag of the npm scripts to the build defines.
// astro.config is not a function of mode, so the plugins read it from the Vite config.

const ENVIRONMENT_MAP = {
    dev: 'localDevelopment',
    development: 'development',
    qa: 'qa',
    staging: 'staging',
    preprod: 'preprod',
    prod: 'production',
    production: 'production',
};

// preprod behaves like production for debug purposes (debugger hidden)
const NO_DEBUG_ENVIRONMENTS = ['production', 'preprod'];



// Raw values, used by vite-plugin-ifdef to evaluate the directives.
export function getEnvironmentDefines(mode) {
    const environment = ENVIRONMENT_MAP[mode] ?? 'production';

    return {
        __DEBUG__: !NO_DEBUG_ENVIRONMENTS.includes(environment),
        __LOCAL_DEVELOPMENT__: environment === 'localDevelopment',
        __ENVIRONMENT__: environment,
    };
}



// Build timestamp for the debug overlay, formatted as YYYYMMDD-HHMMSS.
function getProjectTimestamp() {
    const now = new Date();
    const pad = value => String(value).padStart(2, '0');
    const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
    const time = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;

    return `${date}-${time}`;
}



// Injects the defines as global constants in the main and worker bundles.
export default function vitePluginEnvironment() {
    return {
        name: 'vite-plugin-environment',

        config(_, { mode }) {
            const defines = getEnvironmentDefines(mode);

            return {
                define: {
                    __DEBUG__: defines.__DEBUG__,
                    __LOCAL_DEVELOPMENT__: defines.__LOCAL_DEVELOPMENT__,
                    __ENVIRONMENT__: JSON.stringify(defines.__ENVIRONMENT__),
                    __PROJECT_TIMESTAMP__: JSON.stringify(getProjectTimestamp()),
                },
            };
        },
    };
}
