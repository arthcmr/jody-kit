import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DockPanel } from './DockPanel';
import { Sidebar } from './Sidebar';

describe('DockPanel', () => {
  it('is a named region with a header, body slot and a working fold arrow', async () => {
    const user = userEvent.setup();
    const onCollapsedChange = vi.fn();
    render(
      <DockPanel title="Links" icon={<i data-testid="ic" />} onCollapsedChange={onCollapsedChange}>
        <p>content</p>
      </DockPanel>,
    );
    const panel = screen.getByRole('region', { name: 'Links' });
    expect(panel).toHaveAttribute('data-docked');
    expect(within(panel).getByText('content')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Collapse' }));
    expect(onCollapsedChange).toHaveBeenCalledWith(true);
    expect(screen.queryByText('content')).toBeNull();
    const open = screen.getByRole('button', { name: 'Open Links' });
    expect(open).toHaveAttribute('aria-expanded', 'false');
    await user.click(open);
    expect(screen.getByText('content')).toBeInTheDocument();
  });

  it('can be controlled and can hide the fold arrow', () => {
    const { rerender } = render(
      <DockPanel title="A" collapsed>
        body
      </DockPanel>,
    );
    expect(screen.queryByText('body')).toBeNull();
    rerender(
      <DockPanel title="A" collapsed={false} collapsible={false}>
        body
      </DockPanel>,
    );
    expect(screen.getByText('body')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Collapse' })).toBeNull();
  });

  it('puts actions before the menu and runs menu rows', async () => {
    const user = userEvent.setup();
    const out = vi.fn();
    render(
      <DockPanel
        title="Links"
        actions={<button type="button">Add a link</button>}
        menu={[{ label: 'Float on the board', onSelect: out }]}
      >
        x
      </DockPanel>,
    );
    expect(screen.getByRole('button', { name: 'Add a link' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Links menu' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Float on the board' }));
    expect(out).toHaveBeenCalled();
  });

  it('hides actions while collapsed', () => {
    render(
      <DockPanel title="Links" defaultCollapsed actions={<button type="button">Add a link</button>}>
        x
      </DockPanel>,
    );
    expect(screen.queryByRole('button', { name: 'Add a link' })).toBeNull();
  });

  it('has no resize handles without onResize, and keyboard resizes with it', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<DockPanel title="P">x</DockPanel>);
    expect(screen.queryAllByRole('separator')).toHaveLength(0);
    const onResize = vi.fn();
    rerender(
      <DockPanel title="P" height={300} onResize={onResize}>
        x
      </DockPanel>,
    );
    const h = screen.getByRole('separator', { name: /Panel height/ });
    h.focus();
    await user.keyboard('{ArrowDown}');
    expect(onResize).toHaveBeenLastCalledWith({ height: 316 });
    await user.keyboard('{ArrowUp}{ArrowUp}');
    expect(onResize).toHaveBeenLastCalledWith({ height: 284 });
    fireEvent.doubleClick(h);
    expect(onResize).toHaveBeenLastCalledWith({ height: null });
  });

  it('drags the corner: width follows the side, height follows y, both clamped', () => {
    const onResize = vi.fn();
    const rect = { x: 0, y: 0, left: 0, top: 0, right: 400, bottom: 300, width: 400, height: 300, toJSON: () => ({}) };
    const { rerender } = render(
      <DockPanel title="P" onResize={onResize}>
        x
      </DockPanel>,
    );
    const panel = screen.getByRole('region', { name: 'P' });
    panel.getBoundingClientRect = () => rect as DOMRect;
    const corner = screen.getByRole('separator', { name: 'Resize the panel' });
    fireEvent.pointerDown(corner, { button: 0, clientX: 100, clientY: 100, pointerId: 1 });
    fireEvent.pointerMove(corner, { clientX: 150, clientY: 130, pointerId: 1 });
    expect(onResize).toHaveBeenLastCalledWith({ height: 330, width: 450 });
    fireEvent.pointerMove(corner, { clientX: 900, clientY: 0, pointerId: 1 });
    expect(onResize).toHaveBeenLastCalledWith({ height: 200, width: 640 });
    fireEvent.pointerUp(corner, { pointerId: 1 });
    onResize.mockClear();
    fireEvent.pointerMove(corner, { clientX: 10, clientY: 10, pointerId: 1 });
    expect(onResize).not.toHaveBeenCalled();
    // in the right sidebar the corner faces the board: dragging left widens it
    rerender(
      <DockPanel title="P" side="right" onResize={onResize}>
        x
      </DockPanel>,
    );
    const p2 = screen.getByRole('region', { name: 'P' });
    p2.getBoundingClientRect = () => rect as DOMRect;
    const c2 = screen.getByRole('separator', { name: 'Resize the panel' });
    fireEvent.pointerDown(c2, { button: 0, clientX: 100, clientY: 100, pointerId: 1 });
    fireEvent.pointerMove(c2, { clientX: 60, clientY: 100, pointerId: 1 });
    expect(onResize).toHaveBeenLastCalledWith({ height: 300, width: 440 });
  });

  it('passes header presses to the app unless they hit a button', () => {
    const down = vi.fn();
    render(
      <DockPanel title="Links" onHeaderPointerDown={down}>
        x
      </DockPanel>,
    );
    fireEvent.pointerDown(screen.getByRole('heading', { name: 'Links' }));
    expect(down).toHaveBeenCalledTimes(1);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Collapse' }));
    expect(down).toHaveBeenCalledTimes(1);
  });
});

describe('Sidebar', () => {
  it('stacks children and falls back to the empty slot', () => {
    const { rerender } = render(
      <Sidebar>
        <p>one</p>
      </Sidebar>,
    );
    expect(screen.getByText('one')).toBeInTheDocument();
    rerender(<Sidebar empty={<p>nothing docked</p>} />);
    expect(screen.getByText('nothing docked')).toBeInTheDocument();
  });
});
