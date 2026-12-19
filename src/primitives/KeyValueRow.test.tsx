import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { KeyValueRow } from './KeyValueRow';
import { Divider } from './Divider';

describe('KeyValueRow', () => {
  it('renders a labelled group in the grid layout', () => {
    render(<KeyValueRow label="Created">Nov 20</KeyValueRow>);
    const g = screen.getByRole('group', { name: 'Created' });
    expect(g).toHaveAttribute('data-layout', 'grid');
    expect(g).toHaveTextContent('Nov 20');
  });
  it('renders label, hint and control in the split layout', () => {
    render(
      <KeyValueRow layout="split" label="Jody on every page" hint="Needs a browser permission">
        <input type="checkbox" aria-label="toggle" />
      </KeyValueRow>,
    );
    expect(screen.getByRole('group', { name: 'Jody on every page' })).toBeInTheDocument();
    expect(screen.getByText('Needs a browser permission')).toBeInTheDocument();
    expect(screen.getByRole('checkbox')).toBeInTheDocument();
  });
  it('hides an empty value when hideEmpty is set', () => {
    const { container, rerender } = render(
      <KeyValueRow label="Owner" hideEmpty>
        {''}
      </KeyValueRow>,
    );
    expect(container).toBeEmptyDOMElement();
    rerender(
      <KeyValueRow label="Owner" hideEmpty>
        Sam
      </KeyValueRow>,
    );
    expect(screen.getByText('Sam')).toBeInTheDocument();
  });
  it('sets the label column width', () => {
    render(
      <KeyValueRow label="L" labelWidth={120}>
        v
      </KeyValueRow>,
    );
    expect(screen.getByRole('group').style.getPropertyValue('--kv-w')).toBe('120px');
  });
});

describe('Divider', () => {
  it('is an hr by default', () => {
    const { container } = render(<Divider />);
    expect(container.querySelector('hr')).toHaveAttribute('data-orientation', 'horizontal');
  });
  it('is a vertical separator', () => {
    render(<Divider orientation="vertical" />);
    expect(screen.getByRole('separator')).toHaveAttribute('aria-orientation', 'vertical');
  });
  it('shows a label between two rules', () => {
    render(<Divider label="or" />);
    expect(screen.getByRole('separator')).toHaveTextContent('or');
  });
});
