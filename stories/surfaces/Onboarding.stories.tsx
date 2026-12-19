import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import {
  initialOnboarding,
  Onboarding,
  type OnboardingProps,
  type OnboardingState,
  type OnboardingStepId,
} from 'jody-kit/surfaces';
import { onboardingRoles } from 'jody-kit/fixtures';

const PROVIDERS = [
  { id: 'openrouter', label: 'OpenRouter' },
  { id: 'anthropic', label: 'Anthropic' },
  { id: 'openai', label: 'OpenAI' },
];
const detect = (k: string) => (k.startsWith('sk-or-') ? 'openrouter' : k.startsWith('sk-ant-') ? 'anthropic' : null);
const ROLES = onboardingRoles(7).map((r) => r.label);

/** Starts at a given step, signed in or out, and keeps the flow state like an app would. */
function Host({ step = 'install', signedIn = true, ...rest }: Partial<OnboardingProps> & { step?: OnboardingStepId }) {
  const [state, setState] = useState<OnboardingState>(() => ({ ...initialOnboarding(), step }));
  const [done, setDone] = useState(false);
  return (
    <div className="relative h-[620px] w-full overflow-hidden rounded-xl border border-line bg-paper-2">
      {done ? (
        <p className="p-6 text-ink-2">The board is open.</p>
      ) : (
        <Onboarding
          variant="inline"
          state={state}
          onStateChange={setState}
          onFinish={() => setDone(true)}
          signedIn={signedIn}
          providers={PROVIDERS}
          detectProvider={detect}
          roles={ROLES}
          keyHelpHref="https://example.org/keys"
          setupLine="Reading today's meetings"
          {...rest}
        />
      )}
    </div>
  );
}

// Fidelity values kept from jody-app: white on the accent blue (2.99:1) and ink-3 hints on the grey canvas (4.23:1). Only color-contrast is relaxed.
const CONTRAST_KNOWN = { a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } } };

const meta = {
  title: 'Surfaces/Onboarding',
  component: Onboarding,
  parameters: {
    ...CONTRAST_KNOWN,
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'First-run flow approximated from jody-app `onboarding/Onboarding.jsx`: centered cards with progress dots, back, skip and next. The step machine (`completeOnboardingStep`, `skipOnboarding`, `backOnboardingStep`) is pure and tested. These stories use `variant="inline"`; the default `overlay` covers the screen.',
      },
    },
  },
} satisfies Meta<typeof Onboarding>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Welcome: Story = { render: () => <Host /> };
export const GoogleWaiting: Story = { render: () => <Host step="google" signedIn={false} /> };
export const GoogleError: Story = {
  render: () => <Host step="google" signedIn={false} googleError="Google did not finish signing you in." />,
};
export const Brain: Story = { render: () => <Host step="brain" /> };
export const BrainHasKey: Story = { render: () => <Host step="brain" existingKeys={['OpenRouter']} /> };
export const Taps: Story = { render: () => <Host step="taps" /> };
export const FirstImpression: Story = { render: () => <Host step="first_impression" /> };
export const FirstImpressionProblem: Story = {
  render: () => (
    <Host
      step="first_impression"
      setupProblem="I could not read your calendar. You can try again or go to the board."
      onRetrySetup={() => {}}
    />
  ),
};
export const Handoff: Story = { render: () => <Host step="handoff" /> };

function FlowHost() {
  const [signedIn, setSignedIn] = useState(false);
  const [setupDone, setSetupDone] = useState(false);
  return (
    <Host
      signedIn={signedIn}
      setupDone={setupDone}
      onGoogle={() => {
        setTimeout(() => setSignedIn(true), 150);
      }}
      onAddKey={() => {}}
      onStepEnter={(s) => {
        if (s === 'first_impression') setTimeout(() => setSetupDone(true), 400);
      }}
    />
  );
}

/** The whole flow: Google, key, taps, the board setup and the hand-off. */
export const FullFlow: Story = {
  render: () => <FlowHost />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByRole('img', { name: 'Step 1 of 5' })).toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: 'Continue with Google' }));
    await expect(
      await c.findByRole('dialog', { name: 'Jody thinks with your own AI key' }, { timeout: 4000 }),
    ).toBeInTheDocument();
    await userEvent.type(c.getByLabelText('API key', { selector: 'input' }), 'sk-ant-api03-0123456789');
    await userEvent.click(c.getByRole('button', { name: 'Add key' }));
    await userEvent.click(await c.findByRole('button', { name: 'Skip for now' }));
    await expect(await c.findByRole('status')).toHaveTextContent('Setting up your board');
    await expect(await c.findByRole('dialog', { name: "You're all set" }, { timeout: 4000 })).toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: 'Go to my board' }));
    await waitFor(() => expect(c.getByText('The board is open.')).toBeInTheDocument());
  },
};

export const KeyStep: Story = {
  render: () => <Host step="brain" onAddKey={() => {}} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const add = c.getByRole('button', { name: 'Add key' });
    await expect(add).toBeDisabled();
    await userEvent.type(c.getByLabelText('API key', { selector: 'input' }), 'sk-or-v1-0123456789');
    await expect(c.getByText('Looks like OpenRouter')).toBeInTheDocument();
    await userEvent.click(add);
    await expect(await c.findByRole('dialog', { name: 'Three quick taps' })).toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: 'Back' }));
    await expect(await c.findByRole('dialog', { name: 'Jody thinks with your own AI key' })).toBeInTheDocument();
  },
};

export const TapsToHandoff: Story = {
  render: () => <Host step="taps" signedIn={false} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: ROLES[1]! }));
    await userEvent.type(c.getByRole('textbox'), 'Ship the beta');
    await userEvent.click(c.getByRole('tab', { name: 'Detailed' }));
    await userEvent.click(c.getByRole('button', { name: 'Continue' }));
    await expect(await c.findByRole('dialog', { name: "You're all set" })).toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: 'Go to my board' }));
    await waitFor(() => expect(c.getByText('The board is open.')).toBeInTheDocument());
  },
};

export const SkipAll: Story = {
  render: () => <Host />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Just the board for now' }));
    await waitFor(() => expect(c.getByText('The board is open.')).toBeInTheDocument());
  },
};

export const Phone: Story = { render: () => <Host step="taps" />, globals: { viewport: { value: 'phone' } } };
export const PhoneKey: Story = { render: () => <Host step="brain" />, globals: { viewport: { value: 'phone' } } };
