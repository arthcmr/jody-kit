import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Gallery, GalleryPanel, type GalleryEntry } from './Gallery';

const preview = <span>sketch</span>;
const entries: GalleryEntry[] = [
  { type: 'sticky', title: 'Sticky note', group: 'basics', keys: 'N', icon: <i /> },
  { type: 'text', title: 'Text', group: 'basics', keys: 'T', tags: ['prompt'] },
  { type: 'table', title: 'Table', group: 'basics', tags: ['spreadsheet'] },
  ...['Today', 'Meetings', 'Inbox', 'Waiting on', 'Links', 'Files', 'Priorities', 'Weekly focus'].map(
    (t): GalleryEntry => ({
      type: `w-${t}`,
      title: t,
      group: 'widgets',
      description: `${t} widget`,
      preview,
      tags: t === 'Inbox' ? ['gmail'] : [],
    }),
  ),
  { type: 'jira', title: 'Jira', group: 'widgets', description: 'Soon', preview, soon: true },
  { type: 'tidy', title: 'Tidy the board', group: 'jody' },
];
const groups = [
  { id: 'basics', label: 'Basics', heading: 'Add' },
  { id: 'widgets', label: 'Widgets' },
  { id: 'jody', label: 'Jody', columns: 2 as const },
];

describe('GalleryPanel', () => {
  it('shows every group on All, caps cards at six, and "See all" opens the tab', async () => {
    const user = userEvent.setup();
    render(<GalleryPanel entries={entries} groups={groups} onPick={() => {}} />);
    expect(screen.getByRole('tab', { name: 'All' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { name: 'Add' })).toBeInTheDocument();
    const widgets = screen.getByRole('region', { name: 'Widgets' });
    expect(within(widgets).getAllByRole('button', { name: /widget|Soon/ }).length).toBe(6);
    await user.click(within(widgets).getByRole('button', { name: 'See all 9' }));
    expect(screen.getByRole('tab', { name: 'Widgets' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('heading', { name: 'Add' })).toBeNull();
    expect(within(screen.getByRole('region', { name: 'Widgets' })).getAllByRole('button').length).toBe(9);
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('Widgets');
  });

  it('searches titles, descriptions, tags and types across tabs', async () => {
    const user = userEvent.setup();
    render(<GalleryPanel entries={entries} groups={groups} onPick={() => {}} />);
    await user.click(screen.getByRole('tab', { name: 'Jody' }));
    await user.type(screen.getByRole('searchbox', { name: 'Search templates, widgets and more' }), 'gmail');
    expect(
      screen
        .getAllByRole('button')
        .filter((b) => b.hasAttribute('data-gallery-tile'))
        .map((b) => b.getAttribute('data-gallery-tile')),
    ).toEqual(['w-Inbox']);
    expect(screen.getByRole('status')).toHaveTextContent('1 result');
  });

  it('says so when nothing matches, and starts from an initial query', async () => {
    render(<GalleryPanel entries={entries} groups={groups} onPick={() => {}} initialQuery="zzz" />);
    expect(screen.getByText('Nothing called that yet.')).toBeInTheDocument();
  });

  it('walks tiles with the arrow keys from the search field', async () => {
    const user = userEvent.setup();
    const onPick = vi.fn();
    render(<GalleryPanel entries={entries} groups={groups} onPick={onPick} />);
    await user.click(screen.getByRole('searchbox'));
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toHaveAttribute('data-gallery-tile', 'sticky');
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toHaveAttribute('data-gallery-tile', 'text');
    await user.keyboard('{End}');
    expect(document.activeElement).toHaveAttribute('data-gallery-tile', 'tidy');
    await user.keyboard('{Home}{ArrowLeft}');
    expect(document.activeElement).toHaveAttribute('data-gallery-tile', 'sticky');
    await user.keyboard('{ArrowRight}{Enter}');
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ type: 'text' }));
    // up from the first row goes back to the search field
    await user.keyboard('{Home}{ArrowUp}');
    expect(screen.getByRole('searchbox')).toHaveFocus();
  });

  it('keeps one tab stop in the grid (roving tabindex)', () => {
    render(<GalleryPanel entries={entries} groups={groups} onPick={() => {}} />);
    const tiles = screen.getAllByRole('button').filter((b) => b.hasAttribute('data-gallery-tile'));
    expect(tiles.filter((t) => t.tabIndex === 0)).toHaveLength(1);
  });

  it('wears a Soon badge and still picks', async () => {
    const user = userEvent.setup();
    const onPick = vi.fn();
    render(<GalleryPanel entries={entries} groups={groups} onPick={onPick} initialQuery="jira" />);
    expect(screen.getByText('Soon', { selector: 'span.rounded-full' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Jira/ }));
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ type: 'jira', soon: true }));
  });

  it('builds groups from the entries when none are given', () => {
    render(<GalleryPanel entries={entries} onPick={() => {}} />);
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['All', 'Basics', 'Widgets', 'Jody']);
  });
});

describe('Gallery', () => {
  it('opens as a named dialog, picks, and closes unless keepOpen', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const onPick = vi.fn();
    render(<Gallery open onOpenChange={onOpenChange} entries={entries} groups={groups} onPick={onPick} />);
    const dlg = await screen.findByRole('dialog', { name: 'Add to the board' });
    await user.click(within(dlg).getByRole('button', { name: /Sticky note/ }));
    expect(onPick).toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('stays open after a pick with keepOpen and closes with the close button', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<Gallery open keepOpen onOpenChange={onOpenChange} entries={entries} onPick={() => {}} />);
    const dlg = await screen.findByRole('dialog');
    await user.click(within(dlg).getByRole('button', { name: /Sticky note/ }));
    expect(onOpenChange).not.toHaveBeenCalled();
    await user.click(within(dlg).getByRole('button', { name: 'Close' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
