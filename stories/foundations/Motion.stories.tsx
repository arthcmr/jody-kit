import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { DUR, DURATION, EASING } from 'jody-kit/tokens';
import { Page, Section } from './_shared';

// Full class names written out so Tailwind sees them.
const ANIMS = [
  ['anim-pop', 'A card or sticker appears, 420 ms, overshoot'],
  ['anim-sticker', 'A sticker lands, 520 ms'],
  ['anim-fade-up', 'Toasts and floating bars, 260 ms'],
  ['anim-fade-down', 'Menus under a button, 320 ms'],
  ['anim-slide-in', 'Side panels, 220 ms'],
  ['anim-row-in', 'A list row opens, 520 ms'],
  ['anim-grow-x', 'A progress line grows, 900 ms'],
  ['anim-poof', 'Leaves with a blur, 240 ms, stays gone'],
  ['anim-fade-out', 'Fades away, 280 ms, stays gone'],
  ['anim-fade-in', 'Fades in, 160 ms (new in the kit)'],
  ['anim-dockin', 'A window settles into its dock slot, 260 ms'],
  ['anim-shake', 'An input the timer cannot read, 220 ms'],
  ['anim-pulse', 'A ring in the accent color, loop'],
  ['anim-pulse-warn', 'A ring in warning orange, loop'],
  ['anim-mic-live', 'A ring in recording red, loop'],
] as const;

function Tile({ cls, note }: { cls: string; note: string }) {
  const [n, setN] = useState(0);
  return (
    <div className="flex w-[210px] flex-col gap-2" data-anim={cls}>
      <div className="grid h-24 place-items-center rounded-[14px] border border-pline bg-panel2">
        <div key={n} className={`${cls} grid h-12 w-16 place-items-center rounded-[10px] bg-panel text-[11px] font-semibold text-ink shadow-card`}>
          Jody
        </div>
      </div>
      <div className="flex items-center justify-between gap-2">
        <code className="text-[12px] font-semibold text-ink">{cls}</code>
        <button type="button" className="rounded-md border border-pline bg-panel px-2 py-0.5 text-[11px] text-ink hover:bg-panel2" onClick={() => setN((v) => v + 1)}>
          Replay
        </button>
      </div>
      <div className="text-[11px] leading-snug text-mute">{note}</div>
    </div>
  );
}

function Ease({ name, curve }: { name: string; curve: string }) {
  const [on, setOn] = useState(false);
  return (
    <button type="button" className="block w-full text-left" onClick={() => setOn((v) => !v)} data-ease={name}>
      <div className="flex items-center gap-3 py-1.5">
        <span className="w-[72px] text-[12px] font-semibold text-ink">{name}</span>
        <span className="relative h-3 w-[320px] rounded-full bg-chip">
          <span className="absolute left-0 top-0 h-3 w-3 rounded-full bg-acc" style={{ transform: on ? 'translateX(308px)' : 'none', transition: `transform 900ms ${curve}` }} />
        </span>
        <span className="text-[11px] text-mute">{curve}</span>
      </div>
    </button>
  );
}

function Motion() {
  return (
    <Page>
      <Section title="Animation classes" note="Always-on classes from base/animations.css. Replay remounts the tile. With reduced motion on, durations drop to 1 ms and loops stop.">
        <div className="flex flex-wrap gap-x-5 gap-y-6">
          {ANIMS.map(([c, n]) => (
            <Tile key={c} cls={c} note={n} />
          ))}
        </div>
      </Section>
      <Section title="Easings" note="Click a row to play it. Same curves as --ease-* in tokens.css and EASING in motion.ts.">
        {Object.entries(EASING).map(([k, v]) => (
          <Ease key={k} name={k} curve={v} />
        ))}
      </Section>
      <Section title="Durations" note="--dur-fast, --dur, --dur-slow and --dur-mode, then every named duration in motion.ts.">
        <div className="flex flex-wrap gap-2 text-[12px]">
          {Object.entries(DUR).map(([k, v]) => (
            <span key={k} className="rounded-full border border-pline bg-panel px-3 py-1 text-ink" data-dur={k}>
              {k} {v} ms
            </span>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-x-6 gap-y-1 text-[12px] text-ink-2">
          {Object.entries(DURATION).map(([k, v]) => (
            <div key={k} className="flex justify-between border-b border-pline py-0.5">
              <span>{k}</span>
              <span className="tabular-nums text-mute">{v} ms</span>
            </div>
          ))}
        </div>
      </Section>
    </Page>
  );
}

const meta = { title: 'Foundations/Motion', component: Motion, parameters: { layout: 'fullscreen' } } satisfies Meta<typeof Motion>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Each animation class, the easings and the durations. */
export const Default: Story = {};
