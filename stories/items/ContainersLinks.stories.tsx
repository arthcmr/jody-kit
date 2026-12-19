import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import type { Item } from '../../src/board/core/types';
import type { LinkView } from '../../src/board/core/layout/flow';
import { mockApi } from '../../src/board/react/mockApi';
import { LinkSet, LinkSetProvider, linksetWidget, sampleLinks } from 'jody-kit/items';
import { MiniBoard, demoServices } from './ContainersHarness';

const withView = (view: LinkView, n = 8, seed = 1): Item[] => {
  const base = linksetWidget.sample(seed, { x: 0, y: 0 }, 'links')[0]!;
  return sampleLinks({ ...base, data: { ...base.data, view } }, seed, n);
};
const empty = (w?: number): Item[] =>
  linksetWidget
    .sample(1, { x: 0, y: 0 }, 'links')
    .slice(0, 1)
    .map((s) => (w ? { ...s, w } : s));

// Label pills, the drop pill, the today marker and the Jody tag keep the app's colours (white on core TEMPLATES tints,
// --acc, reds.today, matrixTags) and archived cards keep the app's fade; only color-contrast is relaxed, on these stories.
const CONTRAST_KNOWN = { a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } } };

const meta = {
  title: 'Items/Containers/Links',
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component: 'The Links card (links/LinkSet.jsx) and its link tiles (LinkViews.jsx). Services are synthetic.',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = { render: () => <MiniBoard items={empty()} services={demoServices()} /> };
export const EmptyDark: Story = { ...Empty, globals: { theme: 'dark' } };
export const EmptyNarrow: Story = { render: () => <MiniBoard items={empty(560)} services={demoServices()} /> };
export const Gallery: Story = {
  render: () => <MiniBoard items={withView('gallery')} services={demoServices()} zoom={0.6} />,
};
export const Summary: Story = {
  render: () => <MiniBoard items={withView('summary')} services={demoServices()} zoom={0.8} />,
};
export const Compact: Story = { render: () => <MiniBoard items={withView('compact')} services={demoServices()} /> };
export const GalleryDark: Story = { ...Gallery, globals: { theme: 'dark' } };

/** New in the kit: the drag-over highlight and insertion line. */
export const DragOver: Story = {
  parameters: CONTRAST_KNOWN,
  render: () => {
    const items = withView('summary', 4);
    const s = items[0]!;
    return (
      <MiniBoard
        items={items}
        services={demoServices()}
        intent={{
          kind: 'drop',
          targetId: s.id,
          preview: {
            rect: s,
            label: 'Drop in Links',
            line: { x1: s.x + 24 + 310, y1: s.y + 76, x2: s.x + 24 + 310, y2: s.y + 76 + 124 },
          },
        }}
      />
    );
  },
};

/** Previews that fail: the letter tile on the accent, no picture. */
export const ErrorPreview: Story = {
  render: () => {
    const items = withView('gallery', 3).map((o, i) =>
      i
        ? {
            ...o,
            data: {
              url: `https://fail-${i}.example.org/page`,
              og: { title: '', image: 'https://invalid.example.org/x.png', desc: '', icon: '' },
            },
          }
        : o,
    );
    return <MiniBoard items={items} services={demoServices()} zoom={0.7} />;
  },
};
export const Loading: Story = {
  render: () => (
    <MiniBoard
      items={withView('gallery', 3).map((o, i) =>
        i ? { ...o, data: { url: (o.data as { url: string }).url, ogLoading: true } } : o,
      )}
      zoom={0.7}
    />
  ),
};

/** Docked: a 420 px window in the compact view. */
export const Docked: Story = {
  render: () => {
    const [set, ...kids] = withView('compact', 8);
    const docked = { ...set!, dock: { side: 'right' as const, col: 0, row: 0, w: 420, prevView: 'gallery' } };
    return (
      <LinkSetProvider services={demoServices()}>
        <div style={{ width: 420, height: 560 }}>
          <LinkSet item={docked as never} api={mockApi(docked, { children: kids, docked: true }) as never} />
        </div>
      </LinkSetProvider>
    );
  },
};

/** Add link checks the URL: text is refused, a link is added and its preview read. */
export const AddingALink: Story = {
  render: () => <MiniBoard items={empty()} services={demoServices()} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Add link' }));
    const input = c.getByRole('textbox', { name: 'Add link' });
    await userEvent.type(input, 'not a link{Enter}');
    await expect(c.getByRole('alert')).toHaveTextContent('That is not a link');
    await userEvent.clear(input);
    await userEvent.type(input, 'example.org/plan{Enter}');
    await expect(c.getByText('1 link')).toBeInTheDocument();
    await waitFor(() => expect(c.getByText('Page at example.org')).toBeInTheDocument(), { timeout: 3000 });
  },
};

/** The view switch resizes the members and flows them again. */
export const SwitchView: Story = {
  render: () => <MiniBoard items={withView('gallery', 6)} services={demoServices()} zoom={0.6} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('radio', { name: 'Compact: just the titles' }));
    await expect(canvasElement.querySelectorAll('[data-jk="link-tile"][data-view="compact"]').length).toBe(6);
  },
};
