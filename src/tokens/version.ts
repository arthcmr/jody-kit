// Short git commit hash stamped at build time by vite.config.ts; falls back to 'dev' in unbuilt source.
declare const __JODY_KIT_COMMIT__: string | undefined;

export const BUILD_VERSION: string = typeof __JODY_KIT_COMMIT__ === 'string' ? __JODY_KIT_COMMIT__ : 'dev';
