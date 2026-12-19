// The list of what is published to Figma (prep for phase 4). A script walks these stories' DOM and rebuilds every
// marked wrapper (`data-fig`) as a variant of a component set, with layer names and variable bindings. Nothing else in
// these stories is marked. Data: the fixture company on Thursday, light theme, no animation. Tokens are published
// separately, so there is no Tokens story.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { FigCanvas, figProblems } from './_fig';
import { PrimitivesPage } from './_primitives';
import { ComponentsPage } from './_components';
import { PersonPage, expectedCount, type FigOwner } from './_cards';

const meta = {
  title: 'Figma/Specimens',
  globals: { theme: 'light', motion: 'reduced' },
  parameters: {
    layout: 'fullscreen',
    // specimens are taken out of their lists and cards on purpose (a row `li` on its own): not an accessibility surface
    a11y: { test: 'off' },
    docs: {
      description: {
        component:
          'Every element marked with `data-fig` becomes one Figma component; elements with the same `data-fig` are the variants of one component set. `data-fig-props` holds the variant properties, `data-fig-page` and `data-fig-group` place it, and the first variant of a set carries `data-fig-desc`.',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

/** The contract holds: one element child per wrapper, one set of property names per set, no duplicate variant. */
const contract: Story['play'] = async ({ canvasElement }) => {
  await expect(canvasElement.querySelectorAll('[data-fig]').length).toBeGreaterThan(0);
  await expect(figProblems(canvasElement)).toEqual([]);
};

export const Primitives: Story = {
  render: () => (
    <FigCanvas>
      <PrimitivesPage />
    </FigCanvas>
  ),
  play: contract,
};

export const Components: Story = {
  render: () => (
    <FigCanvas>
      <ComponentsPage />
    </FigCanvas>
  ),
  play: contract,
};

const person = (who: FigOwner): Story => ({
  render: () => (
    <FigCanvas>
      <PersonPage who={who} />
    </FigCanvas>
  ),
  play: async (ctx) => {
    await contract(ctx);
    // per card: its variants (eight for a four-take card) and three states
    await expect(ctx.canvasElement.querySelectorAll('[data-fig]')).toHaveLength(expectedCount(who));
  },
});

export const Ceo = person('ceo');
export const Cfo = person('cfo');
export const Cro = person('cro');
export const Cto = person('cto');
export const Cpo = person('cpo');
export const Cmo = person('cmo');
export const Design = person('design');
export const People = person('people');
export const Cross = person('cross');
