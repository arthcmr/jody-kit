import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ErrorLine } from './ErrorLine';
import { Banner, Notice, type NoticeTone } from './Notice';

describe('Notice', () => {
  it.each<[NoticeTone, string]>([
    ['info', 'status'],
    ['success', 'status'],
    ['warn', 'alert'],
    ['danger', 'alert'],
  ])('tone %s has role %s', (tone, role) => {
    render(<Notice tone={tone}>Message</Notice>);
    const el = screen.getByRole(role);
    expect(el).toHaveAttribute('data-tone', tone);
    expect(el).toHaveTextContent('Message');
  });

  it('shows a title, a glyph on request, an action and a dismiss button', async () => {
    const onClick = vi.fn();
    const onDismiss = vi.fn();
    const { container } = render(
      <Notice tone="warn" title="Heads up" icon action={{ label: 'Retry', onClick }} onDismiss={onDismiss}>
        Sync is slow.
      </Notice>,
    );
    expect(screen.getByText('Heads up')).toBeInTheDocument();
    expect(container.querySelector('svg')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(onClick).toHaveBeenCalledOnce();
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('has no buttons by default and lets role be overridden', () => {
    render(<Notice role="note">Plain</Notice>);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByRole('note')).toBeInTheDocument();
  });

  it('Banner is the full-width layout with a glyph', () => {
    const { container } = render(<Banner tone="danger">Offline</Banner>);
    expect(container.firstElementChild).toHaveAttribute('data-layout', 'banner');
    expect(container.querySelector('svg')).toBeInTheDocument();
  });
});

describe('ErrorLine', () => {
  it('renders an alert paragraph', () => {
    render(<ErrorLine>Wrong key</ErrorLine>);
    expect(screen.getByRole('alert')).toHaveTextContent('Wrong key');
  });
  it('renders nothing when empty', () => {
    const { container } = render(<ErrorLine>{''}</ErrorLine>);
    expect(container).toBeEmptyDOMElement();
  });
});
