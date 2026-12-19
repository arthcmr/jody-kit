import { describe, expect, it } from 'vitest';
import {
  ONBOARDING_STEPS,
  backStep,
  completeStep,
  initialOnboarding,
  isOnboardingFinished,
  nextStep,
  resumeOnboarding,
  skipAll,
  type OnboardingState,
} from './onboardingState';

const T0 = 1_000;

describe('onboardingState', () => {
  it('starts on install with nothing done', () => {
    const s = initialOnboarding(T0);
    expect(s).toMatchObject({ step: 'install', done: [], skipped: [], enteredAt: T0, startedAt: T0 });
    expect(isOnboardingFinished(s)).toBe(false);
  });

  it('orders steps and skips the first impression when signed out', () => {
    expect(nextStep('install')).toBe('google');
    expect(nextStep('google')).toBe('brain');
    expect(nextStep('brain')).toBe('taps');
    expect(nextStep('taps', { signedIn: true })).toBe('first_impression');
    expect(nextStep('taps', { signedIn: false })).toBe('handoff');
    expect(nextStep('first_impression')).toBe('handoff');
    expect(nextStep('handoff')).toBeNull();
  });

  it('completes a step with timing and an event', () => {
    const { state, event } = completeStep(initialOnboarding(T0), { now: T0 + 2500 });
    expect(state.step).toBe('google');
    expect(state.done).toEqual(['install']);
    expect(state.timings.install).toBe(2500);
    expect(state.enteredAt).toBe(T0 + 2500);
    expect(event).toEqual({ step: 'install', ms: 2500, skipped: false });
  });

  it('records skipped steps as done and skipped', () => {
    const at: OnboardingState = { ...initialOnboarding(T0), step: 'brain', done: ['install', 'google'] };
    const { state, event } = completeStep(at, { skipped: true, now: T0 + 10 });
    expect(state.done).toContain('brain');
    expect(state.skipped).toEqual(['brain']);
    expect(event?.skipped).toBe(true);
  });

  it('marks the first impression done and skipped when signed out after taps', () => {
    const at: OnboardingState = { ...initialOnboarding(T0), step: 'taps', done: ['install', 'google', 'brain'] };
    const { state } = completeStep(at, { signedIn: false, now: T0 + 5 });
    expect(state.step).toBe('handoff');
    expect(state.done).toContain('first_impression');
    expect(state.skipped).toContain('first_impression');
    expect(state.timings.first_impression).toBe(0);
  });

  it('finishes after the hand-off and ignores further completes', () => {
    let s: OnboardingState = {
      ...initialOnboarding(T0),
      step: 'handoff',
      done: ['install', 'google', 'brain', 'taps', 'first_impression'],
    };
    s = completeStep(s, { now: T0 + 1 }).state;
    expect(isOnboardingFinished(s)).toBe(true);
    const again = completeStep(s);
    expect(again.state).toBe(s);
    expect(again.event).toBeNull();
  });

  it('skips everything from the current step with one event', () => {
    const at: OnboardingState = { ...initialOnboarding(T0), step: 'google', done: ['install'] };
    const { state, events } = skipAll(at, { now: T0 + 40 });
    expect(state.step).toBe('handoff');
    expect(state.dismissed).toBe(true);
    expect(state.done).toEqual(['install', 'google', 'brain', 'taps', 'first_impression', 'handoff']);
    expect(state.skipped).toEqual(['google', 'brain', 'taps', 'first_impression', 'handoff']);
    expect(events).toEqual([{ step: 'google', ms: 40, skipped: true }]);
    expect(isOnboardingFinished(state)).toBe(true);
  });

  it('goes back one step and forgets later completions', () => {
    const at: OnboardingState = { ...initialOnboarding(T0), step: 'taps', done: ['install', 'google', 'brain'] };
    const back = backStep(at, { now: T0 + 9 });
    expect(back.step).toBe('brain');
    expect(back.done).toEqual(['install', 'google']);
    expect(back.enteredAt).toBe(T0 + 9);
  });

  it('does not go back from the first step or when finished', () => {
    const first = initialOnboarding(T0);
    expect(backStep(first)).toBe(first);
    const done: OnboardingState = { ...first, step: 'handoff', done: [...ONBOARDING_STEPS] };
    expect(backStep(done)).toBe(done);
  });

  it('resumes with a fresh timer', () => {
    expect(resumeOnboarding(initialOnboarding(T0), T0 + 500).enteredAt).toBe(T0 + 500);
  });
});
