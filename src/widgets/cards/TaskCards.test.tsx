import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ImageCard } from './ImageCard';
import { LinkCard } from './LinkCard';
import { NoteCard } from './NoteCard';
import { layoutPageThumb, PageThumbCard } from './PageThumbCard';
import { ResultCard } from './ResultCard';
import { VoiceCard, waveHeights } from './VoiceCard';

describe('task cards', () => {
  it('NoteCard shows title, text and footer', () => {
    render(<NoteCard text="Call Maya" footer={<i>foot</i>} />);
    expect(screen.getByText('Note')).toBeInTheDocument();
    expect(screen.getByText('Call Maya')).toBeInTheDocument();
    expect(screen.getByText('foot')).toBeInTheDocument();
  });
  it('ImageCard handles image, loading and error', () => {
    const { rerender } = render(<ImageCard src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" label="Sketch" />);
    expect(screen.getByAltText('Sketch')).toBeInTheDocument();
    rerender(<ImageCard loading />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    rerender(<ImageCard error="Could not load" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load');
  });
  it('VoiceCard waveform is deterministic', () => {
    expect(waveHeights(7)).toHaveLength(34);
    expect(waveHeights(7)).toEqual(waveHeights(7));
    render(<VoiceCard duration="0:42" text="hello" />);
    expect(screen.getByText('Voice note · 0:42')).toBeInTheDocument();
    expect(screen.getByText('“hello”')).toBeInTheDocument();
  });
  it('LinkCard: pill commits, gallery opens', async () => {
    const onCommit = vi.fn();
    const onOpen = vi.fn();
    const { rerender } = render(<LinkCard editing onCommit={onCommit} />);
    await userEvent.type(screen.getByLabelText('Link'), 'example.org{Enter}');
    expect(onCommit).toHaveBeenCalledWith('example.org');
    rerender(
      <LinkCard url="https://www.example.org/a" preview={{ title: 'A page', site: 'example.org' }} onOpen={onOpen} />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'example.org' }));
    expect(onOpen).toHaveBeenCalledWith('https://www.example.org/a', expect.anything());
  });
  it('PageThumbCard lays out and shows states', () => {
    expect(layoutPageThumb([], 300, 200).shown).toHaveLength(0);
    const L = layoutPageThumb([{ id: 'a', type: 'sticky', x: 0, y: 0, w: 100, h: 100 }], 300, 200);
    expect(L.k).toBeLessThanOrEqual(0.5);
    const { rerender } = render(<PageThumbCard title="Company" status="loading" />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    rerender(<PageThumbCard title="Company" status="error" />);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    rerender(<PageThumbCard title="Company" items={[]} />);
    expect(screen.getByText('Nothing on this page yet.')).toBeInTheDocument();
  });
  it('ResultCard: options choose, loading, question, done', async () => {
    const choose = vi.fn();
    const answer = vi.fn();
    const { rerender } = render(
      <ResultCard kind="options" data={{ text: 'Reply', options: ['A', 'B'] }} actions={{ choose }} />,
    );
    await userEvent.click(screen.getByRole('button', { name: /Option 2/ }));
    expect(choose).toHaveBeenCalledWith(1);
    rerender(<ResultCard kind="email" state="loading" />);
    expect(screen.getByText('Jody is working…')).toBeInTheDocument();
    rerender(
      <ResultCard
        kind="email"
        state="question"
        data={{ question: 'Who?', chips: ['Maya'], q: 'who' }}
        actions={{ answer }}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Maya' }));
    expect(answer).toHaveBeenCalledWith('Maya');
    rerender(
      <ResultCard
        kind="email"
        state="done"
        summary="Sent it"
        updated={Date.UTC(2026, 0, 15, 17, 41)}
        timeZone="America/Los_Angeles"
      />,
    );
    expect(screen.getByText('Sent it')).toBeInTheDocument();
    expect(screen.getByText(/9:41 AM/)).toBeInTheDocument();
  });
  it('ResultCard email shows the footer slot', () => {
    render(
      <ResultCard
        kind="email"
        data={{
          drafts: [{ tone: 'Warm, short', subject: 'Hi', body: 'Body' }],
          pick: 0,
          who: { name: 'Maya', email: 'maya@example.com' },
        }}
        footer={<b>send row</b>}
      />,
    );
    expect(screen.getByText('send row')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Warm' })).toHaveAttribute('aria-selected', 'true');
  });
});
