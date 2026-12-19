import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Item } from '../board/core/types';
import { Inspector } from './Inspector';
import { agoLabel, itemRows } from './inspectorRows';

const NOW = 1_700_000_000_000;
const item: Item = {
  id: 'a',
  type: 'sticky',
  x: 0,
  y: 0,
  w: 160.4,
  h: 112,
  by: 'jody',
  born: NOW - 5 * 60_000,
  data: { text: 'Call the printer' },
};

describe('agoLabel and itemRows', () => {
  it('words the age', () => {
    expect(agoLabel(undefined, NOW)).toBe('');
    expect(agoLabel(NOW - 10_000, NOW)).toBe('Just now');
    expect(agoLabel(NOW - 5 * 60_000, NOW)).toBe('5 min ago');
    expect(agoLabel(NOW - 3 * 3_600_000, NOW)).toBe('3 h ago');
    expect(agoLabel(NOW - 3 * 86_400_000, NOW)).not.toMatch(/ago/);
  });
  it('builds rows from the board item, naming Jody and rounding the size', () => {
    const rows = itemRows(item, { now: NOW });
    expect(rows.map((r) => [r.label, r.value])).toEqual([
      ['Made by', 'Jody'],
      ['Added', '5 min ago'],
      ['Size', '160 × 112'],
      ['Locked', ''],
    ]);
    expect(itemRows({ ...item, by: 'you', locked: true }, { now: NOW })[3]!.value).toBe('Yes');
    expect(itemRows({ ...item, by: 'Maya' }, { now: NOW })[0]!.value).toBe('Maya');
    // D-95: a sticky shows no "You" tag on its face, but the Inspector still names its author, "You" when it is the owner's
    expect(itemRows({ ...item, by: 'you' }, { now: NOW })[0]!.value).toBe('You');
    expect(itemRows({ ...item, by: undefined }, { now: NOW })[0]!.value).toBe('You');
    expect(itemRows({ ...item, by: undefined }, { now: NOW, labels: { you: 'Me' } })[0]!.value).toBe('Me');
  });
});

describe('Inspector', () => {
  it('shows kind, text as the title, derived rows and skips empty ones', () => {
    render(<Inspector item={item} kind="Sticky note" now={NOW} onClose={() => {}} />);
    const panel = screen.getByRole('region', { name: 'Call the printer' });
    expect(within(panel).getByText('Sticky note')).toBeInTheDocument();
    expect(within(panel).getByText('Made by').nextSibling).toHaveTextContent('Jody');
    expect(within(panel).queryByText('Locked')).toBeNull();
  });

  it('edits text: Enter commits the trimmed text, Shift+Enter does not', async () => {
    const user = userEvent.setup();
    const commit = vi.fn();
    render(<Inspector item={item} onTextCommit={commit} onClose={() => {}} />);
    const box = screen.getByRole('textbox', { name: 'Text' });
    expect(box).toHaveValue('Call the printer');
    await user.click(box);
    await user.type(box, ' today ');
    await user.keyboard('{Shift>}{Enter}{/Shift}');
    expect(commit).not.toHaveBeenCalled();
    await user.keyboard('{Backspace}{Enter}');
    expect(commit).toHaveBeenCalledWith('Call the printer today');
  });

  it('lists context rows and runs actions, danger last', async () => {
    const user = userEvent.setup();
    const pick = vi.fn();
    const del = vi.fn();
    const close = vi.fn();
    render(
      <Inspector
        item={item}
        context={[{ id: 'x', label: 'Budget sticky' }]}
        onContextPick={pick}
        actions={[{ id: 'del', label: 'Delete', danger: true, onSelect: del }]}
        onClose={close}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Budget sticky' }));
    expect(pick).toHaveBeenCalledWith('x');
    const d = screen.getByRole('button', { name: 'Delete' });
    expect(d).toHaveClass('text-danger');
    await user.click(d);
    expect(del).toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(close).toHaveBeenCalled();
  });

  it('summarises a multiple selection', async () => {
    const user = userEvent.setup();
    const close = vi.fn();
    render(
      <Inspector
        selectionCount={3}
        summary="Sticky note, Text"
        actions={[{ id: 'del', label: 'Delete 3', danger: true, onSelect: () => {} }]}
        onClose={close}
      />,
    );
    expect(screen.getByRole('region', { name: '3 selected' })).toHaveAttribute('data-multi', 'true');
    expect(screen.getByText('Sticky note, Text')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Clear selection' }));
    expect(close).toHaveBeenCalled();
  });

  it('takes explicit rows and extra content', () => {
    render(
      <Inspector
        kind="Widget"
        title="Inbox"
        rows={[
          { label: 'Source', value: 'Gmail' },
          { label: 'Data', value: '' },
        ]}
        onClose={() => {}}
      >
        <div>colour grid</div>
      </Inspector>,
    );
    expect(screen.getByText('Gmail')).toBeInTheDocument();
    expect(screen.queryByText('Data')).toBeNull();
    expect(screen.getByText('colour grid')).toBeInTheDocument();
  });
});
