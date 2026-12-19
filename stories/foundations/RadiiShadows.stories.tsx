import type { Meta, StoryObj } from '@storybook/react-vite';
import { Page, Section, useCssVar } from './_shared';

const RADII = [
  ['--rad-card', 'Cards and widgets', 'rounded-card'],
  ['--rad-small', 'Cards inside cards', 'rounded-small'],
  ['--rad-zone', 'Templates, Links, calendar, sections', 'rounded-zone'],
  ['--rad-sticky', 'Stickies', 'rounded-sticky'],
  ['--rad-chrome', 'Toolbar, top bar, side panels', 'rounded-chrome'],
  ['--rad-pop', 'Menus', 'rounded-pop'],
] as const;

const KIT_RADII = [
  ['--radius-2xs', 'rounded-sm'],
  ['--radius-xs', 'rounded'],
  ['--radius-sm', 'rounded-md'],
  ['--radius', 'rounded-lg'],
  ['--radius-lg', 'rounded-xl'],
  ['--radius-xl', 'rounded-2xl'],
] as const;

const SHADOWS = [
  ['--shadow-card', 'shadow-card', 'Settings cards'],
  ['--shadow-pop', 'shadow-pop', 'Popovers, menus'],
  ['--sh', 'shadow-sh', 'Panels (jk-panel)'],
  ['--card-out', 'shadow-card-out', 'Lab card drop shadow'],
  ['--chrome-out', 'shadow-chrome', 'Floating chrome'],
] as const;

function Radius({ name, label, cls }: { name: string; label: string; cls: string }) {
  const value = useCssVar(name);
  return (
    <div className="w-[170px]" data-token={name}>
      <div className={`h-24 border border-pline bg-panel ${cls}`} />
      <div className="mt-2 text-[12px] font-semibold text-ink">{name}</div>
      <div className="text-[11px] text-mute">
        {value} · .{cls}
      </div>
      <div className="text-[11px] text-mute">{label}</div>
    </div>
  );
}

function Shadow({ name, cls, label }: { name: string; cls: string; label: string }) {
  return (
    <div className="w-[170px]" data-token={name}>
      <div className={`h-24 rounded-card bg-panel ${cls}`} />
      <div className="mt-2 text-[12px] font-semibold text-ink">{name}</div>
      <div className="text-[11px] text-mute">.{cls}</div>
      <div className="text-[11px] text-mute">{label}</div>
    </div>
  );
}

function RadiiShadows() {
  return (
    <Page>
      <Section title="Board radii" note="Set by the lab card look and changed in the Design area through applyDesignVars. Corners are squircles (corner-shape) where the browser supports it.">
        <div className="flex flex-wrap gap-5">
          {RADII.map(([n, l, c]) => (
            <Radius key={n} name={n} label={l} cls={c} />
          ))}
        </div>
      </Section>
      <Section title="Kit radii" note="The rounded-* scale mapped to variables, as in the alvo preset.">
        <div className="flex flex-wrap gap-5">
          {KIT_RADII.map(([n, c]) => (
            <Radius key={n} name={n} label="" cls={c} />
          ))}
        </div>
      </Section>
      <Section title="Shadows" note="Dark mode scales the card shadow by --sh-k (6.5) so it still reads on the dark canvas.">
        <div className="flex flex-wrap gap-6 pb-4">
          {SHADOWS.map(([n, c, l]) => (
            <Shadow key={n} name={n} cls={c} label={l} />
          ))}
        </div>
      </Section>
      <Section title="Inner light" note="--card-in, the soft light at the top and shade at the bottom of a lab card, shown here on a card that carries data-card.">
        <div>
          <div className="h-24 w-[170px] rounded-card bg-panel" style={{ boxShadow: 'var(--card-in), var(--card-out)' }} />
        </div>
      </Section>
    </Page>
  );
}

const meta = { title: 'Foundations/Radii and shadows', component: RadiiShadows, parameters: { layout: 'fullscreen' } } satisfies Meta<typeof RadiiShadows>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Board radii, the rounded scale and the shadows. */
export const Default: Story = {};
