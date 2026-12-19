// Small DOM helpers for the imperative overlay: element creation without innerHTML, attribute writes only on change,
// and keyed element lists reconciled in place (so CSS enter animations play once per element, not every frame).

export const SVG_NS = 'http://www.w3.org/2000/svg';

export function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
  parent?: Element,
): SVGElementTagNameMap[K] {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent?.appendChild(e);
  return e;
}

export function htmlEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  parent?: Element,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  parent?.appendChild(e);
  return e;
}

/** Sets an attribute when it differs; removes it for null. */
export function setAttr(e: Element, name: string, v: string | number | null): void {
  if (v === null) {
    if (e.hasAttribute(name)) e.removeAttribute(name);
    return;
  }
  const s = String(v);
  if (e.getAttribute(name) !== s) e.setAttribute(name, s);
}

/** Sets inline style properties (custom properties too) when they differ. */
export function setStyle(e: HTMLElement | SVGElement, style: Record<string, string>): void {
  for (const [k, v] of Object.entries(style)) {
    if (e.style.getPropertyValue(k) !== v) e.style.setProperty(k, v);
  }
}

/** One element of a keyed list: `key` decides reuse (same key: updated in place; new key: a fresh element). */
export interface ElSpec {
  key: string;
  tag: string;
  ns?: 'svg' | 'html';
  attrs?: Record<string, string | number | null>;
  style?: Record<string, string>;
  children?: ElSpec[];
}

function create(spec: ElSpec): Element {
  const e = spec.ns === 'svg' ? document.createElementNS(SVG_NS, spec.tag) : document.createElement(spec.tag);
  e.setAttribute('data-k', spec.key);
  return e;
}

function update(e: Element, spec: ElSpec): void {
  for (const [k, v] of Object.entries(spec.attrs || {})) setAttr(e, k, v);
  if (spec.style) setStyle(e as HTMLElement, spec.style);
  reconcile(e, spec.children || []);
}

/** Makes `parent`'s children match `specs`, reusing elements whose key and tag match. */
export function reconcile(parent: Element, specs: readonly ElSpec[]): void {
  const existing = new Map<string, Element>();
  for (const c of Array.from(parent.children)) {
    const k = c.getAttribute('data-k');
    if (k !== null) existing.set(k, c);
    else c.remove();
  }
  let prev: Element | null = null;
  for (const spec of specs) {
    let e = existing.get(spec.key);
    if (e && e.localName !== spec.tag) {
      e.remove();
      e = undefined;
    }
    if (!e) e = create(spec);
    existing.delete(spec.key);
    const want: ChildNode | null = prev ? prev.nextSibling : parent.firstChild;
    if (want !== e) parent.insertBefore(e, want);
    update(e, spec);
    prev = e;
  }
  existing.forEach((e) => e.remove());
}

/** A pool of same-kind SVG elements under one parent, grown and trimmed to a count. */
export function svgPool<K extends keyof SVGElementTagNameMap>(parent: Element, tag: K) {
  const list: Array<SVGElementTagNameMap[K]> = [];
  return {
    take(n: number): Array<SVGElementTagNameMap[K]> {
      while (list.length < n) list.push(svgEl(tag, {}, parent));
      while (list.length > n) list.pop()!.remove();
      return list;
    },
  };
}
