import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CapabilityTable, DevPanel, JsonViewer, ProfileSwitcher } from './index';

const columns = [
  { id: 'resize', label: 'Resize' },
  { id: 'fold', label: 'Fold' },
  { id: 'tabs', label: 'Tabs' },
];
const rows = [
  { id: 'sticky', label: 'Sticky', group: 'Cards', caps: { resize: true, fold: 'gained', tabs: false } },
  { id: 'doc', label: 'Doc card', group: 'Cards', caps: { resize: true, fold: true, tabs: 'opt' } },
  { id: 'kanban', label: 'Kanban', group: 'Zones', caps: { resize: true, fold: false } },
] as const;

describe('JsonViewer', () => {
  it('opens the first level and toggles nested nodes', async () => {
    render(<JsonViewer value={{ user: { name: 'Sam', tags: ['a', 'b'] }, count: 3 }} />);
    expect(screen.getByText('count')).toBeInTheDocument();
    expect(screen.queryByText('"Sam"')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Expand user' }));
    expect(screen.getByText('"Sam"')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Collapse user' }));
    expect(screen.queryByText('"Sam"')).toBeNull();
  });

  it('expands and collapses everything and copies the JSON', async () => {
    const onCopy = vi.fn();
    render(<JsonViewer value={{ a: { b: { c: 1 } } }} onCopy={onCopy} />);
    await userEvent.click(screen.getByRole('button', { name: 'Expand all' }));
    expect(screen.getByText('c')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Collapse all' }));
    expect(screen.queryByText('a')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Copy JSON' }));
    expect(onCopy).toHaveBeenCalledWith(JSON.stringify({ a: { b: { c: 1 } } }, null, 2));
  });

  it('shows a note for undefined and "more" for capped lists', async () => {
    const { rerender } = render(<JsonViewer value={undefined} />);
    expect(screen.getByText('No state')).toBeInTheDocument();
    rerender(
      <JsonViewer value={{ list: Array.from({ length: 5 }, (_, i) => i) }} limits={{ limit: 2 }} defaultDepth={2} />,
    );
    expect(screen.getByText('3 more')).toBeInTheDocument();
  });
});

describe('CapabilityTable', () => {
  it('renders widget types as rows, flags as columns, with named cells', () => {
    render(<CapabilityTable columns={columns} rows={rows} />);
    expect(screen.getByRole('table', { name: 'Capabilities by widget type' })).toBeInTheDocument();
    expect(
      screen
        .getAllByRole('columnheader')
        .map((h) => h.textContent)
        .slice(0, 4),
    ).toEqual(['Type', 'Resize', 'Fold', 'Tabs']);
    const sticky = screen.getByRole('row', { name: /Sticky/ });
    expect(
      within(sticky)
        .getAllByRole('img')
        .map((i) => i.getAttribute('aria-label')),
    ).toEqual(['Has it', 'Gained in the unified profile', 'Does not have it']);
    expect(screen.getByText('Cards')).toBeInTheDocument();
    expect(screen.getByText('Zones')).toBeInTheDocument();
  });

  it('counts types per capability', () => {
    render(<CapabilityTable columns={columns} rows={rows} />);
    const total = screen.getByRole('row', { name: /Total/ });
    expect(
      within(total)
        .getAllByRole('cell')
        .map((c) => c.textContent),
    ).toEqual(['3', '2', '0']);
  });

  it('filters rows by name when there are many', async () => {
    const many = Array.from({ length: 10 }, (_, i) => ({ id: `t${i}`, label: `Type ${i}`, caps: { resize: true } }));
    render(<CapabilityTable columns={columns} rows={many} />);
    await userEvent.type(screen.getByRole('searchbox', { name: 'Filter types' }), 'Type 7');
    expect(screen.getByRole('row', { name: /Type 7/ })).toBeInTheDocument();
    expect(screen.queryByRole('row', { name: /Type 3/ })).toBeNull();
    await userEvent.clear(screen.getByRole('searchbox', { name: 'Filter types' }));
    await userEvent.type(screen.getByRole('searchbox', { name: 'Filter types' }), 'zzz');
    expect(screen.getByText('No matching types')).toBeInTheDocument();
  });

  it('turns cells into toggles with onToggle', async () => {
    const onToggle = vi.fn();
    render(<CapabilityTable columns={columns} rows={rows} onToggle={onToggle} />);
    const cell = screen.getByRole('button', { name: 'Sticky, Tabs' });
    expect(cell).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(cell);
    expect(onToggle).toHaveBeenCalledWith('sticky', 'tabs', true);
    // 'opt' and 'gained' are labels, not switches
    expect(screen.queryByRole('button', { name: 'Doc card, Tabs' })).toBeNull();
  });
});

describe('ProfileSwitcher', () => {
  const profiles = [
    { id: 'unified', label: 'Unified', description: 'Every type gets every capability.' },
    { id: 'parity', label: 'Parity' },
  ];
  it('switches profile and shows its description', async () => {
    const onProfileChange = vi.fn();
    render(<ProfileSwitcher profiles={profiles} profile="unified" onProfileChange={onProfileChange} />);
    expect(screen.getByText('Every type gets every capability.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Parity' }));
    expect(onProfileChange).toHaveBeenCalledWith('parity');
  });

  it('edits toggle, number and select settings and resets', async () => {
    const onSettingChange = vi.fn();
    const onReset = vi.fn();
    render(
      <ProfileSwitcher
        profiles={profiles}
        profile="unified"
        onProfileChange={() => {}}
        onSettingChange={onSettingChange}
        onReset={onReset}
        settings={[
          { id: 'touch', type: 'toggle', label: 'Touch handles', value: false },
          { id: 'depth', type: 'number', label: 'Max nest depth', value: 1 },
          {
            id: 'cull',
            type: 'select',
            label: 'Culling',
            value: 'on',
            options: [
              { value: 'on', label: 'On' },
              { value: 'off', label: 'Off' },
            ],
          },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole('switch', { name: 'Touch handles' }));
    expect(onSettingChange).toHaveBeenCalledWith('touch', true);
    await userEvent.type(screen.getByRole('spinbutton', { name: 'Max nest depth' }), '2');
    expect(onSettingChange).toHaveBeenLastCalledWith('depth', 12);
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Culling' }), 'off');
    expect(onSettingChange).toHaveBeenLastCalledWith('cull', 'off');
    await userEvent.click(screen.getByRole('button', { name: 'Reset to defaults' }));
    expect(onReset).toHaveBeenCalled();
  });
});

describe('DevPanel', () => {
  const props = {
    state: { zoom: 1 },
    capabilities: { columns, rows: [...rows] },
    profile: { profiles: [{ id: 'unified', label: 'Unified' }], profile: 'unified', onProfileChange: () => {} },
  };
  it('has State, Capabilities and Profile tabs', async () => {
    render(<DevPanel {...props} />);
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['State', 'Capabilities', 'Profile']);
    expect(screen.getByRole('tree', { name: 'State' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Capabilities' }));
    expect(screen.getByRole('table')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Profile' }));
    expect(screen.getByRole('radio', { name: 'Unified' })).toBeInTheDocument();
  });

  it('collapses and reopens, and supports extra tabs', async () => {
    const onOpenChange = vi.fn();
    render(
      <DevPanel
        {...props}
        extraTabs={[{ id: 'log', label: 'Events', content: <p>No events</p> }]}
        onOpenChange={onOpenChange}
      />,
    );
    await userEvent.click(screen.getByRole('tab', { name: 'Events' }));
    expect(screen.getByText('No events')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Collapse Dev tools' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.getByRole('button', { name: 'Open Dev tools' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('shows only a JSON viewer when just state is given', () => {
    render(<DevPanel state={{ a: 1 }} />);
    expect(screen.queryByRole('tab')).toBeNull();
    expect(screen.getByRole('tree')).toBeInTheDocument();
  });
});
