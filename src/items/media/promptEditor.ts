// DOM helpers for the Text box editor: chips are built with createElement (never innerHTML), and the editor's DOM
// serialises back to stored text (PromptNode.jsx `serialize`, `chip`, `html`).
import { chipLabel, parts, type PromptVar } from './vars';
import type { VarDisplay } from './types';

/** Builds a chip element for the variable `edge`. */
export function chipNode(doc: Document, edge: string, v: PromptVar | undefined, mode: VarDisplay): HTMLSpanElement {
  const s = doc.createElement('span');
  s.contentEditable = 'false';
  s.dataset.var = edge;
  s.className = 'jk-var';
  if (!v) s.dataset.off = '';
  s.textContent = chipLabel(v, v?.value, mode);
  return s;
}

/** Fills the editor with stored text: text nodes and chips. */
export function paint(root: HTMLElement, text: string, byEdge: Record<string, PromptVar>, mode: VarDisplay): void {
  const doc = root.ownerDocument;
  root.replaceChildren(
    ...parts(text).map((p) => (p.t === 'var' ? chipNode(doc, p.edge, byEdge[p.edge], mode) : doc.createTextNode(p.v))),
  );
}

/** Updates the labels of chips already in the editor (while typing, only chip labels change under you). */
export function relabel(root: HTMLElement, byEdge: Record<string, PromptVar>, mode: VarDisplay): void {
  root.querySelectorAll<HTMLElement>('[data-var]').forEach((c) => {
    const v = byEdge[c.dataset.var as string];
    c.textContent = chipLabel(v, v?.value, mode);
    if (v) delete c.dataset.off;
    else c.dataset.off = '';
  });
}

/** The editor's DOM back to stored text: chips become tokens, line breaks stay. */
export function serialize(root: HTMLElement): string {
  let out = '';
  const walk = (n: Node, top: boolean) => {
    n.childNodes.forEach((c) => {
      if (c.nodeType === 3) out += c.nodeValue ?? '';
      else if (c.nodeName === 'BR') out += '\n';
      else if ((c as HTMLElement).dataset?.var) out += `{{var:${(c as HTMLElement).dataset.var}}}`;
      else {
        if (top && (c.nodeName === 'DIV' || c.nodeName === 'P') && out && !out.endsWith('\n')) out += '\n';
        walk(c, false);
      }
    });
  };
  walk(root, true);
  return out.replace(/ /g, ' ');
}
