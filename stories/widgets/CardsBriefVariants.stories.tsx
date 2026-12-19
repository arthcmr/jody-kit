// The other variants of cursors/TestCard.jsx (state, buttons, credit, flight). In jody-app they are Cursor lab studies,
// not product: they are kept here as example components around BriefCard, with their own scoped CSS, and are not exported
// from the kit. Hex values are the originals' (test content).
import { useState, type ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { IconCommandKey } from 'jody-kit/icons';
import { BriefCard, type BriefItem } from 'jody-kit/widgets';

const ITEMS: BriefItem[] = [
  { id: 'a', title: 'Budget sign-off', meta: 'From Maya · Finance', kind: 'email', action: 'Approve' },
  { id: 'b', title: 'Investor update draft', meta: 'Ready for review', kind: 'email', action: 'Open' },
  { id: 'c', title: 'Thursday 1:1 clash', meta: 'Two meetings at 3pm', kind: 'calendar', action: 'Fix' },
];
const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'email', label: 'Email' },
  { key: 'calendar', label: 'Calendar' },
];

const SCSS = `
.vx-st{position:relative;height:100%;width:100%}
.vx-st>.lbl{position:absolute;left:4px;bottom:100%;margin-bottom:24px;font:600 13px var(--font-sans);color:var(--mute);white-space:nowrap}
.vx-st>.lbl b{color:#1180FF;font-weight:600}
.vx-st[data-st=hover] .jk-brief,.vx-st[data-st=pressed] .jk-brief{box-shadow:var(--card-out)}
.vx-st[data-st=pressed] .jk-brief{transform:scale(.985)}
.vx-st svg.arcs{position:absolute;inset:0;overflow:visible;pointer-events:none;width:100%;height:100%}
.vx-bt{position:relative;height:100%;width:100%;box-sizing:border-box;border-radius:var(--rad-card,28px);padding:22px;background:var(--panel);box-shadow:var(--card-out);display:flex;flex-direction:column;gap:12px;overflow:hidden;font-family:var(--font-sans);user-select:none}
.vx-bt h4{margin:0 0 2px;font:600 15px/1.2 var(--font-sans);color:var(--inkp)}
.vx-bt h4 small{display:block;font:400 12.5px/1.3 var(--font-sans);color:var(--mute);margin-top:3px}
.vx-fb{position:relative;display:flex;align-items:center;gap:12px;height:46px;padding:0 15px;border-radius:11px;border:1.5px solid transparent;background:#fff;color:#434343;font:600 15px 'DM Sans','Inter',system-ui,sans-serif;text-align:left;transition:background .14s,box-shadow .14s,border-color .14s,color .14s,transform .1s,gap .14s;cursor:pointer}
.vx-fb i{font-style:normal;font-size:19px;line-height:1;width:20px;text-align:center}
.vx-fb .tag{margin-left:auto;font:500 11px var(--font-sans);color:#b0b0b0}
.vx-fb[data-d='2']{box-shadow:inset 0 0 2px rgba(0,0,0,.12)}
.vx-fb[data-d='3']{border-color:#f2f2f2;box-shadow:inset 0 -.8px 1px #fff,inset 0 0 2px rgba(0,0,0,.12)}
.vx-fb[data-h='4']:hover{background:#f7f7f7;border-color:transparent;box-shadow:inset 0 0 2px rgba(0,0,0,.12)}
.vx-fb[data-h='5']:hover{border-color:#f2f2f2;background:linear-gradient(0deg,rgba(0,0,0,.02) 0%,rgba(0,0,0,0) 84%),#fff;box-shadow:inset 0 -.8px 1px #fff,inset 0 0 2px rgba(0,0,0,.12)}
.vx-fb[data-h='6']:hover{border-color:transparent;color:#000;gap:6px;background:linear-gradient(0deg,rgba(255,255,255,0) 0%,rgba(255,255,255,.14) 84%),linear-gradient(0deg,rgba(0,0,0,.06) 0%,rgba(0,0,0,0) 84%),#fff;box-shadow:inset 0 1.5px 2px #fff,inset 0 2.5px 2px rgba(158,158,158,.14),inset 0 -.8px 1px #fff,inset 0 -1px 3px rgba(0,0,0,.18)}
.vx-fb:active{transform:scale(.985)}
.vx-cr{position:relative;height:100%;width:100%;box-sizing:border-box;border-radius:18px;display:grid;place-items:center;user-select:none;font:600 24px/normal 'DM Sans',var(--font-sans),sans-serif;color:#434343;white-space:nowrap;--b:#fff;--bp:#F7F7F7;background:linear-gradient(0deg,rgba(0,0,0,.02) 0%,rgba(0,0,0,0) 84.211%),var(--b);box-shadow:inset 0 0 0 1px #E5E5E5;transition:background-color .12s,box-shadow .12s}
.vx-cr[data-tone=grey]{--b:#F2F2F2;--bp:#EDEDED}
.vx-cr::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;box-shadow:inset 0 -0.8px 1px 0 #fff,inset 0 0 2px 0 rgba(0,0,0,.12)}
.vx-cr[data-st=hover]{box-shadow:none;background:linear-gradient(0deg,rgba(255,255,255,0) 0%,rgba(255,255,255,.14) 84.211%),linear-gradient(0deg,rgba(0,0,0,.06) 0%,rgba(0,0,0,0) 84.211%),var(--b)}
.vx-cr[data-st=hover]::after{box-shadow:inset 0 1.5px 2px 0 #fff,inset 0 2.5px 2px 0 rgba(158,158,158,.14),inset 0 -0.8px 1px 0 #fff,inset 0 -1px 3px 0 rgba(0,0,0,.18)}
.vx-cr[data-st=pressed]{box-shadow:none;background:linear-gradient(0deg,rgba(0,0,0,.02) 0%,rgba(0,0,0,0) 84.211%),var(--bp)}
.vx-fl{position:relative;height:100%;width:100%;box-sizing:border-box;border-radius:32px;background:#fff;display:flex;align-items:center;justify-content:center;padding:0 40px;user-select:none}
.vx-fl .cap{position:absolute;left:4px;bottom:calc(100% + 10px);font:600 15px/1 var(--font-sans);color:#8b8b8b;white-space:nowrap;pointer-events:none}
.vx-fb2{all:unset;box-sizing:border-box;position:relative;flex:1;min-width:0;max-width:100%;height:76px;max-height:100%;border-radius:18px;display:flex;align-items:center;gap:20px;padding:14px 24px;cursor:pointer;font:600 24px/normal 'DM Sans',var(--font-sans),sans-serif;color:#434343;white-space:nowrap;overflow:hidden;background:#fff;transition:background .12s,box-shadow .12s,gap .12s,color .12s}
.vx-fb2 svg{flex:none;width:33px;height:33px}
.vx-fb2::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;transition:box-shadow .12s}
.vx-fb2[data-d="2"]::after{box-shadow:inset 0 0 2px 0 rgba(0,0,0,.12)}
.vx-fb2[data-d="3"]{box-shadow:inset 0 0 0 2px #F2F2F2}
.vx-fb2[data-d="3"]::after{box-shadow:inset 0 -0.8px 1px 0 #fff,inset 0 0 2px 0 rgba(0,0,0,.12)}
.vx-fb2[data-h="1"]:hover{background:#F7F7F7;box-shadow:none}
.vx-fb2[data-h="1"]:hover::after{box-shadow:inset 0 0 2px 0 rgba(0,0,0,.12)}
.vx-fb2[data-h="2"]:hover{background:linear-gradient(0deg,rgba(0,0,0,.02) 0%,rgba(0,0,0,0) 84.211%),#fff;box-shadow:inset 0 0 0 2px #F2F2F2}
.vx-fb2[data-h="2"]:hover::after{box-shadow:inset 0 -0.8px 1px 0 #fff,inset 0 0 2px 0 rgba(0,0,0,.12)}
.vx-fb2[data-h="3"]:hover{background:linear-gradient(0deg,rgba(255,255,255,0) 0%,rgba(255,255,255,.14) 84.211%),linear-gradient(0deg,rgba(0,0,0,.06) 0%,rgba(0,0,0,0) 84.211%),#fff;box-shadow:none;color:#000;gap:10px}
.vx-fb2[data-h="3"]:hover::after{box-shadow:inset 0 1.5px 2px 0 #fff,inset 0 2.5px 2px 0 rgba(158,158,158,.14),inset 0 -0.8px 1px 0 #fff,inset 0 -1px 3px 0 rgba(0,0,0,.18)}
.vx-fb2:active{transform:scale(.995)}
`;

function Styles({ children }: { children: ReactNode }) {
  return (
    <>
      <style>{SCSS}</style>
      {children}
    </>
  );
}

/** A quarter-circle arc around one corner of a w by h card with radius r, `gap` out. */
function cornerArc(w: number, h: number, r: number, gap: number, k: 'nw' | 'ne' | 'sw' | 'se'): string {
  const q = r + gap;
  const cx = k.includes('e') ? w - r : r;
  const cy = k.includes('s') ? h - r : r;
  const a0 = { se: 0, sw: 90, nw: 180, ne: 270 }[k] * (Math.PI / 180);
  const P = (a: number) => `${(cx + q * Math.cos(a)).toFixed(1)} ${(cy + q * Math.sin(a)).toFixed(1)}`;
  return `M${P(a0)}A${q} ${q} 0 0 1 ${P(a0 + Math.PI / 2)}`;
}

function StateCard({ st }: { st: 'default' | 'hover' | 'pressed' }) {
  const held = st === 'pressed';
  return (
    <Styles>
      <div className="vx-st" data-st={st}>
        <span className="lbl">
          <b>{st === 'default' ? 'Default' : st === 'hover' ? 'Hover' : 'Pressed'}</b>
        </span>
        <BriefCard filters={FILTERS} items={ITEMS} timeLabel="Today · 9:41" cta={{ label: 'Start my brief' }} />
        {st !== 'default' && (
          <svg className="arcs" aria-hidden>
            {(['nw', 'ne', 'sw', 'se'] as const).map((k) => (
              <path
                key={k}
                d={cornerArc(340, 440, 28, held ? 3 : 14, k)}
                fill="none"
                stroke={held ? '#1180FF' : '#D7D7D7'}
                strokeWidth={held ? 5 : 4}
                strokeLinecap="round"
              />
            ))}
          </svg>
        )}
      </div>
    </Styles>
  );
}

const HOVER_NAME: Record<string, string> = { '4': 'Grey fill', '5': 'Outline, soft fade', '6': 'Raised' };
function ButtonCard({ hover }: { hover: '4' | '5' | '6' }) {
  return (
    <Styles>
      <section className="vx-bt" aria-label="Button hover study">
        <h4>
          Hover {hover}: {HOVER_NAME[hover]}
          <small>Rest: designs 1, 2 and 3. Point at a button for hover {hover}, press for pressed.</small>
        </h4>
        {(['1', '2', '3'] as const).map((d) => (
          <button key={d} type="button" className="vx-fb" data-d={d} data-h={hover}>
            <i>⌘</i>
            Find me a cheap flight
            <span className="tag">{d}</span>
          </button>
        ))}
      </section>
    </Styles>
  );
}

function CreditCard({ tone, st }: { tone: 'white' | 'grey'; st: 'default' | 'hover' | 'pressed' }) {
  const [hov, setHov] = useState(false);
  const shown = st === 'default' && hov ? 'hover' : st;
  return (
    <Styles>
      <div
        className="vx-cr"
        data-tone={tone}
        data-st={shown}
        onPointerEnter={() => setHov(true)}
        onPointerLeave={() => setHov(false)}
      >
        Add Credit
      </div>
    </Styles>
  );
}

function FlightCard({ rest, hover }: { rest: 1 | 2 | 3; hover: 1 | 2 | 3 }) {
  return (
    <Styles>
      <section className="vx-fl" aria-label={`Rest ${rest}, hover ${hover}`}>
        <span className="cap">
          Rest {rest} · Hover {hover}
        </span>
        <button type="button" className="vx-fb2" data-d={rest} data-h={hover}>
          <IconCommandKey size={33} />
          Find me a cheap flight
        </button>
      </section>
    </Styles>
  );
}

// The app's accent blue (#1180ff, white on #0b99ff) is below 4.5:1; the colours come straight from the lab study, so only that rule is off.
const ACCENT_CONTRAST_KNOWN = { a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } } };

const meta = {
  title: 'Widgets/Cards/BriefCard variants',
  parameters: {
    layout: 'padded',
    ...ACCENT_CONTRAST_KNOWN,
    docs: {
      description: {
        component:
          'Lab studies from cursors/TestCard.jsx, kept as examples around BriefCard. Not part of the kit exports.',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const frame = (w: number, h: number, children: ReactNode, mt = 0, key?: string) => (
  <div key={key} style={{ width: w, height: h, marginTop: mt }}>
    {children}
  </div>
);

export const StateDefault: Story = { render: () => frame(340, 440, <StateCard st="default" />, 40) };
export const StateHover: Story = { render: () => frame(340, 440, <StateCard st="hover" />, 40) };
export const StatePressed: Story = { render: () => frame(340, 440, <StateCard st="pressed" />, 40) };
export const ButtonsHover4: Story = { render: () => frame(340, 260, <ButtonCard hover="4" />) };
export const ButtonsHover5: Story = { render: () => frame(340, 260, <ButtonCard hover="5" />) };
export const ButtonsHover6: Story = { render: () => frame(340, 260, <ButtonCard hover="6" />) };
export const CreditWhite: Story = {
  render: () => (
    <div className="flex gap-6">
      {(['default', 'hover', 'pressed'] as const).map((st) =>
        frame(240, 76, <CreditCard tone="white" st={st} />, 0, st),
      )}
    </div>
  ),
};
export const CreditGrey: Story = {
  render: () => (
    <div className="flex gap-6">
      {(['default', 'hover', 'pressed'] as const).map((st) =>
        frame(240, 76, <CreditCard tone="grey" st={st} />, 0, st),
      )}
    </div>
  ),
};
export const Flight: Story = {
  render: () => (
    <div className="flex flex-col gap-14 pt-6">
      {([1, 2, 3] as const).map((r) => frame(592, 148, <FlightCard rest={r} hover={r} />, 0, String(r)))}
    </div>
  ),
};
