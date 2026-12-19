import { describe, expect, it } from 'vitest';
import { bullets, safeHref, sizeName, stickyAutoSize, stickyTag, textStyle } from './stickyText';

const s = (n: number) => 'x'.repeat(n);

describe('stickyAutoSize (Sticky.jsx:83-86)', () => {
  it('square cards: 14, 13 over 34 chars, 12 over 60', () => {
    expect(stickyAutoSize(112, 112, 0)).toBe(14);
    expect(stickyAutoSize(112, 112, 34)).toBe(14);
    expect(stickyAutoSize(112, 112, 35)).toBe(13);
    expect(stickyAutoSize(112, 112, 60)).toBe(13);
    expect(stickyAutoSize(112, 112, 61)).toBe(12);
  });
  it('wide cards (face width 140 or more): 15.5, 14 over 40, 13 over 70', () => {
    expect(stickyAutoSize(160, 112, 10)).toBe(15.5);
    expect(stickyAutoSize(160, 112, 40)).toBe(15.5);
    expect(stickyAutoSize(160, 112, 41)).toBe(14);
    expect(stickyAutoSize(160, 112, 70)).toBe(14);
    expect(stickyAutoSize(160, 112, 71)).toBe(13);
    expect(stickyAutoSize(140, 112, 0)).toBe(15.5);
    expect(stickyAutoSize(139, 112, 0)).toBe(14);
  });
  it('D-95: sizing a sticky up does not change its text size (the height is ignored)', () => {
    expect(stickyAutoSize(112, 224, 0)).toBe(stickyAutoSize(112, 112, 0));
    expect(stickyAutoSize(320, 224, 0)).toBe(15.5); // wide by its own width
    expect(stickyAutoSize(224, 224, 0)).toBe(15.5); // 224 is wide, not halved to a square
    expect(stickyAutoSize(112, 50, 0)).toBe(14);
  });
});

describe('stickyTag', () => {
  it('source, then a colleague on a shared page, then the author', () => {
    // D-95: no tag on the owner's own notes
    expect(stickyTag('you', {})).toBe('');
    expect(stickyTag('user', {})).toBe('');
    expect(stickyTag(undefined, {})).toBe('');
    expect(stickyTag('jody', {})).toBe('Jody');
    expect(stickyTag('Mira Okafor', {})).toBe('Mira Okafor');
    expect(stickyTag('jody', { src: 'Slack' })).toBe('Slack');
    expect(stickyTag('you', { remote: true, who: { id: 'p2', name: 'Lena Park' } }, { meId: 'p1' })).toBe('Lena Park');
    expect(stickyTag('you', { remote: true, who: { id: 'p1', name: 'Me' } }, { meId: 'p1' })).toBe('');
    expect(stickyTag('you', { remote: true, who: { id: 'p2' } }, { meId: 'p1' })).toBe('Someone');
    expect(stickyTag('jody', {}, { labels: { jody: 'Agent' } })).toBe('Agent');
  });
});

describe('textStyle and format flags', () => {
  it('auto size follows the sticky text scale; an explicit size wins', () => {
    expect(textStyle({}, 14).fontSize).toBe('calc(14px * var(--ts-sticky, 1))');
    expect(textStyle({ fs: 32 }, 14).fontSize).toBe(32);
  });
  it('bold, strike, done, link, bullets and alignment', () => {
    expect(textStyle({}, 14).fontWeight).toBe(500);
    expect(textStyle({ bold: true }, 14).fontWeight).toBe(700);
    expect(textStyle({ strike: true }, 14).textDecoration).toBe('line-through');
    expect(textStyle({ done: true }, 14).textDecoration).toBe('line-through');
    expect(textStyle({ faded: true, href: 'x' }, 14).textDecoration).toBe('line-through');
    expect(textStyle({ href: 'example.org' }, 14).textDecoration).toBe('underline');
    expect(textStyle({}, 14).textAlign).toBe('center');
    expect(textStyle({}, 14, { align: 'left' }).textAlign).toBe('left');
    expect(textStyle({ align: 'right' }, 14).textAlign).toBe('right');
    expect(textStyle({ list: true, align: 'right' }, 14).textAlign).toBe('left');
    expect(textStyle({ font: 'serif' }, 14).fontFamily).toContain('Georgia');
    expect(textStyle({ font: 'hand' }, 14).fontFamily).toContain('Marker Felt');
  });
  it('size names', () => {
    expect(sizeName(null)).toBe('Auto');
    expect(sizeName(24)).toBe('Large');
    expect(sizeName(21)).toBe('21');
  });
});

describe('bullets and safeHref', () => {
  it('one bullet per line, markers stripped', () => {
    expect(bullets('- one\n• two\n\n * three ')).toEqual(['one', 'two', 'three']);
    expect(bullets(s(3))).toEqual(['xxx']);
  });
  it('only http(s) opens', () => {
    expect(safeHref('example.org/a')).toBe('https://example.org/a');
    expect(safeHref('http://example.org')).toBe('http://example.org/');
    expect(safeHref('javascript:alert(1)')).toBe('');
    expect(safeHref('')).toBe('');
  });
});
