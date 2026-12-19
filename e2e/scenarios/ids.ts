// The scenario ids and kinds, as the playground registers them (playground/scenarios/registry.tsx). The scenarios spec
// checks that the playground's index lists exactly these, so a new scenario cannot slip in without a spec.
export const BOARD_SCENARIOS = [
  'first-run',
  'working',
  'planning',
  'focus',
  'docking',
  'linking',
  'templates',
  'tables-charts',
  'media-web',
  'errors',
  'heavy',
  'everything',
  'notes',
  'drop-in',
  'dense',
  'legacy',
] as const;
export const SCREEN_SCENARIOS = ['app-shell', 'dashboard', 'forms', 'surfaces', 'chat', 'overlays'] as const;
export const ALL_SCENARIOS = [...BOARD_SCENARIOS, ...SCREEN_SCENARIOS] as const;
export type ScenarioId = (typeof ALL_SCENARIOS)[number];
