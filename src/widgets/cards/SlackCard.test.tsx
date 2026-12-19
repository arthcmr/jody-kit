import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ConnectorRow } from './connectorPresets';
import { SlackCard } from './SlackCard';
import { typingSpeed } from './slack/useTypedText';

const NOW = Date.UTC(2026, 0, 15, 17, 41);
const rows: ConnectorRow[] = [
  {
    id: 'a',
    title: 't',
    text: 'Can you look, @maya? https://docs.example.org/x',
    who: 'Maya Lin',
    where: '#launch',
    at: NOW - 60000,
    important: true,
    score: 9,
    permalink: 'https://chat.example.org/a',
  },
  { id: 'b', title: 't', text: 'Lunch?', who: 'Omar Reyes', where: 'DM', at: NOW - 120000, important: true, score: 5 },
];

const open = async (i = 0) => userEvent.click(screen.getAllByRole('button', { name: 'Reply' })[i]!);

afterEach(() => {
  delete document.documentElement.dataset.reducedMotion;
});

describe('SlackCard thread', () => {
  it('opens the thread with the channel and closes it with the button and Escape', async () => {
    render(<SlackCard rows={rows} now={NOW} />);
    await open();
    const thread = document.querySelector('[data-jk-part="thread"]') as HTMLElement;
    expect(within(thread).getByText('Thread')).toBeInTheDocument();
    expect(within(thread).getByText('#launch')).toBeInTheDocument();
    expect(within(thread).getByText('@maya')).toHaveClass('jk-sk-at');
    expect(screen.getByPlaceholderText('Reply…')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Close the thread' }));
    expect(document.querySelector('[data-jk-part="thread"]')).toBeNull();
    await open();
    await userEvent.keyboard('{Escape}');
    expect(document.querySelector('[data-jk-part="thread"]')).toBeNull();
  });

  it('shows the person and a Message placeholder for a DM', async () => {
    render(<SlackCard rows={rows} now={NOW} />);
    await open(1);
    const thread = document.querySelector('[data-jk-part="thread"]') as HTMLElement;
    expect(within(thread).getAllByText('Omar Reyes').length).toBeGreaterThan(0);
    expect(screen.getByPlaceholderText('Message Omar Reyes')).toBeInTheDocument();
  });

  it('hides the decoration from the accessibility tree and keeps it out of the tab order', async () => {
    render(<SlackCard rows={rows} now={NOW} />);
    await open();
    const thread = document.querySelector('[data-jk-part="thread"]') as HTMLElement;
    const deco = thread.querySelectorAll('.jk-sk-fmt, .jk-sk-plus, .jk-sk-tools > span, .jk-sk-send > span');
    expect(deco.length).toBeGreaterThan(5);
    for (const el of deco) expect(el.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(thread.querySelector('.jk-sk-fmt')?.querySelector('button, [tabindex], a')).toBeNull();
    expect(thread.querySelectorAll('svg:not([aria-hidden="true"])')).toHaveLength(0);
    const names = within(thread)
      .getAllByRole('button')
      .map((b) => b.getAttribute('aria-label') || b.textContent);
    expect(names).toEqual(['Close the thread', 'Put on board', 'Jody, draft a reply', 'Send now']);
  });

  it('keeps Put on board and Open in Slack reachable while the thread is open', async () => {
    const onRowAction = vi.fn();
    render(<SlackCard rows={rows} now={NOW} onRowAction={onRowAction} />);
    await open();
    const thread = document.querySelector('[data-jk-part="thread"]') as HTMLElement;
    await userEvent.click(within(thread).getByRole('button', { name: 'Put on board' }));
    expect(onRowAction).toHaveBeenCalledWith(rows[0], 'board');
    expect(within(thread).getByRole('link', { name: 'Open in Slack' })).toHaveAttribute(
      'href',
      'https://chat.example.org/a',
    );
  });

  it('Enter sends, Shift+Enter makes a new line, then shows the sent message and "1 reply"', async () => {
    const onSend = vi.fn().mockResolvedValue(undefined);
    render(<SlackCard rows={rows} now={NOW} onSend={onSend} />);
    await open();
    const box = screen.getByLabelText('Reply to Maya Lin');
    await userEvent.type(box, 'On it{Shift>}{Enter}{/Shift}next');
    expect(onSend).not.toHaveBeenCalled();
    expect(box).toHaveValue('On it\nnext');
    await userEvent.keyboard('{Enter}');
    expect(onSend).toHaveBeenCalledWith(rows[0], 'On it\nnext');
    expect(await screen.findByText('1 reply')).toBeInTheDocument();
    expect(screen.getByText('You')).toBeInTheDocument();
  });

  it('streams a draft in, then leaves the box editable with the cursor at the end', async () => {
    const onDraft = vi.fn(async () => 'Thanks, on it.');
    render(<SlackCard rows={rows} now={NOW} onDraft={onDraft} />);
    await open();
    await userEvent.click(screen.getByRole('button', { name: 'Jody, draft a reply' }));
    expect(onDraft).toHaveBeenCalledWith(rows[0], '', expect.objectContaining({ signal: expect.any(AbortSignal) }));
    expect(screen.getByRole('textbox', { name: 'Jody is typing a draft' })).toBeInTheDocument();
    expect(screen.getByText('is typing…')).toBeInTheDocument();
    const box = await screen.findByLabelText('Reply to Maya Lin', undefined, { timeout: 3000 });
    expect(box).toHaveValue('Thanks, on it.');
    await waitFor(() => expect((box as HTMLTextAreaElement).selectionStart).toBe(14));
    expect(screen.getByRole('button', { name: 'Jody, polish it' })).toBeInTheDocument();
    expect(screen.getByText('Enter')).toBeInTheDocument();
  });

  it('takes chunks from an async iterable and from onText', async () => {
    const onDraft = vi.fn(async function* () {
      yield 'Hello ';
      yield 'there';
    });
    const { unmount } = render(<SlackCard rows={rows} now={NOW} onDraft={onDraft} />);
    await open();
    await userEvent.click(screen.getByRole('button', { name: 'Jody, draft a reply' }));
    expect(await screen.findByDisplayValue('Hello there', undefined, { timeout: 3000 })).toBeInTheDocument();
    unmount();
    const viaText = vi.fn(async (_r: ConnectorRow, _c: string, ctx: { onText: (t: string) => void }) => {
      ctx.onText('Sure');
      ctx.onText('Sure thing');
    });
    render(<SlackCard rows={rows} now={NOW} onDraft={viaText} />);
    await open();
    await userEvent.click(screen.getByRole('button', { name: 'Jody, draft a reply' }));
    expect(await screen.findByDisplayValue('Sure thing', undefined, { timeout: 3000 })).toBeInTheDocument();
  });

  it('shows the Polish label once the box has text and passes the text to onDraft', async () => {
    const onDraft = vi.fn(async () => 'Better');
    render(<SlackCard rows={rows} now={NOW} onDraft={onDraft} />);
    await open();
    await userEvent.type(screen.getByLabelText('Reply to Maya Lin'), 'ok');
    await userEvent.click(screen.getByRole('button', { name: 'Jody, polish it' }));
    expect(onDraft).toHaveBeenCalledWith(rows[0], 'ok', expect.anything());
    expect(await screen.findByDisplayValue('Better', undefined, { timeout: 3000 })).toBeInTheDocument();
  });

  it('with reduced motion the draft appears at once', async () => {
    document.documentElement.dataset.reducedMotion = 'true';
    const text = 'x'.repeat(400);
    render(<SlackCard rows={rows} now={NOW} onDraft={async () => text} />);
    await open();
    await userEvent.click(screen.getByRole('button', { name: 'Jody, draft a reply' }));
    expect(await screen.findByDisplayValue(text, undefined, { timeout: 500 })).toBeInTheDocument();
  });

  it('shows the error from a failed draft and a custom label', async () => {
    const onDraft = vi.fn().mockRejectedValue(new Error('No draft today'));
    render(<SlackCard rows={rows} now={NOW} onDraft={onDraft} labels={{ thread: 'Conversation' }} />);
    await open();
    expect(screen.getByText('Conversation')).toBeInTheDocument();
    await act(async () => {
      await userEvent.click(screen.getByRole('button', { name: 'Jody, draft a reply' }));
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('No draft today');
  });
});

describe('typing speed', () => {
  it('is 70, 140 or 260 letters a second by how far behind it is', () => {
    expect(typingSpeed(10)).toBe(70);
    expect(typingSpeed(41)).toBe(140);
    expect(typingSpeed(121)).toBe(260);
  });
});
