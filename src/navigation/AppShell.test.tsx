import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AppShell } from './AppShell';
import { useBreakpoint } from './breakpoint';

const slots = {
  topBar: <div>top</div>,
  leftSidebar: <p>left panels</p>,
  rightSidebar: <p>right panels</p>,
  dock: <div>dock</div>,
  bottomStart: <button type="button">history</button>,
  bottomEnd: <div>zoom</div>,
};

describe('AppShell', () => {
  it('lays sidebars out inline on desktop and publishes their widths', () => {
    render(
      <AppShell {...slots} breakpoint="desktop" leftWidth={300} rightWidth={340}>
        <p>board</p>
      </AppShell>,
    );
    const root = document.querySelector('[data-jk="app-shell"]') as HTMLElement;
    expect(root).toHaveAttribute('data-breakpoint', 'desktop');
    expect(root.style.getPropertyValue('--dock-l')).toBe('300px');
    expect(root.style.getPropertyValue('--dock-r')).toBe('340px');
    expect(screen.getByRole('complementary', { name: 'Left panels' })).toHaveTextContent('left panels');
    expect(screen.getByRole('complementary', { name: 'Right panels' })).toHaveTextContent('right panels');
    expect(screen.getByRole('main', { name: 'Board' })).toHaveTextContent('board');
    expect(screen.getByText('dock')).toBeInTheDocument();
    expect(screen.getByText('zoom')).toBeInTheDocument();
  });

  it('hides a closed sidebar and zeroes its variable', () => {
    render(<AppShell {...slots} breakpoint="desktop" defaultLeftOpen={false} />);
    expect(screen.queryByRole('complementary', { name: 'Left panels' })).toBeNull();
    const root = document.querySelector('[data-jk="app-shell"]') as HTMLElement;
    expect(root.style.getPropertyValue('--dock-l')).toBe('0px');
  });

  it('omits a sidebar that has no content', () => {
    render(<AppShell topBar={slots.topBar} breakpoint="desktop" />);
    expect(screen.queryByRole('complementary')).toBeNull();
  });

  it('turns a tablet sidebar into a side sheet that closes through the callback', async () => {
    const user = userEvent.setup();
    const onLeft = vi.fn();
    render(<AppShell {...slots} breakpoint="tablet" leftOpen onLeftOpenChange={onLeft} rightOpen={false} />);
    expect(screen.queryByRole('complementary')).toBeNull();
    const sheet = await screen.findByRole('dialog', { name: 'Left panels' });
    expect(within(sheet).getByText('left panels')).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: 'Close panels' }));
    expect(onLeft).toHaveBeenCalledWith(false);
  });

  it('shows one sheet at a time below 1024 px: the left wins', async () => {
    render(<AppShell {...slots} breakpoint="tablet" leftOpen rightOpen />);
    expect(await screen.findByRole('dialog', { name: 'Left panels' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Right panels' })).toBeNull();
  });

  it('is closed by default below 1024 px', () => {
    render(<AppShell {...slots} breakpoint="phone" />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('uses a bottom sheet on a phone and the dock spans the width', async () => {
    render(<AppShell {...slots} breakpoint="phone" rightOpen />);
    expect(await screen.findByRole('dialog', { name: 'Right panels' })).toBeInTheDocument();
    expect(document.querySelector('[data-jk-part="dock-slot"]')).toHaveClass('inset-x-0', 'bottom-0');
  });

  it('gives children the layout class and takes a label override', () => {
    function Probe() {
      return <span data-testid="bp">{useBreakpoint()}</span>;
    }
    render(
      <AppShell breakpoint="tablet" labels={{ main: 'Canvas' }} topBar={<Probe />}>
        board
      </AppShell>,
    );
    expect(screen.getByTestId('bp')).toHaveTextContent('tablet');
    expect(screen.getByRole('main', { name: 'Canvas' })).toBeInTheDocument();
  });

  it('measures the viewport when no breakpoint is given', () => {
    const original = window.matchMedia;
    window.matchMedia = ((q: string) => ({
      media: q,
      matches: q.includes('max-width: 639px'),
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
    render(<AppShell {...slots} />);
    expect(document.querySelector('[data-jk="app-shell"]')).toHaveAttribute('data-breakpoint', 'phone');
    window.matchMedia = original;
  });
});
