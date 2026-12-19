import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CardFrame } from './CardFrame';
import { AttentionPill } from './AttentionPill';
import { hasMoreBelow } from './CardFrameBody';
import { widgetMenuItems } from './widgetMenu';
import { CardFrameTabs } from './CardFrameTabs';
import { widgetAction } from './actions';
import { Inbox, inboxAccountName } from './Inbox';

const frame = () => screen.getByRole('region');

describe('CardFrame', () => {
  it('renders the card look with the DOM contract markers', () => {
    render(
      <CardFrame title="Inbox" count={3}>
        <p>content</p>
      </CardFrame>,
    );
    const el = frame();
    expect(el).toHaveAttribute('data-jk', 'card-frame');
    expect(el).toHaveAttribute('data-card', 'card');
    expect(el).toHaveAttribute('data-variant', 'card');
    expect(el).toHaveAccessibleName('Inbox');
    expect(el.className).toContain('rounded-[24px]');
    expect(el.className).toContain('shadow-[var(--sh)]');
    const header = el.querySelector('[data-jk-part="header"]')!;
    expect(header).toHaveAttribute('data-pad', 'x');
    expect(header.className).toContain('h-[56px]');
    expect(header.className).toContain('border-b');
    expect(el.querySelector('[data-jk-part="body"]')).toHaveAttribute('data-pad', 'rows');
    expect(screen.getByText('3')).toHaveAttribute('data-jk-part', 'count');
    expect(screen.getByText('content')).toBeInTheDocument();
  });

  it('docked has the 56 px header and no drop shadow; flat has the 48 px header and no data-card', () => {
    const { rerender } = render(<CardFrame variant="docked" title="Links" />);
    expect(frame().className).not.toContain('shadow-[var(--sh)]');
    expect(frame().querySelector('header')!.className).toContain('h-[56px]');
    rerender(<CardFrame variant="flat" title="Links" />);
    expect(frame()).not.toHaveAttribute('data-card');
    expect(frame().querySelector('header')!.className).toContain('h-[48px]');
    expect(frame().querySelector('header h3')!.className).toContain('text-[14px]');
  });

  it('tile: 22 px card, 36 px icon tile, title over subtitle, one 32 px action, no header rule', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <CardFrame
        variant="tile"
        title="Timer"
        icon={<svg data-testid="ic" />}
        subtitle="Running"
        action={{ icon: <svg />, label: 'Back to the top bar', onClick }}
        pad="rows"
      >
        <p>content</p>
      </CardFrame>,
    );
    const el = frame();
    expect(el).toHaveAttribute('data-variant', 'tile');
    expect(el).toHaveAttribute('data-card', 'card');
    expect(el.className).toContain('rounded-[22px]');
    expect(el.className).toContain('shadow-[var(--sh)]');
    expect(el.className).toContain('overflow-hidden');
    const header = el.querySelector('[data-jk-part="header"]')!;
    expect(header).toHaveAttribute('data-pad', 'x y');
    expect(header.className).toContain('pt-3.5');
    expect(header.className).not.toContain('border-b');
    expect(header.className).not.toContain('h-[56px]');
    const icon = el.querySelector('[data-jk-part="icon"]')!;
    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(icon.className).toContain('h-9 w-9');
    expect(icon.className).toContain('rounded-[10px]');
    expect(el.querySelector('[data-jk-part="title"]')!.className).toContain('text-[15.5px]');
    const sub = el.querySelector('[data-jk-part="subtitle"]')!;
    expect(sub).toHaveTextContent('Running');
    expect(sub.className).toContain('text-[12.5px]');
    const btn = screen.getByRole('button', { name: 'Back to the top bar' });
    expect(btn).toHaveAttribute('title', 'Back to the top bar');
    expect(btn).toHaveAttribute('data-jk-interactive');
    expect(btn).toHaveAttribute('data-nodrag');
    expect(btn.className).toContain('h-8 w-8');
    await user.click(btn);
    expect(onClick).toHaveBeenCalledOnce();
    const body = el.querySelector('[data-jk-part="body"]')!;
    // the tile pads its body itself, whatever `pad` says
    expect(body).toHaveAttribute('data-pad', 'x');
    expect(body.className).toContain('px-4 pb-4');
    expect(body.className).toContain('overflow-y-auto');
    expect(body.className).not.toContain('rounded-b-[23px]');
  });

  it('a body with scroll off is still: overflow hidden, no data-scroll, not focusable', () => {
    const { rerender } = render(<CardFrame variant="tile" title="Timer" />);
    const body = () => frame().querySelector('[data-jk-part="body"]')!;
    expect(body()).toHaveAttribute('data-scroll');
    expect(body()).toHaveAttribute('tabindex', '0');
    rerender(
      <CardFrame variant="tile" label="Timer">
        <CardFrame.Header title="Timer" />
        <CardFrame.Body scroll={false} />
      </CardFrame>,
    );
    expect(body()).not.toHaveAttribute('data-scroll');
    expect(body()).not.toHaveAttribute('tabindex');
    expect(body().className).toContain('overflow-hidden');
    expect(body().className).not.toContain('overflow-y-auto');
  });

  it('without a subtitle the title keeps its own row; other variants keep their 34 px buttons', () => {
    render(<CardFrame title="Inbox" subtitle={undefined} onToggleFold={() => {}} />);
    expect(frame().querySelector('[data-jk-part="subtitle"]')).toBeNull();
    expect(frame().querySelector('[data-jk-part="title"]')!.className).toContain('flex-1');
    expect(screen.getByRole('button', { name: 'Collapse' }).className).toContain('h-[34px]');
  });

  it('folds to its header: no body, no header border, chevron says Open', async () => {
    const onToggleFold = vi.fn();
    render(
      <CardFrame title="Brief" folded onToggleFold={onToggleFold} footer="foot">
        <p>content</p>
      </CardFrame>,
    );
    expect(frame()).toHaveAttribute('data-folded', 'header');
    expect(screen.queryByText('content')).toBeNull();
    expect(screen.queryByText('foot')).toBeNull();
    expect(frame().querySelector('header')!.className).not.toContain('border-b');
    const chevron = screen.getByRole('button', { name: 'Open Brief' });
    expect(chevron).toHaveAttribute('aria-expanded', 'false');
    expect(chevron).toHaveAttribute('data-jk-interactive');
    await userEvent.click(chevron);
    expect(onToggleFold).toHaveBeenCalledOnce();
  });

  it('folds to a bar', () => {
    render(<CardFrame title="Brief" folded foldLook="bar" />);
    expect(frame()).toHaveAttribute('data-folded', 'bar');
  });

  it('renames through InlineEdit', async () => {
    const onRename = vi.fn();
    render(<CardFrame title="Inbox" onRename={onRename} />);
    await userEvent.click(screen.getByRole('button', { name: 'Inbox' }));
    const input = screen.getByRole('textbox', { name: 'Rename Inbox' });
    await userEvent.clear(input);
    await userEvent.type(input, 'Mail{Enter}');
    expect(onRename).toHaveBeenCalledWith('Mail');
  });

  it('opens the menu from the header button', async () => {
    const onRefresh = vi.fn();
    render(<CardFrame title="Inbox" menu={widgetMenuItems({ onRefresh, onRemove: () => {} })} />);
    const btn = screen.getByRole('button', { name: 'Inbox menu' });
    expect(btn).toHaveAttribute('aria-haspopup', 'menu');
    await userEvent.click(btn);
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Refresh' }));
    expect(onRefresh).toHaveBeenCalledOnce();
  });

  it('shows the source dot and Not connected', () => {
    const { rerender } = render(<CardFrame title="Inbox" source={{ name: 'Gmail' }} />);
    expect(screen.getByText('Gmail')).toBeInTheDocument();
    rerender(<CardFrame title="Inbox" source={{ name: 'Gmail', connected: false }} busy />);
    expect(screen.getByText('Not connected')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Refreshing' })).toBeInTheDocument();
  });

  it('draws each built-in state', async () => {
    const onRetry = vi.fn();
    const onConnect = vi.fn();
    const { rerender } = render(<CardFrame title="W" state="loading" />);
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
    expect(frame().querySelectorAll('.jk-skeleton')).toHaveLength(4);
    rerender(<CardFrame title="W" state="empty" labels={{ empty: 'Nothing today.' }} />);
    expect(screen.getByText('Nothing today.')).toBeInTheDocument();
    rerender(<CardFrame title="W" state="error" onRetry={onRetry} />);
    expect(screen.getByText('I couldn’t refresh this one.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
    rerender(<CardFrame title="W" state="connect" onConnect={onConnect} />);
    expect(screen.getByText('Connect a source to see this.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Connect' }));
    expect(onConnect).toHaveBeenCalled();
  });

  it('composes parts, with tabs replacing the title', async () => {
    const onChange = vi.fn();
    render(
      <CardFrame label="Window">
        <CardFrame.Header title="Inbox">
          <CardFrame.Tabs
            tabs={[
              { id: 'a', title: 'Inbox' },
              { id: 'b', title: 'Meetings' },
            ]}
            value="a"
            onChange={onChange}
          />
        </CardFrame.Header>
        <CardFrame.Body pad="card">body</CardFrame.Body>
        <CardFrame.Footer>footer</CardFrame.Footer>
      </CardFrame>,
    );
    const tabs = screen.getAllByRole('tab');
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[0]!.className).toContain('bg-[color:var(--panel2)]');
    await userEvent.click(tabs[1]!);
    expect(onChange).toHaveBeenLastCalledWith('b');
    tabs[0]!.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith('b');
    await userEvent.keyboard('{End}');
    expect(onChange).toHaveBeenLastCalledWith('b');
    expect(screen.getByText('footer')).toHaveAttribute('data-jk-part', 'footer');
  });

  it('marks the pop-in for a fresh card', () => {
    render(<CardFrame title="W" fresh />);
    expect(frame().className).toContain('anim-pop');
  });
});

describe('hasMoreBelow', () => {
  const el = (clientHeight: number, scrollHeight: number, scrollTop: number) =>
    ({ clientHeight, scrollHeight, scrollTop }) as HTMLElement;
  it('is true only while there is more below a real scroller', () => {
    expect(hasMoreBelow(el(200, 400, 0))).toBe(true);
    expect(hasMoreBelow(el(200, 400, 199))).toBe(false);
    expect(hasMoreBelow(el(40, 400, 0))).toBe(false);
  });
});

describe('CardFrameTabs hint and badge', () => {
  it('hint is the hover title of the whole tab, the title otherwise', () => {
    render(
      <CardFrameTabs
        value="a"
        onChange={() => {}}
        tabs={[
          { id: 'a', title: 'Maya', hint: 'maya@example.com' },
          { id: 'b', title: 'Omar' },
        ]}
      />,
    );
    const [a, b] = screen.getAllByRole('tab');
    expect(a).toHaveAttribute('title', 'maya@example.com');
    expect(b).toHaveAttribute('title', 'Omar');
  });
  it('badge draws after the title inside the tab, and only when given', () => {
    render(
      <CardFrameTabs
        value="a"
        onChange={() => {}}
        tabs={[
          { id: 'a', title: 'Maya', badge: <b>3</b> },
          { id: 'b', title: 'Omar' },
        ]}
      />,
    );
    const [a, b] = screen.getAllByRole('tab');
    const badge = a!.querySelector('[data-jk-part="tab-badge"]')!;
    expect(badge).toHaveTextContent('3');
    expect(a!.lastElementChild).toBe(badge);
    expect(b!.querySelector('[data-jk-part="tab-badge"]')).toBeNull();
  });
  it('the inbox keeps its count and dot in the badge and its address in the hint', () => {
    render(
      <Inbox
        threads={[{ id: 't', subject: 'S', from: 'A', account: 'maya@example.com' }]}
        accounts={[{ email: 'maya@example.com' }, { email: 'omar@example.org', ok: false, reason: 'signed out' }]}
      />,
    );
    const [, maya, omar] = screen.getAllByRole('tab');
    expect(maya).toHaveAttribute('title', 'maya@example.com');
    expect(maya!.querySelector('[data-jk-part="tab-badge"]')).toHaveTextContent('1');
    expect(maya!.querySelector('[data-jk-part="tab-icon"]')).toBeNull();
    expect(omar).toHaveAttribute('title', 'omar@example.org: signed out');
    expect(omar!.querySelector('[data-jk-part="tab-badge"] [role="img"]')).not.toBeNull();
    expect(inboxAccountName('maya@example.com', ['maya@example.com'])).toBe('maya');
  });
});

describe('inbox actions', () => {
  it('builds addAccount and reconnect', () => {
    expect(widgetAction('addAccount', undefined)).toEqual({ name: 'addAccount', payload: undefined });
    expect(widgetAction('reconnect', { account: 'a@example.com' }).payload).toEqual({ account: 'a@example.com' });
  });
});

describe('CardFrame attention', () => {
  const VARIANTS = ['card', 'docked', 'flat', 'tile'] as const;

  it('absent, and calm, change nothing: the same HTML as before the prop existed, on every variant', () => {
    for (const variant of VARIANTS) {
      const plain = render(
        <CardFrame variant={variant} title="Runway" subtitle="Months left" footer="foot">
          <p>content</p>
        </CardFrame>,
      );
      const html = plain.container.innerHTML;
      plain.unmount();
      const calm = render(
        <CardFrame
          variant={variant}
          title="Runway"
          subtitle="Months left"
          footer="foot"
          attention="calm"
          attentionLabel="Watch"
        >
          <p>content</p>
        </CardFrame>,
      );
      expect(calm.container.innerHTML).toBe(html);
      expect(html).not.toContain('data-attention');
      expect(html).not.toContain('attention-pill');
      calm.unmount();
    }
  });

  it('watch and act set the attribute the rail and tint hang on, and nothing else on the shell', () => {
    for (const variant of VARIANTS) {
      const { container, rerender, unmount } = render(<CardFrame variant={variant} title="Runway" />);
      const classes = container.firstElementChild!.className;
      rerender(<CardFrame variant={variant} title="Runway" attention="watch" />);
      expect(container.firstElementChild).toHaveAttribute('data-attention', 'watch');
      expect(container.firstElementChild!.className).toBe(classes);
      rerender(<CardFrame variant={variant} title="Runway" attention="act" />);
      expect(container.firstElementChild).toHaveAttribute('data-attention', 'act');
      unmount();
    }
  });

  it('attentionLabel says it in words, before the other header controls: never colour alone', () => {
    render(
      <CardFrame
        variant="tile"
        title="Runway"
        attention="act"
        attentionLabel="Act"
        actions={<button type="button">More</button>}
      />,
    );
    const pill = screen.getByText('Act');
    expect(pill).toHaveAttribute('data-jk', 'attention-pill');
    expect(pill).toHaveAttribute('data-level', 'act');
    const header = frame().querySelector('[data-jk-part="header"]')!;
    const order = [...header.querySelectorAll('[data-jk="attention-pill"], button')];
    expect(order[0]).toBe(pill);
  });

  it('works in the composed form too, and a folded card keeps it', () => {
    render(
      <CardFrame variant="tile" label="Runway" attention="watch" folded>
        <CardFrame.Header title="Runway" actions={<AttentionPill level="watch">Watch</AttentionPill>} />
        <CardFrame.Body />
      </CardFrame>,
    );
    expect(frame()).toHaveAttribute('data-attention', 'watch');
    expect(frame()).toHaveAttribute('data-folded');
    expect(screen.getByText('Watch')).toHaveAttribute('data-level', 'watch');
  });

  it('AttentionPill renders nothing for calm', () => {
    const { container } = render(<AttentionPill level="calm">Calm</AttentionPill>);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('CardFrame loading placeholder', () => {
  it('skeleton replaces the four bars and stays inside the loading status', () => {
    render(<CardFrame title="Runway" state="loading" skeleton={<div data-testid="shaped" aria-hidden />} />);
    const status = screen.getByRole('status', { name: 'Loading' });
    expect(status).toContainElement(screen.getByTestId('shaped'));
    expect(frame().querySelector('[data-jk-part="skeleton"]')).toBeNull();
  });
  it('without it the four bars show, as before', () => {
    render(<CardFrame title="Runway" state="loading" />);
    expect(frame().querySelectorAll('[data-jk-part="skeleton"] .jk-skeleton')).toHaveLength(4);
  });
});
