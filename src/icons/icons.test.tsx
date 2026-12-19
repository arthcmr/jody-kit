import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import * as kit from './index';
import {
  ICONS,
  ICON_GROUPS,
  CURSOR_GLYPHS,
  CURSOR_GLYPH_NAMES,
  CursorGlyph,
  GoogleButton,
  GoogleG,
  JodyDot,
  JodyIcon,
  JodyLogo,
  Wordmark,
  SevenSegmentDigit,
  ConnectorLogo,
  GmailLogo,
  IconX,
  IconChevronDown,
  IconChevronUp,
  IconChevronLeft,
  IconChevronRight,
  IconSearch,
  IconCheck,
} from './index';

describe('ICONS', () => {
  const entries = Object.entries(ICONS);

  it('has a healthy number of icons', () => {
    expect(entries.length).toBeGreaterThanOrEqual(60);
  });

  it.each(entries)('%s renders a non-empty svg', (name, Icon) => {
    const { container } = render(<Icon />);
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg!.querySelector('path,circle,rect,line,polyline')).not.toBeNull();
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(Icon.displayName).toBe(name);
  });

  it('has unique names across groups', () => {
    const total = Object.values(ICON_GROUPS).reduce((n, g) => n + Object.keys(g).length, 0);
    expect(total).toBe(entries.length);
  });

  it('exports every icon from the index', () => {
    for (const name of Object.keys(ICONS)) expect((kit as Record<string, unknown>)[name]).toBe(ICONS[name]);
  });
});

describe('primitives', () => {
  it.each([IconX, IconChevronDown, IconChevronUp, IconChevronLeft, IconChevronRight, IconSearch, IconCheck])(
    '%s renders',
    (Icon) => {
      const { container } = render(<Icon size={20} />);
      expect(container.querySelector('svg')).toHaveAttribute('width', '20');
    },
  );
});

describe('cursor glyphs', () => {
  it('ports all 18 glyphs (no rotate cursors: nothing rotates)', () => {
    expect(CURSOR_GLYPH_NAMES).toHaveLength(18);
    expect(CURSOR_GLYPH_NAMES.some((n) => n.startsWith('rotate'))).toBe(false);
    expect(Object.keys(CURSOR_GLYPHS)).toEqual(CURSOR_GLYPH_NAMES);
  });

  it.each(CURSOR_GLYPH_NAMES)('%s renders its paths', (name) => {
    const { container } = render(<CursorGlyph name={name} />);
    expect(container.querySelectorAll('path')).toHaveLength(CURSOR_GLYPHS[name].p.length);
  });

  it('scales by `scale` and honors ink and paper', () => {
    const { container } = render(<CursorGlyph name="arrow" scale={2} ink="blue" paper="yellow" />);
    const svg = container.querySelector('svg')!;
    const w = +CURSOR_GLYPHS.arrow.vb.split(' ')[2]!;
    expect(svg).toHaveAttribute('width', String(+(w * 2).toFixed(2)));
    const fills = [...container.querySelectorAll('path')].map((p) => p.getAttribute('fill'));
    expect(fills).toContain('blue');
    expect(fills).toContain('yellow');
  });

  it('is named only when a title is given', () => {
    render(<CursorGlyph name="arrow" title="Arrow cursor" />);
    expect(screen.getByRole('img', { name: 'Arrow cursor' })).toBeInTheDocument();
  });
});

describe('brand', () => {
  it('Wordmark renders an img with src, text in the logo font without', () => {
    const { container, rerender } = render(<Wordmark src="/w.svg" />);
    expect(container.querySelector('img')).toHaveAttribute('src', '/w.svg');
    expect(container.querySelector('img')).toHaveAttribute('alt', 'jody');
    rerender(<Wordmark />);
    expect(screen.getByRole('img', { name: 'jody' })).toHaveClass('font-logo');
  });

  it('JodyIcon and JodyDot use src and size', () => {
    const { container } = render(
      <>
        <JodyIcon src="/j.png" />
        <JodyDot src="/j.png" />
      </>,
    );
    const imgs = container.querySelectorAll('img');
    expect(imgs[0]).toHaveAttribute('width', '20');
    expect(imgs[1]).toHaveAttribute('width', '22');
  });

  it('JodyIcon falls back to inline art without src', () => {
    render(<JodyIcon />);
    expect(screen.getByRole('img', { name: 'Jody' }).querySelector('svg')).not.toBeNull();
  });

  it('JodyLogo can be unpinned', () => {
    const { container } = render(<JodyLogo fixed={false} src="/l.svg" />);
    expect(container.querySelector('img')).not.toHaveClass('fixed');
  });

  it('GoogleG keeps four brand paths', () => {
    const { container } = render(<GoogleG />);
    expect(container.querySelectorAll('path')).toHaveLength(4);
  });

  it('GoogleButton shows busy state and disables', () => {
    const { rerender } = render(<GoogleButton />);
    expect(screen.getByRole('button', { name: 'Sign in with Google' })).toBeEnabled();
    rerender(<GoogleButton busy />);
    const b = screen.getByRole('button');
    expect(b).toBeDisabled();
    expect(b).toHaveAttribute('aria-busy', 'true');
    expect(b).toHaveTextContent('Signing in');
  });

  it('GmailLogo needs a src and names itself', () => {
    render(<GmailLogo src="/g.png" />);
    expect(screen.getByRole('img', { name: 'Gmail' })).toHaveAttribute('src', '/g.png');
  });

  it('ConnectorLogo falls back when there is no image', () => {
    render(<ConnectorLogo fallback={<i data-testid="fb" />} />);
    expect(screen.getByTestId('fb')).toBeInTheDocument();
  });
});

describe('SevenSegmentDigit', () => {
  it('lights the right segments', () => {
    const { container } = render(<SevenSegmentDigit digit={1} />);
    const lit = [...container.querySelectorAll('path')].filter((p) => p.getAttribute('opacity') === '1');
    expect(lit).toHaveLength(2);
    expect(container.querySelectorAll('path')).toHaveLength(7);
  });
  it('dims everything for unknown digits', () => {
    const { container } = render(<SevenSegmentDigit digit="x" />);
    expect([...container.querySelectorAll('path')].every((p) => p.getAttribute('opacity') === '0.09')).toBe(true);
  });
});
