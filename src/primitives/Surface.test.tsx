import { describe, expect, it } from 'vitest';
import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import { Surface } from './Surface';
import { Card } from './Card';
import { Panel } from './Panel';

describe('Surface', () => {
  it('carries variant, padding and radius as data attributes and forwards the ref', () => {
    const ref = createRef<HTMLElement>();
    render(
      <Surface ref={ref} variant="inset" padding="sm" radius="xl" className="x">
        hi
      </Surface>,
    );
    const s = screen.getByText('hi');
    expect(ref.current).toBe(s);
    expect(s).toHaveAttribute('data-variant', 'inset');
    expect(s).toHaveAttribute('data-pad', 'sm');
    expect(s).toHaveAttribute('data-radius', 'xl');
    expect(s.className.endsWith('x')).toBe(true);
  });
  it('defaults to flat, no padding, lg radius, and can be another element', () => {
    render(<Surface as="section">body</Surface>);
    const s = screen.getByText('body');
    expect(s.tagName).toBe('SECTION');
    expect(s).toHaveAttribute('data-variant', 'flat');
    expect(s).toHaveAttribute('data-pad', 'none');
    expect(s).toHaveAttribute('data-radius', 'lg');
  });
});

describe('Card', () => {
  it('renders title, description, actions, body and footer', () => {
    render(
      <Card
        title="Connections"
        description="Where Jody reads from"
        actions={<button>Add</button>}
        footer={<span>Last sync 3m ago</span>}
      >
        <p>Body</p>
      </Card>,
    );
    expect(screen.getByRole('heading', { level: 3, name: 'Connections' })).toBeInTheDocument();
    expect(screen.getByText('Where Jody reads from')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument();
    expect(screen.getByText('Body')).toBeInTheDocument();
    expect(screen.getByText('Last sync 3m ago')).toBeInTheDocument();
  });
  it('defaults to raised, md padding, card radius; headingLevel applies', () => {
    const { container } = render(<Card title="T" headingLevel={2} />);
    const c = container.firstElementChild!;
    expect(c).toHaveAttribute('data-jk', 'card');
    expect(c).toHaveAttribute('data-variant', 'raised');
    expect(c).toHaveAttribute('data-pad', 'md');
    expect(c).toHaveAttribute('data-radius', 'card');
    expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument();
  });
  it('marks header and footer as bars when padding is none', () => {
    const { container } = render(
      <Card padding="none" title="T" footer="F">
        x
      </Card>,
    );
    expect(container.querySelector('[data-jk-part="header"]')).toHaveAttribute('data-bar');
    expect(container.querySelector('[data-jk-part="footer"]')).toHaveAttribute('data-bar');
  });
});

describe('Panel', () => {
  it('is a raised xl section with a header', () => {
    const { container } = render(
      <Panel title="Chats" actions={<button>New</button>}>
        body
      </Panel>,
    );
    const p = container.firstElementChild!;
    expect(p.tagName).toBe('SECTION');
    expect(p).toHaveAttribute('data-jk', 'panel');
    expect(p).toHaveAttribute('data-variant', 'raised');
    expect(p).toHaveAttribute('data-radius', 'xl');
    expect(screen.getByRole('heading', { name: 'Chats' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New' })).toBeInTheDocument();
  });
});
