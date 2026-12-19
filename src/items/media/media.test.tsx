import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { mockApi } from '../../board/react/mockApi';
import { resolveCaps } from '../../board/core/model';
import { ContainerViewProvider } from '../containers/context';
import { DocCard } from './DocCard';
import { EdgeLayer } from './EdgeLayer';
import { ItemBadges } from './ItemBadges';
import { MediaCard } from './MediaCard';
import { MediaLightbox } from './MediaLightbox';
import { PlayerCard } from './PlayerCard';
import { PromptNode } from './PromptNode';
import { WebWindow } from './WebWindow';
import { mediaWidgets } from './widgets';
import type { DocItem, MediaData, MediaItem, PlayerItem, PromptData, PromptItem, WebData, WebItem } from './types';

const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
const base = { x: 0, y: 0, w: 380, h: 300 };
const media = (data: Partial<MediaData>, id = 'm1'): MediaItem => ({
  id,
  type: 'media',
  ...base,
  data: { kind: 'image', name: 'harbor.png', ...data },
});
const prompt = (data: Partial<PromptData> = {}): PromptItem => ({
  id: 'p1',
  type: 'prompt',
  ...base,
  w: 460,
  h: 360,
  data: { text: '', ...data },
});
const web = (data: Partial<WebData> = {}): WebItem => ({ id: 'w1', type: 'web', ...base, w: 1024, h: 720, data });
const mc = (it: MediaItem, props: Partial<React.ComponentProps<typeof MediaCard>> = {}) => (
  <MediaCard item={it} api={mockApi(it)} {...props} />
);

describe('MediaCard', () => {
  it('shows an image with its title and meta', () => {
    render(mc(media({ url: PIXEL, title: 'Harbor', size: 46_000 })));
    expect(screen.getByAltText('harbor.png')).toHaveAttribute('src', PIXEL);
    expect(screen.getByText('Harbor')).toBeInTheDocument();
    expect(screen.getByText('Image · 46 KB')).toBeInTheDocument();
  });
  it('shows loading, missing and error states', () => {
    const { rerender } = render(mc(media({})));
    expect(document.querySelector('[data-jk-part="loading"]')).toBeInTheDocument();
    rerender(mc(media({ url: null })));
    expect(screen.getByText('This file is on the device it was added on.')).toBeInTheDocument();
    rerender(mc(media({ url: PIXEL, status: 'error' })));
    expect(screen.getByRole('alert')).toHaveTextContent('This file could not be shown.');
  });
  it('falls to the error state when the image fails to load', () => {
    render(mc(media({ url: 'blob:broken' })));
    fireEvent.error(screen.getByAltText('harbor.png'));
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
  it('draws a file tile tinted by kind', () => {
    render(mc(media({ kind: 'file', name: 'brief.docx', url: undefined })));
    const tile = document.querySelector<HTMLElement>('.jk-file-tile')!;
    expect(tile).toHaveAttribute('data-tinted');
    expect(tile.style.getPropertyValue('--jk-tint')).toBe('#2F6FED');
  });
  it('D-115: a PDF takes the pointer only while it is the single selected item', () => {
    const pdf = media({ kind: 'pdf', name: 'plan.pdf', url: 'blob:p' });
    const layer = () => document.querySelector('[title="Select it to scroll inside; double-click to open it big"]');
    const { rerender } = render(<MediaCard item={pdf} api={mockApi(pdf)} />);
    expect(document.querySelector('iframe')).not.toBeNull();
    expect(layer()).not.toBeNull();
    rerender(<MediaCard item={pdf} api={mockApi(pdf, { selected: true })} />);
    expect(layer()).toBeNull();
    // selected with others: the provider's selection says it is not alone, so the board pans over it
    rerender(
      <ContainerViewProvider value={{ selection: ['m1', 'm2'] }}>
        <MediaCard item={pdf} api={mockApi(pdf, { selected: true })} />
      </ContainerViewProvider>,
    );
    expect(layer()).not.toBeNull();
    rerender(
      <ContainerViewProvider value={{ selection: ['m1'] }}>
        <MediaCard item={pdf} api={mockApi(pdf, { selected: true })} />
      </ContainerViewProvider>,
    );
    expect(layer()).toBeNull();
  });
  it('draws the audio row with a play button and a waveform', () => {
    render(mc(media({ kind: 'audio', name: 'note.m4a', url: 'blob:a', dur: 75, peaks: [0.2, 0.9, 0.5] })));
    expect(screen.getByRole('button', { name: 'Play' })).toBeEnabled();
    expect(screen.getByText('1:15')).toBeInTheDocument();
    expect(document.querySelectorAll('.jk-wave-bar')).toHaveLength(3);
  });
  it('shows a voice note transcript, or a note when there are no words', () => {
    const { rerender } = render(mc(media({ kind: 'audio', voice: true, url: 'blob:a', text: 'Call Sam' })));
    expect(screen.getByText('“Call Sam”')).toBeInTheDocument();
    rerender(mc(media({ kind: 'audio', voice: true, url: 'blob:a' })));
    expect(screen.getByText('No words came through. Play it back to hear it.')).toBeInTheDocument();
  });
  it('asks for a model renderer instead of loading three', () => {
    const { rerender } = render(mc(media({ kind: 'model', name: 'part.stl', url: 'blob:m' })));
    expect(screen.getByText('3D preview is not available here.')).toBeInTheDocument();
    rerender(
      mc(media({ kind: 'model', name: 'part.stl', url: 'blob:m' }), { renderModel: (p) => <div>model {p.name}</div> }),
    );
    expect(screen.getByText('model part.stl')).toBeInTheDocument();
  });
  it('activates a model on double-click and releases it when deselected', () => {
    const seen: boolean[] = [];
    const it = media({ kind: 'model', name: 'part.stl', url: 'blob:m' });
    const r = (selected: boolean) => (
      <MediaCard item={it} api={mockApi(it, { selected })} renderModel={(p) => (seen.push(p.active), null)} />
    );
    const { rerender, container } = render(r(true));
    fireEvent.doubleClick(container.firstElementChild!);
    expect(seen.at(-1)).toBe(true);
    rerender(r(false));
    expect(seen.at(-1)).toBe(false);
  });
  it('calls onOpen on double-click and opens the lightbox when asked', async () => {
    const onOpen = vi.fn();
    const it = media({ url: PIXEL });
    render(mc(it, { onOpen, lightbox: true }));
    fireEvent.doubleClick(screen.getAllByAltText('harbor.png')[0]!);
    expect(onOpen).toHaveBeenCalledWith(it);
    expect(await screen.findByRole('dialog', { name: 'harbor.png' })).toBeInTheDocument();
  });
  it('draws the connector only with a handler and passes the press', () => {
    const it = media({ url: PIXEL });
    const { rerender } = render(mc(it));
    expect(screen.queryByRole('button', { name: 'Connect to a sticky' })).toBeNull();
    const onConnectStart = vi.fn();
    rerender(mc(it, { onConnectStart }));
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Connect to a sticky' }));
    expect(onConnectStart).toHaveBeenCalledOnce();
  });
  it('shows recording actions only with a note and handlers', async () => {
    const onCopyForAI = vi.fn();
    render(mc(media({ kind: 'recording', url: 'blob:v', notes: 'x', marks: 2 }), { onCopyForAI }));
    await userEvent.click(screen.getByRole('button', { name: 'Copy for AI' }));
    expect(onCopyForAI).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Download/ })).toBeNull();
  });
});

describe('MediaLightbox', () => {
  it('shows an image, and a note for a file it cannot show', () => {
    const { rerender } = render(
      <MediaLightbox open onClose={() => {}} data={{ kind: 'image', name: 'a.png', url: PIXEL }} />,
    );
    expect(screen.getByAltText('a.png')).toBeInTheDocument();
    rerender(<MediaLightbox open onClose={() => {}} data={{ kind: 'file', name: 'a.zip', url: 'blob:z' }} />);
    expect(screen.getByText("This kind of file can't be shown here.")).toBeInTheDocument();
  });
});

describe('PlayerCard', () => {
  const pl: PlayerItem = { id: 'pl', type: 'player', ...base, data: { kind: 'spotify' } };
  it('renders nothing remote without a src', () => {
    render(<PlayerCard item={pl} />);
    expect(document.querySelector('iframe')).toBeNull();
    expect(screen.getByText("This player can't be shown.")).toBeInTheDocument();
    expect(screen.getByText('Spotify')).toBeInTheDocument();
  });
  it('D-122: a deleted or archived player drops its frame, so playback stops, and says so', () => {
    const { rerender } = render(<PlayerCard item={pl} src="https://example.org/embed" />);
    expect(document.querySelector('iframe')).not.toBeNull();
    rerender(<PlayerCard item={pl} src="https://example.org/embed" stopped />);
    expect(document.querySelector('iframe')).toBeNull();
    expect(screen.getByText('Stopped.')).toBeInTheDocument();
    rerender(<PlayerCard item={pl} src="https://example.org/embed" stopped labels={{ stopped: 'Paused for good.' }} />);
    expect(screen.getByText('Paused for good.')).toBeInTheDocument();
  });
  it('renders the frame the caller draws, or an iframe, for a src', () => {
    const { rerender } = render(
      <PlayerCard item={pl} src="https://example.org/embed" renderFrame={(s) => <div data-testid="f">{s}</div>} />,
    );
    expect(screen.getByTestId('f')).toHaveTextContent('https://example.org/embed');
    rerender(<PlayerCard item={{ ...pl, data: { kind: 'youtube' } }} src="https://example.org/embed" />);
    expect(screen.getByTitle('Lofi Girl live')).toHaveAttribute('src', 'https://example.org/embed');
    expect(screen.getByText('Lofi Girl')).toBeInTheDocument();
  });
});

describe('DocCard', () => {
  const doc = (data: DocItem['data']): DocItem => ({ id: 'd1', type: 'doc', ...base, data });
  it('shows a Markdown file', () => {
    render(<DocCard item={doc({ title: 'Notes', name: 'notes.md', text: '# Hello\n\nA **bold** idea.' })} />);
    expect(screen.getByText('Notes')).toBeInTheDocument();
    expect(screen.getByText('Markdown')).toBeInTheDocument();
    expect(screen.getByText('notes.md')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Hello' })).toBeInTheDocument();
  });
  it('D-115: the text scrolls only while the card is the single selected item, and says how to', () => {
    const it = doc({ title: 'Notes', name: 'notes.md', text: 'Some words' });
    const text = () => document.querySelector('[data-jk-part="text"]') as HTMLElement;
    const { rerender } = render(<DocCard item={it} />);
    expect(text()).toHaveClass('overflow-hidden');
    expect(text()).not.toHaveAttribute('data-scroll');
    expect(text()).toHaveAttribute('title', 'Select it to scroll inside; double-click to open it big');
    rerender(<DocCard item={it} selected />);
    expect(text()).toHaveClass('overflow-y-auto');
    expect(text()).toHaveAttribute('data-scroll');
    expect(text()).not.toHaveAttribute('title');
    rerender(
      <ContainerViewProvider value={{ selection: ['d1', 'd2'] }}>
        <DocCard item={it} selected labels={{ scrollHint: 'Select first' }} />
      </ContainerViewProvider>,
    );
    expect(text()).toHaveClass('overflow-hidden');
    expect(text()).toHaveAttribute('title', 'Select first');
  });
  it('shows a skill with its description and extra files, and the empty state', () => {
    const { rerender } = render(
      <DocCard item={doc({ kind: 'skill', title: 'Tidy', desc: 'Cleans up', files: ['a.md', 'b.md'], text: 'x' })} />,
    );
    expect(screen.getByText('Skill')).toBeInTheDocument();
    expect(screen.getByText('Cleans up')).toBeInTheDocument();
    expect(screen.getByText(/2 more files: a\.md, b\.md/)).toBeInTheDocument();
    rerender(<DocCard item={doc({})} />);
    expect(screen.getByText('Untitled')).toBeInTheDocument();
    expect(screen.getByText('This file is empty.')).toBeInTheDocument();
  });
});

describe('ItemBadges', () => {
  it('renders nothing when neither badge applies', () => {
    const { container } = render(<ItemBadges />);
    expect(container).toBeEmptyDOMElement();
    expect(render(<ItemBadges pinned />).container).toBeEmptyDOMElement(); // pinned only counts in focus mode
  });
  it('shows the hide and keep-visible badges and reports clicks', async () => {
    const onToggleShy = vi.fn();
    const onTogglePinned = vi.fn();
    render(<ItemBadges shy pinned focusMode onToggleShy={onToggleShy} onTogglePinned={onTogglePinned} />);
    await userEvent.click(screen.getByRole('button', { name: 'Unhide' }));
    await userEvent.click(screen.getByRole('button', { name: 'Stop keeping visible' }));
    expect(onToggleShy).toHaveBeenCalledOnce();
    expect(onTogglePinned).toHaveBeenCalledOnce();
  });
});

describe('EdgeLayer', () => {
  const boxes = {
    a: { x: 0, y: 0, w: 100, h: 80, type: 'media' },
    b: { x: 300, y: 40, w: 100, h: 80, type: 'prompt' },
  };
  it('draws a line with its two end dots and an arrow with a head', () => {
    const { container } = render(
      <EdgeLayer
        boxes={boxes}
        edges={[
          { id: 'l', from: 'a', to: 'b' },
          { id: 'r', from: 'a', fs: 'e', to: 'b', ts: 'w' },
        ]}
      />,
    );
    const line = container.querySelector('[data-kind="line"]')!;
    expect(line.querySelectorAll('circle')).toHaveLength(3); // two end dots and the remove chip
    expect(line.querySelector('.jk-edge-line')!.getAttribute('d')).toMatch(/^M100,\d+/);
    const arrow = container.querySelector('[data-kind="arrow"]')!;
    expect(arrow.querySelectorAll('path').length).toBeGreaterThanOrEqual(4);
  });
  it('skips edges whose cards are missing, and draws nothing for none', () => {
    const { container } = render(<EdgeLayer boxes={boxes} edges={[{ id: 'x', from: 'a', to: 'gone' }]} />);
    expect(container.querySelector('svg')).toBeNull();
  });
  it('draws an arrow that ends at a point', () => {
    const { container } = render(
      <EdgeLayer boxes={boxes} edges={[{ id: 'r', from: 'a', fs: 'e', tx: 250, ty: 200 }]} />,
    );
    expect(container.querySelector('[data-kind="arrow"]')).toBeInTheDocument();
  });
  it('selects with Shift info, removes from the chip and from the keyboard', () => {
    const onSelect = vi.fn();
    const onRemove = vi.fn();
    const { container } = render(
      <EdgeLayer
        boxes={boxes}
        edges={[{ id: 'l', from: 'a', to: 'b' }]}
        selected={['l']}
        onSelect={onSelect}
        onRemove={onRemove}
      />,
    );
    fireEvent.pointerDown(container.querySelector('.jk-edge-hit')!, { shiftKey: true });
    expect(onSelect).toHaveBeenCalledWith('l', true);
    fireEvent.pointerDown(container.querySelector('.jk-edge-del')!);
    expect(onRemove).toHaveBeenCalledWith('l');
    fireEvent.keyDown(container.querySelector('[data-kind="line"]')!, { key: 'Delete' });
    expect(onRemove).toHaveBeenCalledTimes(2);
    expect(container.querySelector('[data-kind="line"]')).toHaveAttribute('data-selected');
  });
});

describe('WebWindow', () => {
  const wrap = (
    it: WebItem,
    props: Partial<React.ComponentProps<typeof WebWindow>> = {},
    onChange = vi.fn(),
    onOps = vi.fn(),
  ) => <WebWindow item={it} api={mockApi(it, { onChange, onOps })} {...props} />;
  it('shows the empty body without an address', () => {
    render(wrap(web()));
    expect(screen.getByText('Type an address above, then Enter.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload' })).toBeDisabled();
  });
  it('draws a sandboxed iframe by default and a custom frame when given', () => {
    const { rerender } = render(wrap(web({ url: 'https://example.org/' })));
    const f = screen.getByTitle('example.org');
    expect(f).toHaveAttribute('sandbox', expect.stringContaining('allow-scripts'));
    expect(f).toHaveAttribute('src', 'https://example.org/');
    rerender(wrap(web({ url: 'https://example.org/' }), { renderFrame: (src) => <div data-testid="f">{src}</div> }));
    expect(document.querySelector('iframe')).toBeNull();
    expect(screen.getByTestId('f')).toHaveTextContent('https://example.org/');
  });
  it('D-113: the page ignores the pointer until clicked once, then lets go on a press outside, Escape or deselect', async () => {
    const it = web({ url: 'https://example.org/' });
    const wrapSel = (selected: boolean) => <WebWindow item={it} api={mockApi(it, { selected })} />;
    const { rerender } = render(wrapSel(true));
    const layer = () => document.querySelector('[data-jk-part="use-page"]') as HTMLElement | null;
    expect(layer()).not.toBeNull();
    expect(screen.getByText('Click to use the page')).toBeInTheDocument();
    await userEvent.click(layer()!);
    expect(layer()).toBeNull();
    expect(document.querySelector('[data-jk-part="body"]')).toHaveAttribute('data-live');
    await userEvent.keyboard('{Escape}');
    expect(layer()).not.toBeNull();
    await userEvent.click(layer()!);
    expect(layer()).toBeNull();
    await userEvent.pointer({ keys: '[MouseLeft]', target: document.body });
    expect(layer()).not.toBeNull();
    await userEvent.click(layer()!);
    rerender(wrapSel(false));
    expect(layer()).not.toBeNull();
  });
  it('D-113: no click layer without an address, while blocked or on an error', () => {
    const { rerender } = render(wrap(web()));
    expect(document.querySelector('[data-jk-part="use-page"]')).toBeNull();
    rerender(wrap(web({ url: 'https://example.org/' }), { state: 'blocked' }));
    expect(document.querySelector('[data-jk-part="use-page"]')).toBeNull();
    rerender(wrap(web({ url: 'https://example.org/' }), { state: 'error' }));
    expect(document.querySelector('[data-jk-part="use-page"]')).toBeNull();
    rerender(wrap(web({ url: 'https://example.org/' }), { labels: { usePage: 'Tap to use it' } }));
    expect(screen.getByText('Tap to use it')).toBeInTheDocument();
  });
  it('shows blocked and error states', async () => {
    const onAllowEmbed = vi.fn();
    const onOpenTab = vi.fn();
    const it = web({ url: 'https://example.org/' });
    const { rerender } = render(wrap(it, { state: 'blocked', onAllowEmbed }));
    await userEvent.click(screen.getByRole('button', { name: 'Show websites on the board' }));
    expect(onAllowEmbed).toHaveBeenCalled();
    rerender(wrap(it, { state: 'error', onOpenTab }));
    expect(screen.getByRole('alert')).toHaveTextContent('could not be shown');
    await userEvent.click(screen.getByRole('alert').querySelector('button')!);
    expect(onOpenTab).toHaveBeenCalledWith('https://example.org/', expect.anything());
  });
  it('shows a spinner over the page while loading', () => {
    render(wrap(web({ url: 'https://example.org/' }), { state: 'loading', renderFrame: () => <i /> }));
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
  });
  it('navigates on Enter with a normalised address, ignores a bad one, reverts on Escape', async () => {
    const onNavigate = vi.fn();
    render(wrap(web({ url: 'https://example.org/' }), { onNavigate }));
    const input = screen.getByRole('textbox', { name: 'Web address' });
    await userEvent.clear(input);
    await userEvent.type(input, 'javascript:alert(1){Enter}');
    expect(onNavigate).not.toHaveBeenCalled();
    await userEvent.clear(input);
    await userEvent.type(input, 'example.org/docs{Enter}');
    expect(onNavigate).toHaveBeenCalledWith('https://example.org/docs');
    await userEvent.type(input, 'zzz{Escape}');
    expect(input).toHaveValue('https://example.org/');
  });
  it('shows back and forward only when handlers exist', async () => {
    const onBack = vi.fn();
    const { rerender } = render(wrap(web({ url: 'https://example.org/' })));
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    rerender(wrap(web({ url: 'https://example.org/' }), { onBack, onForward: vi.fn(), canGoForward: false }));
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(onBack).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Forward' })).toBeDisabled();
  });
  it('switches to the mobile preset and resizes the window', async () => {
    const onChange = vi.fn();
    const patched = vi.fn();
    const it = web({ url: 'https://example.org/' });
    const api = { ...mockApi(it, { onChange }), patch: patched };
    render(<WebWindow item={it} api={api} renderFrame={() => <i />} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Mobile' }));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ device: 'iphone-16', devMob: 'iphone-16' }) }),
    );
    expect(patched).toHaveBeenCalledWith({ w: 309, h: 720 }, { undo: 'merge' });
  });
  it('picks a preset from the screen size menu', async () => {
    const onChange = vi.fn();
    render(wrap(web({ url: 'https://example.org/' }), { renderFrame: () => <i /> }, onChange));
    await userEvent.click(screen.getByRole('button', { name: /Screen size/ }));
    await userEvent.click(await screen.findByRole('menuitemradio', { name: /MacBook Pro 14/ }));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ device: 'mbp14' }) }),
    );
  });
});

describe('PromptNode', () => {
  const vars = [
    { n: 1, edge: 'e1', value: 'harbor.png' },
    { n: 2, edge: 'e2', value: 'a sticky' },
  ];
  const pn = (it: PromptItem, props: Partial<React.ComponentProps<typeof PromptNode>> = {}, onChange = vi.fn()) => (
    <PromptNode item={it} api={{ ...mockApi(it, { onChange }), remove: vi.fn() }} vars={vars} {...props} />
  );
  it('draws chips for tokens, labelled by the display mode', () => {
    const it = prompt({ text: 'Compare {{var:e1}} with {{var:e2}} and {{var:gone}}' });
    const { rerender } = render(pn(it));
    const chips = [...document.querySelectorAll<HTMLElement>('.jk-var[data-var]')];
    expect(chips.map((c) => c.textContent)).toEqual([
      'Variable 1: harbor.png',
      'Variable 2: a sticky',
      'Not connected',
    ]);
    expect(chips[2]).toHaveAttribute('data-off');
    rerender(pn(prompt({ text: it.data.text, varDisplay: 'source' })));
    expect([...document.querySelectorAll('.jk-var[data-var]')].map((c) => c.textContent)).toEqual([
      'Variable 1',
      'Variable 2',
      'Not connected',
    ]);
  });
  it('keeps the ask button off without text or without a runner', () => {
    const { rerender } = render(pn(prompt({ text: '' }), { onRun: vi.fn() }));
    expect(screen.getByRole('button', { name: 'Ask Jody' })).toBeDisabled();
    rerender(pn(prompt({ text: 'hello' })));
    expect(screen.getByRole('button', { name: 'Ask Jody' })).toBeDisabled();
    rerender(pn(prompt({ text: 'hello' }), { onRun: vi.fn() }));
    expect(screen.getByRole('button', { name: 'Ask Jody' })).toBeEnabled();
  });
  it('runs with chips filled in, streams the answer and reports the end', async () => {
    const onDone = vi.fn();
    const onChunk = vi.fn();
    const onRun = vi.fn(async function* (_p: string, _v: unknown, _s: AbortSignal) {
      yield 'Two ';
      yield 'images.';
    });
    const onChange = vi.fn();
    render(pn(prompt({ text: 'Describe {{var:e1}}' }), { onRun, onDone, onChunk }, onChange));
    await userEvent.click(screen.getByRole('button', { name: 'Ask Jody' }));
    expect(onRun).toHaveBeenCalledWith('Describe harbor.png', [vars[0]], expect.any(AbortSignal));
    await waitFor(() => expect(screen.getByRole('region', { name: 'Answer' })).toHaveTextContent('Two images.'));
    expect(onChunk).toHaveBeenNthCalledWith(2, 'images.', 'Two images.');
    await waitFor(() => expect(onDone).toHaveBeenCalledWith({ answer: 'Two images.' }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ answer: 'Two images.', running: false }) }),
    );
  });
  it('shows the error state with a retry that runs again', async () => {
    const onRun = vi.fn().mockRejectedValueOnce(new Error('The model is busy.')).mockResolvedValue(undefined);
    render(pn(prompt({ text: 'hello' }), { onRun }));
    await userEvent.click(screen.getByRole('button', { name: 'Ask Jody' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The model is busy.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(onRun).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });
  it('stops a running stream through the signal', async () => {
    let signal!: AbortSignal;
    const onRun = vi.fn(async function* (_p: string, _v: unknown, s: AbortSignal) {
      signal = s;
      yield 'partial';
      // hold the stream open until Stop; a fixed delay would race with the clicks on a slow machine
      await new Promise<void>((r) => s.addEventListener('abort', () => r(), { once: true }));
      yield ' more';
    });
    const onDone = vi.fn();
    render(pn(prompt({ text: 'hello' }), { onRun, onDone }));
    await userEvent.click(screen.getByRole('button', { name: 'Ask Jody' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Stop' }));
    expect(signal.aborted).toBe(true);
    await waitFor(() => expect(onDone).toHaveBeenCalledWith({ answer: 'partial', aborted: true }));
  });
  it('shows the model button and reports a pick', async () => {
    const onModelChange = vi.fn();
    render(
      pn(prompt({ text: 'x', model: 'fast' }), {
        models: [
          { id: 'fast', label: 'Fast' },
          { id: 'deep', label: 'Deep' },
        ],
        onModelChange,
      }),
    );
    await userEvent.click(screen.getByRole('button', { name: /Fast/ }));
    await userEvent.click(await screen.findByRole('menuitemradio', { name: 'Deep' }));
    expect(onModelChange).toHaveBeenCalledWith('deep');
  });
  it('shows an answer or error already in the data', () => {
    const { rerender } = render(pn(prompt({ text: 'x', answer: 'From data.' })));
    expect(screen.getByRole('region', { name: 'Answer' })).toHaveTextContent('From data.');
    rerender(pn(prompt({ text: 'x', error: 'Failed upstream.' })));
    expect(screen.getByRole('alert')).toHaveTextContent('Failed upstream.');
  });
});

describe('media widgets', () => {
  const def = (t: string) => mediaWidgets.find((w) => w.type === t)!;
  const caps = (it: { type: string }) => resolveCaps(def(it.type), it as never, { profile: 'unified' } as never);
  it('declares the six types', () => {
    expect(mediaWidgets.map((w) => w.type)).toEqual(['media', 'player', 'prompt', 'web', 'doc', 'edge']);
  });
  it('keeps aspect for images and videos, but not audio, which does not link; nothing rotates; all dock', () => {
    const c = def('media').caps as (i: MediaItem) => ReturnType<typeof caps>;
    expect(c(media({ kind: 'image' })).resize).toMatchObject({ aspect: 'keep', min: { w: 160, h: 120 } });
    expect('rotate' in c(media({ kind: 'video' }))).toBe(false);
    expect(c(media({ kind: 'video' })).dock).toEqual({});
    expect(c(media({ kind: 'pdf' })).resize).toMatchObject({ aspect: 'free' });
    const audio = c(media({ kind: 'audio' }));
    expect(audio.link).toBeFalsy();
    expect('rotate' in audio).toBe(false);
    expect(audio.dock).toEqual({});
  });
  it('has the engine minimums and radii', () => {
    const at = (t: string) =>
      typeof def(t).caps === 'function' ? null : (def(t).caps as { resize: { min: unknown }; corner: unknown });
    expect(at('web')).toMatchObject({ resize: { min: { w: 300, h: 300 } }, corner: { radius: 18 } });
    expect(at('player')).toMatchObject({ resize: { min: { w: 260, h: 160 } }, corner: { radius: 18 } });
    expect(at('prompt')).toMatchObject({ ports: { sides: ['w', 'e'] }, corner: { radius: 22 } });
    expect(at('doc')).toMatchObject({ dock: {}, corner: { radius: 20 } });
    expect('rotate' in (def('doc').caps as object)).toBe(false);
    expect(def('edge').caps).toEqual({ move: false, resize: false });
  });
  it('maps kinds for drops', () => {
    expect(def('media').kinds!(media({ kind: 'pdf' }))).toEqual(['card', 'media', 'pdf']);
    expect(def('doc').kinds!({} as never)).toEqual(['card', 'doc']);
  });
  it('matches the parity table for audio', () => {
    const p = def('media').parityCaps as (i: MediaItem) => { link?: unknown; resize?: unknown };
    expect(p(media({ kind: 'audio' })).link).toBe(false);
  });
  it('renders content through the definition', () => {
    const it = media({ url: PIXEL });
    const Render = def('media').render;
    render(<Render item={it} api={mockApi(it)} />);
    expect(screen.getByAltText('harbor.png')).toBeInTheDocument();
  });
});
