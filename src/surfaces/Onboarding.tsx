import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowUpRight, Check, KeyRound } from 'lucide-react';
import { SecretField } from '../forms/SecretField';
import { useControllable } from '../internal/controllable';
import { cx } from '../internal/cx';
import { Badge } from '../primitives/Badge';
import { Button } from '../primitives/Button';
import { Input } from '../primitives/Input';
import { Select } from '../primitives/Select';
import { Spinner } from '../primitives/Spinner';
import { Tabs } from '../primitives/Tabs';
import {
  ONBOARDING_STEPS,
  backStep,
  completeStep,
  initialOnboarding,
  isOnboardingFinished,
  skipAll,
  type OnboardingEvent,
  type OnboardingState,
  type OnboardingStepId,
} from './onboardingState';

/** The three answers from the "three quick taps" step. */
export interface OnboardingTaps {
  /** Chosen role label, or `null`. */
  role: string | null;
  /** This week's focus, one line. */
  focus: string;
  /** Voice option id. */
  voice: string;
}

export interface OnboardingProvider {
  /** Id passed to `onAddKey`. */
  id: string;
  /** Display name. */
  label: string;
}

export interface OnboardingLabels {
  welcomeTitle?: string;
  welcomeBody?: string;
  welcomeNote?: string;
  continueGoogle?: string;
  skipAll?: string;
  googleTitle?: string;
  googleBody?: string;
  waiting?: string;
  retry?: string;
  notNow?: string;
  brainTitle?: string;
  brainBody?: string;
  keyLabel?: string;
  keyPlaceholder?: string;
  keyHint?: string;
  addKey?: string;
  checkingKey?: string;
  getKey?: string;
  keyNote?: string;
  skipKey?: string;
  pickProvider?: string;
  chooseProvider?: string;
  tapsTitle?: string;
  tapsBody?: string;
  roleQuestion?: string;
  focusLabel?: string;
  optional?: string;
  voiceQuestion?: string;
  next?: string;
  skip?: string;
  back?: string;
  settingUp?: string;
  goToBoard?: string;
  doneTitle?: string;
  doneBody?: string;
  doneBodySkipped?: string;
}

export interface OnboardingProps {
  /** Flow state (controlled). Build it with `initialOnboarding()` and change it with `completeStep`, `skipAll`, `backStep`. */
  state?: OnboardingState;
  /** Initial state when uncontrolled. */
  defaultState?: OnboardingState;
  /** Called with the new state after every move. The app persists it. */
  onStateChange?: (state: OnboardingState) => void;
  /** Called with analytics events (step, milliseconds, skipped). */
  onEvent?: (event: OnboardingEvent) => void;
  /** Called when a new step opens, for side effects such as starting the board setup. */
  onStepEnter?: (step: OnboardingStepId) => void;
  /** Called once the flow is finished, by the hand-off button or "just the board". */
  onFinish?: () => void;
  /** `overlay` covers the screen with a dimmed backdrop; `inline` centers in its parent. Defaults to `overlay`. */
  variant?: 'overlay' | 'inline';
  /** The person is signed in. The first impression runs only then. */
  signedIn?: boolean;
  /** Clock in ms, for tests. Defaults to `Date.now`. */
  now?: () => number;
  /** Start Google sign-in. A throw shows `googleError`. */
  onGoogle?: () => void | Promise<unknown>;
  /** Text shown on the Google step after a failure. */
  googleError?: ReactNode;
  /** Labels of providers that already have a key. Skips the paste field. */
  existingKeys?: ReadonlyArray<string>;
  /** Providers for the picker shown when a pasted key is not recognized. */
  providers?: ReadonlyArray<OnboardingProvider>;
  /** Guess the provider id from a pasted key. Return `null` when unknown. */
  detectProvider?: (key: string) => string | null;
  /** Save the key. A throw shows `keyError`. */
  onAddKey?: (key: string, providerId?: string) => void | Promise<unknown>;
  /** Text shown on the key step after a failure. */
  keyError?: ReactNode;
  /** Where to get a key. */
  keyHelpHref?: string;
  /** Role options for the taps step. */
  roles?: ReadonlyArray<string>;
  /** Voice options for the taps step. */
  voices?: ReadonlyArray<{ id: string; label: string }>;
  /** Placeholder of the focus field. */
  focusPlaceholder?: string;
  /** Save the three answers before moving on. */
  onSaveTaps?: (taps: OnboardingTaps) => void | Promise<unknown>;
  /** Current line of the board setup shown on the first-impression card. */
  setupLine?: string;
  /** Problem text when the board setup failed. Shows Try again and Go to my board. */
  setupProblem?: ReactNode;
  /** Run the setup again. */
  onRetrySetup?: () => void;
  /** Set to true when the setup finished; the flow moves on by itself. */
  setupDone?: boolean;
  /** Visible strings. */
  labels?: OnboardingLabels;
}

const L: Required<OnboardingLabels> = {
  welcomeTitle: 'Let me see your day',
  welcomeBody:
    "I'm Jody, your chief of staff. Connect Google and I'll set up your board with today's meetings, the files that matter and a short brief.",
  welcomeNote: 'Your notes stay on your devices and in your own Google Drive.',
  continueGoogle: 'Continue with Google',
  skipAll: 'Just the board for now',
  googleTitle: 'Connecting to Google',
  googleBody:
    'A Google window will ask to share your profile, Drive and Calendar. Gmail comes later, only if you want it.',
  waiting: 'Waiting for Google',
  retry: 'Try again',
  notNow: 'Not now',
  brainTitle: 'Jody thinks with your own AI key',
  brainBody:
    "Paste a key and I'll work out which provider it's from. One OpenRouter key opens up every model, so it's the easy choice.",
  keyLabel: 'API key',
  keyPlaceholder: 'Paste your API key',
  keyHint: 'Keys from OpenRouter, Anthropic, OpenAI and Gemini all work.',
  addKey: 'Add key',
  checkingKey: 'Checking your key',
  getKey: 'Get an OpenRouter key',
  keyNote: 'Most days cost a few cents. Your key is encrypted on this device and only ever goes to its provider.',
  skipKey: 'Skip, show me without AI',
  pickProvider: 'I could not tell, so pick one:',
  chooseProvider: 'Choose provider',
  tapsTitle: 'Three quick taps',
  tapsBody: 'So I sound and prioritize like I work for you.',
  roleQuestion: 'What do you do?',
  focusLabel: "This week's focus",
  optional: '(optional)',
  voiceQuestion: 'How should I talk?',
  next: 'Continue',
  skip: 'Skip for now',
  back: 'Back',
  settingUp: 'Setting up your board',
  goToBoard: 'Go to my board',
  doneTitle: "You're all set",
  doneBody: 'I left a Getting started checklist in the corner. Press / to ask me anything, or ⌘K for the command bar.',
  doneBodySkipped:
    'The board is yours. Double-click to write, press / to ask me anything, or press ⌘K for the command bar.',
};

const DEFAULT_ROLES = ['Founder or CEO', 'Product', 'Engineering', 'Design', 'Sales', 'Ops', 'Other'];
const DEFAULT_VOICES = [
  { id: 'brief', label: 'Brief' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'detailed', label: 'Detailed' },
];

/** Progress dots: five of them (the hand-off needs none), the current one is a 20px pill. */
function Dots({ step }: { step: OnboardingStepId }) {
  const shown = ONBOARDING_STEPS.slice(0, 5);
  const at = Math.min(ONBOARDING_STEPS.indexOf(step), 4);
  return (
    <div
      data-jk-part="progress"
      className="mb-5 flex items-center gap-1.5"
      role="img"
      aria-label={`Step ${at + 1} of 5`}
    >
      {shown.map((s, i) => (
        <span
          key={s}
          className={cx(
            'h-1.5 rounded-full transition-all',
            i === at ? 'w-5 bg-jody' : i < at ? 'w-1.5 bg-jody/50' : 'w-1.5 bg-line',
          )}
        />
      ))}
    </div>
  );
}

function Title({ children }: { children: ReactNode }) {
  return (
    <h2 className="mb-2 font-sans text-[26px] font-semibold leading-[1.1] tracking-[-0.02em] text-ink">{children}</h2>
  );
}
function Body({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx('text-[14px] leading-relaxed text-ink-2', className)}>{children}</p>;
}

/**
 * First-run flow (jody-app `Onboarding.jsx`): centered cards with progress dots, one step at a time, everything skippable.
 * The step machine is `onboardingState`; this component only draws it and calls your callbacks.
 */
export function Onboarding({
  state: stateProp,
  defaultState,
  onStateChange,
  onEvent,
  onStepEnter,
  onFinish,
  variant = 'overlay',
  signedIn = false,
  now = Date.now,
  onGoogle,
  googleError,
  existingKeys = [],
  providers = [],
  detectProvider,
  onAddKey,
  keyError,
  keyHelpHref,
  roles = DEFAULT_ROLES,
  voices = DEFAULT_VOICES,
  focusPlaceholder = 'What matters most this week? One line is plenty.',
  onSaveTaps,
  setupLine = 'Looking at your day',
  setupProblem,
  onRetrySetup,
  setupDone,
  labels,
}: OnboardingProps) {
  const t = { ...L, ...labels };
  const [state, setState] = useControllable<OnboardingState>({
    value: stateProp,
    defaultValue: defaultState ?? initialOnboarding(now()),
    onChange: onStateChange,
  });
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState('');
  const [key, setKey] = useState('');
  const [provider, setProvider] = useState('');
  const [role, setRole] = useState<string | null>(null);
  const [focus, setFocus] = useState('');
  const [voice, setVoice] = useState(voices.find((v) => v.id === 'balanced')?.id ?? voices[0]?.id ?? '');
  const lastDir = useRef<'forward' | 'back'>('forward');
  const finished = isOnboardingFinished(state);
  const step = state.step;

  const advance = (opts: { skipped?: boolean; signedIn?: boolean } = {}) => {
    lastDir.current = 'forward';
    const r = completeStep(state, { skipped: opts.skipped, signedIn: opts.signedIn ?? signedIn, now: now() });
    if (r.event) onEvent?.(r.event);
    setState(r.state);
    if (isOnboardingFinished(r.state)) onFinish?.();
  };
  const dismiss = () => {
    const r = skipAll(state, { now: now() });
    r.events.forEach((e) => onEvent?.(e));
    setState(r.state);
    onFinish?.();
  };
  const goBack = () => {
    lastDir.current = 'back';
    setLocalError('');
    setState(backStep(state, { now: now() }));
  };

  useEffect(() => {
    if (!finished) onStepEnter?.(step);
    // Only a new step counts as entering.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, finished]);
  // Already signed in (a returning tab): the Google step passes by itself, but not when the person came back to it.
  useEffect(() => {
    if (step === 'google' && signedIn && lastDir.current === 'forward') advance({ signedIn: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, signedIn]);
  useEffect(() => {
    if (step === 'first_impression' && setupDone) advance();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, setupDone]);

  const detectedId = useMemo(() => (key.trim() ? (detectProvider?.(key.trim()) ?? null) : null), [key, detectProvider]);
  const labelOf = (id: string | null) => providers.find((p) => p.id === id)?.label ?? id ?? '';

  if (finished) return null;

  const startGoogle = async () => {
    if (step === 'install') advance();
    setLocalError('');
    try {
      await onGoogle?.();
    } catch {
      setLocalError('Google did not finish signing you in.');
    }
  };
  const retryGoogle = async () => {
    setLocalError('');
    try {
      await onGoogle?.();
    } catch {
      setLocalError('Google did not finish signing you in.');
    }
  };
  const addKey = async () => {
    if (!key.trim() || busy) return;
    setBusy(true);
    setLocalError('');
    try {
      await onAddKey?.(key.trim(), detectedId ?? (provider || undefined));
      setKey('');
      setBusy(false);
      advance();
    } catch {
      setBusy(false);
      setLocalError('That key did not work. Check it and try again.');
    }
  };
  const saveTaps = async () => {
    setBusy(true);
    try {
      await onSaveTaps?.({ role, focus, voice });
    } catch {
      // The answers are a nicety; the flow goes on without them.
    }
    setBusy(false);
    advance();
  };

  const needPick = key.trim().length > 8 && !detectedId;
  const shell = (label: string, children: ReactNode, wide = false) => (
    <div
      data-jk="onboarding"
      data-step={step}
      data-variant={variant}
      className={cx(
        'z-[80] flex items-center justify-center',
        variant === 'overlay'
          ? 'fixed inset-0 bg-black/20 backdrop-blur-[2px] dark:bg-black/40'
          : 'relative min-h-full w-full p-4',
      )}
    >
      <div
        role="dialog"
        aria-modal={variant === 'overlay' ? true : undefined}
        aria-label={label}
        className={cx(
          'anim-fade-down max-h-[calc(100vh-32px)] max-w-[calc(100vw-32px)] overflow-auto rounded-3xl border border-line bg-paper p-7 shadow-pop',
          wide ? 'w-[520px]' : 'w-[460px]',
        )}
      >
        <Dots step={step} />
        {children}
      </div>
    </div>
  );

  if (step === 'install') {
    return shell(
      t.welcomeTitle,
      <>
        <Title>{t.welcomeTitle}</Title>
        <Body>{t.welcomeBody}</Body>
        <Body className="mt-2 !text-[13px] !text-ink-3">{t.welcomeNote}</Body>
        <div className="mt-6 flex flex-col gap-2">
          <Button variant="primary" size="lg" onClick={startGoogle} autoFocus>
            {t.continueGoogle}
          </Button>
          <Button variant="ghost" size="lg" onClick={dismiss}>
            {t.skipAll}
          </Button>
        </div>
      </>,
    );
  }
  if (step === 'google') {
    const err = googleError ?? localError;
    return shell(
      t.googleTitle,
      <>
        <Title>{t.googleTitle}</Title>
        <Body>{t.googleBody}</Body>
        {err ? (
          <>
            <p role="alert" className="mt-4 text-[13px] text-loss">
              {err}
            </p>
            <div className="mt-5 flex gap-2">
              <Button variant="primary" onClick={retryGoogle} autoFocus>
                {t.retry}
              </Button>
              <Button variant="ghost" onClick={() => advance({ skipped: true, signedIn: false })}>
                {t.notNow}
              </Button>
            </div>
          </>
        ) : (
          <div role="status" className="mt-5 flex items-center gap-3 text-[13px] text-ink-3">
            <Spinner /> {t.waiting}
          </div>
        )}
      </>,
    );
  }
  if (step === 'brain') {
    const err = keyError ?? localError;
    return shell(
      t.brainTitle,
      <>
        <Title>{t.brainTitle}</Title>
        {existingKeys.length ? (
          <>
            <Body>{`You already have a key for ${existingKeys.join(' and ')}. That's all I need.`}</Body>
            <div className="mt-6 flex gap-2">
              <Button variant="primary" onClick={() => advance()} autoFocus>
                {t.next}
              </Button>
              <Button variant="ghost" onClick={goBack}>
                {t.back}
              </Button>
            </div>
          </>
        ) : (
          <>
            <Body>{t.brainBody}</Body>
            <div className="mt-4">
              <SecretField
                label={t.keyLabel}
                placeholder={t.keyPlaceholder}
                value={key}
                autoFocus
                onChange={(v) => {
                  setKey(v);
                  setLocalError('');
                }}
                onSubmit={addKey}
              />
              <div className="mt-2 flex min-h-[22px] items-center gap-2 text-[12.5px] text-ink-3">
                {detectedId ? (
                  <Badge tone="info">
                    <KeyRound size={11} className="mr-1 inline" aria-hidden="true" />
                    {`Looks like ${labelOf(detectedId)}`}
                  </Badge>
                ) : (
                  <span>{t.keyHint}</span>
                )}
              </div>
              {needPick ? (
                <label className="mt-2 flex items-center gap-2 text-[13px] text-ink-2">
                  {t.pickProvider}
                  <Select className="w-44" value={provider} onChange={(e) => setProvider(e.target.value)}>
                    <option value="">{t.chooseProvider}</option>
                    {providers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </Select>
                </label>
              ) : null}
              {err ? (
                <p role="alert" className="mt-2 text-[12.5px] text-loss">
                  {err}
                </p>
              ) : null}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button variant="primary" onClick={addKey} disabled={!key.trim() || busy || (needPick && !provider)}>
                {busy ? t.checkingKey : t.addKey}
              </Button>
              {keyHelpHref ? (
                <a
                  href={keyHelpHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="focus-ring inline-flex h-9 items-center gap-1 rounded-lg px-2 text-[13px] text-jody-ink hover:underline"
                >
                  {t.getKey} <ArrowUpRight size={14} aria-hidden="true" />
                </a>
              ) : null}
            </div>
            <p className="mt-4 text-[12.5px] leading-relaxed text-ink-3">{t.keyNote}</p>
            <div className="mt-4 flex gap-2">
              <Button variant="ghost" onClick={() => advance({ skipped: true })}>
                {t.skipKey}
              </Button>
              <Button variant="ghost" onClick={goBack}>
                {t.back}
              </Button>
            </div>
          </>
        )}
      </>,
    );
  }
  if (step === 'taps') {
    return shell(
      t.tapsTitle,
      <>
        <Title>{t.tapsTitle}</Title>
        <Body>{t.tapsBody}</Body>
        <div className="mt-5">
          <div className="mb-2 text-[13px] font-medium text-ink">{t.roleQuestion}</div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Your role">
            {roles.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={role === r}
                onClick={() => setRole(role === r ? null : r)}
                className={cx(
                  'tap focus-ring h-8 rounded-full border px-3.5 text-[13px] transition',
                  role === r
                    ? 'border-jody bg-jody-soft text-jody-ink'
                    : 'border-line bg-paper text-ink-2 hover:border-ink-4',
                )}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-5">
          <label htmlFor="jk-ob-focus" className="mb-2 block text-[13px] font-medium text-ink">
            {t.focusLabel} <span className="font-normal text-ink-3">{t.optional}</span>
          </label>
          <Input
            id="jk-ob-focus"
            className="w-full"
            placeholder={focusPlaceholder}
            value={focus}
            maxLength={280}
            onChange={(e) => setFocus(e.target.value)}
          />
        </div>
        <div className="mt-5">
          <div className="mb-2 text-[13px] font-medium text-ink">{t.voiceQuestion}</div>
          <Tabs
            aria-label="How Jody talks"
            tabs={voices.map((v) => ({ value: v.id, label: v.label }))}
            value={voice}
            onChange={setVoice}
          />
        </div>
        <div className="mt-6 flex items-center gap-2">
          <Button variant="primary" onClick={saveTaps} disabled={busy}>
            {t.next}
          </Button>
          <Button variant="ghost" onClick={() => advance({ skipped: true })}>
            {t.skip}
          </Button>
          <Button variant="ghost" onClick={goBack}>
            {t.back}
          </Button>
        </div>
      </>,
      true,
    );
  }
  if (step === 'first_impression') {
    // A small status card over the live board instead of a blocking dialog.
    return (
      <div
        data-jk="onboarding"
        data-step={step}
        data-variant={variant}
        role="status"
        aria-live="polite"
        className={cx(
          'anim-fade-down inset-x-0 top-24 z-[80] mx-auto w-[400px] max-w-[calc(100vw-32px)] rounded-2xl border border-line bg-paper p-4 shadow-pop',
          variant === 'overlay' ? 'fixed' : 'relative',
        )}
      >
        {setupProblem ? (
          <>
            <p className="text-[13.5px] leading-relaxed text-ink-2">{setupProblem}</p>
            <div className="mt-3 flex gap-2">
              {onRetrySetup ? (
                <Button variant="primary" size="sm" onClick={onRetrySetup}>
                  {t.retry}
                </Button>
              ) : null}
              <Button size="sm" variant="ghost" onClick={() => advance({ skipped: true })}>
                {t.goToBoard}
              </Button>
            </div>
          </>
        ) : (
          <div className="flex items-center gap-3">
            <Spinner />
            <div>
              <div className="text-[13.5px] font-medium text-ink">{t.settingUp}</div>
              <div className="text-[12.5px] text-ink-3">{setupLine}</div>
            </div>
          </div>
        )}
      </div>
    );
  }
  return shell(
    t.doneTitle,
    <>
      <Title>{t.doneTitle}</Title>
      <Body>{state.skipped.includes('first_impression') ? t.doneBodySkipped : t.doneBody}</Body>
      <div className="mt-6">
        <Button variant="primary" onClick={() => advance()} icon={<Check size={15} aria-hidden="true" />} autoFocus>
          {t.goToBoard}
        </Button>
      </div>
    </>,
  );
}
