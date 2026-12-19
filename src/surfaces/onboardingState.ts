// Onboarding step machine, ported from jody-app `onboarding/state.js`. Pure: no DOM, no storage, no clock unless passed in.
// The UI calls these and hands the new state to the app to persist.

/** The six steps, in order. Names match the analytics catalog. The hand-off has no progress dot. */
export const ONBOARDING_STEPS = ['install', 'google', 'brain', 'taps', 'first_impression', 'handoff'] as const;

export type OnboardingStepId = (typeof ONBOARDING_STEPS)[number];

export interface OnboardingState {
  /** The step on screen. */
  step: OnboardingStepId;
  /** Steps that are finished, skipped ones included. */
  done: OnboardingStepId[];
  /** Steps that were skipped. */
  skipped: OnboardingStepId[];
  /** Milliseconds spent on each finished step. */
  timings: Partial<Record<OnboardingStepId, number>>;
  /** When the current step opened (ms). */
  enteredAt: number;
  /** When the flow started (ms). */
  startedAt: number;
  /** True after "Just the board for now". */
  dismissed?: boolean;
}

/** What to report to analytics after a step. */
export interface OnboardingEvent {
  step: OnboardingStepId;
  ms: number;
  skipped: boolean;
}

export interface StepContext {
  /** The person is signed in, so the first impression can read their calendar and files. */
  signedIn?: boolean;
  /** Current time in ms. Defaults to `Date.now()`. */
  now?: number;
}

/** A fresh state on the first step. */
export const initialOnboarding = (now: number = Date.now()): OnboardingState => ({
  step: 'install',
  done: [],
  skipped: [],
  timings: {},
  enteredAt: now,
  startedAt: now,
});

/** True once the hand-off is done. */
export const isOnboardingFinished = (s: OnboardingState | null | undefined): boolean =>
  !!s && s.done.includes('handoff');

/** The step after `from`. First impression needs Google, so it is skipped when signed out. `null` after the hand-off. */
export function nextStep(from: OnboardingStepId, ctx: Pick<StepContext, 'signedIn'> = {}): OnboardingStepId | null {
  switch (from) {
    case 'install':
      return 'google';
    case 'google':
      return 'brain';
    case 'brain':
      return 'taps';
    case 'taps':
      return ctx.signedIn ? 'first_impression' : 'handoff';
    case 'first_impression':
      return 'handoff';
    default:
      return null;
  }
}

/** Finish the current step and move on. A skipped step still counts as done, so the flow never loops. */
export function completeStep(
  state: OnboardingState,
  { skipped = false, signedIn = false, now = Date.now() }: StepContext & { skipped?: boolean } = {},
): { state: OnboardingState; event: OnboardingEvent | null } {
  if (isOnboardingFinished(state)) return { state, event: null };
  const step = state.step;
  const ms = Math.max(0, Math.round(now - (state.enteredAt || now)));
  const done = state.done.includes(step) ? state.done : [...state.done, step];
  const next = nextStep(step, { signedIn });
  const skippedList = skipped && !state.skipped.includes(step) ? [...state.skipped, step] : state.skipped;
  const out: OnboardingState = {
    ...state,
    done,
    skipped: skippedList,
    timings: { ...state.timings, [step]: ms },
    step: next ?? step,
    enteredAt: now,
  };
  // The first impression that nextStep jumped over counts as skipped and done.
  if (next === 'handoff' && step === 'taps' && !signedIn) {
    out.done = [...out.done, 'first_impression'];
    out.skipped = [...out.skipped, 'first_impression'];
    out.timings = { ...out.timings, first_impression: 0 };
  }
  return { state: out, event: { step, ms, skipped } };
}

/** "Just the board for now": every step left is skipped and the flow goes to the hand-off. */
export function skipAll(
  state: OnboardingState,
  { now = Date.now() }: Pick<StepContext, 'now'> = {},
): { state: OnboardingState; events: OnboardingEvent[] } {
  if (isOnboardingFinished(state)) return { state, events: [] };
  const events: OnboardingEvent[] = [];
  const timings = { ...state.timings };
  const skipped = [...state.skipped];
  const done = [...state.done];
  const start = ONBOARDING_STEPS.indexOf(state.step);
  ONBOARDING_STEPS.slice(start < 0 ? 0 : start).forEach((step, i) => {
    timings[step] = i === 0 ? Math.max(0, Math.round(now - (state.enteredAt || now))) : 0;
    if (!done.includes(step)) done.push(step);
    if (!skipped.includes(step)) skipped.push(step);
    // One event for the step the person was on; the rest are implied by it.
    if (i === 0) events.push({ step, ms: timings[step] ?? 0, skipped: true });
  });
  return { state: { ...state, done, skipped, timings, step: 'handoff', dismissed: true, enteredAt: now }, events };
}

/** One step back (offered from the key and taps steps). Steps from there on are no longer done. */
export function backStep(state: OnboardingState, { now = Date.now() }: Pick<StepContext, 'now'> = {}): OnboardingState {
  const i = ONBOARDING_STEPS.indexOf(state.step);
  if (i <= 0 || isOnboardingFinished(state)) return state;
  const step = ONBOARDING_STEPS[i - 1]!;
  return { ...state, step, done: state.done.filter((s) => ONBOARDING_STEPS.indexOf(s) < i - 1), enteredAt: now };
}

/** A tab closed mid-flow resumes on the same step with a fresh timer. */
export const resumeOnboarding = (state: OnboardingState, now: number = Date.now()): OnboardingState => ({
  ...state,
  enteredAt: now,
});
