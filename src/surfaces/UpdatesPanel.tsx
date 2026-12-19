import type { ReactNode } from 'react';
import { RadioGroup } from '../forms/RadioGroup';
import { useControllable } from '../internal/controllable';
import { cx } from '../internal/cx';
import { FilterChip } from '../primitives/FilterChip';
import { Skeleton } from '../primitives/Skeleton';
import { Toggle } from '../primitives/Toggle';
import { EmptyState } from '../primitives/EmptyState';
import { Notice } from '../feedback/Notice';

/** One shipped change in the changelog. */
export interface UpdateItem {
  /** Stable id, passed to the callbacks. */
  id: string;
  /** Group the entry sits under (Canvas, Cards, Look...). */
  category: string;
  /** Short title. */
  title: string;
  /** Display date, for example `Dec 18`. */
  date: string;
  /** Short reference such as `D-92`. */
  ref?: string;
  /** What it does now. */
  now: string;
  /** What it did before. */
  before?: string;
  /** `toggle` has a switch, `choice` a set of options, `built` is part of the base and gets a badge. */
  kind: 'toggle' | 'choice' | 'built';
  /** Switch state for `toggle`. Defaults to on. */
  enabled?: boolean;
  /** Options for `choice`, as `[value, label]` pairs. A value of `none` counts as off. */
  options?: ReadonlyArray<readonly [string, string]>;
  /** Selected option for `choice`. */
  value?: string;
}

export interface UpdatesPanelLabels {
  /** Intro line above the filters (hidden in compact mode). */
  intro?: string;
  /** Text of the "all categories" chip. */
  all?: string;
  /** Prefix of the reset button, followed by the count of switched-off entries. */
  resetAll?: (offCount: number) => string;
  /** Label before the current text. */
  now?: string;
  /** Label before the old text. */
  before?: string;
  /** Badge on entries with no switch. */
  builtIn?: string;
  /** Message when there are no entries. */
  empty?: string;
  /** Accessible name of the category filter group. */
  filters?: string;
  /** Text of the retry button in the error state. */
  retry?: string;
}

export interface UpdatesPanelProps {
  /** The entries, newest first within each category. */
  updates: ReadonlyArray<UpdateItem>;
  /** Category order. Defaults to the order of first appearance. */
  categories?: ReadonlyArray<string>;
  /** Selected category (controlled). `All` shows everything. */
  category?: string;
  /** Called when a category chip is picked. */
  onCategoryChange?: (category: string) => void;
  /** A switch was flipped. */
  onToggle?: (id: string, next: boolean) => void;
  /** An option was picked. */
  onChoose?: (id: string, value: string) => void;
  /** The "turn everything back on" button was pressed. It shows only while something is off. */
  onResetAll?: () => void;
  /** Compact look for floating windows: no intro line. */
  compact?: boolean;
  /** Shows placeholders. */
  loading?: boolean;
  /** Shows this message instead of the list. */
  error?: ReactNode;
  /** Called by the retry button in the error state. */
  onRetry?: () => void;
  /** Visible strings. */
  labels?: UpdatesPanelLabels;
  /** Extra classes on the root. */
  className?: string;
}

const isOn = (u: UpdateItem) =>
  u.kind === 'toggle' ? u.enabled !== false : u.kind === 'choice' ? u.value !== 'none' : true;

function Entry({
  u,
  labels,
  onToggle,
  onChoose,
}: {
  u: UpdateItem;
  labels: UpdatesPanelLabels;
  onToggle?: UpdatesPanelProps['onToggle'];
  onChoose?: UpdatesPanelProps['onChoose'];
}) {
  const on = isOn(u);
  return (
    <li
      data-jk-part="entry"
      data-on={on ? 'true' : 'false'}
      className="flex gap-4 border-b border-line py-3.5 last:border-0"
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <b className="text-[14px] font-semibold text-ink">{u.title}</b>
          <span className="text-[11.5px] text-ink-3">{u.ref ? `${u.date} · ${u.ref}` : u.date}</span>
        </div>
        <p className={cx('m-0 mt-1 text-[13px]', on ? 'text-ink' : 'text-ink-3 line-through decoration-ink-4')}>
          <span className="mr-1 text-[12px] font-semibold text-acc-ink no-underline">{labels.now}</span>
          {u.now}
        </p>
        {u.before ? (
          <p className={cx('m-0 mt-0.5 text-[13px]', on ? 'text-ink-3' : 'text-ink')}>
            <span className="mr-1 text-[12px] font-semibold text-ink-3">{labels.before}</span>
            {u.before}
          </p>
        ) : null}
        {u.kind === 'choice' && u.options ? (
          <div className="mt-2">
            <RadioGroup
              variant="choice"
              label={u.title}
              value={u.value ?? null}
              options={u.options.map(([value, label]) => ({ value, label }))}
              onChange={(v) => onChoose?.(u.id, v)}
            />
          </div>
        ) : null}
      </div>
      <div className="flex min-w-[52px] flex-none items-start justify-end whitespace-nowrap pt-0.5">
        {u.kind === 'toggle' ? (
          <Toggle label={u.title} checked={u.enabled !== false} onChange={(v) => onToggle?.(u.id, v)} />
        ) : null}
        {u.kind === 'built' ? (
          <span className="rounded-full border border-line px-2 py-0.5 text-[11.5px] text-ink-3">{labels.builtIn}</span>
        ) : null}
      </div>
    </li>
  );
}

/**
 * The Updates list (jody-app `settings/Updates.jsx`): everything shipped, grouped by category, with a switch to bring the
 * old behavior back. Data and switch state come from props; the app owns storage.
 */
export function UpdatesPanel({
  updates,
  categories,
  category: categoryProp,
  onCategoryChange,
  onToggle,
  onChoose,
  onResetAll,
  compact = false,
  loading = false,
  error,
  onRetry,
  labels,
  className,
}: UpdatesPanelProps) {
  const L: Required<Omit<UpdatesPanelLabels, 'filters' | 'retry'>> & UpdatesPanelLabels = {
    intro: 'Everything we shipped. Switch an update off to see how it was before.',
    all: 'All',
    resetAll: (n) => `Turn everything back on (${n} off)`,
    now: 'Now',
    before: 'Before',
    builtIn: 'Built in',
    empty: 'No updates yet.',
    ...labels,
  };
  const [category, setCategory] = useControllable<string>({
    value: categoryProp,
    defaultValue: L.all,
    onChange: onCategoryChange,
  });
  const present = Array.from(new Set(updates.map((u) => u.category)));
  const ordered = categories
    ? [...categories.filter((c) => present.includes(c)), ...present.filter((c) => !categories.includes(c))]
    : present;
  const shown = category === L.all ? ordered : ordered.filter((c) => c === category);
  const off = updates.filter((u) => u.kind !== 'built' && !isOn(u)).length;
  return (
    <div data-jk="updates-panel" data-compact={compact ? '' : undefined} className={className}>
      {!compact ? <p className="m-0 mb-4 text-[13.5px] text-ink-2">{L.intro}</p> : null}
      {error ? (
        <Notice tone="danger" action={onRetry ? { label: L.retry ?? 'Try again', onClick: onRetry } : undefined}>
          {error}
        </Notice>
      ) : loading ? (
        <div role="status" aria-label="Loading updates" className="flex flex-col gap-3">
          <Skeleton shape="block" height={30} width="60%" />
          <Skeleton shape="block" height={140} />
        </div>
      ) : !updates.length ? (
        <EmptyState description={L.empty} />
      ) : (
        <>
          <div role="group" aria-label={L.filters ?? 'Categories'} className="mb-4 flex flex-wrap items-center gap-1.5">
            {[L.all, ...ordered].map((c) => (
              <FilterChip key={c} size={28} selected={category === c} onSelectedChange={() => setCategory(c)}>
                {c}
              </FilterChip>
            ))}
            {off > 0 && onResetAll ? (
              <button
                type="button"
                onClick={onResetAll}
                className="tap focus-ring ml-auto min-h-[30px] rounded-full px-3 text-[12.5px] font-medium text-acc-ink hover:underline"
              >
                {L.resetAll(off)}
              </button>
            ) : null}
          </div>
          {shown.map((c) => (
            <section key={c} aria-label={c} className="mb-5">
              <h3 className="m-0 mb-1 text-[12.5px] font-semibold text-ink-3">{c}</h3>
              <ul className="m-0 list-none rounded-2xl border border-line bg-paper px-4 py-0">
                {updates
                  .filter((u) => u.category === c)
                  .map((u) => (
                    <Entry key={u.id} u={u} labels={L} onToggle={onToggle} onChoose={onChoose} />
                  ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
