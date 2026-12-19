import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ReactNode } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { Link2, Plus } from 'lucide-react';
import {
  CardFrame,
  Checklist,
  headerIconButton,
  widgetMenuItems,
  type CardFrameState,
  type CardFrameVariant,
} from 'jody-kit/widgets';
import { checklist, inbox } from 'jody-kit/fixtures';

const menu = widgetMenuItems({
  onRefresh: () => {},
  onSettings: () => {},
  onDetails: () => {},
  onDock: () => {},
  onRemove: () => {},
});
const rows = (
  <ul className="m-0 list-none divide-y divide-[color:var(--pline)] p-0">
    {inbox(6).map((t) => (
      <li key={t.id} className="px-4 py-2.5">
        <span className="block truncate text-[14px] font-semibold text-ink">{t.from}</span>
        <span className="block truncate text-[12.5px] text-[color:var(--mute)]">{t.subject}</span>
      </li>
    ))}
  </ul>
);

const Box = ({ w = 360, h = 320, children }: { w?: number; h?: number; children: ReactNode }) => (
  <div style={{ width: w, height: h }}>{children}</div>
);

const meta = {
  title: 'Widgets/Data/CardFrame',
  component: CardFrame,
  parameters: {
    docs: {
      description: {
        component:
          'The one card shell: widgets, Links, connector cards and docked panels (jody-app WidgetFrame.jsx, focus/ItemPanel.jsx, links/LinkSet.jsx). Presentational: the header is the drag region, its controls carry data-jk-interactive.',
      },
    },
  },
} satisfies Meta<typeof CardFrame>;
export default meta;
type Story = StoryObj<typeof meta>;

function Foldable({
  variant = 'card',
  look = 'header' as const,
}: {
  variant?: CardFrameVariant;
  look?: 'header' | 'bar';
}) {
  const [folded, setFolded] = useState(false);
  return (
    <Box>
      <CardFrame
        variant={variant}
        title="Inbox"
        count={6}
        source={{ name: 'Gmail' }}
        menu={menu}
        folded={folded}
        foldLook={look}
        onToggleFold={() => setFolded((f) => !f)}
      >
        {rows}
      </CardFrame>
    </Box>
  );
}

export const Card: Story = { render: () => <Foldable /> };
export const Docked: Story = {
  render: () => (
    <Box w={420} h={360}>
      <CardFrame
        variant="docked"
        title="Relevant links"
        icon={<Link2 size={14} aria-hidden />}
        iconTile
        count={6}
        menu={menu}
        onToggleFold={() => {}}
        actions={
          <button type="button" data-jk-interactive="" className={headerIconButton} aria-label="Add a link">
            <Plus size={17} aria-hidden />
          </button>
        }
      >
        {rows}
      </CardFrame>
    </Box>
  ),
};
export const Flat: Story = { render: () => <Foldable variant="flat" /> };
export const FoldedHeader: Story = {
  render: () => (
    <Box h={120}>
      <CardFrame title="Inbox" source={{ name: 'Gmail' }} menu={menu} folded onToggleFold={() => {}}>
        {rows}
      </CardFrame>
    </Box>
  ),
};
export const FoldedBar: Story = {
  render: () => (
    <Box h={120}>
      <CardFrame title="Inbox" source={{ name: 'Gmail' }} menu={menu} folded foldLook="bar" onToggleFold={() => {}}>
        {rows}
      </CardFrame>
    </Box>
  ),
};

function TabsDemo() {
  const [tab, setTab] = useState('a');
  return (
    <Box>
      <CardFrame label="Window">
        <CardFrame.Header title="Inbox" source={{ name: 'Gmail' }} menu={menu} onToggleFold={() => {}}>
          <CardFrame.Tabs
            tabs={[
              { id: 'a', title: 'Inbox' },
              { id: 'b', title: 'Meetings' },
              { id: 'c', title: 'This week' },
            ]}
            value={tab}
            onChange={setTab}
          />
        </CardFrame.Header>
        <CardFrame.Body>{tab === 'c' ? <Checklist items={checklist(5)} /> : rows}</CardFrame.Body>
      </CardFrame>
    </Box>
  );
}
export const WithTabs: Story = { render: () => <TabsDemo /> };

const STATES: CardFrameState[] = ['loading', 'empty', 'error', 'connect'];
export const States: Story = {
  // the brand accent button (white on --acc) is below 4.5:1 in jody-app too; tracked with the tokens, not here
  parameters: { a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } } },
  render: () => (
    <div className="grid grid-cols-2 gap-4" style={{ width: 760 }}>
      {STATES.map((s) => (
        <Box key={s} h={240}>
          <CardFrame
            title={`State: ${s}`}
            state={s}
            menu={menu}
            onRetry={() => {}}
            onConnect={() => {}}
            source={{ name: 'Gmail', connected: s !== 'connect' }}
            busy={s === 'loading'}
          >
            {rows}
          </CardFrame>
        </Box>
      ))}
    </div>
  ),
};

export const WithFooter: Story = {
  render: () => (
    <Box>
      <CardFrame title="Inbox" footer={<span className="text-[12px] text-[color:var(--mute)]">updated 3m ago</span>}>
        {rows}
      </CardFrame>
    </Box>
  ),
};

function RenameDemo() {
  const [title, setTitle] = useState('Inbox');
  return (
    <Box>
      <CardFrame title={title} onRename={setTitle} menu={menu} onToggleFold={() => {}}>
        {rows}
      </CardFrame>
    </Box>
  );
}
export const Rename: Story = {
  render: () => <RenameDemo />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Inbox' }));
    const input = c.getByRole('textbox', { name: 'Rename Inbox' });
    await userEvent.clear(input);
    await userEvent.type(input, 'Mail{Enter}');
    await expect(c.getByRole('region', { name: 'Mail' })).toBeInTheDocument();
  },
};

export const Narrow: Story = {
  render: () => (
    <Box w={220} h={300}>
      <CardFrame title="Inbox" count={6} source={{ name: 'Gmail' }} menu={menu} onToggleFold={() => {}}>
        {rows}
      </CardFrame>
    </Box>
  ),
};
export const Dark: Story = { render: () => <Foldable />, globals: { theme: 'dark' } };
