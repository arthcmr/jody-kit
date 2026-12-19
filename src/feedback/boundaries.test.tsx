import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage } from '../internal/storage';
import { AppSafe } from './AppSafe';
import { ItemSafe } from './ItemSafe';
import { Safe } from './Safe';
import { CRASH_LOG_KEY, readCrashLog } from './safetyCore';

// A child that throws while `state.bad` is true.
const state = { bad: true, message: 'Boom' };
function Bomb() {
  if (state.bad) throw new Error(state.message);
  return <div>All good</div>;
}

beforeEach(() => {
  state.bad = true;
  state.message = 'Boom';
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('Safe', () => {
  it('renders nothing for the broken part, keeps siblings, and reports', () => {
    const onError = vi.fn();
    const storage = memoryStorage();
    render(
      <div>
        <p>sibling</p>
        <Safe name="top bar" onError={onError} storage={storage}>
          <Bomb />
        </Safe>
      </div>,
    );
    expect(screen.getByText('sibling')).toBeInTheDocument();
    expect(screen.queryByText('All good')).not.toBeInTheDocument();
    expect(onError).toHaveBeenCalledOnce();
    expect(onError.mock.calls[0]![0]).toMatchObject({ where: 'top bar', msg: 'Boom' });
    expect(readCrashLog(storage)).toHaveLength(1);
  });

  it('renders the fallback when given', () => {
    render(
      <Safe fallback={<span>Unavailable</span>}>
        <Bomb />
      </Safe>,
    );
    expect(screen.getByText('Unavailable')).toBeInTheDocument();
  });

  it('resets when a reset key changes', () => {
    const { rerender } = render(
      <Safe resetKeys={[1]} fallback={<span>Unavailable</span>}>
        <Bomb />
      </Safe>,
    );
    state.bad = false;
    rerender(
      <Safe resetKeys={[2]} fallback={<span>Unavailable</span>}>
        <Bomb />
      </Safe>,
    );
    expect(screen.getByText('All good')).toBeInTheDocument();
  });

  it('calls onReload for a stale build, once per 20 s, without reporting', () => {
    state.message = 'Failed to fetch dynamically imported module: x.js';
    const onReload = vi.fn();
    const onError = vi.fn();
    const storage = memoryStorage();
    const { unmount } = render(
      <Safe onReload={onReload} onError={onError} storage={storage}>
        <Bomb />
      </Safe>,
    );
    expect(onReload).toHaveBeenCalledOnce();
    expect(onError).not.toHaveBeenCalled();
    unmount();
    render(
      <Safe onReload={onReload} onError={onError} storage={storage}>
        <Bomb />
      </Safe>,
    );
    expect(onReload).toHaveBeenCalledOnce(); // throttled: now it is reported as a crash
    expect(onError).toHaveBeenCalledOnce();
  });
});

describe('ItemSafe', () => {
  it('shows the dashed placeholder and retries', async () => {
    const onError = vi.fn();
    render(
      <ItemSafe id="itm_1" type="sticky" onError={onError} onRemove={() => {}}>
        <Bomb />
      </ItemSafe>,
    );
    expect(screen.getByText('This card could not be shown')).toBeInTheDocument();
    expect(onError.mock.calls[0]![0]).toMatchObject({ where: 'board item (sticky)', id: 'itm_1', type: 'sticky' });
    // still broken: Try again lands back on the placeholder
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByText('This card could not be shown')).toBeInTheDocument();
    state.bad = false;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByText('All good')).toBeInTheDocument();
  });

  it('Remove calls onRemove with the id and does not bubble the click', async () => {
    const onRemove = vi.fn();
    const outer = vi.fn();
    render(
      <div onClick={outer}>
        <ItemSafe id="itm_9" onRemove={onRemove}>
          <Bomb />
        </ItemSafe>
      </div>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(onRemove).toHaveBeenCalledWith('itm_9');
    expect(outer).not.toHaveBeenCalled();
  });

  it('has no Remove button without onRemove and takes custom labels', () => {
    render(
      <ItemSafe labels={{ message: 'No se pudo mostrar', retry: 'Reintentar' }}>
        <Bomb />
      </ItemSafe>,
    );
    expect(screen.getByText('No se pudo mostrar')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument();
  });

  it('fills its container', () => {
    const { container } = render(
      <ItemSafe>
        <Bomb />
      </ItemSafe>,
    );
    expect(container.querySelector('[data-jk="item-safe"]')).toHaveClass('jk-item-safe');
  });
});

describe('AppSafe', () => {
  it('shows the Reload screen with the message and calls onReload', async () => {
    const onReload = vi.fn();
    render(
      <AppSafe onReload={onReload}>
        <Bomb />
      </AppSafe>,
    );
    expect(screen.getByRole('alert')).toHaveAccessibleName('Something went wrong on this board');
    expect(screen.getByText('Boom')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(onReload).toHaveBeenCalledOnce();
  });

  it('copies the last crash records through onCopy', async () => {
    const onCopy = vi.fn();
    const storage = memoryStorage();
    render(
      <AppSafe onCopy={onCopy} storage={storage} onReload={() => {}}>
        <Bomb />
      </AppSafe>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Copy details' }));
    expect(onCopy).toHaveBeenCalledOnce();
    expect(JSON.parse(onCopy.mock.calls[0]![0])[0]).toMatchObject({ where: 'app', msg: 'Boom' });
    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument();
    expect(storage.get(CRASH_LOG_KEY)).toBeTruthy();
  });

  it('shows the update message for a stale build when reload is throttled', () => {
    state.message = 'Importing a module script failed.';
    const storage = memoryStorage({ 'jody.reloadedAt': String(Date.now()) });
    render(
      <AppSafe storage={storage} onReload={() => {}}>
        <Bomb />
      </AppSafe>,
    );
    expect(screen.getByText('Jody was updated')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copy details' })).not.toBeInTheDocument();
  });

  it('renders children when nothing throws', () => {
    state.bad = false;
    render(
      <AppSafe>
        <Bomb />
      </AppSafe>,
    );
    expect(screen.getByText('All good')).toBeInTheDocument();
  });
});
