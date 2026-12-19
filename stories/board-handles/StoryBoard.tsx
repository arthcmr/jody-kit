// A minimal board for the handles stories: a root, a camera-transformed world with plain cards, docked windows in screen
// space, and <HandlesOverlay /> driven by a fake runtime. It stands in for <Board> (which another unit builds).
import { useLayoutEffect, useMemo, useState, useSyncExternalStore, type CSSProperties } from 'react';
import {
  HandlesOverlay,
  createFakeRuntime,
  driveFakeRuntime,
  type FakeRuntime,
  type FakeRuntimeOptions,
  type OverlayOptions,
} from 'jody-kit/board/handles';
import { camTransform, type Item } from 'jody-kit/board/core';

export interface TileSpec extends FakeRuntimeOptions {
  /** Board size in px. */
  w: number;
  h: number;
  overlay?: OverlayOptions;
  /** Drive the fake from real pointer and key events (hover, select, hold, move, resize). */
  interactive?: boolean;
}

function ItemView({ it, rt }: { it: Item; rt: FakeRuntime }) {
  const st = rt.getState();
  const r = rt.radiusOf(it.id);
  const body: CSSProperties = {
    position: 'absolute',
    inset: 0,
    borderRadius: r,
    background: it.type === 'sticky' ? 'var(--sticky-yellow, var(--panel))' : 'var(--panel)',
    boxShadow: '0 1px 2px color-mix(in srgb, var(--ink-rgb, currentColor) 8%, transparent), 0 0 0 1px var(--pline)',
    padding: 12,
    fontSize: 12,
    color: 'rgb(var(--ink) / 0.6)',
    overflow: 'hidden',
  };
  const b = st.boxes[it.id] ?? it;
  const lift = st.pressed?.kind === 'item' && st.pressed.zone === 'body' && rt.getState().active?.includes(it.id);
  return (
    <div
      data-jk="board-item"
      data-id={it.id}
      data-type={it.type}
      data-selected={st.selection.includes(it.id) ? '' : undefined}
      style={{
        position: 'absolute',
        left: b.x,
        top: b.y,
        width: b.w,
        height: b.h,
        transform: it.rot ? `rotate(${it.rot}deg)` : undefined,
        zIndex: lift ? 1 : undefined,
      }}
    >
      <div data-jk-part="body" style={body}>
        {String(it.data.title ?? '')}
      </div>
    </div>
  );
}

/** One fake board with the overlay. */
export function StoryBoard({ spec, label }: { spec: TileSpec; label?: string }) {
  const rt = useMemo(() => createFakeRuntime(spec), [spec]);
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    rt.setRoot(root);
    if (!root || !spec.interactive) return;
    return driveFakeRuntime(rt, root);
  }, [rt, root, spec.interactive]);
  const cam = useSyncExternalStore(rt.camera.subscribe, rt.camera.get);
  useSyncExternalStore(rt.subscribe, rt.getState);
  const order = useSyncExternalStore(rt.store.subscribe, rt.store.getOrder);
  const items = order.map((id) => rt.store.getItem(id)).filter((it): it is Item => !!it);
  return (
    <figure style={{ margin: 0, display: 'grid', gap: 6 }}>
      <div
        ref={setRoot}
        data-jk="board"
        data-testid={spec.interactive ? 'board' : undefined}
        style={{
          touchAction: spec.interactive ? 'none' : undefined,
          position: 'relative',
          width: spec.w,
          height: spec.h,
          overflow: 'hidden',
          background: 'var(--canvas)',
          borderRadius: 12,
        }}
      >
        <div style={{ position: 'absolute', left: 0, top: 0, transformOrigin: '0 0', transform: camTransform(cam) }}>
          {items
            .filter((it) => !it.dock)
            .map((it) => (
              <ItemView key={it.id} it={it} rt={rt} />
            ))}
        </div>
        {items
          .filter((it) => it.dock)
          .map((it) => {
            const b = rt.boxOf(it.id) ?? it;
            return (
              <div
                key={it.id}
                data-docked=""
                data-id={it.id}
                style={{
                  position: 'absolute',
                  left: b.x,
                  top: b.y,
                  width: b.w,
                  height: b.h,
                  borderRadius: 24,
                  background: 'var(--panel)',
                  boxShadow: '0 0 0 1px var(--pline)',
                }}
              />
            );
          })}
        {root && <HandlesOverlay runtime={rt} {...spec.overlay} />}
      </div>
      {label && <figcaption style={{ fontSize: 11, color: 'rgb(var(--ink) / 0.75)' }}>{label}</figcaption>}
    </figure>
  );
}

/** A labelled grid of boards. */
export function Gallery({ tiles, cols = 3 }: { tiles: Array<{ label: string; spec: TileSpec }>; cols?: number }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, max-content)`, gap: 16, alignItems: 'start' }}>
      {tiles.map((t) => (
        <StoryBoard key={t.label} spec={t.spec} label={t.label} />
      ))}
    </div>
  );
}
