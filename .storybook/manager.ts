import { addons } from 'storybook/manager-api';
import { create } from 'storybook/theming';

addons.setConfig({
  theme: create({ base: 'light', brandTitle: 'jody-kit', fontBase: '"Libre Franklin", system-ui, sans-serif' }),
});
