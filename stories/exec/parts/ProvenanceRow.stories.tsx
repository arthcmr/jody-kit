import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { ProvenanceRow } from 'jody-kit/exec';
import { FIXED_NOW, FIXED_TIME_ZONE } from 'jody-kit/fixtures';
import { EXEC_CONNECTORS, asSource, execOf } from 'jody-kit/fixtures/exec';

const cfo = execOf('cfo');
const sources = EXEC_CONNECTORS.filter((c) => ['mercury', 'ramp'].includes(c.id)).map(asSource);

const meta = {
  title: 'Widgets/Exec/Parts/ProvenanceRow',
  component: ProvenanceRow,
  args: { owner: cfo, sources, asOf: FIXED_NOW - 13 * 60_000, now: FIXED_NOW, timeZone: FIXED_TIME_ZONE },
  decorators: [
    (S) => (
      <div className="flex w-[340px] rounded-[12px] border border-pline bg-panel px-4 py-2">
        <S />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          'Who owns the number, where it came from and when. Each source is a neutral monogram tile with an empty logo slot (`logo`): the kit draws no third-party logos.',
      },
    },
  },
} satisfies Meta<typeof ProvenanceRow>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByRole('img', { name: 'Mercury' })).toHaveTextContent('Mc');
    await expect(c.getByText('As of 9:28 AM')).toBeInTheDocument();
    // the logo slot is empty: no image is drawn
    await expect(canvasElement.querySelector('img')).toBeNull();
  },
};
export const Dark: Story = { globals: { theme: 'dark' } };
/** A source that is not connected is dashed and dimmed, and named as such. */
export const NotConnected: Story = {
  args: { sources: [sources[0]!, { ...sources[1]!, connected: false }] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('img', { name: 'Ramp, not connected' })).toBeInTheDocument();
  },
};
/** A long name, many sources, older data and a narrow card. */
export const Edge: Story = {
  render: (args) => (
    <div className="flex w-full flex-col gap-3">
      <ProvenanceRow
        {...args}
        owner={{
          name: 'A name that goes on well past the width of the row it sits in',
          role: 'Chief of an extraordinarily long title',
        }}
        sources={EXEC_CONNECTORS.slice(0, 9).map(asSource)}
        asOf={FIXED_NOW - 4 * 86_400_000}
      />
      <div className="w-[180px]">
        <ProvenanceRow {...args} />
      </div>
      <ProvenanceRow now={FIXED_NOW} sources={sources} />
      <ProvenanceRow now={FIXED_NOW} owner={cfo} />
    </div>
  ),
};

const person = { name: 'Cyrus Adeyemi', role: 'Head of design and brand' };
const fitAt = (w: number) => (
  <div
    key={w}
    data-testid={`w${w}`}
    className="flex rounded-[12px] border border-pline bg-panel px-4 py-2"
    style={{ width: w }}
  >
    <ProvenanceRow
      owner={person}
      sources={sources}
      asOf={FIXED_NOW - 13 * 60_000}
      now={FIXED_NOW}
      timeZone={FIXED_TIME_ZONE}
    />
  </div>
);

/**
 * The same footer at three card widths. It gives way in a fixed order: the role first, then the time shortens
 * ("9:28"), and only then is the owner's name cut.
 */
export const ThreeWidths: Story = {
  decorators: [(S) => <S />],
  render: () => <div className="flex flex-col gap-3">{[520, 340, 250].map(fitAt)}</div>,
  play: async ({ canvasElement }) => {
    const at = (w: number) => {
      const row = canvasElement.querySelector(`[data-testid="w${w}"] [data-jk="provenance-row"]`) as HTMLElement;
      const name = row.querySelector('[data-jk-part="owner-name"]') as HTMLElement;
      const role = row.querySelector('[data-jk-part="owner-role"]') as HTMLElement;
      return {
        fit: row.dataset.fit,
        nameCut: name.scrollWidth > name.clientWidth + 0.5,
        roleShown: role.offsetWidth > 0,
      };
    };
    // wide: everything; never a cut name next to a visible role
    await expect(at(520)).toEqual({ fit: '0', nameCut: false, roleShown: true });
    await expect(at(340)).toEqual({ fit: '1', nameCut: false, roleShown: false });
    const narrow = at(250);
    await expect(narrow.fit).toBe('2');
    await expect(narrow.roleShown).toBe(false);
    for (const w of [520, 340, 250]) {
      const r = at(w);
      await expect(r.nameCut && r.roleShown).toBe(false);
    }
  },
};
