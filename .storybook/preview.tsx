import type { Decorator, Preview } from '@storybook/react-vite';
import { useEffect } from 'react';
import '@fontsource/libre-franklin/latin-400.css';
import '@fontsource/libre-franklin/latin-500.css';
import '@fontsource/libre-franklin/latin-600.css';
import '@fontsource/caveat/latin-500.css';
import '@fontsource/caveat/latin-600.css';
import '@fontsource/nothing-you-could-do/latin-400.css';
import './preview.css';
import { applyTheme, type Accent, type Canvas, type Theme } from '../src/tokens';

// Toolbar globals go through the public theme helper, so stories see exactly what the app sets on <html>.
const withTheme: Decorator = (Story, ctx) => {
  const theme = (ctx.globals.theme as Theme) || 'light';
  const accent = (ctx.globals.accent as Accent) || 'blue';
  const canvas = (ctx.globals.canvas as Canvas) || 'default';
  const reduced = ctx.globals.motion === 'reduced';
  useEffect(() => {
    applyTheme(theme, { accent, canvas });
    document.documentElement.dataset.reducedMotion = reduced ? 'true' : 'false';
  }, [theme, accent, canvas, reduced]);
  return <Story />;
};

const preview: Preview = {
  decorators: [withTheme],
  globalTypes: {
    theme: {
      description: 'Theme',
      toolbar: { title: 'Theme', icon: 'mirror', items: ['light', 'dark'], dynamicTitle: true },
    },
    accent: {
      description: 'Accent',
      toolbar: { title: 'Accent', icon: 'circlehollow', items: ['blue', 'orange'], dynamicTitle: true },
    },
    canvas: {
      description: 'Canvas',
      toolbar: { title: 'Canvas', icon: 'photo', items: ['default', 'warm'], dynamicTitle: true },
    },
    motion: {
      description: 'Reduced motion',
      toolbar: { title: 'Motion', icon: 'play', items: ['full', 'reduced'], dynamicTitle: true },
    },
  },
  initialGlobals: { theme: 'light', accent: 'blue', canvas: 'default', motion: 'full' },
  parameters: {
    layout: 'padded',
    controls: { matchers: { color: /(background|color)$/i, date: /Date$/i } },
    // Fail the story test run (Vitest addon) on any axe violation.
    a11y: { test: 'error' },
    backgrounds: { disable: true },
    viewport: {
      options: {
        desktop: { name: 'Desktop 1440x900', styles: { width: '1440px', height: '900px' }, type: 'desktop' },
        tablet: { name: 'Tablet 834x1194', styles: { width: '834px', height: '1194px' }, type: 'tablet' },
        phone: { name: 'Phone 390x844', styles: { width: '390px', height: '844px' }, type: 'mobile' },
      },
    },
    options: {
      storySort: {
        order: [
          'Foundations',
          'Primitives',
          'Forms',
          'Filters',
          'Overlays',
          'Feedback',
          'Navigation',
          'Charts',
          'Table',
          'Chat',
          'Board',
          'Items',
          'Widgets',
          'Agent',
          'Surfaces',
          'Scenarios',
          'Dev tools',
        ],
      },
    },
  },
};
export default preview;
