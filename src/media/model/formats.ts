/** Model formats the viewer loads (ModelView.jsx `load`). `fbx` and `usdz` count as models on a card but do not preview. */
export const MODEL_FORMATS = ['glb', 'gltf', 'stl', 'obj', 'ply'] as const;
export type ModelFormat = (typeof MODEL_FORMATS)[number];

/** Lower-case extension of a file name, without the dot (`''` when there is none). */
export const extOf = (name: string | null | undefined): string =>
  (String(name ?? '').match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();

/** True when ModelView can load the file by its name. */
export const isSupportedModel = (name: string | null | undefined): boolean =>
  (MODEL_FORMATS as readonly string[]).includes(extOf(name));
