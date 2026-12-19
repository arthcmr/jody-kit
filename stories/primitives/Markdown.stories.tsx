import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Markdown } from 'jody-kit/primitives';

const SAMPLE = `# Weekly review
Here is **what changed**, *briefly*, with \`inline code\`.

## Open items
- Send the investor update
- Fix the Thursday 1:1 clash
  * nested bullets are flat lists
1. First step
2. Second step

> Quoted note from the team
> continues on the next line

\`\`\`
const total = items.length;
\`\`\`

---
Read more at [the docs](https://example.org/docs) or [email us](mailto:hello@example.com).`;

const meta = {
  title: 'Primitives/Markdown',
  component: Markdown,
  args: { text: SAMPLE },
  decorators: [
    (S) => (
      <div className="w-[420px] text-[15px] leading-[1.65]">
        <S />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          'Port of newtab/lib/Markdown.jsx. React elements only; input never becomes HTML. Links only for http, https and mailto.',
      },
    },
  },
} satisfies Meta<typeof Markdown>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Full: Story = {};
export const Inline: Story = {
  args: { text: 'Some **bold**, some *italic*, some `code`, and a [link](https://example.org).' },
};
export const Empty: Story = { args: { text: '' } };

export const HostileInput: Story = {
  args: {
    text: '<script>alert(1)</script>\n<img src=x onerror=alert(1)>\n[click me](javascript:alert(1))\n**<b onclick=alert(1)>x</b>**',
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('script, img, b, a')).toBeNull();
    await expect(within(canvasElement).getByText('<script>alert(1)</script>')).toBeInTheDocument();
    await expect(within(canvasElement).getByText(/click me/)).toBeInTheDocument();
  },
};
