// Two independent boards side by side: each has its own store, registry, runtime, camera, selection and undo history.
// Changing one never touches the other, which proves the kit keeps no global board state.
import { useCallback, useState } from 'react';
import type { BoardRuntime } from 'jody-kit/board';
import { dropInBoard, notesBoard } from '../../fixtures/boards/scenarios';
import { PlaygroundBoard } from '../board/PlaygroundBoard';
import { fitFree } from './MasterBoard';

const FILL = { position: 'absolute', inset: 0 } as const;
const BOARDS = [
  { id: 'a', fixture: notesBoard() },
  { id: 'b', fixture: dropInBoard() },
];

function Side({ id, fixture }: (typeof BOARDS)[number]) {
  const [sel, setSel] = useState<readonly string[]>([]);
  const [rt, setRt] = useState<BoardRuntime | null>(null);
  const onReady = useCallback((r: BoardRuntime) => {
    setRt(r);
    requestAnimationFrame(() => fitFree(r, null, { maxZoom: 0.9 }));
  }, []);
  return (
    <div className="flex min-h-0 flex-col gap-2">
      <div className="flex items-center gap-2 text-[12.5px] text-ink-2">
        <strong className="text-ink">Board {id.toUpperCase()}</strong>
        <span>{fixture.title}</span>
        <span className="ml-auto" data-pg-selection={id}>
          {sel.length} selected
        </span>
        <button
          type="button"
          className="focus-ring rounded-full px-2 py-0.5 ring-1 ring-[var(--pline)] hover:bg-paper-2"
          onClick={() => rt?.undo()}
        >
          Undo
        </button>
      </div>
      <div
        className="relative min-h-[420px] flex-1 overflow-hidden rounded-2xl bg-[var(--canvas)] ring-1 ring-[var(--pline)]"
        data-pg={`board-${id}`}
      >
        <PlaygroundBoard
          items={fixture.items}
          onReady={onReady}
          onSelectionChange={setSel}
          aria-label={`Board ${id.toUpperCase()}`}
          style={FILL}
        />
      </div>
    </div>
  );
}

export function TwoBoards() {
  return (
    <section className="grid h-full min-h-[480px] gap-4 md:grid-cols-2" data-pg="two-boards">
      {BOARDS.map((b) => (
        <Side key={b.id} {...b} />
      ))}
    </section>
  );
}
