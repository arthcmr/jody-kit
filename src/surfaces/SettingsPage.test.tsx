import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SettingsPage } from './SettingsPage';
import { SettingsRow } from './SettingsRow';
import { SettingsSection } from './SettingsSection';

const tabs = [
  { id: 'account', label: 'Account', content: <p>Account body</p> },
  { id: 'appearance', label: 'Appearance', content: <p>Appearance body</p> },
];

describe('SettingsPage', () => {
  it('shows the first tab and switches on click', async () => {
    const onTabChange = vi.fn();
    render(<SettingsPage tabs={tabs} onTabChange={onTabChange} />);
    expect(screen.getByText('Account body')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Account' })).toHaveAttribute('aria-current', 'page');
    await userEvent.click(screen.getByRole('button', { name: 'Appearance' }));
    expect(onTabChange).toHaveBeenCalledWith('appearance');
    expect(screen.getByText('Appearance body')).toBeInTheDocument();
    expect(screen.queryByText('Account body')).toBeNull();
  });

  it('follows a controlled tab', () => {
    const { rerender } = render(<SettingsPage tabs={tabs} tab="appearance" />);
    expect(screen.getByText('Appearance body')).toBeInTheDocument();
    rerender(<SettingsPage tabs={tabs} tab="account" />);
    expect(screen.getByText('Account body')).toBeInTheDocument();
  });

  it('has a phone section picker that changes the tab', async () => {
    render(<SettingsPage tabs={tabs} />);
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Section' }), 'appearance');
    expect(screen.getByText('Appearance body')).toBeInTheDocument();
  });

  it('closes from the button and, as a sheet, from Escape', async () => {
    const onClose = vi.fn();
    render(<SettingsPage tabs={tabs} variant="sheet" onClose={onClose} />);
    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: 'Close settings' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('does not close on Escape in page mode', async () => {
    const onClose = vi.fn();
    render(<SettingsPage tabs={tabs} onClose={onClose} />);
    await userEvent.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('SettingsRow', () => {
  it('renders toggle, select and input controls named after the label', async () => {
    const onToggle = vi.fn();
    const onSelect = vi.fn();
    const onInput = vi.fn();
    render(
      <SettingsSection title="Appearance" hint="Look and feel">
        <SettingsRow label="Show cursor" control={{ type: 'toggle', checked: false, onChange: onToggle }} />
        <SettingsRow
          label="Theme"
          control={{
            type: 'select',
            value: 'system',
            onChange: onSelect,
            options: [
              { value: 'system', label: 'System' },
              { value: 'dark', label: 'Dark' },
            ],
          }}
        />
        <SettingsRow
          label="Daily limit"
          control={{ type: 'input', inputType: 'number', value: '2', onChange: onInput }}
        />
      </SettingsSection>,
    );
    expect(screen.getByRole('region', { name: 'Appearance' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('switch', { name: 'Show cursor' }));
    expect(onToggle).toHaveBeenCalledWith(true);
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Theme' }), 'dark');
    expect(onSelect).toHaveBeenCalledWith('dark');
    await userEvent.type(screen.getByRole('spinbutton', { name: 'Daily limit' }), '5');
    expect(onInput).toHaveBeenCalledWith('25');
  });

  it('renders a button control and custom children', async () => {
    const onClick = vi.fn();
    render(
      <SettingsRow label="Google" hint="Not connected" control={{ type: 'button', label: 'Connect', onClick }}>
        <span>extra</span>
      </SettingsRow>,
    );
    const row = screen.getByText('Google').closest('[data-jk="settings-row"]') as HTMLElement;
    await userEvent.click(within(row).getByRole('button', { name: 'Connect' }));
    expect(onClick).toHaveBeenCalled();
    expect(within(row).getByText('extra')).toBeInTheDocument();
    expect(within(row).getByText('Not connected')).toBeInTheDocument();
  });
});
