import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_SHORTCUTS, ShortcutsModal } from './ShortcutsModal';

describe('ShortcutsModal', () => {
  it('is a named dialog listing the default shortcuts with key caps', async () => {
    render(<ShortcutsModal open onClose={() => {}} />);
    const dlg = await screen.findByRole('dialog', { name: 'Keyboard shortcuts' });
    expect(within(dlg).getAllByRole('listitem')).toHaveLength(DEFAULT_SHORTCUTS.length);
    const row = within(dlg).getByText('Undo and redo').closest('li')!;
    expect(within(row).getByText('⌘Z')).toHaveClass('kbd');
    expect(within(row).getByText('⇧⌘Z')).toHaveClass('kbd');
    // plain words are not key caps
    const pan = within(dlg).getByText('Pan the board').closest('li')!;
    expect(within(pan).getByText('+ drag')).not.toHaveClass('kbd');
    expect(within(dlg).getByText(/Shortcuts work once the page has focus/)).toBeInTheDocument();
  });

  it('takes its own rows and note, closes on Escape and the button', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <ShortcutsModal
        open
        onClose={onClose}
        shortcuts={[{ label: 'Open palette', keys: ['⌘K'] }]}
        note={null}
        labels={{ title: 'Keys' }}
      />,
    );
    const dlg = await screen.findByRole('dialog', { name: 'Keys' });
    expect(within(dlg).getAllByRole('listitem')).toHaveLength(1);
    expect(within(dlg).queryByText(/Shortcuts work/)).toBeNull();
    await user.click(within(dlg).getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('renders nothing while closed', () => {
    render(<ShortcutsModal open={false} onClose={() => {}} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
