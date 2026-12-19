// The row parts of the executive cards: RankedRow, PromiseRow, PersonPulseRow, ThumbGrid, ProvenanceRow.
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ClockProvider } from '../../../internal/clock';
import { PersonPulseRow } from './PersonPulseRow';
import { PromiseRow, promiseStatusLabel } from './PromiseRow';
import { ProvenanceRow } from './ProvenanceRow';
import { RankedRow } from './RankedRow';
import { ThumbGrid } from './ThumbGrid';

const LONG = 'A very long name that goes on well past the width of any card and must not spill out of its row';

describe('RankedRow', () => {
  it('shows label, muted line, value and a status word in the tone', () => {
    const { container } = render(
      <ul>
        <RankedRow
          label="AI inference"
          sub="2.2x its usual"
          value="$92.3K"
          tone="crit"
          status="Above normal"
          share={1}
          mark={0.45}
          markLabel="Usual"
        />
      </ul>,
    );
    const row = screen.getByRole('listitem');
    expect(row).toHaveAttribute('data-jk', 'ranked-row');
    expect(row).toHaveAttribute('data-tone', 'crit');
    expect(row).toHaveTextContent('AI inference');
    expect(row).toHaveTextContent('2.2x its usual');
    expect(container.querySelector('[data-jk-part="value"]')!.className).toContain('text-state-crit-ink');
    expect(container.querySelector('[data-jk-part="status"]')).toHaveTextContent('Above normal');
    // the bar is decoration: the value is text
    const bar = container.querySelector('[data-jk="progress"]')!;
    expect(bar).toHaveAttribute('aria-hidden', 'true');
    expect(bar).toHaveAttribute('data-tone', 'loss');
    expect((container.querySelector('[data-jk-part="marker"]') as HTMLElement).style.left).toBe('45%');
    expect(container.querySelector('[data-jk-part="marker"]')).toHaveAttribute('title', 'Usual');
  });
  it('has no bar without a share, and no avatar without a person', () => {
    const { container, rerender } = render(
      <ul>
        <RankedRow label="Travel" value="$15.7K" />
      </ul>,
    );
    expect(container.querySelector('[data-jk="progress"]')).toBeNull();
    expect(container.querySelector('[data-jk="avatar"]')).toBeNull();
    rerender(
      <ul>
        <RankedRow label="Travel" value="$15.7K" share={0} who={{ name: 'Wen Lazarus' }} />
      </ul>,
    );
    expect(container.querySelector('[data-jk="progress"]')).not.toBeNull();
    expect(screen.getByRole('img', { name: 'Wen Lazarus' })).toBeInTheDocument();
  });
  it('truncates long text with the full text as a tooltip', () => {
    render(
      <ul>
        <RankedRow label={LONG} sub={LONG} value="1" />
      </ul>,
    );
    expect(screen.getAllByTitle(LONG)).toHaveLength(2);
    expect(screen.getAllByTitle(LONG)[0]!.className).toContain('truncate');
  });
});

describe('PromiseRow', () => {
  it('shows the owner, the promise, when it is due, who waits, the stake and the status in words', () => {
    const { container } = render(
      <ul>
        <PromiseRow
          text="Close the Harborline deal by Friday"
          owner={{ name: 'Greta Haddad' }}
          due="Fri, Jan 16"
          status="at-risk"
          stake="$186K"
          stakeLabel="15% of plan"
          to="Harborline"
        />
      </ul>,
    );
    const row = screen.getByRole('listitem');
    expect(row).toHaveAttribute('data-status', 'at-risk');
    expect(row).toHaveTextContent('Close the Harborline deal by Friday');
    expect(row).toHaveTextContent('Greta · due Fri, Jan 16 · for Harborline');
    expect(container.querySelector('[data-jk-part="stake"]')).toHaveTextContent('$186K');
    expect(row).toHaveTextContent('15% of plan');
    const pill = container.querySelector('[data-jk="status-pill"]')!;
    expect(pill).toHaveTextContent('At risk');
    expect(pill).toHaveAttribute('data-tone', 'amber');
    expect(screen.getByRole('img', { name: 'Greta Haddad' })).toBeInTheDocument();
  });
  it('maps every status to words and a tone, from labels when given', () => {
    expect((['open', 'kept', 'at-risk', 'late'] as const).map((s) => promiseStatusLabel(s))).toEqual([
      'Open',
      'Kept',
      'At risk',
      'Late',
    ]);
    expect(promiseStatusLabel('late', { late: 'Atrasada' })).toBe('Atrasada');
    const tones = (['open', 'kept', 'late'] as const).map((status) => {
      const { container, unmount } = render(
        <ul>
          <PromiseRow text="x" owner={{ name: 'A B' }} status={status} />
        </ul>,
      );
      const tone = container.querySelector('[data-jk="status-pill"]')!.getAttribute('data-tone');
      unmount();
      return tone;
    });
    expect(tones).toEqual(['neutral', 'green', 'red']);
  });
  it('says so when there is no date, hides the owner on request, and clamps long text with a tooltip', () => {
    const { container } = render(
      <ul>
        <PromiseRow
          text={LONG}
          owner={{ name: 'Greta Haddad' }}
          due={null}
          status="open"
          hideOwner
          labels={{ noDate: 'undated' }}
        />
      </ul>,
    );
    expect(screen.getByRole('listitem')).toHaveTextContent('undated');
    expect(container.querySelector('[data-jk="avatar"]')).toBeNull();
    expect(screen.getByTitle(LONG).className).toContain('line-clamp-2');
    expect(container.querySelector('[data-jk-part="stake"]')).toBeNull();
  });
});

describe('PersonPulseRow', () => {
  it('shows the person, chips in their tones, the last contact and a value', () => {
    const { container } = render(
      <ul>
        <PersonPulseRow
          who={{ name: 'Chiara Ferreira', role: 'CTO' }}
          chips={[{ label: '1 late', tone: 'crit' }, { label: '2 open' }]}
          last="12 d ago"
          value="$58K"
          tone="crit"
          toneLabel="Off track"
        />
      </ul>,
    );
    const row = screen.getByRole('listitem');
    expect(row).toHaveTextContent('Chiara Ferreira');
    expect(row).toHaveTextContent('CTO');
    const chips = container.querySelector('[data-jk-part="chips"]')!.children;
    expect(chips).toHaveLength(2);
    expect(chips[0]!.className).toContain('bg-state-crit-soft');
    expect(chips[1]!.className).toContain('bg-state-neutral-soft');
    expect(container.querySelector('[data-jk-part="last"]')).toHaveTextContent('12 d ago');
    expect(container.querySelector('[data-jk-part="value"]')).toHaveTextContent('$58K');
    // the dot is named, so it is not colour alone
    expect(screen.getByRole('img', { name: 'Off track' })).toHaveAttribute('data-jk-part', 'dot');
  });
  it('a note replaces the role, a neutral tone has no dot, and no chips draws no chip list', () => {
    const { container } = render(
      <ul>
        <PersonPulseRow who={{ name: LONG, role: 'CTO' }} note="No 1:1 in four weeks" tone="neutral" />
      </ul>,
    );
    expect(screen.getByRole('listitem')).toHaveTextContent('No 1:1 in four weeks');
    expect(screen.getByRole('listitem')).not.toHaveTextContent('CTO');
    expect(container.querySelector('[data-jk-part="dot"]')).toBeNull();
    expect(container.querySelector('[data-jk-part="chips"]')).toBeNull();
    expect(screen.getByTitle(LONG)).toBeInTheDocument();
  });
});

describe('ThumbGrid', () => {
  const items = [
    { id: 'a', title: 'Pricing page', meta: 'Cyrus Okoye', badge: '4 d', tone: 'warn' as const },
    { id: 'b', title: LONG, src: 'https://example.org/shot.png' },
  ];
  it('draws a placeholder tile without a src and a decorative image with one', () => {
    const { container } = render(<ThumbGrid label="Awaiting approval" items={items} />);
    const tiles = within(screen.getByRole('list', { name: 'Awaiting approval' })).getAllByRole('listitem');
    expect(tiles).toHaveLength(2);
    expect(tiles[0]!.querySelector('[data-jk-part="placeholder"]')).not.toBeNull();
    expect(tiles[0]).toHaveTextContent('Pricing page');
    expect(tiles[0]).toHaveTextContent('Cyrus Okoye');
    expect(tiles[0]!.querySelector('[data-jk-part="badge"]')!.className).toContain('bg-state-warn-soft');
    const img = container.querySelector('img')!;
    expect(img).toHaveAttribute('alt', '');
    expect(img).toHaveAttribute('src', 'https://example.org/shot.png');
    expect(screen.getByTitle(LONG).className).toContain('truncate');
  });
  it('hero makes the first tile span the grid; an empty list is an empty list', () => {
    const { container, rerender } = render(<ThumbGrid label="Gallery" items={items} layout="hero" />);
    expect(container.querySelector('[data-jk-part="thumb"]')!.className).toContain('col-span-full');
    rerender(<ThumbGrid label="Gallery" items={[]} />);
    expect(screen.getByRole('list', { name: 'Gallery' })).toBeEmptyDOMElement();
  });
});

describe('ProvenanceRow', () => {
  const NOW = Date.UTC(2026, 0, 15, 17, 41);
  const sources = [
    { id: 'mercury', name: 'Mercury', monogram: 'Mc' },
    { id: 'ramp', name: 'Ramp', monogram: 'Rm', connected: false },
  ];
  it('names the owner, draws a neutral monogram tile per source and writes when the data was read', () => {
    const { container } = render(
      <ProvenanceRow
        owner={{ name: 'Wen Lazarus', role: 'CFO' }}
        sources={sources}
        asOf={NOW - 13 * 60_000}
        now={NOW}
        timeZone="America/Los_Angeles"
      />,
    );
    expect(screen.getByRole('img', { name: 'Owner: Wen Lazarus' })).toBeInTheDocument();
    expect(container.querySelector('[data-jk-part="owner"]')).toHaveTextContent('Wen Lazarus');
    expect(container.querySelector('[data-jk-part="owner"]')).toHaveAttribute('title', 'Wen Lazarus, CFO');
    const list = screen.getByRole('list', { name: 'Sources' });
    const tiles = within(list).getAllByRole('listitem');
    expect(tiles).toHaveLength(2);
    expect(within(tiles[0]!).getByRole('img', { name: 'Mercury' })).toHaveTextContent('Mc');
    // no logo is drawn: the tile is the fallback of ConnectorLogo, and there is no image
    expect(container.querySelector('img')).toBeNull();
    expect(tiles[1]).toHaveAttribute('data-off');
    expect(within(tiles[1]!).getByRole('img', { name: 'Ramp, not connected' })).toBeInTheDocument();
    expect(container.querySelector('[data-jk-part="as-of"]')).toHaveTextContent('As of 9:28 AM');
  });
  it('the logo slot: a source with a logo draws it, and falls back to the monogram when it fails to load', () => {
    const { container } = render(
      <ProvenanceRow
        sources={[{ id: 's', name: 'Stripe', monogram: 'St', logo: 'https://example.org/stripe.svg' }]}
        now={NOW}
      />,
    );
    const img = container.querySelector('img')!;
    expect(img).toHaveAttribute('src', 'https://example.org/stripe.svg');
    expect(img).toHaveAttribute('alt', 'Stripe');
    fireEvent.error(img);
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByRole('img', { name: 'Stripe' })).toHaveTextContent('St');
  });
  it('writes a date for older data, counts sources past the cap, and takes the clock from a provider', () => {
    const many = Array.from({ length: 7 }, (_, i) => ({ id: `s${i}`, name: `Source ${i}` }));
    const { container } = render(
      <ClockProvider now={() => NOW}>
        <ProvenanceRow
          sources={many}
          asOf={NOW - 3 * 86_400_000}
          timeZone="UTC"
          maxSources={3}
          labels={{ asOf: (t) => `Read ${t}` }}
        />
      </ClockProvider>,
    );
    expect(container.querySelector('[data-jk-part="as-of"]')).toHaveTextContent('Read Jan 12');
    expect(container.querySelector('[data-jk-part="more"]')).toHaveTextContent('+4');
    expect(within(screen.getByRole('list')).getAllByRole('img')[0]).toHaveTextContent('So');
  });
  describe('at three widths: the role goes first, then the time shortens, and only then is the name cut', () => {
    // jsdom has no layout: a small model of the row stands in. The row's width is shared out to the avatar, the
    // source tiles, the time (long or short, by the row's data-fit) and the role (unless data-fit drops it); the name
    // gets what is left. The component measures the name and steps data-fit down until the name fits.
    const NAME = 'Cyrus Adeyemi-Okonkwo';
    const ROLE = 'Head of design and brand';
    const CH = 6.5;
    let width = 0;
    const fitOf = (el: Element) => (el.closest('[data-jk="provenance-row"]') as HTMLElement | null)?.dataset.fit ?? '0';
    const room = (el: Element) => {
      const fit = fitOf(el);
      const time = fit === '2' ? 4 * CH : 13 * CH;
      const role = fit === '0' ? ROLE.length * CH : 0;
      return Math.max(0, width - 26 - 2 * 24 - time - role - 30);
    };
    const proto = HTMLElement.prototype;
    const sw = Object.getOwnPropertyDescriptor(proto, 'scrollWidth');
    const cw = Object.getOwnPropertyDescriptor(proto, 'clientWidth');
    beforeAll(() => {
      Object.defineProperty(proto, 'scrollWidth', {
        configurable: true,
        get(this: HTMLElement) {
          return this.dataset.jkPart === 'owner-name' ? NAME.length * CH : 0;
        },
      });
      Object.defineProperty(proto, 'clientWidth', {
        configurable: true,
        get(this: HTMLElement) {
          return this.dataset.jkPart === 'owner-name' ? Math.min(NAME.length * CH, room(this)) : 0;
        },
      });
    });
    afterAll(() => {
      if (sw) Object.defineProperty(proto, 'scrollWidth', sw);
      if (cw) Object.defineProperty(proto, 'clientWidth', cw);
    });
    const row = (w: number) => {
      width = w;
      const r = render(
        <ProvenanceRow
          owner={{ name: NAME, role: ROLE }}
          sources={sources}
          asOf={NOW - 13 * 60_000}
          now={NOW}
          timeZone="America/Los_Angeles"
        />,
      );
      return r.container.querySelector('[data-jk="provenance-row"]') as HTMLElement;
    };
    it('wide: name, role and "As of 9:28 AM"', () => {
      const el = row(520);
      expect(el.dataset.fit).toBe('0');
      expect(el.querySelector('[data-jk-part="as-of"]')).toHaveTextContent('As of 9:28 AM');
    });
    it('narrower: the role is dropped and the name is whole', () => {
      const el = row(330);
      expect(el.dataset.fit).toBe('1');
      const name = el.querySelector('[data-jk-part="owner-name"]') as HTMLElement;
      expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth);
    });
    it('narrowest: the time shortens to "9:28" before the name is cut, and the full name is in the tooltip', () => {
      const el = row(270);
      expect(el.dataset.fit).toBe('2');
      expect(el.querySelector('.jk-exec-prov-asof-short')?.textContent).toBe('9:28');
      const name = el.querySelector('[data-jk-part="owner-name"]') as HTMLElement;
      expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth);
      // past that, the name truncates last; its owner tooltip still says it in full
      const tight = row(200);
      expect(tight.dataset.fit).toBe('2');
      expect(tight.querySelector('[data-jk-part="owner"]')).toHaveAttribute('title', `${NAME}, ${ROLE}`);
    });
  });
  it('draws only what it is given', () => {
    const { container } = render(<ProvenanceRow now={NOW} />);
    expect(container.querySelector('[data-jk-part="owner"]')).toBeNull();
    expect(container.querySelector('[data-jk-part="sources"]')).toBeNull();
    expect(container.querySelector('[data-jk-part="as-of"]')).toBeNull();
  });
});
