import { describe, expect, it } from 'vitest';
import { SVG_NS, htmlEl, reconcile, setAttr, setStyle, svgEl, svgPool } from './dom';

describe('element helpers', () => {
  it('svgEl makes SVG-namespaced elements and appends them', () => {
    const parent = document.createElement('div');
    const s = svgEl('svg', { width: 10 }, parent);
    expect(s.namespaceURI).toBe(SVG_NS);
    expect(s.getAttribute('width')).toBe('10');
    expect(parent.firstChild).toBe(s);
  });
  it('htmlEl makes HTML elements', () => {
    expect(htmlEl('div', { 'data-x': '1' }).getAttribute('data-x')).toBe('1');
  });
  it('setAttr writes only on change and removes on null', () => {
    const e = document.createElement('div');
    setAttr(e, 'a', 1);
    expect(e.getAttribute('a')).toBe('1');
    setAttr(e, 'a', null);
    expect(e.hasAttribute('a')).toBe(false);
  });
  it('setStyle sets custom properties', () => {
    const e = document.createElement('div');
    setStyle(e, { '--x': '3px', left: '2px' });
    expect(e.style.getPropertyValue('--x')).toBe('3px');
    expect(e.style.left).toBe('2px');
  });
});

describe('reconcile', () => {
  it('creates, reorders, reuses by key and removes', () => {
    const p = document.createElement('div');
    reconcile(p, [
      { key: 'a', tag: 'span', attrs: { 'data-v': 1 } },
      { key: 'b', tag: 'span' },
    ]);
    const a = p.children[0]!;
    expect(p.children.length).toBe(2);
    reconcile(p, [
      { key: 'c', tag: 'i' },
      { key: 'a', tag: 'span', attrs: { 'data-v': 2 } },
    ]);
    expect(Array.from(p.children).map((e) => e.getAttribute('data-k'))).toEqual(['c', 'a']);
    expect(p.children[1]).toBe(a);
    expect(a.getAttribute('data-v')).toBe('2');
  });
  it('a key with a new tag gets a fresh element', () => {
    const p = document.createElement('div');
    reconcile(p, [{ key: 'a', tag: 'span' }]);
    const first = p.firstElementChild;
    reconcile(p, [{ key: 'a', tag: 'b' }]);
    expect(p.firstElementChild).not.toBe(first);
    expect(p.firstElementChild!.localName).toBe('b');
  });
  it('removes unkeyed strays and reconciles children', () => {
    const p = document.createElement('div');
    p.appendChild(document.createElement('em'));
    reconcile(p, [
      { key: 'g', tag: 'g', ns: 'svg', children: [{ key: 'x', tag: 'path', ns: 'svg', attrs: { d: 'M0 0' } }] },
    ]);
    expect(p.children.length).toBe(1);
    expect(p.firstElementChild!.namespaceURI).toBe(SVG_NS);
    expect(p.querySelector('path')!.getAttribute('d')).toBe('M0 0');
  });
  it('null attributes are removed', () => {
    const p = document.createElement('div');
    reconcile(p, [{ key: 'a', tag: 'span', attrs: { t: 'x' } }]);
    reconcile(p, [{ key: 'a', tag: 'span', attrs: { t: null } }]);
    expect(p.firstElementChild!.hasAttribute('t')).toBe(false);
  });
});

describe('svgPool', () => {
  it('grows and trims to a count', () => {
    const p = document.createElementNS(SVG_NS, 'g');
    const pool = svgPool(p, 'path');
    expect(pool.take(3).length).toBe(3);
    expect(p.children.length).toBe(3);
    pool.take(1);
    expect(p.children.length).toBe(1);
  });
});
