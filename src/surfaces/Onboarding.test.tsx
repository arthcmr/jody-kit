import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Onboarding, type OnboardingProps } from './Onboarding';
import { initialOnboarding, type OnboardingState, type OnboardingStepId } from './onboardingState';

const at = (step: OnboardingStepId, extra: Partial<OnboardingState> = {}): OnboardingState => ({
  ...initialOnboarding(1000),
  step,
  ...extra,
});
const providers = [
  { id: 'openrouter', label: 'OpenRouter' },
  { id: 'anthropic', label: 'Anthropic' },
];
const detect = (k: string) => (k.startsWith('sk-or-') ? 'openrouter' : null);

function Harness(props: Partial<OnboardingProps> & { start?: OnboardingState }) {
  const { start, ...rest } = props;
  return (
    <Onboarding
      defaultState={start ?? initialOnboarding(1000)}
      now={() => 2000}
      providers={providers}
      detectProvider={detect}
      {...rest}
    />
  );
}

describe('Onboarding', () => {
  it('walks welcome to google and calls sign-in', async () => {
    const onGoogle = vi.fn();
    const onEvent = vi.fn();
    render(<Harness onGoogle={onGoogle} onEvent={onEvent} />);
    expect(screen.getByRole('img', { name: 'Step 1 of 5' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    expect(onGoogle).toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Connecting to Google' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Step 2 of 5' })).toBeInTheDocument();
    expect(onEvent).toHaveBeenCalledWith({ step: 'install', ms: 1000, skipped: false });
  });

  it('skips everything with "Just the board for now"', async () => {
    const onFinish = vi.fn();
    const onEvent = vi.fn();
    const { container } = render(<Harness onFinish={onFinish} onEvent={onEvent} />);
    await userEvent.click(screen.getByRole('button', { name: 'Just the board for now' }));
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onEvent).toHaveBeenCalledWith({ step: 'install', ms: 1000, skipped: true });
    expect(container).toBeEmptyDOMElement();
  });

  it('shows an error on google failure and moves on with Not now', async () => {
    const onGoogle = vi.fn().mockRejectedValue(new Error('no'));
    render(<Harness start={at('google')} onGoogle={onGoogle} googleError="Google did not answer." />);
    expect(screen.getByRole('alert')).toHaveTextContent('Google did not answer.');
    await userEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(screen.getByRole('dialog', { name: 'Jody thinks with your own AI key' })).toBeInTheDocument();
  });

  it('passes the google step by itself when already signed in', async () => {
    render(<Harness start={at('google')} signedIn />);
    await waitFor(() =>
      expect(screen.getByRole('dialog', { name: 'Jody thinks with your own AI key' })).toBeInTheDocument(),
    );
  });

  it('detects the provider from a pasted key, saves it and advances', async () => {
    const onAddKey = vi.fn();
    render(<Harness start={at('brain')} onAddKey={onAddKey} />);
    const field = screen.getByLabelText('API key', { selector: 'input' });
    const add = screen.getByRole('button', { name: 'Add key' });
    expect(add).toBeDisabled();
    await userEvent.type(field, 'sk-or-v1-abcdef123');
    expect(screen.getByText('Looks like OpenRouter')).toBeInTheDocument();
    await userEvent.click(add);
    expect(onAddKey).toHaveBeenCalledWith('sk-or-v1-abcdef123', 'openrouter');
    await waitFor(() => expect(screen.getByRole('dialog', { name: 'Three quick taps' })).toBeInTheDocument());
  });

  it('asks for a provider when the key is not recognized, and shows an error when saving fails', async () => {
    const onAddKey = vi.fn().mockRejectedValue(new Error('bad'));
    render(<Harness start={at('brain')} onAddKey={onAddKey} />);
    await userEvent.type(screen.getByLabelText('API key', { selector: 'input' }), 'zz-unknown-key-123');
    const add = screen.getByRole('button', { name: 'Add key' });
    expect(add).toBeDisabled();
    await userEvent.selectOptions(screen.getByRole('combobox'), 'anthropic');
    await userEvent.click(add);
    expect(onAddKey).toHaveBeenCalledWith('zz-unknown-key-123', 'anthropic');
    expect(await screen.findByRole('alert')).toHaveTextContent('That key did not work');
  });

  it('skips the key step, and goes back from it', async () => {
    const onEvent = vi.fn();
    render(<Harness start={at('brain', { done: ['install', 'google'] })} onEvent={onEvent} />);
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('dialog', { name: 'Connecting to Google' })).toBeInTheDocument();
  });

  it('does not bounce back to brain when going back to google while signed in', async () => {
    render(<Harness start={at('brain', { done: ['install', 'google'] })} signedIn />);
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('dialog', { name: 'Connecting to Google' })).toBeInTheDocument();
  });

  it('records skipping the key', async () => {
    const onEvent = vi.fn();
    render(<Harness start={at('brain')} onEvent={onEvent} />);
    await userEvent.click(screen.getByRole('button', { name: 'Skip, show me without AI' }));
    expect(onEvent).toHaveBeenCalledWith({ step: 'brain', ms: 1000, skipped: true });
  });

  it('collects the three taps', async () => {
    const onSaveTaps = vi.fn();
    render(<Harness start={at('taps')} signedIn onSaveTaps={onSaveTaps} roles={['Founder', 'Design']} />);
    const role = screen.getByRole('button', { name: 'Design' });
    await userEvent.click(role);
    expect(role).toHaveAttribute('aria-pressed', 'true');
    await userEvent.type(screen.getByRole('textbox'), 'Ship the beta');
    await userEvent.click(screen.getByRole('tab', { name: 'Brief' }));
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(onSaveTaps).toHaveBeenCalledWith({ role: 'Design', focus: 'Ship the beta', voice: 'brief' });
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Setting up your board'));
  });

  it('goes to the hand-off after taps when signed out, then finishes', async () => {
    const onFinish = vi.fn();
    render(<Harness start={at('taps')} onFinish={onFinish} />);
    await userEvent.click(screen.getByRole('button', { name: 'Skip for now' }));
    expect(screen.getByRole('dialog', { name: "You're all set" })).toBeInTheDocument();
    expect(screen.getByText(/The board is yours/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Go to my board' }));
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('first impression: shows a problem with retry, and advances when the setup is done', async () => {
    const onRetrySetup = vi.fn();
    const { rerender } = render(
      <Harness
        start={at('first_impression')}
        signedIn
        setupProblem="I could not read your calendar."
        onRetrySetup={onRetrySetup}
      />,
    );
    expect(screen.getByText('I could not read your calendar.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetrySetup).toHaveBeenCalled();
    rerender(<Harness start={at('first_impression')} signedIn setupDone />);
    await waitFor(() => expect(screen.getByRole('dialog', { name: "You're all set" })).toBeInTheDocument());
  });

  it('calls onStepEnter for each step it opens', async () => {
    const onStepEnter = vi.fn();
    render(<Harness onStepEnter={onStepEnter} />);
    expect(onStepEnter).toHaveBeenCalledWith('install');
    await userEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    expect(onStepEnter).toHaveBeenCalledWith('google');
  });

  it('is controlled when state is passed', async () => {
    const onStateChange = vi.fn();
    render(<Onboarding state={at('install')} onStateChange={onStateChange} now={() => 5} />);
    await userEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    expect(onStateChange).toHaveBeenCalledWith(expect.objectContaining({ step: 'google' }));
    // still on the welcome card: the parent has not applied the change
    expect(screen.getByRole('dialog', { name: 'Let me see your day' })).toBeInTheDocument();
    act(() => undefined);
    fireEvent.keyDown(document, { key: 'Tab' });
  });
});
