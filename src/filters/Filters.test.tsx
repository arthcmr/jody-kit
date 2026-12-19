import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DateRangePicker } from './DateRangePicker';
import { DebouncedSearchField } from './DebouncedSearchField';
import { FilterBar } from './FilterBar';
import { FilterChips } from './FilterChips';
import { emptyFilterState, type DateFilterValue, type FilterSchema, type FilterState } from './model';
import { RangeSlider } from './RangeSlider';
import { SortMenu } from './SortMenu';

afterEach(() => vi.useRealTimers());

describe('DebouncedSearchField', () => {
  it('commits after the pause, not on every key', () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    render(<DebouncedSearchField label="Search" delay={200} onChange={onChange} />);
    const box = screen.getByRole('searchbox');
    fireEvent.change(box, { target: { value: 'a' } });
    fireEvent.change(box, { target: { value: 'ab' } });
    act(() => void vi.advanceTimersByTime(199));
    expect(onChange).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(2));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('ab');
  });
  it('commits at once on Enter, on clear and when emptied', () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    const onSubmit = vi.fn();
    render(<DebouncedSearchField label="Search" onChange={onChange} onSubmit={onSubmit} />);
    const box = screen.getByRole('searchbox');
    fireEvent.change(box, { target: { value: 'hello' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(onChange).toHaveBeenLastCalledWith('hello');
    expect(onSubmit).toHaveBeenCalledWith('hello');
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(onChange).toHaveBeenLastCalledWith('');
    expect(box).toHaveValue('');
  });
  it('does not fire after unmount and follows the parent value', () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    const { rerender, unmount } = render(<DebouncedSearchField label="Search" value="x" onChange={onChange} />);
    rerender(<DebouncedSearchField label="Search" value="" onChange={onChange} />);
    expect(screen.getByRole('searchbox')).toHaveValue('');
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'late' } });
    unmount();
    act(() => void vi.advanceTimersByTime(1000));
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('FilterChips', () => {
  const options = [
    { value: 'a', label: 'Alpha', count: 3 },
    { value: 'b', label: 'Beta', count: 0 },
  ];
  it('toggles values, shows counts and clears', async () => {
    const onChange = vi.fn();
    const { rerender } = render(<FilterChips label="Kind" options={options} value={[]} onChange={onChange} />);
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /Alpha/ }));
    expect(onChange).toHaveBeenLastCalledWith(['a']);
    rerender(<FilterChips label="Kind" options={options} value={['a']} onChange={onChange} />);
    expect(screen.getByRole('button', { name: /Alpha/ })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });
  it('single select adds an All chip with the total', async () => {
    const onChange = vi.fn();
    render(<FilterChips label="Kind" multiple options={options} value={[]} onChange={onChange} />);
    expect(screen.queryByRole('button', { name: /All/ })).toBeNull();
    const single = render(
      <FilterChips label="One" multiple={false} options={options} value={['b']} onChange={onChange} />,
    );
    const group = within(single.getAllByRole('group', { name: 'One' })[0]!);
    expect(group.getByRole('button', { name: /All/ })).toHaveTextContent('3');
    await userEvent.click(group.getByRole('button', { name: /Alpha/ }));
    expect(onChange).toHaveBeenLastCalledWith(['a']);
    await userEvent.click(group.getByRole('button', { name: /All/ }));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });
  it('disables empty options when asked', () => {
    render(<FilterChips label="Kind" options={options} value={[]} onChange={() => {}} disableEmpty />);
    expect(screen.getByRole('button', { name: /Beta/ })).toBeDisabled();
  });
});

describe('SortMenu', () => {
  const opts = [
    { id: 'name', label: 'Name' },
    { id: 'score', label: 'Score', defaultDir: 'desc' as const },
  ];
  it('picks a key with its default direction, flips direction and resets', async () => {
    const onChange = vi.fn();
    const { rerender } = render(<SortMenu options={opts} value={null} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: /Sort/ }));
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Score' }));
    expect(onChange).toHaveBeenLastCalledWith({ key: 'score', dir: 'desc' });
    rerender(<SortMenu options={opts} value={{ key: 'score', dir: 'desc' }} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: /Sort: Score/ }));
    expect(screen.getByRole('menuitemradio', { name: 'Descending' })).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Ascending' }));
    expect(onChange).toHaveBeenLastCalledWith({ key: 'score', dir: 'asc' });
    await userEvent.click(screen.getByRole('button', { name: /Sort: Score/ }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Default order' }));
    expect(onChange).toHaveBeenLastCalledWith(null);
  });
});

describe('RangeSlider', () => {
  it('single thumb: keyboard steps and the readout follows', async () => {
    const onChange = vi.fn();
    const { container } = render(
      <RangeSlider label="Volume" min={0} max={100} step={5} defaultValue={20} onChange={onChange} />,
    );
    const thumb = screen.getByRole('slider', { name: 'Volume' });
    thumb.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith(25);
    await userEvent.keyboard('{End}');
    expect(onChange).toHaveBeenLastCalledWith(100);
    await userEvent.keyboard('{Home}');
    expect(onChange).toHaveBeenLastCalledWith(0);
    expect(container.querySelector('output')).toHaveTextContent('0');
    await userEvent.keyboard('{PageUp}');
    expect(container.querySelector('output')).toHaveTextContent('10');
  });
  it('dual thumb: two named sliders that cannot cross', async () => {
    const onChange = vi.fn();
    render(
      <RangeSlider
        dual
        label="Budget"
        min={0}
        max={100}
        defaultValue={[20, 40]}
        onChange={onChange}
        format={(n) => `$${n}`}
      />,
    );
    const lo = screen.getByRole('slider', { name: 'Budget minimum' });
    const hi = screen.getByRole('slider', { name: 'Budget maximum' });
    expect(screen.getByText('$20 to $40')).toBeInTheDocument();
    hi.focus();
    await userEvent.keyboard('{Home}');
    expect(onChange).toHaveBeenLastCalledWith([20, 20]);
    lo.focus();
    await userEvent.keyboard('{End}');
    expect(onChange).toHaveBeenLastCalledWith([20, 20]);
  });
});

describe('DateRangePicker', () => {
  function Harness({ onChange }: { onChange?: (v: DateFilterValue | null) => void }) {
    const [v, setV] = useState<DateFilterValue | null>(null);
    return (
      <DateRangePicker
        label="Due"
        today="2026-03-10"
        value={v}
        onChange={(n) => {
          setV(n);
          onChange?.(n);
        }}
      />
    );
  }
  it('presets produce inclusive ranges ending today, and a second click clears', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Today' }));
    expect(onChange).toHaveBeenLastCalledWith({ preset: 'today', start: '2026-03-10', end: '2026-03-10' });
    await userEvent.click(screen.getByRole('button', { name: '7 days' }));
    expect(onChange).toHaveBeenLastCalledWith({ preset: '7d', start: '2026-03-04', end: '2026-03-10' });
    await userEvent.click(screen.getByRole('button', { name: '30 days' }));
    expect(onChange).toHaveBeenLastCalledWith({ preset: '30d', start: '2026-02-09', end: '2026-03-10' });
    await userEvent.click(screen.getByRole('button', { name: '30 days' }));
    expect(onChange).toHaveBeenLastCalledWith(null);
  });
  it('Custom reveals the two date fields', async () => {
    render(<Harness />);
    expect(screen.queryByLabelText('Start date')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Custom' }));
    expect(screen.getByLabelText('Start date')).toBeInTheDocument();
    expect(screen.getByLabelText('End date')).toBeInTheDocument();
  });
});

describe('FilterBar', () => {
  interface Row {
    name: string;
    kind: string;
    score: number;
  }
  const schema: FilterSchema<Row> = {
    search: ['name'],
    facets: [
      {
        id: 'kind',
        label: 'Kind',
        options: [
          { value: 'a', label: 'Alpha' },
          { value: 'b', label: 'Beta' },
        ],
      },
    ],
    ranges: [{ id: 'score', label: 'Score', min: 0, max: 100 }],
    sorts: [{ id: 'name', label: 'Name' }],
  };
  function Harness({ layout }: { layout?: 'inline' | 'sheet' }) {
    const [s, setS] = useState<FilterState>(emptyFilterState());
    return <FilterBar schema={schema} state={s} onChange={setS} layout={layout} resultCount={7} searchDelay={0} />;
  }
  it('inline: chips, sliders, clear all', async () => {
    render(<Harness layout="inline" />);
    expect(screen.queryByRole('button', { name: 'Clear all' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Alpha' }));
    expect(screen.getByRole('button', { name: 'Alpha' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('7 results')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(screen.getByRole('button', { name: 'Alpha' })).toHaveAttribute('aria-pressed', 'false');
  });
  it('sheet: filters live behind a button, active ones show as removable chips', async () => {
    render(<Harness layout="sheet" />);
    expect(screen.queryByRole('button', { name: 'Alpha' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /Filters/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Filters' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Beta' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Show 7 results' }));
    expect(screen.getByRole('button', { name: 'Remove Beta' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Remove Beta' }));
    expect(screen.queryByRole('button', { name: 'Remove Beta' })).toBeNull();
  });
});
