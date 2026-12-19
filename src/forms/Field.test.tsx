import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Input } from '../primitives';
import { Combobox } from './Combobox';
import { ErrorLine } from './ErrorLine';
import { Field } from './Field';
import { Notice } from '../feedback';
import { TextArea } from './TextArea';

describe('Field', () => {
  it('wires label, help and error to an Input child', () => {
    render(
      <Field label="Email" help="We never share it" error="Not an email" required>
        <Input />
      </Field>,
    );
    const i = screen.getByLabelText(/Email/);
    expect(i).toHaveAttribute('aria-invalid', 'true');
    expect(i).toBeRequired();
    const desc = i.getAttribute('aria-describedby')!.split(' ');
    expect(desc).toHaveLength(2);
    expect(document.getElementById(desc[0]!)).toHaveTextContent('Not an email');
    expect(document.getElementById(desc[1]!)).toHaveTextContent('We never share it');
    expect(screen.getByRole('alert')).toHaveTextContent('Not an email');
  });
  it('is quiet without error: no alert, no aria-invalid', () => {
    render(
      <Field label="Name">
        <Input />
      </Field>,
    );
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByLabelText('Name')).not.toHaveAttribute('aria-invalid');
  });
  it('reaches kit controls through context', () => {
    render(
      <Field label="Notes" error="Too short" disabled>
        <TextArea />
      </Field>,
    );
    const t = screen.getByLabelText('Notes');
    expect(t).toHaveAttribute('aria-invalid', 'true');
    expect(t).toBeDisabled();
    render(
      <Field label="Pick one" help="Type to search">
        <Combobox options={[{ value: 'a', label: 'Alpha' }]} />
      </Field>,
    );
    expect(screen.getByRole('combobox', { name: 'Pick one' })).toHaveAccessibleDescription('Type to search');
  });
  it('supports a render prop and the horizontal layout', () => {
    render(
      <Field label="Name" help="Shown to others" orientation="horizontal">
        {(p) => <input {...p} data-testid="x" />}
      </Field>,
    );
    expect(screen.getByTestId('x')).toHaveAccessibleName('Name');
    expect(document.querySelector('[data-jk="field"]')).toHaveAttribute('data-orientation', 'horizontal');
  });
});

describe('ErrorLine and Notice', () => {
  it('renders nothing for empty content', () => {
    const { container } = render(<ErrorLine>{''}</ErrorLine>);
    expect(container).toBeEmptyDOMElement();
  });
  it('announces the error and tones the notice', () => {
    render(
      <>
        <ErrorLine>Bad key</ErrorLine>
        <Notice tone="warn">Careful</Notice>
      </>,
    );
    expect(screen.getAllByRole('alert')[0]).toHaveTextContent('Bad key');
    expect(screen.getByText('Careful')).toBeInTheDocument();
  });
});
