import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FilesWidget, filesEntriesOf, filesMetaOf, type FilesEntry } from './FilesWidget';

const NOW = Date.UTC(2026, 0, 15, 17, 41);
const added: FilesEntry[] = [
  { id: 'l1', src: 'link', title: 'Pricing sheet', url: 'https://www.example.org/sheet', kind: 'sheet' },
  { id: 'm1', src: 'media', title: 'Logo.png', kind: 'image', media: { size: 20480 } },
];
const entries = filesEntriesOf({
  added,
  files: [
    { id: 'd1', name: 'Board deck', kind: 'deck', meeting: true, modified_at: NOW - 2 * 3600000 },
    { id: 'd2', name: 'Hidden', kind: 'doc' },
  ],
  hidden: ['d2'],
});

describe('filesEntriesOf and filesMetaOf', () => {
  it('lists added entries first and skips hidden Drive files', () => {
    expect(entries.map((e) => e.id)).toEqual(['l1', 'm1', 'd1']);
  });
  it('builds the meta line per source', () => {
    expect(filesMetaOf(entries[0]!, NOW)).toBe('example.org');
    expect(filesMetaOf(entries[1]!, NOW)).toBe('Your file · 20 KB');
    expect(filesMetaOf(entries[2]!, NOW)).toBe('For a meeting today · edited 2h ago');
    expect(filesMetaOf({ id: 'x', src: 'link', title: '' }, NOW)).toBe('Link');
  });
});

describe('FilesWidget', () => {
  it('switches views through the ViewSwitch', async () => {
    const onViewChange = vi.fn();
    const { rerender, container } = render(
      <FilesWidget entries={entries} now={NOW} view="summary" onViewChange={onViewChange} />,
    );
    expect(screen.getByText('3 files')).toBeInTheDocument();
    expect(container.querySelector('[data-view="summary"] ul')!.className).toContain('divide-y');
    await userEvent.click(screen.getByRole('radio', { name: 'Gallery: big pictures' }));
    expect(onViewChange).toHaveBeenCalledWith('gallery');
    rerender(<FilesWidget entries={entries} now={NOW} view="gallery" onViewChange={onViewChange} />);
    expect(container.querySelector('ul')!.className).toContain('grid-cols-[repeat(auto-fill,minmax(150px,1fr))]');
    expect(container.querySelectorAll('li[data-card="small"]')).toHaveLength(3);
    rerender(<FilesWidget entries={entries} now={NOW} view="compact" onViewChange={onViewChange} />);
    expect(screen.queryByText('example.org')).toBeNull();
  });

  it('opens an entry and passes the pointer down to the board', async () => {
    const onOpen = vi.fn();
    const onEntryPointerDown = vi.fn();
    render(<FilesWidget entries={entries} now={NOW} onOpen={onOpen} onEntryPointerDown={onEntryPointerDown} />);
    const row = screen.getByRole('button', { name: /Pricing sheet/ });
    expect(row).toHaveAttribute('title', 'Pricing sheet. Drag it onto the board (Option keeps it here)');
    await userEvent.click(row);
    expect(onOpen).toHaveBeenCalledWith(entries[0], expect.anything());
    expect(onEntryPointerDown).toHaveBeenCalledWith(entries[0], expect.anything());
  });

  it('takes OS file drops and lights up while over', () => {
    const onDropFiles = vi.fn();
    const { container } = render(<FilesWidget entries={[]} onDropFiles={onDropFiles} />);
    const root = container.querySelector('[data-jk="widget-files"]')!;
    const file = new File(['x'], 'a.txt');
    fireEvent.dragOver(root, { dataTransfer: { types: ['Files'], files: [file], dropEffect: 'none' } });
    expect(root).toHaveAttribute('data-lit');
    expect(screen.getByText('Drop to add it')).toBeInTheDocument();
    fireEvent.drop(root, { dataTransfer: { types: ['Files'], files: [file] } });
    expect(onDropFiles).toHaveBeenCalledWith([file]);
    expect(root).not.toHaveAttribute('data-lit');
  });

  it('keeps the toolbar when empty and shows highlighted from the board', () => {
    render(<FilesWidget entries={[]} highlighted />);
    expect(
      screen.getByText('Open or edit a doc and it shows up here. Or drop files and links on it.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Drop to add it')).toBeInTheDocument();
  });

  it('shows loading and error states', () => {
    const { rerender } = render(<FilesWidget entries={entries} state="loading" />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    rerender(<FilesWidget entries={entries} state="error" onRetry={() => {}} />);
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
