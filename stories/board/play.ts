// Pointer and key helpers for the board play tests: real PointerEvents dispatched on the board root.
type P = { x: number; y: number };

export const boardOf = (el: Element) => el.querySelector('[data-jk="board"]') as HTMLElement;
export const itemOf = (root: Element, id: string) =>
  root.querySelector(`[data-jk="board-item"][data-id="${id}"]`) as HTMLElement;
export const center = (el: Element): P => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};
/** The wrapper's world position, from its transform. */
export const xyOf = (el: HTMLElement): P => {
  const m = /translate\(([-\d.]+)px(?:,\s*([-\d.]+)px)?\)/.exec(el.style.transform);
  return { x: Number(m?.[1] ?? 0), y: Number(m?.[2] ?? 0) };
};

const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

function fire(root: HTMLElement, type: string, p: P, pointerType: string, buttons: number) {
  const target = (document.elementFromPoint(p.x, p.y) as HTMLElement | null) ?? root;
  const t = root.contains(target) ? target : root;
  t.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      clientX: p.x,
      clientY: p.y,
      pointerId: pointerType === 'touch' ? 7 : 1,
      pointerType,
      isPrimary: true,
      button: 0,
      buttons,
    }),
  );
}

/** Move the pointer without a button (hover); waits for the hover frame and the overlay's draw. */
export async function hover(root: HTMLElement, p: P) {
  fire(root, 'pointermove', p, 'mouse', 0);
  await frame();
  await frame();
  await frame();
}

export async function tap(root: HTMLElement, p: P, pointerType = 'mouse') {
  fire(root, 'pointerdown', p, pointerType, 1);
  await frame();
  fire(root, 'pointerup', p, pointerType, 0);
  await frame();
}

/** Press, move in `steps`, release. `during` runs after each move (to look at previews mid-drag). */
export async function drag(root: HTMLElement, from: P, to: P, pointerType = 'mouse', steps = 8, during?: () => void) {
  fire(root, 'pointerdown', from, pointerType, 1);
  await frame();
  for (let i = 1; i <= steps; i++) {
    fire(
      root,
      'pointermove',
      { x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps },
      pointerType,
      1,
    );
    await frame();
    await frame();
    during?.();
  }
  fire(root, 'pointerup', to, pointerType, 0);
  await frame();
  await new Promise((r) => setTimeout(r, 320)); // settle
}

export async function key(root: HTMLElement, k: string, code: string, mods: KeyboardEventInit = {}) {
  root.focus();
  root.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true, cancelable: true, ...mods }));
  await frame();
}

/** A drag in parts, to look at the card while the button is still down. */
export async function press(root: HTMLElement, p: P, pointerType = 'mouse') {
  fire(root, 'pointerdown', p, pointerType, 1);
  await frame();
}
export async function moveTo(root: HTMLElement, p: P, pointerType = 'mouse') {
  fire(root, 'pointermove', p, pointerType, 1);
  await frame();
}
export async function release(root: HTMLElement, p: P, pointerType = 'mouse') {
  fire(root, 'pointerup', p, pointerType, 0);
  await frame();
  await new Promise((r) => setTimeout(r, 320)); // settle
}
