import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Lightbox, LightboxButton } from './Lightbox';

const SRC = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';

describe('Lightbox', () => {
  it('toggles fit and 100% on image click and closes on Escape and the backdrop', async () => {
    const onClose = vi.fn();
    render(<Lightbox open onClose={onClose} title="Beach.png" subtitle="beach.png · 2 MB" src={SRC} alt="A beach" />);
    expect(screen.getByRole('dialog', { name: 'Beach.png' })).toBeInTheDocument();
    const img = screen.getByAltText('A beach');
    expect(img).toHaveAttribute('data-fit', 'fit');
    fireEvent.click(img);
    expect(img).toHaveAttribute('data-fit', 'actual');
    fireEvent.click(img);
    expect(img).toHaveAttribute('data-fit', 'fit');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus());
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.pointerDown(document.querySelector('[data-overlay="lightbox"]')!);
    expect(onClose).toHaveBeenCalledTimes(2);
  });
  it('previous and next by button and arrow keys; custom actions', () => {
    const prev = vi.fn();
    const next = vi.fn();
    const dl = vi.fn();
    render(
      <Lightbox
        open
        onClose={() => {}}
        title="Gallery"
        src={SRC}
        onPrev={prev}
        onNext={next}
        actions={
          <LightboxButton label="Download" onClick={dl}>
            d
          </LightboxButton>
        }
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' });
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    expect(next).toHaveBeenCalledTimes(1);
    expect(prev).toHaveBeenCalledTimes(1);
    expect(dl).toHaveBeenCalledTimes(1);
  });
  it('zoomPan zooms with the wheel and resets on double-click', () => {
    render(<Lightbox open onClose={() => {}} title="Z" src={SRC} alt="z" zoomPan />);
    const img = screen.getByAltText('z');
    const stage = document.querySelector('[data-jk-part="stage"]')!;
    fireEvent.wheel(stage, { deltaY: -100 });
    expect(img.style.transform).toContain('scale(1.15)');
    fireEvent.doubleClick(stage);
    expect(img.style.transform).toContain('scale(1)');
  });
  it('renders custom children without src', () => {
    render(
      <Lightbox open onClose={() => {}} title="Notes">
        <p>body text</p>
      </Lightbox>,
    );
    expect(screen.getByText('body text')).toBeInTheDocument();
  });
});
