import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Markdown, safeMarkdownHref } from './Markdown';

const html = (text: string) => render(<Markdown text={text} />).container;

describe('Markdown blocks', () => {
  it('starts heading levels at headingLevel', () => {
    render(<Markdown text={'# Top\n## Next'} headingLevel={1} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Top' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Next' })).toBeInTheDocument();
  });

  it('renders headings, paragraphs and rules', () => {
    const c = html('# Title\n## Sub\n### Small\nPlain line\n---');
    // headings start at level 3 by default (a document inside a card never claims the page's h1)
    expect(screen.getByRole('heading', { level: 3, name: 'Title' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 4, name: 'Sub' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 5, name: 'Small' })).toBeInTheDocument();
    expect(c.querySelector('p:not([role])')).toHaveTextContent('Plain line');
    expect(c.querySelector('hr')).not.toBeNull();
  });
  it('renders bullet and numbered lists', () => {
    const c = html('- one\n* two\n• three\n\n1. first\n2) second');
    expect(c.querySelectorAll('ul > li')).toHaveLength(3);
    expect(c.querySelectorAll('ol > li')).toHaveLength(2);
  });
  it('renders code blocks verbatim, including markup characters', () => {
    const c = html('```\nconst a = **b**;\n<b>x</b>\n```');
    const pre = c.querySelector('pre')!;
    expect(pre.textContent).toBe('const a = **b**;\n<b>x</b>');
    expect(pre.querySelector('b')).toBeNull();
  });
  it('renders quotes joined into one block', () => {
    const c = html('> a\n> b');
    expect(c.querySelector('blockquote')).toHaveTextContent('a b');
  });
  it('renders nothing for empty input', () => {
    expect(html('').firstElementChild).toBeEmptyDOMElement();
    expect(render(<Markdown text={undefined} />).container.firstElementChild).toBeEmptyDOMElement();
  });
});

describe('Markdown inline', () => {
  it('renders bold, italic and inline code', () => {
    const c = html('a **bold** and *ital* and `code` end');
    expect(c.querySelector('strong')).toHaveTextContent('bold');
    expect(c.querySelector('em')).toHaveTextContent('ital');
    expect(c.querySelector('code')).toHaveTextContent('code');
    expect(c.querySelector('p')).toHaveTextContent('a bold and ital and code end');
  });
  it('renders safe links as anchors that open safely', () => {
    const c = html('see [docs](https://example.org/a?b=1) and [mail](mailto:hi@example.com)');
    const [a, m] = Array.from(c.querySelectorAll('a'));
    expect(a).toHaveAttribute('href', 'https://example.org/a?b=1');
    expect(a).toHaveAttribute('rel', 'noopener noreferrer');
    expect(a).toHaveAttribute('target', '_blank');
    expect(m).toHaveAttribute('href', 'mailto:hi@example.com');
  });
  it('reports clicks through onOpenLink', async () => {
    const onOpenLink = vi.fn((_u: string, e: { preventDefault(): void }) => e.preventDefault());
    render(<Markdown text="[go](https://example.org/x)" onOpenLink={onOpenLink} />);
    await userEvent.click(screen.getByRole('link', { name: 'go' }));
    expect(onOpenLink).toHaveBeenCalledWith('https://example.org/x', expect.anything());
  });
});

describe('Markdown hostile input', () => {
  const HOSTILE = [
    '<script>alert(1)</script>',
    '<img src=x onerror=alert(1)>',
    '<a href="javascript:alert(1)">x</a>',
    '**<b onclick=alert(1)>x</b>**',
    '`<iframe src=//evil.example>`',
    '# <svg onload=alert(1)>',
    '- <style>*{display:none}</style>',
    '> <object data=x>',
    '```\n<script>alert(1)</script>\n```',
  ];
  it.each(HOSTILE)('never creates elements from %s', (src) => {
    const c = html(src);
    for (const tag of ['script', 'img', 'iframe', 'svg', 'style', 'object', 'a', 'b'])
      expect(c.querySelector(tag)).toBeNull();
    expect(c.innerHTML).not.toMatch(/<(script|img|iframe|svg|style|object)\b/i);
    expect(c.querySelector('[onclick], [onerror], [onload]')).toBeNull();
  });
  it('shows the markup as text', () => {
    expect(html('<script>alert(1)</script>').textContent).toBe('<script>alert(1)</script>');
  });
  it.each([
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    ' javascript:alert(1)',
    'java\tscript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'file:///etc/passwd',
    '//evil.example/x',
    '/relative',
    'blob:https://example.org/x',
  ])('does not link %s', (url) => {
    const c = html(`[click](${url})`);
    expect(c.querySelector('a')).toBeNull();
    expect(c.textContent).toContain('click');
    expect(safeMarkdownHref(url)).toBeNull();
  });
  it('does not turn a javascript url in a nested paren into a link', () => {
    const c = html('[x](javascript:alert(1))');
    expect(c.querySelector('a')).toBeNull();
  });
  it('treats an unclosed link or code fence as text and finishes quickly on pathological input', () => {
    const t0 = performance.now();
    html('[a](' + 'x'.repeat(5000));
    html('['.repeat(5000));
    html('*'.repeat(5000));
    html('`'.repeat(5000));
    html('**a'.repeat(2000));
    html('```\nnever closed');
    expect(performance.now() - t0).toBeLessThan(2000);
  });
});
