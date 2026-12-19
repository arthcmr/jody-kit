import type { Meta, StoryObj } from '@storybook/react-vite';
import { SECTION_FILLS, SECTION_STROKE_HEX, STICKERS, STICKY_COLORS, STICKY_ORDER } from 'jody-kit/tokens';
import { Page, Section } from './_shared';

// Some palette entries (white on orange, Jody's own inks) are fidelity values and under AA; only color-contrast is relaxed.
const KNOWN = { a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } } };

function StickyPalette() {
  return (
    <Page>
      <Section title="Sticky colors" note="Picker order (D-57). Stickies keep their paper colors in dark mode. Each has a fill, a deeper edge and ink; keys are what stored boards use.">
        <div className="flex flex-wrap gap-4">
          {STICKY_ORDER.map((key) => {
            const c = STICKY_COLORS[key];
            return (
              <div key={key} className="w-[150px]" data-sticky={key}>
                <div className="flex h-[104px] flex-col justify-between rounded-sticky p-3 text-[13.5px]" style={{ background: c.bg, border: `1px solid ${c.edge}`, color: c.ink }}>
                  <span className="font-medium">{c.name}</span>
                  <span className="text-[11px] font-semibold opacity-80">Call the studio</span>
                </div>
                <div className="mt-1.5 text-[12px] font-semibold text-ink">{key}</div>
                <div className="text-[11px] text-mute">
                  {c.bg} · {c.edge} · {c.ink}
                </div>
              </div>
            );
          })}
        </div>
      </Section>

      <Section title="Stickers" note="Round badges you stick on a card. The question sticker breathes between orange and ink.">
        <div className="flex flex-wrap gap-4">
          {Object.entries(STICKERS).map(([key, s]) => (
            <div key={key} className="w-[88px] text-center" data-sticker={key}>
              <div className="mx-auto h-12 w-12 rounded-full" style={{ background: s.bg }} />
              <div className="mt-1.5 text-[12px] font-semibold text-ink">{key}</div>
              <div className="text-[11px] text-mute">{s.label}</div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Section strokes" note="Grey follows the theme's lines; ink follows the theme's ink. The others are Figma's.">
        <div className="flex flex-wrap gap-4">
          {Object.entries(SECTION_STROKE_HEX).map(([key, hex]) => (
            <div key={key} className="w-[88px]" data-stroke={key}>
              <div className="h-14 rounded-[16px] bg-panel" style={{ border: `2px solid ${key === 'grey' ? 'var(--pline)' : key === 'ink' ? 'rgb(var(--ink))' : hex}` }} />
              <div className="mt-1.5 text-[12px] font-semibold text-ink">{key}</div>
              <div className="text-[11px] text-mute">{hex}</div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Section fills" note="White by default, or any #rrggbb from the custom picker.">
        <div className="flex flex-wrap gap-3">
          {SECTION_FILLS.map((hex) => (
            <div key={hex} className="w-[68px]">
              <div className="h-10 rounded-[10px] border border-pline" style={{ background: hex }} />
              <div className="mt-1 text-[11px] text-mute">{hex}</div>
            </div>
          ))}
        </div>
      </Section>
    </Page>
  );
}

const meta = { title: 'Foundations/Sticky palette', component: StickyPalette, parameters: { layout: 'fullscreen', ...KNOWN } } satisfies Meta<typeof StickyPalette>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Sticky colors, stickers, section strokes and fills. */
export const Default: Story = {};
