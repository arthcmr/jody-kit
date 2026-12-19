import type { Rng } from './rng';
import { streamFor } from './helpers';
import * as G from './generators';
import { people as genPeople, person as genPerson } from './people';
import { asStates } from './states';

/** Wraps a generator so every call gets a fresh stream for (seed, name): pure, and independent of call order. */
function bind<A extends unknown[], R>(seed: number | string, name: string, gen: (rng: Rng, ...a: A) => R) {
  return (...a: A): R => gen(streamFor(seed, name), ...a);
}

/**
 * Every generator bound to its own sub-stream of `seed`. Same seed, same output, forever, and adding a generator
 * never changes another's output. Each call is pure: calling `inbox(6)` twice returns equal data.
 */
export function createSeed(seed: number | string) {
  const b = <A extends unknown[], R>(name: string, gen: (rng: Rng, ...a: A) => R) => bind(seed, name, gen);
  return {
    seed,
    person: b('person', genPerson),
    people: b('people', genPeople),
    briefItems: b('briefItems', G.briefItems),
    inbox: b('inbox', G.inbox),
    meetings: b('meetings', G.meetings),
    timeline: b('timeline', G.timeline),
    checklist: b('checklist', G.checklist),
    listItems: b('listItems', G.listItems),
    notes: b('notes', G.notes),
    links: b('links', G.links),
    kpis: b('kpis', G.kpis),
    progressItems: b('progressItems', G.progressItems),
    tableData: b('tableData', G.tableData),
    series: b('series', G.series),
    donutSlices: b('donutSlices', G.donutSlices),
    files: b('files', G.files),
    slackMessages: b('slackMessages', G.slackMessages),
    connectorItems: b('connectorItems', G.connectorItems),
    chatThreads: b('chatThreads', G.chatThreads),
    chatMessages: b('chatMessages', G.chatMessages),
    commands: b('commands', G.commands),
    stickyTexts: b('stickyTexts', G.stickyTexts),
    kanbanCards: b('kanbanCards', G.kanbanCards),
    calendarEvents: b('calendarEvents', G.calendarEvents),
    planSteps: b('planSteps', G.planSteps),
    changelog: b('changelog', G.changelog),
    updates: b('updates', G.updates),
    orgMembers: b('orgMembers', G.orgMembers),
    onboardingRoles: b('onboardingRoles', G.onboardingRoles),
    companyNames: b('companyNames', G.companyNames),
    asStates,
  };
}

/** The bundle type returned by `createSeed`. */
export type SeedBundle = ReturnType<typeof createSeed>;

/** Default bundle, seeded with 'jody-kit'. */
export const fx: SeedBundle = createSeed('jody-kit');
export default fx;
