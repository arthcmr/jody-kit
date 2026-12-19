// A FullBoard with every kit widget and a few items, loaded lazily (it is the heaviest subpath). Its classes are in the
// full CSS (app.css). scripts/test-consumers.mjs mounts it headless and asserts there are no console errors.
import './app.css';
import { createMemoryStore } from 'jody-kit/board';
import { FullBoard, allWidgets } from 'jody-kit/board/full';
import { dataWidgets } from 'jody-kit/widgets';

const NOW = Date.UTC(2026, 11, 18, 17, 0, 0);
const kpi = dataWidgets.find((d) => d.type === 'widget-kpi').sample('kpi', NOW);
const items = () => [
  {
    id: 's1',
    type: 'sticky',
    x: 40,
    y: 40,
    w: 200,
    h: 160,
    by: 'you',
    data: { text: 'Try the shorter onboarding', color: 'butter', colorSet: true },
  },
  {
    id: 's2',
    type: 'sticky',
    x: 280,
    y: 40,
    w: 200,
    h: 160,
    by: 'you',
    data: { text: 'Follow up on the venue quote', color: 'pink', colorSet: true },
  },
  {
    id: 'doc',
    type: 'doc',
    x: 40,
    y: 260,
    w: 300,
    h: 300,
    by: 'you',
    data: { title: 'Roadmap', kind: 'markdown', text: '# Roadmap\nA short draft.' },
  },
  { id: 'kpi', type: 'widget-kpi', x: 400, y: 260, w: kpi.w, h: kpi.h, by: 'jody', data: kpi.data },
];

export default function BoardSmoke() {
  const store = createMemoryStore(items());
  return (
    <div data-board-smoke="loaded" style={{ position: 'relative', width: '100%', height: 600 }}>
      <FullBoard
        store={store}
        widgets={allWidgets}
        now={() => NOW}
        timeZone="UTC"
        defaultCamera={{ x: 20, y: 20, z: 0.8 }}
        style={{ position: 'absolute', inset: 0 }}
        aria-label="Smoke board"
      />
    </div>
  );
}
