// Brand colors for multi-color marks. This is the one file in src/icons allowed to hold hex literals (the lint script
// whitelists it): third-party brand colors are fixed by their owners and must never follow the theme.

/** Google's "G", per developers.google.com/identity/branding-guidelines (jody-app newtab/brand.jsx:17-24). */
export const GOOGLE_G = {
  red: '#EA4335',
  blue: '#4285F4',
  yellow: '#FBBC05',
  green: '#34A853',
} as const;

/** "Sign in with Google" button colors (brand.jsx D-74 comment and styles.css:374-380). The source has no dark active state, so dark reuses its hover. */
export const GSI = {
  light: { bg: '#FFFFFF', stroke: '#747775', text: '#1F1F1F', hover: '#F8FAFE', active: '#EEF1F6' },
  dark: { bg: '#131314', stroke: '#8E918F', text: '#E3E3E3', hover: '#1F1F21', active: '#1F1F21' },
} as const;

/** Slack's four pills (jody-app dock/Gallery.jsx:247-252). */
export const SLACK = {
  cyan: '#36C5F0',
  green: '#2EB67D',
  yellow: '#ECB22E',
  red: '#E01E5A',
} as const;

/** The record dot (dock/Dock.jsx:274, dock/Gallery.jsx:79). */
export const RECORD_RED = '#E5484D';

/** The orange arrow jody-app's content script draws on host pages (content/index.js:49). */
export const CONTENT_ARROW_ORANGE = '#FF5B14';

/** The gray path on the copy cursor, a literal in jody-app's cursors/glyphs.js (glyph 180:651, second path). */
export const CURSOR_GRAY = '#AAAAAA';
